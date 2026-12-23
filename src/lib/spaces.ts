// Espaces de prospection : chacun a son code, son suivi et sa dernière recherche. Utilisable côté navigateur.
export const SPACES = ["anisjjb", "rxnprime", "adel"] as const;
export type Space = (typeof SPACES)[number];
export const OWNER: Space = "adel"; // garde le suivi noté avant la création des espaces
export const SPACE_COOKIE = "espace";

export const asSpace = (raw?: string | null): Space | null => SPACES.find((s) => s === (raw || "").trim().toLowerCase()) || null;
