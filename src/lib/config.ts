// Réglages lus dans .env.local
export const config = {
  // Prénom utilisé dans « Quoi dire »
  caller: (process.env.CALLER_NAME || process.env.FROM_NAME || "Adel").split(" ")[0],
  // Contact transmis à OpenStreetMap, qui demande d'identifier les applications
  osmContact: process.env.OSM_CONTACT_EMAIL || "contact@example.com",
};
