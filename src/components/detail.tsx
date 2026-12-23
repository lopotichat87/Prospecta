"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, ExternalLink, TriangleAlert } from "lucide-react";
import { categoryLabel } from "@/lib/categories";
import { formatPhone, hostOf, isMobile } from "@/lib/contact";
import { DAYS, dayText, openState, unpackHours, type Hours, type OpenState } from "@/lib/hours";
import { buildScript, scriptText } from "@/lib/script";
import { OUTCOMES, STATUSES, type Prospect, type Status } from "@/lib/pipeline";
import { api, useShell } from "./shell";

export const TONES: Record<string, string> = {
  ink: "bg-mist text-ink", blue: "bg-blue-soft text-blue-ink", amber: "bg-amber-soft text-amber-ink", green: "bg-leaf-soft text-leaf", grey: "bg-mist text-muted",
};

export const when = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (diff === 0) return `aujourd'hui à ${time}`;
  if (diff === 1) return `demain à ${time}`;
  if (diff === -1) return `hier à ${time}`;
  return `${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} à ${time}`;
};

type Props = { p: Prospect; caller: string; onChange: (p: Prospect) => void; onLogged: (before: Prospect, after: Prospect, text: string) => void; onBack: () => void; closable: boolean };

// Onglet gardé d'un commerce à l'autre : on enchaîne les appels sur le script
let lastTab: "fiche" | "script" = "fiche";

