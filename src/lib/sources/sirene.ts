import { CATEGORIES, type CategoryKey } from "../categories";
import type { Area } from "./types";

// Annuaire des entreprises (API publique de l'État, sans clé, 7 requêtes/s max).
// Pas de téléphone ni d'email : sert à écarter les fermetures, trouver le gérant et repérer
// les entreprises qui s'opposent à la prospection (article R.123-320 du Code de commerce).
export type Registry = { siret: string; names: string[]; open: boolean; opposed: boolean; manager: string | null; lat: number | null; lon: number | null };

type Etab = { siret: string; etat_administratif: string; liste_enseignes: string[] | null; nom_commercial: string | null; latitude: string | null; longitude: string | null };
type Result = {
  nom_complet: string; opposition_diffusion_commerciale: boolean | null; statut_diffusion: string;
  dirigeants?: { type_dirigeant: string; nom?: string; prenoms?: string; qualite?: string }[]; matching_etablissements: Etab[];
};

const API = "https://recherche-entreprises.api.gouv.fr";
const MAX_PAGES = 100;
const title = (s: string) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

function managerOf(r: Result) {
  const d = r.dirigeants?.find((x) => x.type_dirigeant === "personne physique" && x.nom && !/commissaire/i.test(x.qualite || ""));
  return d ? title(`${(d.prenoms || "").split(/[\s,]/)[0]} ${(d.nom || "").replace(/\s*\(.*\)/, "")}`.trim()) : null;
}

export async function searchSirene(area: Area, wanted: Set<CategoryKey>): Promise<{ rows: Registry[]; partial: boolean }> {
  const naf = [...new Set([...wanted].flatMap((k) => CATEGORIES[k].naf))].join(",");
  const common = `activite_principale=${naf}&per_page=25&limite_matching_etablissements=100&minimal=true&include=matching_etablissements,dirigeants`;
  const base = area.radiusKm
    ? `${API}/near_point?lat=${area.lat}&long=${area.lon}&radius=${area.radiusKm}&${common}`
    : `${API}/search?code_commune=${area.code}&${common}`;
  const deadline = Date.now() + 30000;

  const page = async (n: number): Promise<{ results: Result[]; total_pages: number }> => {
    for (let tryNo = 0; ; tryNo++) {
      const res = await fetch(`${base}&page=${n}`, { signal: AbortSignal.timeout(12000) });
      if (res.ok) return res.json();
      if (res.status !== 429 || tryNo >= 3) throw new Error(`Annuaire des entreprises : réponse ${res.status}`);
      await new Promise((r) => setTimeout(r, 1000 * (Number(res.headers.get("retry-after")) || 1)));
    }
  };

  const first = await page(1);
  const results = [...first.results];
  const last = Math.min(first.total_pages, MAX_PAGES);
  let partial = first.total_pages > last;
  // 6 pages par seconde
  for (let p = 2; p <= last; p += 6) {
    if (Date.now() > deadline) { partial = true; break; }
    const t = Date.now();
    const got = await Promise.allSettled(Array.from({ length: Math.min(6, last - p + 1) }, (_, i) => page(p + i)));
    for (const r of got) if (r.status === "fulfilled") results.push(...r.value.results); else partial = true;
    if (p + 6 <= last) await new Promise((r) => setTimeout(r, Math.max(0, 1000 - (Date.now() - t))));
  }

  const rows = results.flatMap((r) => {
    const opposed = r.opposition_diffusion_commerciale === true || r.statut_diffusion === "P";
    return (r.matching_etablissements || []).map((m) => ({
      siret: m.siret, open: m.etat_administratif === "A", opposed,
      names: [...(m.liste_enseignes || []), m.nom_commercial, r.nom_complet].filter((x): x is string => !!x),
      manager: opposed ? null : managerOf(r), // pas de donnée du registre si opposition
      lat: m.latitude ? Number(m.latitude) : null, lon: m.longitude ? Number(m.longitude) : null,
    }));
  });
  return { rows, partial };
}
