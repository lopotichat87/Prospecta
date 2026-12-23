// Dernière recherche, enregistrée avec les données : la fenêtre Recherche n'affiche que ses commerces.
// Serveur uniquement.
import { CATEGORY_DISPLAY } from "./categories";
import { prospectsOf, type Prospect } from "./db";
import type { ImportReport } from "./importer";
import { OWNER, type Space } from "./spaces";
import { store } from "./store";

const CHUNK = 5000; // un document Firestore est limité à 1 Mo
type Head = ImportReport & { id: string; chunks: number };

// Une dernière recherche par espace
const headId = (space: Space) => (space === OWNER ? "derniere" : `${space}-derniere`);

export async function saveLastSearch(space: Space, report: ImportReport, ids: string[]) {
  const parts: { id: string; ids: string }[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) parts.push({ id: `${headId(space)}-${parts.length}`, ids: ids.slice(i, i + CHUNK).join("\n") });
  await store().put("recherches", [...parts, { ...report, id: headId(space), chunks: parts.length }]);
}

export async function lastSearch(space: Space): Promise<{ search: ImportReport; prospects: Prospect[] } | null> {
  const all = await prospectsOf(space);
  const head = (await store().get("recherches", headId(space))) as unknown as Head | null;
  if (head) {
    const parts = await Promise.all(Array.from({ length: head.chunks }, (_, i) => store().get("recherches", `${headId(space)}-${i}`)));
    const ids = new Set(parts.flatMap((p) => String(p?.ids || "").split("\n")));
    return { search: head, prospects: all.filter((p) => ids.has(p.id)) };
  }
  if (!all.length || space !== OWNER) return null;
  // Recherche faite avant cet enregistrement : on la retrouve d'après les derniers commerces ajoutés
  const at = all.reduce((m, p) => (p.created_at > m ? p.created_at : m), "");
  const batch = all.filter((p) => p.created_at === at);
  const cities = new Map<string, number>();
  for (const p of batch) if (p.city) cities.set(p.city, (cities.get(p.city) || 0) + 1);
  const cats = new Set(batch.map((p) => p.category));
  const prospects = all.filter((p) => cats.has(p.category) && !!p.city && cities.has(p.city));
  const search: ImportReport = {
      city: [...cities].sort((a, b) => b[1] - a[1])[0]?.[0] || "", code: "", radius: 0, categories: CATEGORY_DISPLAY.filter((k) => cats.has(k)),
      total: prospects.length, restored: true, found: 0, added: 0, updated: 0, withPhone: 0, withEmail: 0, toRead: 0, skippedChains: 0, skippedNoContact: 0, closed: 0, warnings: [],
  };
  // Enregistrée tout de suite : la recherche d'un autre espace ne doit pas la remplacer
  await saveLastSearch(space, search, prospects.map((p) => p.id));
  return { search, prospects };
}