export function Detail({ p, caller, onChange, onLogged, onBack, closable }: Props) {
  const { toast } = useShell();
  const [pending, setPending] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTabState] = useState(lastTab);
  const setTab = (t: typeof tab) => { lastTab = t; setTabState(t); };
  const fail = (e: unknown) => toast({ text: (e as Error).message, error: true });

  async function log(status: Status, at?: string) {
    setBusy(true);
    try {
      const r = await api<{ prospect: Prospect }>(`/api/prospects/${p.id}/log`, { method: "POST", body: { status, at } });
      setPending(null);
      onLogged(p, r.prospect, `${p.name} : ${STATUSES[status].label.toLowerCase()}${at ? `, ${when(at)}` : ""}`);
    } catch (e) { fail(e); }
    setBusy(false);
  }
  async function save(body: Record<string, unknown>) {
    try {
      onChange((await api<{ prospect: Prospect }>(`/api/prospects/${p.id}`, { method: "PATCH", body })).prospect);
      return true;
    } catch (e) { fail(e); return false; }
  }

  const { hours, state, looking } = useHours(p, onChange);

  const q = encodeURIComponent(`${p.name} ${p.address || ""} ${p.city || ""}`);
  const links = [
    [`https://www.google.com/maps/search/?api=1&query=${q}`, "Google Maps"],
    ...(p.website ? [[p.website, hostOf(p.website)]] : []),
    ...p.socials.map((s) => [s, /instagram/.test(s) ? "Instagram" : /facebook/.test(s) ? "Facebook" : hostOf(s)]),
  ].filter(([, label], i, a) => a.findIndex(([, l]) => l === label) === i); // un seul lien par réseau

  return (
    <article className="@container mx-auto max-w-2xl px-5 pb-24 md:px-7 md:pb-10">
      <div className={`sticky top-0 z-10 -mx-5 bg-white px-5 py-1 md:-mx-7 md:px-7 md:pt-3 ${closable ? "" : "md:hidden"}`}>
        <button className="-ml-2 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium" onClick={onBack}><ArrowLeft size={18} aria-hidden /> Retour à la liste</button>
      </div>

      <header className={closable ? "pt-1" : "pt-1 md:pt-8"}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-balance break-words @xl:text-[28px] @xl:leading-tight">{p.name}</h1>
          <StatusSelect p={p} onPick={(status) => save({ status })} />
        </div>
        <p className="mt-1.5 text-[15px] text-muted">{categoryLabel(p.category)}, {[p.address, [p.postcode, p.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</p>
        <p className="mt-2 flex min-h-7 items-center text-[15px]" aria-live="polite">
          {state ? <span className={`rounded-full px-3 py-1 text-sm font-medium ${state.open ? TONES.green : state.open === false ? "bg-danger/10 text-danger" : TONES.grey}`}>{state.text}</span>
            : <span className="text-sm text-muted">{looking ? "Recherche des horaires…" : "Horaires non trouvés"}</span>}
        </p>
        {p.manager && <p className="mt-1 text-[15px] text-muted">Gérant déclaré : <span className="text-ink">{p.manager}</span></p>}
        <div className="mt-2 flex flex-wrap gap-x-5 text-sm">
          {links.map(([href, label]) => <a key={href} href={href} target="_blank" rel="noreferrer" className="link inline-flex min-h-9 items-center gap-1.5">{label}<ExternalLink size={13} aria-hidden className="text-muted" /></a>)}
          {!p.website && <span className="inline-flex min-h-9 items-center text-muted">Site absent</span>}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 rounded-xl bg-mist p-1" role="tablist" aria-label="Contenu de la fiche">
        {([["fiche", "Fiche"], ["script", "Script"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-10 rounded-lg text-sm transition-colors ${tab === k ? "bg-white font-medium shadow-sm" : "text-muted hover:text-ink"}`}>{l}</button>
        ))}
      </div>

      {tab === "script" ? <Script p={p} caller={caller} /> : <>
      {p.opposed && (
        <p className="mt-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink">Cette entreprise a déclaré s&apos;opposer à la prospection commerciale au registre national.</p>
      )}
      {p.next_action_at && ["callback", "demo"].includes(p.status) && (
        <p className="mt-4 rounded-xl bg-amber-soft px-4 py-3 text-sm font-medium text-amber-ink">{p.status === "demo" ? "Démo" : "Rappel"} {when(p.next_action_at)}</p>
      )}

      <section className="mt-6 rounded-3xl bg-gradient-to-b from-sky to-cream p-5 @xl:p-7" aria-label="Coordonnées et suivi">
        <Phones p={p} save={save} />
        <Email key={p.email || ""} p={p} save={save} />
        <div className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Où en es-tu avec ce commerce ?</h2>
            <Stamps count={p.contacts || 0} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 @xl:grid-cols-3">
            {OUTCOMES.map(({ key, date }) => {
              const on = pending ? pending === key : p.status === key;
              return (
                <button key={key} disabled={busy} aria-pressed={on} onClick={() => (date ? setPending(pending === key ? null : key) : log(key))}
                  className={`min-h-12 rounded-2xl px-3 text-sm font-medium transition-colors disabled:opacity-50 ${on ? "bg-ink text-white" : "bg-white hover:bg-mist active:bg-line"}`}>
                  {STATUSES[key].label}
                </button>
              );
            })}
          </div>
          {pending && <PickDate key={pending} label={OUTCOMES.find((o) => o.key === pending)!.date!} busy={busy} onPick={(at) => log(pending, at)} />}
        </div>
      </section>

      <section className="mt-9">
        <h2 className="text-base font-semibold">Horaires d&apos;ouverture</h2>
        {hours && state ? <OpeningHours hours={hours} today={state.today} /> : (
          <p className="mt-2 text-[15px] text-pretty text-muted">{looking ? "Recherche en cours…" : <>Ce commerce ne les a pas publiés sur son site ou sur OpenStreetMap. <a href={links[0][0]} target="_blank" rel="noreferrer" className="link text-ink">Regarder sur Google Maps</a></>}</p>
        )}
      </section>

      <Notes key={p.id} p={p} save={save} />

      {p.activities.length > 0 && (
        <section className="mt-9">
          <h2 className="text-base font-semibold">Historique</h2>
          <ol className="mt-2 divide-y divide-line text-sm">
            {[...p.activities].reverse().map((a, i) => (
              <li key={a.at + i} className="flex justify-between gap-4 py-2.5"><span>{a.text}</span><time dateTime={a.at} className="shrink-0 text-muted">{when(a.at)}</time></li>
            ))}
          </ol>
        </section>
      )}
      </>}
    </article>
  );
}

// Horaires cherchés à l'ouverture de la fiche ; l'état « ouvert » suit l'heure
function useHours(p: Prospect, onChange: (p: Prospect) => void): { hours: Hours | null; state: OpenState | null; looking: boolean } {
  const latest = useRef({ p, onChange });
  latest.current = { p, onChange };
  const [looking, setLooking] = useState(!p.hours_at);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let gone = false;
    // Léger délai : rien n'est cherché pour une fiche seulement survolée
    const t = setTimeout(async () => {
      try {
        const r = await api<Pick<Prospect, "hours" | "hours_at">>(`/api/prospects/${p.id}/hours`, { method: "POST", body: {} });
        if (!gone) latest.current.onChange({ ...latest.current.p, hours: r.hours, hours_at: r.hours_at });
      } catch { /* l'absence d'horaires est affichée */ }
      if (!gone) setLooking(false);
    }, 400);
    return () => { gone = true; clearTimeout(t); };
  }, [p.id]);
  const hours = unpackHours(p.hours);
  return { hours, state: hours && openState(hours, now, p.postcode), looking: looking && !hours };
}

function OpeningHours({ hours, today }: { hours: Hours; today: number }) {
  return (
    <>
      <dl className="mt-2 divide-y divide-line text-[15px]">
        {DAYS.map((d, i) => (
          <div key={d} className={`flex justify-between gap-4 py-2 ${i === today ? "font-semibold" : ""}`}>
            <dt className="first-letter:uppercase">{d}</dt>
            <dd className={`text-right tabular-nums ${hours.week[i]?.length ? "" : "text-muted"}`}>{dayText(hours.week[i])}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm text-muted">D&apos;après {hours.source === "site" ? "son site" : "OpenStreetMap"}. À vérifier avant de te déplacer.</p>
    </>
  );
}

function StatusSelect({ p, onPick }: { p: Prospect; onPick: (s: Status) => void }) {
  return (
    <select aria-label="Statut du commerce" value={p.status} onChange={(e) => onPick(e.target.value as Status)} className={`min-h-10 rounded-full border-0 px-3.5 text-sm font-medium ${TONES[STATUSES[p.status].tone]}`}>
      {(Object.keys(STATUSES) as Status[]).map((s) => <option key={s} value={s}>{STATUSES[s].label}</option>)}
    </select>
  );
}

// Les prises de contact, tamponnées comme sur une carte de fidélité
function Stamps({ count }: { count: number }) {
  const total = Math.max(5, count);
  return (
    <div className="flex items-center gap-2 text-sm text-muted">
      <span>{count === 0 ? "Jamais contacté" : count === 1 ? "Contacté 1 fois" : `Contacté ${count} fois`}</span>
      {total <= 10 && <span className="flex gap-1" aria-hidden>{Array.from({ length: total }, (_, i) => <i key={i} className={`size-3.5 rounded-full ${i < count ? "bg-sun ring-1 ring-ink/70" : "border border-dashed border-ink/35"}`} />)}</span>}
    </div>
  );
}

function Phones({ p, save }: { p: Prospect; save: (b: Record<string, unknown>) => Promise<boolean> }) {
  const { toast } = useShell();
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState("");
  useEffect(() => { setAdding(false); setValue(""); }, [p.id]);
  const copy = useCopy();
  const form = (
    <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await save({ phones: [...p.phones, value] })) { setAdding(false); setValue(""); } }}>
      <input autoFocus={adding} aria-label="Numéro de téléphone" type="tel" required className="field min-w-0 flex-1" placeholder="03 20 00 00 00" value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn">Ajouter</button>
    </form>
  );
  if (!p.phones.length) return (
    <div>
      <p className="mb-3 text-sm">Aucun numéro trouvé. Regarde sur Google Maps, puis ajoute-le ici.</p>
      {form}
    </div>
  );
  const [main, ...rest] = p.phones;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[32px] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums select-all @xl:text-[42px]">{formatPhone(main)}</p>
        <button className="btn-ink" onClick={() => copy(formatPhone(main), "Numéro copié")}><Copy size={16} aria-hidden /> Copier le numéro</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm text-muted">
        <span>{isMobile(main) ? "Mobile" : "Fixe"}</span>
        {rest.map((n) => <button key={n} title="Copier" onClick={() => copy(formatPhone(n), "Numéro copié")} className="link min-h-9 text-ink tabular-nums">{formatPhone(n)}{isMobile(n) ? " (mobile)" : ""}</button>)}
        <button className="link min-h-9" onClick={async () => { if (await save({ phones: rest })) toast({ text: `${formatPhone(main)} retiré`, undo: () => save({ phones: p.phones }) }); }}>Mauvais numéro</button>
        {!adding && <button className="link min-h-9" onClick={() => setAdding(true)}>Ajouter un numéro</button>}
      </div>
      {adding && <div className="mt-2">{form}</div>}
    </div>
  );
}

function nextDay(days: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1); // pas de rappel le dimanche
  d.setHours(hour, 0, 0, 0);
  return d;
}
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function PickDate({ label, busy, onPick }: { label: string; busy: boolean; onPick: (iso: string) => void }) {
  const [value, setValue] = useState(() => localInput(nextDay(1, 10)));
  const quick = [nextDay(1, 10), nextDay(1, 15), nextDay(3, 10), nextDay(7, 10)].filter((d, i, a) => a.findIndex((x) => +x === +d) === i);
  return (
    <div className="rise mt-2 rounded-2xl bg-white p-4">
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-3 flex flex-wrap gap-2">{quick.map((d) => <button key={+d} className="btn" disabled={busy} onClick={() => onPick(d.toISOString())}>{when(d.toISOString())}</button>)}</div>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); onPick(new Date(value).toISOString()); }}>
        <input aria-label="Autre date" type="datetime-local" required className="field min-w-0 flex-1" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn-ink" disabled={busy || !value}>Enregistrer</button>
      </form>
    </div>
  );
}

function Script({ p, caller }: { p: Prospect; caller: string }) {
  const copy = useCopy();
  const sc = buildScript(p, caller);
  const main = p.phones[0];

  return (
    <div className="mt-6 space-y-8" role="tabpanel">
      {sc.warning && <p className="flex gap-2 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink"><TriangleAlert size={18} aria-hidden className="mt-px shrink-0" />{sc.warning}</p>}

      {main && <Target text={formatPhone(main)} onCopy={() => copy(formatPhone(main), "Numéro copié")} />}
      <section><h2 className="text-base font-semibold">Avant d&apos;appeler</h2><Facts items={sc.phoneFacts} /></section>
      <section>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">Trame d&apos;appel</h2>
          <button className="link min-h-9 text-sm" onClick={() => copy(scriptText(sc), "Script copié")}>Copier le script</button>
        </div>
        <Steps steps={sc.steps} />
      </section>
      <section>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">S&apos;il ne répond pas</h2>
          <button className="link min-h-9 text-sm" onClick={() => copy(sc.voicemail, "Message copié")}>Copier</button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-pretty">{sc.voicemail}</p>
      </section>

      <section><h2 className="text-base font-semibold">S&apos;il hésite</h2><Answers items={sc.objections} /></section>

      <section>
        <h2 className="text-base font-semibold">À savoir sur ce commerce</h2>
        <Facts items={sc.facts} />
        {p.notes && <p className="mt-3 rounded-xl bg-mist px-4 py-3 text-sm whitespace-pre-line"><span className="font-medium">Tes notes : </span>{p.notes}</p>}
      </section>
    </div>
  );
}

function Target({ text, onCopy }: { text: string; onCopy: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-b from-sky to-cream px-5 py-4">
      <p className="min-w-0 text-lg font-semibold tracking-tight break-words tabular-nums">{text}</p>
      <button className="btn-ink" onClick={onCopy}><Copy size={16} aria-hidden /> Copier</button>
    </div>
  );
}

function Facts({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-pretty">
      {items.map((f) => <li key={f} className="flex gap-2.5"><i aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-sun ring-1 ring-ink/60" />{f}</li>)}
    </ul>
  );
}

function Steps({ steps }: { steps: { title: string; lines: string[] }[] }) {
  return (
    <ol className="mt-3 space-y-5">
      {steps.map((st, i) => (
        <li key={st.title} className="grid grid-cols-[2rem_1fr] gap-x-3">
          <span aria-hidden className="grid size-7 place-items-center rounded-full bg-ink text-sm font-semibold text-white tabular-nums">{i + 1}</span>
          <div>
            <h3 className="text-sm font-semibold">{st.title}</h3>
            <div className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-pretty">{st.lines.map((l) => <p key={l}>{l}</p>)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Answers({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-2 divide-y divide-line border-y border-line">
      {items.map(([q, a]) => <details key={q}><summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">{q}</summary><p className="pb-4 text-[15px] leading-relaxed text-muted">{a}</p></details>)}
    </div>
  );
}

function useCopy() {
  const { toast } = useShell();
  return (text: string, done: string) => navigator.clipboard.writeText(text).then(() => toast({ text: done }), () => toast({ text: "Copie impossible dans ce navigateur", error: true }));
}

function Email({ p, save }: { p: Prospect; save: (b: Record<string, unknown>) => Promise<boolean> }) {
  const copy = useCopy();
  const [edit, setEdit] = useState(false);
  const [email, setEmail] = useState(p.email || "");
  if (p.email && !edit) return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink/10 pt-5">
      <p className="min-w-0 text-lg font-medium break-all select-all">{p.email}</p>
      <div className="flex items-center gap-3"><button className="link min-h-9 text-sm text-muted" onClick={() => setEdit(true)}>Modifier</button><button className="btn" onClick={() => copy(p.email!, "Email copié")}><Copy size={16} aria-hidden /> Copier l&apos;email</button></div>
    </div>
  );
  return (
    <form className="mt-5 flex gap-2 border-t border-ink/10 pt-5" onSubmit={async (e) => { e.preventDefault(); if (await save({ email })) setEdit(false); }}>
      <input aria-label="Adresse email" type="email" className="field min-w-0 flex-1" placeholder="Ajouter un email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn">Enregistrer</button>
    </form>
  );
}

function Notes({ p, save }: { p: Prospect; save: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [notes, setNotes] = useState(p.notes || "");
  const [state, setState] = useState<"" | "saving" | "saved">("");
  const dirty = notes !== (p.notes || "");
  // Enregistre peu après la dernière frappe
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(async () => { setState("saving"); setState((await save({ notes })) ? "saved" : ""); }, 700);
    return () => clearTimeout(t);
  }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="mt-9">
      <div className="flex items-baseline justify-between"><label htmlFor="notes" className="text-base font-semibold">Notes</label><span className="text-sm text-muted" aria-live="polite">{state === "saving" ? "Enregistrement…" : state === "saved" && !dirty ? "Enregistré" : ""}</span></div>
      <textarea id="notes" rows={4} className="field mt-2 w-full py-2.5 leading-relaxed" placeholder="Prénom du gérant, meilleur moment pour appeler, carte actuelle…" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => dirty && save({ notes })} />
    </section>
  );
}
