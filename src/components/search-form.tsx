"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Beef, Beer, Bike, BookOpen, Cloud, Dog, Dumbbell, Footprints, Gem, Gift, Glasses, Hammer, IceCreamCone, PawPrint, PenTool, Puzzle, Recycle, Shirt, Smartphone, SprayCan, Ticket, WashingMachine, Wrench, CarFront, Check, Coffee, Croissant, Flower2, Hand, LocateFixed, Pizza, Sandwich, Scissors, Sparkles, Truck, Utensils, Wine, type LucideIcon } from "lucide-react";
import { api, useShell } from "@/components/shell";
import { CATEGORIES, CATEGORY_DISPLAY, CATEGORY_GROUPS, type CategoryKey } from "@/lib/categories";
import type { Zone } from "./map";
import type { ImportReport } from "@/lib/importer";

const ICONS: Record<CategoryKey, LucideIcon> = {
  restaurant: Utensils, fast_food: Sandwich, bar: Beer, bakery: Croissant, cafe: Coffee, hair: Scissors, beauty: Sparkles,
  pizzeria: Pizza, food_truck: Truck, grocery: Wine, butcher: Beef, florist: Flower2, nails: Hand, car_wash: CarFront,
  dessert: IceCreamCone, cosmetics: SprayCan, tattoo: PenTool, fitness: Dumbbell, pet_groomer: Dog, pet_store: PawPrint, clothing: Shirt, shoes: Footprints, thrift: Recycle, jewelry: Gem, optician: Glasses, books: BookOpen, toys: Puzzle, gifts: Gift, sports: Bike, vape: Cloud, laundry: WashingMachine, repair_shop: Hammer, phone: Smartphone, garage: Wrench, leisure: Ticket,
};
export type City = { nom: string; code: string; codeDepartement: string };
const GEO = "https://geo.api.gouv.fr/communes";
const n = (x: number) => x.toLocaleString("fr-FR");
const s = (x: number, one: string, many: string) => `${n(x)} ${x > 1 ? many : one}`;

// Formulaire de recherche. Une fois des commerces trouvés, il se replie pour laisser la place aux résultats.
export function SearchForm({ hasResults, report, onDone, onZone, onOpen }: { hasResults: boolean; report: ImportReport | null; onDone: () => Promise<void>; onZone: (z: Zone) => void; onOpen: (open: boolean) => void }) {
  const { toast, startEnrich } = useShell();
  const [open, setOpen] = useState(!hasResults);
  const [city, setCity] = useState<City | null>(null);
  const [radius, setRadius] = useState(0);
  const [cats, setCats] = useState<CategoryKey[]>(["hair", "florist", "beauty"]);
  const [chains, setChains] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sec, setSec] = useState(0);

  useEffect(() => { onOpen(open); }, [open, onOpen]);
  const code = city?.code;
  useEffect(() => { if (code) onZone({ code, radius }); }, [code, radius, onZone]);

  useEffect(() => {
    if (!busy) return;
    setSec(0);
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  async function run() {
    if (!city) return;
    setBusy(true);
    try {
      await api<ImportReport>("/api/search", { method: "POST", body: { code: city.code, radius, categories: cats, chains } });
      await onDone();
      setOpen(false);
      startEnrich();
    } catch (e) { toast({ text: (e as Error).message, error: true }); }
    setBusy(false);
  }
  const toggle = (k: CategoryKey) => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  const all = cats.length === CATEGORY_DISPLAY.length;

  if (!open) return (
    <section className="px-5 pt-5 text-sm" aria-label="Recherche">
      <div className="flex items-center justify-between gap-3 max-[359px]:flex-col max-[359px]:items-start">
        <h1 className="text-base leading-snug font-semibold tracking-tight text-balance lg:text-lg">{!report ? "Commerces à contacter" : `${s(report.total, "commerce", "commerces")} à ${report.city}`}</h1>
        <button className="btn-ink min-h-10 shrink-0 px-4" onClick={() => setOpen(true)}>Nouvelle recherche</button>
      </div>
      <Notices report={report} />
    </section>
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Recherche">
      <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-4 sm:p-6 sm:pb-4">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">Où veux-tu prospecter ?</h1>
            {hasResults && !busy && <button className="btn" onClick={() => setOpen(false)}>Fermer</button>}
          </div>
        <div className="mt-5 flex flex-col gap-2.5">
          <CityInput city={city} onPick={setCity} />
          <div className="grid grid-cols-4 rounded-2xl bg-mist p-1.5" role="group" aria-label="Étendue de la recherche">
            {[[0, "La ville"], [2, "2 km"], [5, "5 km"], [10, "10 km"]].map(([v, l]) => <button key={v} aria-pressed={radius === v} onClick={() => setRadius(v as number)} className={`min-h-11 rounded-xl text-sm whitespace-nowrap transition-colors ${radius === v ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>{l}</button>)}
          </div>
        </div>

        <div className="mt-6 flex items-baseline justify-between gap-4"><h2 className="text-lg font-semibold tracking-tight">Quels métiers ?</h2><button className="link min-h-9 text-sm" onClick={() => setCats(all ? [] : [...CATEGORY_DISPLAY])}>{all ? "Tout retirer" : "Tout choisir"}</button></div>
        {CATEGORY_GROUPS.map((g) => {
          const full = g.keys.every((k) => cats.includes(k));
          return (
            <div key={g.label} role="group" aria-label={g.label} className="mt-3">
              <div className="flex items-center justify-between gap-4 text-sm"><h3 className="text-muted">{g.label}</h3><button className="link min-h-9 text-[13px]" aria-label={`${full ? "Retirer" : "Choisir"} tout : ${g.label}`} onClick={() => setCats(full ? cats.filter((k) => !g.keys.includes(k)) : [...new Set([...cats, ...g.keys])])}>{full ? "Retirer" : "Tout"}</button></div>
              <div className="flex flex-wrap gap-1.5">
                {g.keys.map((k) => {
                  const Icon = ICONS[k], on = cats.includes(k);
                  return <button key={k} aria-pressed={on} onClick={() => toggle(k)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${on ? "bg-ink text-white" : "bg-mist hover:bg-line"}`}>{on ? <Check size={16} aria-hidden className="text-sun" /> : <Icon size={16} aria-hidden className="text-muted" />}{CATEGORIES[k].label}</button>;
                })}
              </div>
            </div>
          );
        })}
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-ink" checked={chains} onChange={(e) => setChains(e.target.checked)} /> Garder aussi les grandes enseignes</label>
        <p className="mt-2 text-[13px] text-pretty text-muted">Sources : <a className="link" href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps</a>, © les contributeurs d&apos;<a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, <a className="link" href="https://annuaire-entreprises.data.gouv.fr" target="_blank" rel="noreferrer">Annuaire des entreprises</a> et les sites des commerces.</p>
      </div>
      <div className="border-t border-line bg-white p-4 max-md:sticky max-md:bottom-0" aria-live="polite">
        <button className="btn-ink min-h-13 w-full text-base" disabled={busy || !city || !cats.length} onClick={run}>{busy ? `Recherche à ${city?.nom}, ${sec} s` : !city ? "Choisis d'abord une ville" : !cats.length ? "Choisis au moins un métier" : "Trouver les commerces"}</button>
        {busy && <p className="mt-2 text-center text-sm text-muted">Compte 15 à 60 secondes selon la zone.</p>}
      </div>
    </section>
  );
}

