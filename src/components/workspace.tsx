"use client";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Detail, TONES, when } from "./detail";
import { MapView, type Zone } from "./map";
import { SearchForm } from "./search-form";
import { api, useShell } from "./shell";
import { CATEGORY_DISPLAY, categoryLabel } from "@/lib/categories";
import { fold, formatPhone } from "@/lib/contact";
import { STAGES, STATUSES, type Prospect } from "@/lib/pipeline";
import type { ImportReport } from "@/lib/importer";

type Meta = { store: "firestore" | "local"; caller: string };
const RESULTS = { key: "new", label: "Résultats", statuses: Object.keys(STATUSES), empty: "Tu as fait le tour de ces résultats. Lance une nouvelle recherche." };
const PAGE = 80;

// Les deux fenêtres de l'app : « search » (recherche et résultats) et « follow » (suivi)
export function Workspace({ mode }: { mode: "search" | "follow" }) {
  const searching = mode === "search";
  const { toast, enrich, countEnrich } = useShell();
  const [last, setLast] = useState<ImportReport | null>(null);
  const [all, setAll] = useState<Prospect[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState("");
  const [stage, setStage] = useState(searching ? "new" : "all");
  const [f, setF] = useState({ q: "", cat: "", city: "", has: "" });
  const [openId, setOpenId] = useState<string | null>(null); // fiche ouverte (plein écran sur mobile)
  const [zone, setZone] = useState<Zone>(null);
  const [formOpen, setFormOpen] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  const q = useDeferredValue(fold(f.q));

  // Recherche : seulement les commerces de la dernière recherche. Suivi : seulement les commerces suivis.
  const load = useCallback(async () => {
    try {
      const r = await api<{ prospects: Prospect[]; search: ImportReport | null; meta: Meta }>(`/api/prospects?vue=${searching ? "recherche" : "suivi"}`);
      setLast(r.search);
      if (r.search?.code) { const { code, radius } = r.search; setZone((z) => (z?.code === code && z.radius === radius ? z : { code, radius })); }
      setAll(r.prospects); setMeta(r.meta); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [searching]);
  useEffect(() => { load(); }, [load]);
  // Recharge quand la lecture des sites se termine
  const { running, read } = enrich;
  useEffect(() => { if (!running && read) load(); }, [running, read, load]);

  useEffect(() => {
    const back = () => setOpenId(null);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  const replace = useCallback((p: Prospect) => setAll((l) => l && l.map((x) => (x.id === p.id ? p : x))), []);

  // Filtres d'abord : les compteurs des onglets suivent la recherche
  const others = useMemo(() => (all || []).filter((p) =>
    (!searching || !last || last.categories.includes(p.category as never)) && (!f.city || p.city === f.city) &&
    (!f.has || (f.has === "phone" ? p.phones.length > 0 : !!p.email)) &&
    (!q || fold(`${p.name} ${p.address || ""} ${p.manager || ""}`).includes(q) || (/^\d[\d ]+$/.test(q) && p.phones.some((n) => formatPhone(n).replace(/ /g, "").includes(q.replace(/ /g, "")))))
  ), [all, f.city, f.has, q, searching, last]);
  const filtered = useMemo(() => (f.cat ? others.filter((p) => p.category === f.cat) : others), [others, f.cat]);

  const current = searching ? RESULTS : STAGES.find((s) => s.key === stage)!;
  const rows = useMemo(() => {
    const l = filtered.filter((p) => (current.statuses as string[]).includes(p.status));
    // Dernière recherche en tête, puis les fiches les plus complètes
    if (searching) return l.sort((a, b) => b.created_at.localeCompare(a.created_at) || Number(b.phones.length > 0) - Number(a.phones.length > 0) || Number(!!b.email) - Number(!!a.email) || a.name.localeCompare(b.name, "fr"));
    // Prochains rendez-vous d'abord, puis les derniers contactés
    return l.sort((a, b) => (a.next_action_at || "9").localeCompare(b.next_action_at || "9") || (b.last_contacted_at || "").localeCompare(a.last_contacted_at || ""));
  }, [filtered, current, searching]);

  // Les métiers choisis dans la dernière recherche, avec leur nombre de résultats
  const trades = useMemo(() => {
    const m = new Map<string, number>((last?.categories || []).map((k) => [k, 0]));
    for (const p of others) if (m.has(p.category)) m.set(p.category, m.get(p.category)! + 1);
    return [...m];
  }, [others, last]);
  const newCount = others.length;

  const cities = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of all || []) if (p.city && (p.status === "new") === searching) m.set(p.city, (m.get(p.city) || 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [all, searching]);
  const now = new Date().toISOString();
  const count = (k: string) => filtered.filter((p) => (STAGES.find((s) => s.key === k)!.statuses as string[]).includes(p.status)).length;
  const due = filtered.filter((p) => p.status === "callback" && p.next_action_at && p.next_action_at <= now).length;
  const selected = (openId && (all || []).find((p) => p.id === openId)) || (searching ? null : rows[0]) || null;

  const filter = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setOpenId(null); setLimit(PAGE); };

  function onLogged(before: Prospect, after: Prospect, text: string) {
    replace(after); // la fiche reste ouverte et à sa place dans la liste
    toast({ text, undo: async () => {
      try { replace((await api<{ prospect: Prospect }>(`/api/prospects/${before.id}/log`, { method: "DELETE", body: before })).prospect); setOpenId(before.id); }
      catch (e) { toast({ text: (e as Error).message, error: true }); }
    } });
  }

  if (error) return <Center title="La liste ne s'affiche pas" text={error}><button className="btn-ink" onClick={load}>Réessayer</button></Center>;
  if (!all) return <p className="grid min-h-dvh place-content-center text-sm text-muted">Chargement de la liste…</p>;
  const followed = all.filter((p) => p.status !== "new").length;
  const results = searching ? all.length : all.length - followed; // Recherche : tous les commerces de la recherche, contactés ou non
  if (!searching && !followed) return <Center title="Ton suivi est vide" text="Dans Recherche, ouvre un commerce et note où tu en es : contacté, à rappeler, intéressé. Il arrivera ici."><Link className="btn-ink" href="/">Aller à la recherche</Link></Center>;

  const list = searching ? results > 0 && !formOpen : true;
  // Sur téléphone, la fiche couvre l'écran : le bouton retour du téléphone la ferme au lieu de quitter la page
  const open = (id: string) => {
    if (!openId && innerWidth < 768) history.pushState({ fiche: true }, "");
    setOpenId(id); document.getElementById("fiche")?.scrollTo({ top: 0 });
  };
  const close = () => { if (history.state?.fiche) history.back(); else setOpenId(null); };

  return (
    <div className={`relative md:h-dvh md:overflow-hidden ${searching ? "" : "pt-17 md:pt-0"}`}>
      {searching && <div className="sticky top-0 h-[max(38dvh,190px)] md:absolute md:inset-0 md:h-auto"><MapView zone={zone} points={rows} selected={selected} detailOpen={!!openId} onSelect={open} /></div>}
      <div className={`panel relative z-10 flex min-h-[64dvh] flex-col md:absolute md:top-20 md:left-4 md:min-h-0 md:w-(--side) md:overflow-hidden ${list ? "md:bottom-4 short:overflow-y-auto" : "md:max-h-[calc(100dvh-96px)]"} ${searching ? "max-md:-mt-6 max-md:rounded-b-none" : "max-md:mx-3 max-md:mb-3"}`}>
        {searching && <SearchForm hasResults={results > 0} report={last} onZone={setZone} onOpen={setFormOpen} onDone={async () => { await load(); countEnrich(); filter({ q: "", cat: "", city: "", has: "" }); }} />}
        {list && <>
        <div className="border-b border-line">
          {!searching && <div className="flex flex-wrap gap-1.5 px-5 pt-5" role="group" aria-label="Étapes du suivi">
            {STAGES.map((s) => (
              <button key={s.key} aria-pressed={stage === s.key} onClick={() => { setStage(s.key); setOpenId(null); setLimit(PAGE); }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors ${stage === s.key ? "bg-ink text-white" : "bg-mist text-ink hover:bg-line"}`}>
                {s.label}
                <span className={`tabular-nums ${s.key === "callback" && due ? "rounded-full bg-sun px-1.5 text-ink" : stage === s.key ? "text-white/75" : "text-muted"}`}>{count(s.key).toLocaleString("fr-FR")}</span>
              </button>
            ))}
          </div>}
          <div className="grid grid-cols-2 gap-2 px-5 pt-3 pb-4">
            <label className="relative col-span-2"><span className="sr-only">Rechercher</span><Search size={16} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input type="search" className="field w-full pl-9" placeholder="Nom, rue, gérant ou numéro" value={f.q} onChange={(e) => filter({ q: e.target.value })} /></label>
            {searching && trades.length > 1 && (
              <div className="col-span-2 flex flex-wrap gap-1.5" role="group" aria-label="Métier">
                {[["", "Tous", newCount] as const, ...trades.map(([k, n]) => [k, categoryLabel(k), n] as const)].map(([k, l, n]) => (
                  <button key={k} aria-pressed={f.cat === k} onClick={() => filter({ cat: k })}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors ${f.cat === k ? "bg-ink text-white" : "bg-mist hover:bg-line"}`}>
                    {l}<span className={`tabular-nums ${f.cat === k ? "text-white/75" : "text-muted"}`}>{n.toLocaleString("fr-FR")}</span>
                  </button>
                ))}
              </div>
            )}
            {!searching && <select aria-label="Métier" className="field min-w-0" value={f.cat} onChange={(e) => filter({ cat: e.target.value })}><option value="">Métiers</option>{CATEGORY_DISPLAY.map((k) => <option key={k} value={k}>{categoryLabel(k)}</option>)}</select>}
            <select aria-label="Ville" className={`field min-w-0 ${searching ? "col-span-2" : ""}`} value={f.city} onChange={(e) => filter({ city: e.target.value })}><option value="">{searching ? "Toutes les villes" : "Villes"}</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>
            <div className="col-span-2 grid grid-cols-3 rounded-xl bg-mist p-1" role="group" aria-label="Moyen de contact">
              {[["", "Tous"], ["phone", "Téléphone"], ["email", "Email"]].map(([k, l]) => <button key={k} aria-pressed={f.has === k} onClick={() => filter({ has: k })} className={`min-h-8 rounded-lg text-sm transition-colors ${f.has === k ? "bg-white font-medium shadow-sm" : "text-muted hover:text-ink"}`}>{l}</button>)}
            </div>
            {searching && <p className="col-span-2 text-sm text-muted tabular-nums">{rows.length.toLocaleString("fr-FR")} {rows.length > 1 ? "commerces" : "commerce"}</p>}
          </div>
        </div>
        <ul className="min-h-0 flex-1 md:overflow-y-auto short:flex-none short:overflow-visible">
          {rows.slice(0, limit).map((p) => (
            <li key={p.id}>
              <button onClick={() => open(p.id)} aria-current={selected?.id === p.id || undefined}
                className={`grid w-full grid-cols-[1fr_auto] gap-x-3 border-b border-line px-5 py-3 text-left transition-colors ${selected?.id === p.id ? "md:bg-mist" : "hover:bg-mist/60"}`}>
                <span className="truncate text-[15px] font-medium">{p.name}</span>
                <span className="text-sm tabular-nums">{p.phones[0] ? formatPhone(p.phones[0]) : <span className="text-muted">{p.email ? "Email seul" : "Sans numéro"}</span>}</span>
                <span className="truncate text-sm text-muted">{categoryLabel(p.category)}, {p.city}</span>
                <span className="text-right text-sm">
                  {p.next_action_at && ["callback", "demo"].includes(p.status) ? <span className={p.next_action_at <= now ? "font-medium text-danger" : "text-amber-ink"}>{when(p.next_action_at)}</span>
                    : p.status !== "new" ? <span className={`rounded-full px-2 py-0.5 ${TONES[STATUSES[p.status].tone]}`}>{STATUSES[p.status].label}</span>
                    : p.email && p.phones[0] ? <span className="text-muted">et email</span> : null}
                </span>
              </button>
            </li>
          ))}
          {rows.length > limit && <li className="p-4"><button className="btn w-full" onClick={() => setLimit(limit + PAGE)}>Afficher la suite ({(rows.length - limit).toLocaleString("fr-FR")})</button></li>}
          {!rows.length && (
            <li className="px-6 py-12 text-center text-sm text-muted">
              {f.q || f.cat || f.city || f.has ? <>Aucun commerce avec ces filtres.<br /><button className="link mt-2 min-h-9 text-ink" onClick={() => filter({ q: "", cat: "", city: "", has: "" })}>Effacer les filtres</button></> : current.empty}
            </li>
          )}
        </ul>
        {meta?.store === "local" && <p className="border-t border-line px-5 py-3 text-[13px] text-muted">Données enregistrées sur ce Mac. Firebase prendra le relais une fois ses clés ajoutées.</p>}
        </>}
      </div>
      {(selected || !searching) && (
        <div id="fiche" data-open={openId ? "" : undefined} className={`${openId ? "max-md:fixed max-md:inset-0 max-md:z-40 max-md:overflow-y-auto max-md:overscroll-contain max-md:bg-white" : "max-md:hidden"} md:absolute md:top-4 md:right-4 md:bottom-4 md:z-10 md:overflow-y-auto md:rounded-[28px] md:bg-white md:shadow-[0_2px_20px_rgb(31_32_37/0.1)] ${searching ? "md:left-[calc(var(--side)+32px)] lg:left-auto lg:w-[480px]" : "md:left-[calc(var(--side)+32px)]"}`}>
          {selected ? <Detail key={selected.id} p={selected} caller={meta?.caller || ""} closable={searching} onChange={replace} onLogged={onLogged} onBack={close} /> : <p className="p-16 text-center text-sm text-muted">Choisis un commerce dans la liste.</p>}
        </div>
      )}
    </div>
  );
}

function Center({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return <div className="grid min-h-dvh place-content-center justify-items-center px-6 text-center *:max-w-md"><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-2 mb-6 text-[15px] text-pretty text-muted">{text}</p>{children}</div>;
}
