import { tmpdir } from "os";
import type { DuckDBConnection } from "@duckdb/node-api";
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "../categories";
import { cleanEmail, cleanUrl, fold, isSocial, normalizePhone } from "../contact";
import type { Area, Found } from "./types";

// Overture Maps : base ouverte (Meta, Foursquare, Microsoft…), licences CDLA-Permissive / Apache / CC0.
// Publiée chaque mois en Parquet ; DuckDB ne télécharge que les blocs de la zone demandée.
const BUCKET = "overturemaps-us-west-2";
const g = globalThis as unknown as { __duck?: Promise<DuckDBConnection>; __ovRelease?: { path: string; at: number } };

function duck() {
  g.__duck ??= (async () => {
    const { DuckDBInstance } = await import("@duckdb/node-api");
    const c = await (await DuckDBInstance.create(":memory:")).connect();
    await c.run(`SET home_directory='${tmpdir().replace(/'/g, "''")}'; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';`);
    return c;
  })().catch((e) => {
    g.__duck = undefined;
    throw e;
  });
  return g.__duck;
}

async function latestRelease() {
  if (g.__ovRelease && Date.now() - g.__ovRelease.at < 6 * 3600000) return g.__ovRelease.path;
  const xml = await fetch(`https://${BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/`, { signal: AbortSignal.timeout(10000) }).then((r) => r.text());
  const path = [...xml.matchAll(/<Prefix>(release\/\d{4}-\d{2}-\d{2}\.\d+\/)<\/Prefix>/g)].map((m) => m[1]).sort().pop();
  if (!path) throw new Error("version d'Overture introuvable");
  g.__ovRelease = { path, at: Date.now() };
  return path;
}

type Row = {
  id: string; name: string | null; tax: string | null; phones: string[] | null; emails: string[] | null; websites: string[] | null;
  socials: string[] | null; addresses: { freeform: string | null; locality: string | null; postcode: string | null }[] | null;
  confidence: number; operating_status: string | null; brand: string | null; lon: number; lat: number;
};

const FLOWERS = /fleur|flor|rose|bouquet|pivoine|tulipe|petale|jardin|vegetal|plante|interflora/;
// Beaucoup de lavages sont rangés ailleurs (garage, nettoyage…) : leur nom suffit à les reconnaître
const CAR_WASH = /\blavages? (d')?(de )?(auto|voiture|vehicule)|\b(auto|eco) ?lavages?\b|\bcar ?wash|\belephant bleu\b|\b(car|auto) detailing\b/;
function categorize(tax: string, name: string): CategoryKey | null {
  if (tax === "flowers_and_gifts_store" && !FLOWERS.test(fold(name))) return null;
  // Les bureaux de tabac sont mélangés aux boutiques de vapotage
  if (/vape|cigarette/.test(tax) && /\btabacs?\b|\bcivette\b/.test(fold(name))) return /\bbar\b/.test(fold(name)) ? "bar" : null;
  if (CAR_WASH.test(fold(name))) return "car_wash";
  return CATEGORY_KEYS.find((k) => CATEGORIES[k].overture.test(tax)) || null;
}

export async function searchOverture(area: Area, wanted: Set<CategoryKey>): Promise<Found[]> {
  const [c, release] = await Promise.all([duck(), latestRelease()]);
  const { s, w, n, e } = area.bbox;
  const reader = await c.runAndReadAll(`
    select to_json(x) from (
      select id, names.primary as name, taxonomy.primary as tax, phones, emails, websites, socials, addresses,
             confidence, operating_status, brand.names.primary as brand, bbox.xmin as lon, bbox.ymin as lat
      from read_parquet('s3://${BUCKET}/${release}theme=places/type=place/*')
      where bbox.xmin between ${w} and ${e} and bbox.ymin between ${s} and ${n}
        and confidence >= 0.5 and taxonomy.primary is not null
    ) x`);
  const out: Found[] = [];
  for (const [json] of reader.getRowsJson()) {
    const r = (typeof json === "string" ? JSON.parse(json) : json) as Row;
    if (!r.name || !r.tax || /closed/.test(r.operating_status || "") || !area.contains(r.lat, r.lon)) continue;
    const category = categorize(r.tax, r.name);
    if (!category || !wanted.has(category)) continue;
    const urls = [...(r.websites || []), ...(r.socials || [])].map(cleanUrl).filter((u): u is string => !!u);
    const a = r.addresses?.[0];
    out.push({
      ref: `ov_${r.id}`, source: "overture", name: r.name.trim(), category,
      address: a?.freeform || null, postcode: a?.postcode || null, city: a?.locality || null,
      phones: [...new Set((r.phones || []).map(normalizePhone).filter((p): p is string => !!p))],
      emails: [...new Set((r.emails || []).map(cleanEmail).filter((m): m is string => !!m))],
      website: urls.find((u) => !isSocial(u)) || null, socials: [...new Set(urls.filter(isSocial))],
      lat: r.lat, lon: r.lon, siret: null, chain: !!r.brand,
    });
  }
  return out;
}
