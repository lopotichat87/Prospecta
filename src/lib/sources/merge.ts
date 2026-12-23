import { hostOf, similarNames } from "../contact";
import { meters } from "./geo";
import type { Found } from "./types";
import type { Registry } from "./sirene";

export type Merged = Omit<Found, "ref" | "source"> & { refs: string[]; sources: Found["source"][]; manager: string | null; opposed: boolean };

const CELL = 0.002; // ~200 m
const key = (lat: number, lon: number) => `${Math.floor(lat / CELL)}:${Math.floor(lon / CELL)}`;

class Grid<T extends { lat: number | null; lon: number | null }> {
  private m = new Map<string, T[]>();
  add(x: T) {
    if (x.lat == null || x.lon == null) return;
    const k = key(x.lat, x.lon);
    const l = this.m.get(k);
    if (l) l.push(x); else this.m.set(k, [x]);
  }
  near(lat: number, lon: number, max: number): T[] {
    const out: T[] = [];
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1])
      for (const x of this.m.get(key(lat + dy * CELL, lon + dx * CELL)) || [])
        if (meters(lat, lon, x.lat!, x.lon!) <= max) out.push(x);
    return out;
  }
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

export function samePlace(a: { name: string; phones: string[]; website: string | null }, b: typeof a) {
  if (similarNames(a.name, b.name)) return true;
  if (a.phones.some((p) => b.phones.includes(p))) return true;
  return !!a.website && !!b.website && hostOf(a.website) === hostOf(b.website);
}

// Réunit les fiches d'un même commerce venues de plusieurs sources
export function mergeFound(lists: Found[][]): Merged[] {
  const grid = new Grid<Merged>();
  const byPhone = new Map<string, Merged[]>();
  const index = (m: Merged) => m.phones.forEach((p) => {
    const l = byPhone.get(p) || [];
    if (!l.includes(m)) byPhone.set(p, [...l, m]);
  });
  const out: Merged[] = [];
  for (const f of lists.flat()) {
    const hit =
      grid.near(f.lat, f.lon, 120).find((m) => samePlace(m, f)) ||
      // même numéro et même nom : même commerce, mal placé sur une des cartes
      f.phones.flatMap((p) => byPhone.get(p) || []).find((m) => similarNames(m.name, f.name));
    if (hit) {
      hit.refs.push(f.ref);
      if (!hit.sources.includes(f.source)) hit.sources.push(f.source);
      hit.phones = union(hit.phones, f.phones);
      hit.emails = union(hit.emails, f.emails);
      hit.socials = union(hit.socials, f.socials);
      hit.website ||= f.website;
      hit.address ||= f.address;
      hit.postcode ||= f.postcode;
      hit.city ||= f.city;
      hit.siret ||= f.siret;
      hit.chain ||= f.chain;
      index(hit);
      continue;
    }
    const { ref, source, ...rest } = f;
    const m: Merged = { ...rest, refs: [ref], sources: [source], manager: null, opposed: false };
    out.push(m);
    grid.add(m);
    index(m);
  }
  return out;
}

// Ajoute gérant / opposition, et retire les établissements déclarés fermés
export function applyRegistry(list: Merged[], registry: Registry[]): { kept: Merged[]; closed: number } {
  const bySiret = new Map(registry.map((r) => [r.siret, r]));
  const grid = new Grid<Registry>();
  registry.filter((r) => r.open).forEach((r) => grid.add(r));
  let closed = 0;
  const kept = list.filter((m) => {
    const exact = m.siret ? bySiret.get(m.siret) : undefined;
    const near = grid.near(m.lat, m.lon, 100).find((r) => r.names.some((n) => similarNames(n, m.name)));
    const r = exact?.open ? exact : near;
    if (!r && exact && !exact.open) {
      // Un SIRET fermé peut être resté sur la carte après une reprise : on n'écarte que si une seule source le connaît
      if (m.sources.length === 1) { closed++; return false; }
    }
    if (r) {
      m.siret = r.siret;
      m.manager = r.manager;
      m.opposed = r.opposed;
    }
    return true;
  });
  return { kept, closed };
}
