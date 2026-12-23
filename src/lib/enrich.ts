import { promises as dns } from "dns";
import * as cheerio from "cheerio";
import { cleanEmail, cleanUrl, hostOf, isSocial, normalizePhone } from "./contact";

// Lit l'accueil et la page contact / mentions légales du site d'un commerce pour y trouver email et téléphone
const UA = "Mozilla/5.0 (compatible; Prospecteur/1.0)";
const FREEMAIL = /@(gmail|orange|wanadoo|hotmail|outlook|live|yahoo|free|sfr|laposte|icloud|bbox|numericable|msn|neuf|me|protonmail|proton)\./;
const MAX_BYTES = 2_000_000;

function allowed(url: string) {
  const h = hostOf(url);
  // noms de domaine publics uniquement : pas d'adresse IP ni de machine locale
  return /^https?:/.test(url) && /\.[a-z]{2,}$/.test(h) && !/\.(local|internal|localhost|test|lan)$/.test(h) && !isSocial(url);
}

export async function getPage(url: string) {
  for (let hop = 0; hop < 5; hop++) {
    if (!allowed(url)) return null;
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "manual", signal: AbortSignal.timeout(8000) });
    const to = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && to) { url = new URL(to, url).toString(); continue; }
    if (!res.ok || !/html/.test(res.headers.get("content-type") || "") || !res.body) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(c);
      if ((size += c.length) > MAX_BYTES) break;
    }
    return { url, html: Buffer.concat(chunks).toString("utf8") };
  }
  return null;
}

export function extractContacts(html: string, host: string) {
  const $ = cheerio.load(html);
  const emails = new Map<string, number>();
  const phones = new Set<string>();
  const addEmail = (raw: string | undefined, explicit: boolean) => {
    const e = cleanEmail(raw);
    if (!e) return;
    const domain = e.split("@")[1];
    const sameSite = domain === host || host.endsWith("." + domain) || domain.split(".")[0] === host.split(".").slice(-2)[0];
    // 3 : adresse au nom du site, 2 : messagerie courante, 1 : lien explicite ; le reste est souvent l'agence web
    const score = sameSite ? 3 : FREEMAIL.test(e) ? 2 : explicit ? 1 : 0;
    if (score) emails.set(e, Math.max(score, emails.get(e) || 0));
  };
  $('a[href^="mailto:"]').each((_, a) => {
    try { addEmail(decodeURIComponent($(a).attr("href")!.slice(7).split("?")[0]), true); } catch {}
  });
  $('a[href^="tel:"]').each((_, a) => {
    const p = normalizePhone($(a).attr("href")!.slice(4));
    if (p) phones.add(p);
  });
  $('script[type="application/ld+json"]').each((_, s) => {
    const t = $(s).text();
    for (const m of t.matchAll(/"email"\s*:\s*"([^"]+)"/g)) addEmail(m[1], true);
    for (const m of t.matchAll(/"telephone"\s*:\s*"([^"]+)"/g)) { const p = normalizePhone(m[1]); if (p) phones.add(p); }
  });
  const links = $("a[href]").map((_, a) => $(a).attr("href")!).get();
  $("script,style,noscript").remove();
  const text = $("body").text().slice(0, 400_000);
  for (const m of text.match(/[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,10}/gi) || []) addEmail(m, false);
  if (!phones.size) for (const m of text.match(/(?:\+33\s?|0)[1-79](?:[\s.-]?\d{2}){4}(?!\d)/g) || []) { const p = normalizePhone(m); if (p && phones.size < 2) phones.add(p); }
  return { emails, phones: [...phones], links };
}

const mx = new Map<string, Promise<boolean>>();
// L'adresse peut-elle recevoir du courrier ? (en cas de panne DNS on garde l'adresse)
export function canReceive(email: string) {
  const d = email.split("@")[1];
  if (!mx.has(d)) mx.set(d, dns.resolveMx(d).then((r) => r.some((x) => x.exchange), (e: NodeJS.ErrnoException) => !["ENOTFOUND", "ENODATA"].includes(e.code || "")));
  return mx.get(d)!;
}

export async function readWebsite(website: string): Promise<{ ok: boolean; email: string | null; phones: string[]; socials: string[] }> {
  const main = await getPage(website).catch(() => null) || (website.startsWith("https://") ? await getPage(website.replace("https://", "http://")).catch(() => null) : null);
  if (!main) return { ok: false, email: null, phones: [], socials: [] };
  const host = hostOf(main.url);
  const found = extractContacts(main.html, host);
  const socials = [...new Set(found.links.filter((l) => /(facebook|instagram)\.com\/[^/?]+/.test(l) && !/sharer|share\?|\/p\/|\/reel/.test(l)).map(cleanUrl).filter((u): u is string => !!u))].slice(0, 2);
  if (![...found.emails.values()].some((s) => s >= 2)) {
    const pages = new Set<string>();
    for (const href of found.links) {
      if (!/contact|mentions|legal/i.test(href)) continue;
      try { const u = new URL(href, main.url); if (hostOf(u.toString()) === host) pages.add(u.origin + u.pathname); } catch {}
    }
    if (!pages.size) pages.add(new URL("/contact", main.url).toString()).add(new URL("/mentions-legales", main.url).toString());
    for (const url of [...pages].slice(0, 3)) {
      const r = await getPage(url).catch(() => null);
      if (!r) continue;
      const more = extractContacts(r.html, host);
      more.emails.forEach((s, e) => found.emails.set(e, Math.max(s, found.emails.get(e) || 0)));
      if (!found.phones.length) found.phones = more.phones;
      if ([...found.emails.values()].some((s) => s >= 2)) break;
    }
  }
  for (const [email] of [...found.emails].sort((a, b) => b[1] - a[1])) {
    if (await canReceive(email)) return { ok: true, email, phones: found.phones, socials };
  }
  return { ok: true, email: null, phones: found.phones, socials };
}
