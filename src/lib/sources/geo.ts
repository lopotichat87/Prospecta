import type { Area } from "./types";

// Distance en mètres (suffisant à l'échelle d'une ville)
export function meters(aLat: number, aLon: number, bLat: number, bLon: number) {
  const x = (bLon - aLon) * Math.cos(((aLat + bLat) / 2) * (Math.PI / 180));
  return Math.hypot(x, bLat - aLat) * 111320;
}

type Ring = [number, number][];
function inRing(lat: number, lon: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Commune (API Découpage administratif) -> zone de recherche
export async function getArea(code: string, radiusKm: number): Promise<Area> {
  if (!/^[0-9AB]{5}$/.test(code)) throw new Error("Choisis une ville dans la liste proposée.");
  const res = await fetch(`https://geo.api.gouv.fr/communes/${code}?fields=nom,code,centre,contour`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error("Ville introuvable. Choisis-la dans la liste proposée.");
  const c = (await res.json()) as {
    nom: string;
    centre: { coordinates: [number, number] };
    contour: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
  };
  const [lon, lat] = c.centre.coordinates;
  if (radiusKm > 0) {
    const dLat = radiusKm / 111.32, dLon = dLat / Math.cos((lat * Math.PI) / 180);
    return {
      code, name: c.nom, lat, lon, radiusKm,
      bbox: { s: lat - dLat, n: lat + dLat, w: lon - dLon, e: lon + dLon },
      contains: (la, lo) => meters(lat, lon, la, lo) <= radiusKm * 1000,
    };
  }
  const polys: Ring[][] = c.contour.type === "Polygon" ? [c.contour.coordinates] : c.contour.coordinates;
  const pts = polys.flatMap((p) => p[0]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return {
    code, name: c.nom, lat, lon, radiusKm,
    bbox: { s: Math.min(...ys), n: Math.max(...ys), w: Math.min(...xs), e: Math.max(...xs) },
    contains: (la, lo) => polys.some(([outer, ...holes]) => inRing(la, lo, outer) && !holes.some((h) => inRing(la, lo, h))),
  };
}
