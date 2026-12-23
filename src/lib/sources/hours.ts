// Cherche les horaires d'un commerce sur son site, puis sur OpenStreetMap. Serveur uniquement.
import * as cheerio from "cheerio";
import { hostOf, similarNames } from "../contact";
import { getPage } from "../enrich";
import { parseOsmHours, parseSchemaHours, parseTextHours, type Hours } from "../hours";
import type { Prospect } from "../pipeline";
import { meters } from "./geo";

type Week = Hours["week"] | null;

export function hoursFromHtml(html: string): { schema: Week; text: Week; links: string[] } {
  const $ = cheerio.load(html);
  const schema = parseSchemaHours($('script[type="application/ld+json"]').map((_, s) => $(s).text()).get());
  const links = $("a[href]").map((_, a) => $(a).attr("href")!).get();
  $("script,style,noscript").remove();
  $("body *").each((_, e) => { $(e).before(" ").after(" "); }); // évite de coller « Lundi » et « 9h »
  return { schema, text: parseTextHours($("body").text().slice(0, 400_000)), links };
}

async function fromSite(website: string) {
  const main = (await getPage(website).catch(() => null)) || (website.startsWith("https://") ? await getPage(website.replace("https://", "http://")).catch(() => null) : null);
  if (!main) return { schema: null, text: null };
  const home = hoursFromHtml(main.html);
  if (home.schema || home.text) return home;
  const pages = new Set<string>();
  for (const href of home.links) {
    if (!/contact|horaire|infos?-?pratique|acces/i.test(href)) continue;
    try { const u = new URL(href, main.url); if (hostOf(u.toString()) === hostOf(main.url)) pages.add(u.origin + u.pathname); } catch {}
  }
  const more = await Promise.all([...pages].filter((u) => u !== main.url).slice(0, 2).map((u) => getPage(u).then((r) => r && hoursFromHtml(r.html), () => null)));
  return more.find((m) => m?.schema || m?.text) || home;
}

// Nominatim demande au plus une requête par seconde
let queue: Promise<unknown> = Promise.resolve();
function nominatim(name: string, lat: number, lon: number) {
  const run = async () => {
    const d = 0.0014;
    const q = new URLSearchParams({ q: name, format: "jsonv2", extratags: "1", bounded: "1", limit: "5", viewbox: `${lon - d * 1.5},${lat + d},${lon + d * 1.5},${lat - d}` });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { "User-Agent": "Prospecteur/1.0" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`OpenStreetMap : réponse ${res.status}`);
    return (await res.json()) as { name: string; lat: string; lon: string; extratags?: Record<string, string> | null }[];
  };
  const r = queue.then(run);
  queue = r.catch(() => {}).then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return r;
}

async function fromOsm(p: Prospect): Promise<Week> {
  if (p.lat == null || p.lon == null) return null;
  const short = p.name.split(/\s[-–|/(]|[|(]/)[0].replace(/["«»]/g, " ").trim();
  for (const name of new Set([p.name, short].filter((n) => n.length > 1))) {
    for (const x of await nominatim(name, p.lat, p.lon)) {
      const raw = x.extratags?.opening_hours;
      if (!raw || !similarNames(x.name, p.name) || meters(p.lat, p.lon, Number(x.lat), Number(x.lon)) > 150) continue;
      const week = parseOsmHours(raw);
      if (week) return week;
    }
  }
  return null;
}

// Ordre de confiance : données structurées du site, OpenStreetMap, puis texte du site
export async function findHours(p: Prospect): Promise<{ hours: Hours | null; complete: boolean }> {
  let complete = true; // faux : une source n'a pas répondu, on réessaiera
  const [site, osm] = await Promise.all([
    p.website ? fromSite(p.website).catch(() => null) : null,
    fromOsm(p).catch(() => { complete = false; return null; }),
  ]);
  const hours: Hours | null = site?.schema ? { week: site.schema, source: "site" } : osm ? { week: osm, source: "osm" } : site?.text ? { week: site.text, source: "site" } : null;
  return { hours, complete };
}
