// Horaires d'ouverture : lecture des différents formats et calcul « ouvert ou fermé ». Utilisable côté navigateur.

export type Range = [number, number]; // minutes depuis minuit ; la fin dépasse 1440 si on ferme après minuit
export type Hours = {
  week: (Range[] | null)[]; // lundi à dimanche ; [] : fermé, null : non indiqué
  source: "site" | "osm";
};

export const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const DAY_MIN = 1440;

const minutes = (h: string, m?: string) => {
  const t = Number(h) * 60 + Number(m || 0);
  return Number(h) <= 24 && Number(m || 0) < 60 && t <= DAY_MIN ? t : null;
};
const range = (a: number | null, b: number | null): Range | null => (a == null || b == null || a === b && a !== 0 ? null : [a, b <= a ? b + DAY_MIN : b]);
// Trie et réunit les plages qui se chevauchent
const tidy = (r: Range[]) => [...r].sort((a, b) => a[0] - b[0]).reduce<Range[]>((out, x) => {
  const last = out[out.length - 1];
  if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]); else out.push([...x]);
  return out;
}, []);
const known = (week: Hours["week"]) => (week.some((d) => d?.length) ? week : null);

// De lundi à samedi, ou de samedi à mardi en passant par dimanche
const span = (a: number, b: number) => Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => (a + i) % 7);

// Format OpenStreetMap : « Tu-Sa 12:00-14:00,19:00-23:00; Su off ». null si une partie n'est pas comprise.
export function parseOsmHours(raw: string): Hours["week"] | null {
  const K = ["mo", "tu", "we", "th", "fr", "sa", "su"];
  const s = raw.toLowerCase().replace(/"[^"]*"/g, "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
  if (s === "24/7") return DAYS.map(() => [[0, DAY_MIN]]);
  const week: Range[][] = DAYS.map(() => []);
  for (const rule of s.split(";").map((x) => x.trim()).filter(Boolean)) {
    // Après une virgule, un jour commence une règle qui s'ajoute : « Mo-We 09:00-18:00, Th 10:00-19:00 »
    const parts = rule.split(/(?<=\d|off|closed)\s*,\s*(?=(?:mo|tu|we|th|fr|sa|su|ph|sh)\b)/);
    for (const [i, part] of parts.entries()) {
      const m = part.match(/^((?:(?:mo|tu|we|th|fr|sa|su|ph|sh)(?:\s*[-,]\s*)?)+)?[\s:]*(off|closed|(?:\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(?:\s*,\s*)?)+)$/);
      if (!m) return null;
      const days = new Set<number>();
      let special = false;
      for (const d of (m[1] || "mo-su").split(",").map((x) => x.trim()).filter(Boolean)) {
        if (/^(ph|sh)$/.test(d)) { special = true; continue; } // jours fériés et vacances : traités à part
        const [a, b = a] = d.split("-").map((x) => K.indexOf(x.trim()));
        if (a < 0 || b < 0) return null;
        span(a, b).forEach((x) => days.add(x));
      }
      if (!days.size && special) continue;
      const ranges: Range[] = [];
      if (!/off|closed/.test(m[2])) for (const t of m[2].matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)) {
        const r = range(minutes(t[1], t[2]), minutes(Number(t[3]) > 24 ? String(Number(t[3]) - 24) : t[3], t[4]));
        if (!r) return null;
        ranges.push(r);
      }
      days.forEach((d) => { week[d] = tidy(i ? [...week[d], ...ranges] : ranges); });
    }
  }
  return known(week);
}

// Données structurées d'un site (schema.org). null si le site décrit plusieurs adresses.
export function parseSchemaHours(blocks: string[]): Hours["week"] | null {
  const EN = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const found = new Map<string, Hours["week"]>();
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const visit = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(visit);
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    let week: Hours["week"] | null = null;
    if (o.openingHoursSpecification) {
      week = DAYS.map(() => null);
      for (const s of list(o.openingHoursSpecification) as Record<string, unknown>[]) {
        if (!s || typeof s !== "object" || s.validFrom || s.validThrough) continue; // horaires exceptionnels
        const [a, b] = [s.opens, s.closes].map((t) => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? minutes(m[1], m[2]) : null; });
        for (const d of list(s.dayOfWeek)) {
          const i = EN.indexOf(String((d as { name?: string })?.name || d).toLowerCase().split("/").pop()!);
          if (i < 0) continue;
          const r = range(a, b);
          week[i] = tidy([...(week[i] || []), ...(r && !(a === 0 && b === 0) ? [r] : [])]);
        }
      }
    } else if (o.openingHours) week = parseOsmHours(list(o.openingHours).join("; "));
    if (week && known(week)) found.set(JSON.stringify(week), week);
    Object.values(o).forEach(visit);
  };
  for (const b of blocks) try { visit(JSON.parse(b)); } catch {}
  return found.size === 1 ? [...found.values()][0] : null;
}

