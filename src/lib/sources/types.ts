import type { CategoryKey } from "../categories";

export type SourceName = "overture" | "osm";

export type Found = {
  ref: string; // "osm_node_123" ou "ov_<id>"
  source: SourceName;
  name: string;
  category: CategoryKey;
  address: string | null;
  postcode: string | null;
  city: string | null;
  phones: string[];
  emails: string[];
  website: string | null;
  socials: string[];
  lat: number;
  lon: number;
  siret: string | null;
  chain: boolean;
};

export type Area = {
  code: string;
  name: string;
  lat: number;
  lon: number;
  radiusKm: number; // 0 = limites de la commune
  bbox: { s: number; w: number; n: number; e: number };
  contains: (lat: number, lon: number) => boolean;
};
