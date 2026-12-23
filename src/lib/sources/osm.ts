import { config } from "../config";
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "../categories";
import { cleanEmail, cleanUrl, isSocial, normalizePhone } from "../contact";
import type { Area, Found } from "./types";

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export async function searchOsm(area: Area, wanted: Set<CategoryKey>): Promise<Found[]> {
  const b = `(${area.bbox.s},${area.bbox.w},${area.bbox.n},${area.bbox.e})`;
  const query = `[out:json][timeout:25];(
    nwr["amenity"~"^(restaurant|fast_food|food_court|cafe|bar|pub|biergarten|car_wash|ice_cream)$"]["name"]${b};
    nwr["shop"~"^(bakery|pastry|chocolate|confectionery|coffee|tea|nails|hairdresser|barber|beauty|massage|florist|garden_centre|butcher|deli|cheese|seafood|convenience|wine|alcohol|greengrocer|farm|health_food|spices|ice_cream|bubble_tea|cosmetics|perfumery|hairdresser_supply|tattoo|piercing|pet|pet_grooming|clothes|boutique|fashion|lingerie|shoes|bag|leather|fashion_accessories|second_hand|charity|jewelry|watches|optician|books|newsagent|stationery|toys|games|video_games|craft|fabric|haberdashery|sewing|art|wool|gift|interior_decoration|houseware|candles|household_linen|sports|bicycle|outdoor|e-cigarette|dry_cleaning|laundry|shoe_repair|tailor|mobile_phone|mobile_phone_accessories|electronics_repair|car_repair|tyres|motorcycle|motorcycle_repair)$"]["name"]${b};
    nwr["leisure"~"^(spa|fitness_centre|dance|bowling_alley|escape_game|amusement_arcade|trampoline_park|miniature_golf)$"]["name"]${b};nwr["craft"~"^(caterer|shoemaker|tailor|dressmaker)$"]["name"]${b};
  );out center tags;`;

  // Serveur public souvent saturé : on réessaie en doublant l'attente, comme il le demande
  let data: { elements: El[] } | null = null;
  let last = "";
  const deadline = Date.now() + 18000;
  for (let wait = 2000; Date.now() < deadline; wait *= 2) {
    try {
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "User-Agent": `Prospecteur/1.0 (${config.osmContact})`, "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`réponse ${res.status}`);
      data = await res.json();
      break;
    } catch (e) {
      last = (e as Error).message;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  if (!data) throw new Error(`OpenStreetMap ne répond pas (${last})`);

  const out: Found[] = [];
  for (const el of data.elements) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!t.name || lat == null || lon == null || !area.contains(lat, lon)) continue;
    const category = CATEGORY_KEYS.find((k) => CATEGORIES[k].osm(t));
    if (!category || !wanted.has(category)) continue;
    const tag = (k: string) => t[`contact:${k}`] || t[k];
    const list = (...keys: string[]) => keys.flatMap((k) => (tag(k) || "").split(";"));
    const social = (k: string) => (tag(k) ? cleanUrl(/[/.]/.test(tag(k)) ? tag(k) : `https://www.${k}.com/${tag(k).replace(/^@/, "")}`) : null);
    const site = cleanUrl(tag("website") || t.url);
    const street = [tag("housenumber") || t["addr:housenumber"], tag("street") || t["addr:street"]].filter(Boolean).join(" ");
    const siret = (t["ref:FR:SIRET"] || "").replace(/\D/g, "");
    out.push({
      ref: `osm_${el.type}_${el.id}`, source: "osm", name: t.name.trim(), category,
      address: street || null, postcode: tag("postcode") || t["addr:postcode"] || null, city: tag("city") || t["addr:city"] || null,
      phones: [...new Set(list("phone", "mobile").map(normalizePhone).filter((p): p is string => !!p))],
      emails: [...new Set(list("email").map(cleanEmail).filter((m): m is string => !!m))],
      website: site && !isSocial(site) ? site : null,
      socials: [...new Set([site && isSocial(site) ? site : null, social("facebook"), social("instagram")].filter((u): u is string => !!u))],
      lat, lon, siret: siret.length === 14 ? siret : null, chain: !!(t.brand || t["brand:wikidata"]),
    });
  }
  return out;
}
