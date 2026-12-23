"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type Toast = { text: string; undo?: () => void; error?: boolean };
type Enrich = { running: boolean; remaining: number; read: number; emails: number; phones: number; error: string | null };
type Ctx = { toast: (t: Toast) => void; enrich: Enrich; startEnrich: () => void; stopEnrich: () => void; countEnrich: () => void };

const ShellCtx = createContext<Ctx | null>(null);
export const useShell = () => useContext(ShellCtx)!;

export async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: init?.method || "GET", headers: init?.body ? { "Content-Type": "application/json" } : undefined, body: init?.body ? JSON.stringify(init.body) : undefined });
  } catch {
    throw new Error("Le serveur ne répond pas. Vérifie que le projet est bien lancé.");
  }
  const json = await res.json().catch(() => ({ error: `Le serveur a répondu par une erreur ${res.status}.` }));
  if (json.access) location.href = "/acces";
  if (json.error) throw new Error(json.error);
  return json as T;
}

const NAV = [["/", "Recherche"], ["/suivi", "Suivi"]] as const;

export function Shell({ children, space }: { children: React.ReactNode; space: string | null }) {
  const path = usePathname();
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const [enrich, setEnrich] = useState<Enrich>({ running: false, remaining: 0, read: 0, emails: 0, phones: 0, error: null });
  const running = useRef(false);

  const show = useCallback((t: Toast) => setToast({ ...t, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const entering = path === "/acces";
  useEffect(() => {
    if (!entering) countEnrich();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Nombre de sites à lire parmi les commerces de la dernière recherche
  const countEnrich = useCallback(() => {
    api<{ remaining: number }>("/api/enrich").then((r) => setEnrich((e) => (e.running ? e : { ...e, remaining: r.remaining }))).catch(() => {});
  }, []);

  // Continue d'une page à l'autre tant que l'onglet reste ouvert
  const startEnrich = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setEnrich((e) => ({ ...e, running: true, read: 0, emails: 0, phones: 0, error: null }));
    try {
      while (running.current) {
        const r = await api<{ read: number; emails: number; phones: number; remaining: number }>("/api/enrich", { method: "POST" });
        setEnrich((e) => ({ ...e, remaining: r.remaining, read: e.read + r.read, emails: e.emails + r.emails, phones: e.phones + r.phones }));
        if (!r.read || !r.remaining) break;
      }
      setEnrich((e) => ({ ...e, running: false }));
    } catch (err) {
      setEnrich((e) => ({ ...e, running: false, error: (err as Error).message }));
    }
    running.current = false;
  }, []);
  const stopEnrich = useCallback(() => { running.current = false; setEnrich((e) => ({ ...e, running: false })); }, []);

  const value = useMemo(() => ({ toast: show, enrich, startEnrich, stopEnrich, countEnrich }), [show, enrich, startEnrich, stopEnrich, countEnrich]);

  return (
    <ShellCtx.Provider value={value}>
      {!entering && <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-3 rounded-b-3xl bg-white pr-3 pl-5 shadow-[0_2px_16px_rgb(31_32_37/0.12)] md:top-3 md:right-auto md:left-4 md:w-(--side) md:rounded-full md:pr-2 md:pl-4">
        <Link href="/" className="text-[15px] font-semibold tracking-tight lg:text-[17px]">Prospecteur</Link>
        <nav className="flex" aria-label="Navigation principale">
          {NAV.map(([href, label]) => {
            const on = path === href;
            return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium transition-colors lg:px-4 ${on ? "bg-ink text-white" : "text-muted hover:bg-mist hover:text-ink"}`}>{label}</Link>;
          })}
          {space && <a href="/acces" title="Changer d'espace" aria-label={`Espace de ${space}. Changer d'espace`} className="ml-1 inline-flex size-10 items-center justify-center rounded-full bg-sun text-sm font-semibold uppercase">{space[0]}</a>}
        </nav>
      </header>}
      <main>{children}</main>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toast && (
          <div key={toast.id} className={`rise pointer-events-auto flex max-w-md items-center gap-4 rounded-2xl px-4 py-3 text-sm text-white shadow-lg ${toast.error ? "bg-danger" : "bg-ink"}`}>
            <span>{toast.text}</span>
            {toast.undo && <button className="min-h-8 font-semibold text-sun" onClick={() => { toast.undo!(); setToast(null); }}>Annuler</button>}
          </div>
        )}
      </div>
    </ShellCtx.Provider>
  );
}
