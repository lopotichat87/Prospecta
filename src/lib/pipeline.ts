// Suivi commercial : utilisable côté serveur et navigateur
import type { StoredHours } from "./hours";

export const STATUSES = {
  new: { label: "À contacter", tone: "ink" },
  contacted: { label: "Contacté", tone: "blue" },
  no_answer: { label: "Pas de réponse", tone: "blue" },
  callback: { label: "À rappeler", tone: "amber" },
  interested: { label: "Intéressé", tone: "green" },
  demo: { label: "Démo prévue", tone: "green" },
  won: { label: "Client", tone: "green" },
  lost: { label: "Pas intéressé", tone: "grey" },
} as const;
export type Status = keyof typeof STATUSES;

// Boutons de suivi d'une fiche ; `date` : demande quand
export const OUTCOMES: { key: Exclude<Status, "new" | "won">; date?: string }[] = [
  { key: "contacted" }, { key: "no_answer" }, { key: "callback", date: "Quand rappeler ?" },
  { key: "interested" }, { key: "demo", date: "Quand a lieu la démo ?" }, { key: "lost" },
];

// Onglets de la fenêtre Suivi
export const STAGES: { key: string; label: string; statuses: Status[]; empty: string }[] = [
  { key: "all", label: "Tous", statuses: ["contacted", "no_answer", "callback", "interested", "demo", "won", "lost"], empty: "Ton suivi est vide. Dans Recherche, ouvre un commerce et note où tu en es : il arrivera ici." },
  { key: "callback", label: "À rappeler", statuses: ["callback"], empty: "Aucun rappel prévu." },
  { key: "contacted", label: "Contactés", statuses: ["contacted", "no_answer"], empty: "Aucun commerce contacté en attente de réponse." },
  { key: "interested", label: "Intéressés", statuses: ["interested", "demo"], empty: "Aucun commerce intéressé pour l'instant." },
  { key: "won", label: "Clients", statuses: ["won"], empty: "Tes clients Klubbi apparaîtront ici." },
  { key: "lost", label: "Pas intéressés", statuses: ["lost"], empty: "Aucun refus." },
];

export type Activity = { at: string; text: string };

export type Prospect = {
  id: string;
  refs: string[];
  sources: string[];
  name: string;
  category: string;
  city: string | null;
  postcode: string | null;
  address: string | null;
  phones: string[];
  email: string | null;
  website: string | null;
  socials: string[];
  lat: number | null;
  lon: number | null;
  siret: string | null;
  manager: string | null;
  opposed: boolean; // s'oppose à la prospection commerciale, d'après le registre
  status: Status;
  notes: string;
  contacts: number; // nombre de prises de contact
  next_action_at: string | null;
  last_contacted_at: string | null;
  activities: Activity[];
  hours?: StoredHours | null;
  hours_at?: string | null; // horaires cherchés
  enriched_at: string | null; // site web lu
  created_at: string;
  updated_at: string;
};
