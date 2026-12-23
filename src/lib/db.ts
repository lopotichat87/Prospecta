import { cachedAll, putDocs, store } from "./store";
import type { Activity, Prospect } from "./pipeline";
import { OWNER, type Space } from "./spaces";

export type { Prospect } from "./pipeline";

export const nowIso = () => new Date().toISOString();

export const allProspects = () => cachedAll<Prospect>("prospects");

// Relit la fiche avant de la modifier, pour ne jamais écraser un suivi plus récent
export async function patchProspect(id: string, fn: (p: Prospect) => Partial<Prospect>): Promise<Prospect> {
  const cur = (await store().get("prospects", id)) as unknown as Prospect | null;
  if (!cur) throw new Error("Ce commerce n'existe plus.");
  const patch = { ...fn(cur), id, updated_at: nowIso() };
  await putDocs<Prospect>("prospects", [patch]);
  return { ...cur, ...patch };
}

// Le suivi appartient à un espace ; le reste de la fiche (coordonnées, horaires) est commun
const NEW_FOLLOW = { status: "new" as Prospect["status"], notes: "", contacts: 0, next_action_at: null as string | null, last_contacted_at: null as string | null, activities: [] as Activity[] };
type Follow = typeof NEW_FOLLOW;
const FOLLOW_KEYS = Object.keys(NEW_FOLLOW) as (keyof Follow)[];
const followId = (space: Space, id: string) => `${space}__${id}`;
const pick = (o: Partial<Follow>, base: Follow) => Object.fromEntries(FOLLOW_KEYS.map((k) => [k, o[k] ?? base[k]])) as Follow;
// Sans suivi enregistré : celui d'avant les espaces pour le propriétaire, vide pour les autres
const view = (space: Space, p: Prospect, f?: Partial<Follow> | null): Prospect => ({ ...p, ...pick(f || (space === OWNER ? p : {}), NEW_FOLLOW) });

export async function prospectsOf(space: Space): Promise<Prospect[]> {
  const [all, follows] = await Promise.all([allProspects(), cachedAll<Follow & { id: string }>("suivis")]);
  const mine = new Map(follows.filter((f) => f.id.startsWith(`${space}__`)).map((f) => [f.id, f]));
  return all.map((p) => view(space, p, mine.get(followId(space, p.id))));
}

// Modifie une fiche vue depuis un espace : le suivi y reste, les coordonnées sont partagées
export async function patchFor(space: Space, id: string, fn: (p: Prospect) => Partial<Prospect>): Promise<Prospect> {
  const [p, f] = await Promise.all([store().get("prospects", id), store().get("suivis", followId(space, id))]);
  if (!p) throw new Error("Ce commerce n'existe plus.");
  const cur = view(space, p as unknown as Prospect, f as Partial<Follow> | null);
  const patch = fn(cur);
  const shared = Object.fromEntries(Object.entries(patch).filter(([k]) => !(FOLLOW_KEYS as string[]).includes(k))) as Partial<Prospect>;
  const next = { ...cur, ...patch, updated_at: nowIso() };
  if (Object.keys(shared).length) await putDocs<Prospect>("prospects", [{ ...shared, id, updated_at: next.updated_at }]);
  if (Object.keys(patch).length > Object.keys(shared).length) await putDocs<Follow & { id: string }>("suivis", [{ ...pick(next, NEW_FOLLOW), id: followId(space, id) }]);
  return next;
}

export const withActivity = (p: Prospect, text: string): Activity[] => [...(p.activities || []), { at: nowIso(), text }].slice(-100);

export async function emailTaken(email: string, exceptId?: string) {
  return (await allProspects()).some((p) => p.id !== exceptId && p.email === email.toLowerCase());
}
