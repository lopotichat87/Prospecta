// Nettoyage des numéros, emails et liens. Sans dépendance serveur : utilisable aussi dans le navigateur.

// Numéro français au format +33XXXXXXXXX, ou null (étranger, incomplet, surtaxé)
export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
  if (d.startsWith("0033")) d = "+33" + d.slice(4);
  if (d.startsWith("+330")) d = "+33" + d.slice(4);
  if (/^33\d{9}$/.test(d)) d = "+" + d;
  if (/^0\d{9}$/.test(d)) d = "+33" + d.slice(1);
  return /^\+33[1-79]\d{8}$/.test(d) ? d : null;
}

export const isMobile = (p: string) => /^\+33[67]/.test(p);

export function formatPhone(p: string) {
  return p.startsWith("+33") ? ("0" + p.slice(3)).replace(/(\d{2})(?=\d)/g, "$1 ") : p;
}

const BAD_EMAIL = /(example\.|exemple|sentry|wixpress|\.(png|jpe?g|webp|gif|svg|css|js)$|domain(e)?\.|@email\.|votre|your|^nom@|^test@|no-?reply|@2x|mysite|monsite|@(ovh|ionos|1and1|gandi|o2switch|wix|wordpress|squarespace|shopify|hostinger|infomaniak|jimdo|cnil|mediateur)[a-z-]*\.)/i;

export function cleanEmail(raw?: string | null): string | null {
  const e = (raw || "").split(/[;,\s]/)[0].replace(/^mailto:/i, "").trim().toLowerCase().replace(/\.$/, "");
  if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) || e.length > 80 || BAD_EMAIL.test(e)) return null;
  return e;
}

// Réseaux sociaux, annuaires et plateformes : ce n'est pas le site du commerce
const SOCIAL_RE = /(^|\.)(facebook|instagram|tiktok|linktr|pagesjaunes|tripadvisor|google|goo|ubereats|uber|deliveroo|just-?eat|planity|treatwell|thefork|lafourchette|fb|twitter|x|youtube|linkedin|snapchat|whatsapp|booksy|yelp|foursquare)\.[a-z.]+$/i;

export function cleanUrl(raw?: string | null): string | null {
  let s = (raw || "").trim().split(/[;\s]/)[0];
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

export const isSocial = (url: string) => SOCIAL_RE.test(hostOf(url));

const STOP = new Set("le la les l de du des d et a au aux chez the restaurant bar cafe boulangerie patisserie salon coiffure institut boucherie charcuterie epicerie pizzeria sarl sas sasu eurl ets lille paris".split(" "));
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function nameTokens(name: string): Set<string> {
  const all = fold(name).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  const useful = all.filter((t) => !STOP.has(t) && t.length > 1);
  return new Set(useful.length ? useful : all);
}

export function similarNames(a: string, b: string): boolean {
  const A = nameTokens(a), B = nameTokens(b);
  if (!A.size || !B.size) return false;
  if ([...A].join("") === [...B].join("")) return true;
  const common = [...A].filter((t) => B.has(t)).length;
  return common / Math.min(A.size, B.size) >= 0.99 ? common / Math.max(A.size, B.size) >= 0.34 : (2 * common) / (A.size + B.size) >= 0.6;
}