function CityInput({ city, onPick }: { city: City | null; onPick: (c: City | null) => void }) {
  const { toast } = useShell();
  const [text, setText] = useState("");
  const [list, setList] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const t = text.trim();
    if (city || t.length < 2) { setList([]); return; }
    const id = ++last.current;
    const timer = setTimeout(async () => {
      try {
        const by = /^\d{5}$/.test(t) ? `codePostal=${t}` : `nom=${encodeURIComponent(t)}&boost=population`;
        const r: City[] = await fetch(`${GEO}?${by}&type=commune-actuelle,arrondissement-municipal&fields=nom,code,codeDepartement&limit=7`).then((x) => x.json());
        if (id === last.current) { setList(r); setActive(0); setOpen(true); }
      } catch { toast({ text: "La liste des villes ne répond pas. Vérifie ta connexion.", error: true }); }
    }, 180);
    return () => clearTimeout(timer);
  }, [text, city, toast]);

  const pick = (c: City) => { onPick(c); setText(`${c.nom} (${c.codeDepartement})`); setOpen(false); };
  const locate = () => {
    if (!navigator.geolocation) return toast({ text: "Ce navigateur ne donne pas ta position.", error: true });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const [c]: City[] = await fetch(`${GEO}?lat=${coords.latitude}&lon=${coords.longitude}&type=commune-actuelle,arrondissement-municipal&fields=nom,code,codeDepartement`).then((r) => r.json());
        if (c) pick(c); else toast({ text: "Aucune commune française à cet endroit.", error: true });
      } catch { toast({ text: "La recherche de ta ville a échoué. Tape son nom.", error: true }); }
      setLocating(false);
    }, () => { setLocating(false); toast({ text: "Position refusée. Tape le nom de la ville.", error: true }); }, { timeout: 10000 });
  };

  return (
    <div className="relative flex-1">
      <input role="combobox" aria-expanded={open && list.length > 0} aria-controls="villes" aria-autocomplete="list" aria-activedescendant={open && list[active] ? `v-${list[active].code}` : undefined} aria-label="Ville ou code postal"
        className="h-14 w-full rounded-2xl border-0 bg-mist pr-14 pl-5 text-lg outline-none focus-visible:outline-2 focus-visible:outline-ink" placeholder="Ville ou code postal" autoComplete="off" value={text}
        onChange={(e) => { setText(e.target.value); onPick(null); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!list.length || !open) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((active + 1) % list.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((active - 1 + list.length) % list.length); }
          else if (e.key === "Enter") { e.preventDefault(); pick(list[active]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      <button className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-xl text-muted hover:bg-line hover:text-ink disabled:opacity-50" aria-label="Utiliser ma position" title="Utiliser ma position" disabled={locating} onClick={locate}><LocateFixed size={19} aria-hidden /></button>
      {open && list.length > 0 && (
        <ul id="villes" role="listbox" className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl">
          {list.map((c, i) => <li key={c.code} id={`v-${c.code}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(c); }} onMouseEnter={() => setActive(i)} className={`flex min-h-11 cursor-pointer items-center justify-between rounded-xl px-3.5 text-[15px] ${i === active ? "bg-mist" : ""}`}>{c.nom}<span className="text-sm text-muted">{c.codeDepartement}</span></li>)}
        </ul>
      )}
    </div>
  );
}

// Bilan de la recherche, alertes et lecture des sites : en notifications en bas à droite,
// pour laisser la place aux résultats. Le bilan se ferme seul, les alertes restent jusqu'à ce qu'on les ferme.
function Notices({ report }: { report: ImportReport | null }) {
  const { enrich, startEnrich, stopEnrich } = useShell();
  const key = report ? `${report.city}-${report.total}-${report.added}` : "";
  // Bilan et alertes : une seule fois par recherche, pas à chaque rechargement de la page
  const SEEN = "prospecteur:bilan-vu";
  const [closed, setClosed] = useState<string[]>(() => (typeof window !== "undefined" && localStorage.getItem(SEEN) === key ? ["bilan", ...(report?.warnings.map((_, i) => `alerte-${i}`) || [])] : []));
  const [shownFor, setShownFor] = useState(key);
  if (shownFor !== key) { setShownFor(key); setClosed([]); } // nouvelle recherche : tout réafficher
  const close = (id: string) => {
    setClosed((c) => [...c, id]);
    if (id === "bilan") try { localStorage.setItem(SEEN, key); } catch {}
  };

  useEffect(() => {
    if (!key) return;
    const t = setTimeout(() => close("bilan"), 12000);
    return () => clearTimeout(t);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const items: { id: string; tone?: "warn"; body: React.ReactNode }[] = [];
  if (report && !report.restored) {
    const parts = [
      report.added > 0 ? `Dont ${s(report.added, "nouveau", "nouveaux")} : ${n(report.withPhone)} avec un numéro, ${n(report.withEmail)} avec un email.` : "Aucun nouveau, tous étaient déjà dans ta liste.",
      report.updated > 0 && `${s(report.updated, "fiche complétée", "fiches complétées")}.`,
      report.skippedChains > 0 && `${s(report.skippedChains, "grande enseigne laissée", "grandes enseignes laissées")} de côté.`,
      report.skippedNoContact > 0 && `${s(report.skippedNoContact, "commerce ignoré", "commerces ignorés")} faute de contact.`,
    ].filter(Boolean);
    items.push({ id: "bilan", body: <><p className="font-medium">Recherche terminée à {report.city}</p><p className="mt-0.5 text-muted">{parts.join(" ")}</p></> });
    report.warnings.forEach((w, i) => items.push({ id: `alerte-${i}`, tone: "warn", body: <p>{w}</p> }));
  }
  if (enrich.running || enrich.remaining > 0 || enrich.read > 0) items.push({
    id: enrich.running ? "lecture" : "lecture-finie",
    body: (
      <>
        <p className="font-medium tabular-nums">{enrich.running ? `Lecture des sites : ${n(enrich.remaining)} restants` : enrich.remaining > 0 ? `${s(enrich.remaining, "site peut", "sites peuvent")} encore contenir un email ou un numéro` : "Tous les sites ont été lus"}</p>
        {enrich.read > 0 && <p className="mt-0.5 text-muted tabular-nums">{s(enrich.emails, "email trouvé", "emails trouvés")}, {s(enrich.phones, "numéro trouvé", "numéros trouvés")}.</p>}
        {enrich.error && <p className="mt-0.5 text-danger">{enrich.error}</p>}
        {enrich.running ? <button className="link mt-1.5 min-h-8 text-ink" onClick={stopEnrich}>Mettre en pause</button> : enrich.remaining > 0 && <button className="link mt-1.5 min-h-8 text-ink" onClick={startEnrich}>Les lire</button>}
      </>
    ),
  });
  const shown = items.filter((x) => !closed.includes(x.id));
  if (!shown.length) return null;

  return (
    <div className="notices fixed right-3 bottom-3 left-3 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-[360px] md:right-4 md:bottom-4" aria-live="polite">
      {shown.map((x) => (
        <div key={x.id} className={`rise relative w-full rounded-2xl py-3 pr-11 pl-4 text-sm leading-snug text-pretty shadow-[0_4px_24px_rgb(31_32_37/0.16)] ${x.tone === "warn" ? "bg-amber-soft text-amber-ink" : "bg-white"}`}>
          {x.body}
          <button className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full pointer-coarse:top-0 pointer-coarse:right-0 pointer-coarse:size-11 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Fermer" onClick={() => close(x.id)}><X size={16} aria-hidden /></button>
        </div>
      ))}
    </div>
  );
}
