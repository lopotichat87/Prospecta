"use client";
import { useState } from "react";
import { SPACES } from "@/lib/spaces";
import { api } from "./shell";

export function Access() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [askName, setAskName] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await api<{ ok?: boolean; needName?: boolean }>("/api/acces", { method: "POST", body: { code, name } });
      if (r.ok) { location.href = "/"; return; } // rechargement complet : rien ne reste de l'espace précédent
      setAskName(true);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] place-items-center px-3 py-6">
      <form className="panel w-full max-w-md p-6 sm:p-8" onSubmit={enter}>
        <p className="text-[15px] font-semibold tracking-tight">Prospecteur</p>
        <h1 className="mt-6 text-[28px] leading-tight font-semibold tracking-tight text-balance">{askName ? "Quel est ton prénom ?" : "Entre dans ton espace"}</h1>
        <p className="mt-2 text-[15px] text-pretty text-muted">{askName ? "Il apparaît dans tes scripts d'appel : « Je suis …, de Klubbi »." : "Chaque espace a ses recherches et son suivi."}</p>
        {askName ? (
          <input key="name" autoFocus required maxLength={30} aria-label="Prénom" autoComplete="given-name" className="field mt-6 min-h-12 w-full text-base" value={name} onChange={(e) => setName(e.target.value)} />
        ) : <>
          <label className="mt-6 block text-sm font-medium">Code d&apos;accès
            <input autoFocus required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-invalid={!!error} className="field mt-1.5 min-h-12 w-full text-base font-normal" value={code} onChange={(e) => { setCode(e.target.value); setError(""); }} /></label>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted" role="group" aria-label="Codes disponibles">
            Codes :
            {SPACES.map((s) => <button key={s} type="button" aria-pressed={code === s} onClick={() => { setCode(s); setError(""); }} className={`min-h-10 rounded-full px-3.5 font-medium transition-colors ${code === s ? "bg-ink text-white" : "bg-mist text-ink hover:bg-line"}`}>{s}</button>)}
          </div>
        </>}
        <p role="alert" className="mt-3 text-sm text-danger empty:hidden">{error}</p>
        <button className="btn-ink mt-6 min-h-13 w-full text-base" disabled={busy}>{busy ? "Ouverture…" : askName ? "Commencer" : "Entrer"}</button>
        {askName && <button type="button" className="link mt-2 min-h-10 text-sm" onClick={() => { setAskName(false); setName(""); }}>Changer de code</button>}
      </form>
    </div>
  );
}
