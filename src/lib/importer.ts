import { CATEGORY_DISPLAY, CATEGORY_KEYS, type CategoryKey } from "./categories";
import { allProspects, nowIso, type Prospect } from "./db";
import { saveLastSearch } from "./last-search";
import type { Space } from "./spaces";
import { putDocs } from "./store";
import { similarNames } from "./contact";
import { getArea, meters } from "./sources/geo";
import { searchOverture } from "./sources/overture";
import { searchOsm } from "./sources/osm";
import { searchSirene } from "./sources/sirene";
import { applyRegistry, mergeFound } from "./sources/merge";

const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])];

export type ImportReport = {
  city: string; code: string; radius: number; categories: CategoryKey[];
  total: number; // commerces de cette recherche, nouveaux ou déjà connus
  restored?: boolean; // retrouvée après coup, sans bilan
  found: number; added: number; updated: number; withPhone: number; withEmail: number; toRead: number;
  skippedChains: number; skippedNoContact: number; closed: number; warnings: string[];
};

export async function runImport(space: Space, code: string, radiusKm: number, categories: string[], keepChains: boolean): Promise<ImportReport> {
  const wanted = new Set(categories.filter((c): c is CategoryKey => (CATEGORY_KEYS as string[]).includes(c)));
  if (!wanted.size) throw new Error("Choisis au moins un métier.");
  const area = await getArea(code, Math.min(Math.max(radiusKm || 0, 0), 15));

  const [osm, ov, reg] = await Promise.allSettled([searchOsm(area, wanted), searchOverture(area, wanted), searchSirene(area, wanted)]);
  const warnings: string[] = [];
  if (ov.status === "rejected") { console.error(ov.reason); warnings.push("Overture Maps n'a pas répondu : relance la recherche plus tard pour compléter."); }
  if (osm.status === "rejected") warnings.push("OpenStreetMap est saturé : relance la recherche plus tard pour compléter les fiches.");
  if (reg.status === "rejected") warnings.push("L'annuaire des entreprises n'a pas répondu : gérants et oppositions à la prospection non vérifiés.");
  else if (reg.value.partial) warnings.push("Zone très dense : l'annuaire des entreprises n'a été lu qu'en partie. Réduis la zone ou le nombre de métiers pour tout vérifier.");
  if (ov.status === "rejected" && osm.status === "rejected") throw new Error("Les bases de commerces ne répondent pas. Réessaie dans une minute.");

  const merged = mergeFound([osm.status === "fulfilled" ? osm.value : [], ov.status === "fulfilled" ? ov.value : []]);
  const { kept, closed } = applyRegistry(merged, reg.status === "fulfilled" ? reg.value.rows : []);

  const existing = await allProspects();
  const byRef = new Map<string, Prospect>(), byPhone = new Map<string, Prospect[]>();
  for (const p of existing) {
    p.refs.forEach((r) => byRef.set(r, p));
    p.phones.forEach((n) => byPhone.set(n, [...(byPhone.get(n) || []), p]));
  }
  const usedEmails = new Set(existing.map((p) => p.email).filter(Boolean) as string[]);
  const now = nowIso();
  const ids = new Set<string>();
  const report: ImportReport = { city: area.name, code, radius: radiusKm, categories: CATEGORY_DISPLAY.filter((k) => wanted.has(k)), total: 0, found: kept.length, added: 0, updated: 0, withPhone: 0, withEmail: 0, toRead: 0, skippedChains: 0, skippedNoContact: 0, closed, warnings };
  const writes = new Map<string, Partial<Prospect> & { id: string }>();

  for (const m of kept) {
    const free = () => m.emails.find((e) => !usedEmails.has(e)) || null;
    const known = m.refs.map((r) => byRef.get(r)).find(Boolean)
      || m.phones.flatMap((n) => byPhone.get(n) || []).find((p) => similarNames(p.name, m.name) && (p.lat == null || p.lon == null || meters(p.lat, p.lon, m.lat, m.lon) < 2000));
    if (known) {
      if (wanted.has(known.category as CategoryKey)) ids.add(known.id); // déjà enregistré sous un autre métier : hors de cette recherche
      // Déjà dans la liste : on complète les trous, sans toucher au suivi
      const patch: Partial<Prospect> = {};
      const phones = union(known.phones, m.phones), refs = union(known.refs, m.refs);
      if (phones.length > known.phones.length) patch.phones = phones;
      if (refs.length > known.refs.length) { patch.refs = refs; patch.sources = union(known.sources, m.sources); }
      if (!known.email && free()) patch.email = free();
      if (!known.website && m.website) { patch.website = m.website; patch.enriched_at = null; }
      if (!known.manager && m.manager) patch.manager = m.manager;
      if (!known.siret && m.siret) patch.siret = m.siret;
      if (!known.opposed && m.opposed) patch.opposed = true;
      if (Object.keys(patch).length) {
        if (patch.email) usedEmails.add(patch.email);
        writes.set(known.id, { ...writes.get(known.id), ...patch, id: known.id, updated_at: now });
        report.updated++;
      }
      continue;
    }
    if (m.chain && !keepChains) { report.skippedChains++; continue; }
    if (!m.phones.length && !m.emails.length && !m.website) { report.skippedNoContact++; continue; }
    const email = free();
    if (email) usedEmails.add(email);
    const p: Prospect = {
      id: m.refs[0], refs: m.refs, sources: m.sources, name: m.name, category: m.category,
      city: m.city || area.name, postcode: m.postcode, address: m.address, phones: m.phones, email, website: m.website, socials: m.socials,
      lat: m.lat, lon: m.lon, siret: m.siret, manager: m.manager, opposed: m.opposed,
      status: "new", notes: "", contacts: 0, next_action_at: null, last_contacted_at: null,
      activities: [], enriched_at: null, created_at: now, updated_at: now,
    };
    writes.set(p.id, p);
    ids.add(p.id);
    report.added++;
    if (p.phones.length) report.withPhone++;
    if (p.email) report.withEmail++;
    if (p.website && (!p.email || !p.phones.length)) report.toRead++;
  }
  await putDocs<Prospect>("prospects", [...writes.values()]);
  report.total = ids.size;
  await saveLastSearch(space, report, [...ids]);
  return report;
}