// Texte d'une page : « Mardi au samedi de 12h à 14h30 et 19h à 23h ». null dès que deux passages se contredisent.
export function parseTextHours(text: string): Hours["week"] | null {
  const s = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[–—]/g, "-").replace(/\s+/g, " ");
  const D = "(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?";
  const T = "\\d{1,2} ?(?:h|:) ?(?:[0-5]\\d(?!\\d))?";
  const R = `(?:de )?${T} ?(?:-|a|jusqu'a) ?${T}`;
  const re = new RegExp(`(tous les jours|7 ?j ?(?:/|sur) ?7|${D}(?: ?(?:-|au|a|,|et|&) ?${D})*)(?: midi| matin)?[ :,|.-]{0,4}(ferme|${R}(?: ?(?:et|,|/|&|-|\\||puis)? ?${R})*)`, "g");
  const week: Hours["week"] = DAYS.map(() => null);
  for (const m of s.matchAll(re)) {
    // « Lundi Samedi 10h-19h », « Lundi/Jeudi » : on ne sait pas si c'est une liste ou une période
    if (new RegExp(`${D} ?/? ?$`).test(s.slice(Math.max(0, m.index - 14), m.index))) return null;
    const days = new Set<number>();
    if (/^(tous|7)/.test(m[1])) DAYS.forEach((_, i) => days.add(i));
    else {
      const names = [...m[1].matchAll(new RegExp(D, "g"))];
      names.forEach((n, i) => {
        const d = DAYS.indexOf(n[0].replace(/s$/, ""));
        const before = i ? m[1].slice(names[i - 1].index + names[i - 1][0].length, n.index).trim() : "";
        if (["-", "au", "a"].includes(before)) span(DAYS.indexOf(names[i - 1][0].replace(/s$/, "")), d).forEach((x) => days.add(x));
        else days.add(d);
      });
    }
    const ranges: Range[] = [];
    if (m[2] !== "ferme") for (const t of m[2].matchAll(/(\d{1,2}) ?(?:h|:) ?(\d{2})? ?(?:-|a|jusqu'a) ?(\d{1,2}) ?(?:h|:) ?(\d{2})?/g)) {
      const r = range(minutes(t[1], t[2]), minutes(t[3], t[4]));
      if (!r) return null;
      ranges.push(r);
    }
    const next = tidy(ranges);
    for (const d of days) {
      if (week[d] && JSON.stringify(week[d]) !== JSON.stringify(next)) return null;
      week[d] = next;
    }
  }
  return known(week);
}

const two = (n: number) => String(n).padStart(2, "0");
export const clock = (m: number) => `${two(Math.floor((m % DAY_MIN) / 60))}:${two(m % 60)}`;
export const dayText = (r: Range[] | null) => (r == null ? "Non indiqué" : !r.length ? "Fermé" : r.map(([a, b]) => (b - a >= DAY_MIN ? "24 h/24" : `${clock(a)} à ${clock(b)}`)).join(", "));

const zone = (postcode?: string | null) => ({ "971": "America/Guadeloupe", "972": "America/Martinique", "973": "America/Cayenne", "974": "Indian/Reunion", "976": "Indian/Mayotte" })[(postcode || "").slice(0, 3)] || "Europe/Paris";

function localNow(now: Date, postcode?: string | null) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone(postcode), year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, Number(x.value)]));
  const date = new Date(Date.UTC(p.year, p.month - 1, p.day));
  return { date, day: (date.getUTCDay() + 6) % 7, min: p.hour * 60 + p.minute };
}

function isHoliday(d: Date) {
  const y = d.getUTCFullYear(), md = `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  if (["1-1", "5-1", "5-8", "7-14", "8-15", "11-1", "11-11", "12-25"].includes(md)) return true;
  // Pâques (calcul grégorien), puis lundi de Pâques, Ascension et lundi de Pentecôte
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114, easter = Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  return [1, 39, 50].includes(Math.round((+d - easter) / 86400000));
}

// Rangé en texte dans la fiche : Firestore refuse les listes de listes
export type StoredHours = { week: string; source: Hours["source"] };
export const packHours = (h: Hours): StoredHours => ({ ...h, week: JSON.stringify(h.week) });
export function unpackHours(h?: StoredHours | null): Hours | null {
  try { return h ? { ...h, week: JSON.parse(h.week) } : null; } catch { return null; }
}

export type OpenState = { open: boolean | null; text: string; today: number };

// open : null quand on ne peut pas savoir (jour férié, jour non indiqué)
export function openState(h: Pick<Hours, "week">, now: Date, postcode?: string | null): OpenState {
  const { date, day, min } = localNow(now, postcode);
  const at = (i: number) => h.week[(day + i + 7) % 7];
  if (isHoliday(date)) return { open: null, text: "Jour férié, horaires à vérifier", today: day };
  if (h.week.every((d) => d?.some(([a, b]) => a === 0 && b >= DAY_MIN))) return { open: true, text: "Ouvert 24 h/24", today: day };
  const cur = (at(-1) || []).find(([, b]) => min < b - DAY_MIN) || (at(0) || []).find(([a, b]) => min >= a && min < b);
  if (cur) return { open: true, text: `Ouvert, ferme à ${clock(cur[1])}`, today: day };
  if (!at(0)) return { open: null, text: "Horaires du jour non indiqués", today: day };
  for (let i = 0; i <= 7; i++) {
    const d = at(i);
    if (!d) break;
    const next = d.find(([a]) => i > 0 || a > min);
    if (next) return { open: false, text: `Fermé, ouvre ${i === 0 ? "" : i === 1 ? "demain " : `${DAYS[(day + i) % 7]} `}à ${clock(next[0])}`, today: day };
  }
  return { open: false, text: "Fermé", today: day };
}
