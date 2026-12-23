import { NextResponse } from "next/server";
import { emailTaken, nowIso, patchProspect, type Prospect } from "@/lib/db";
import { readWebsite } from "@/lib/enrich";
import { lastSearch } from "@/lib/last-search";
import { requireSpace } from "@/lib/space-server";

export const maxDuration = 120;
const BATCH = 16;

// Sites à lire parmi les commerces de la dernière recherche
const pending = async () => ((await lastSearch(await requireSpace()))?.prospects || []).filter((p) => p.website && !p.enriched_at && p.status === "new" && (!p.email || !p.phones.length));

export async function GET() {
  try {
    return NextResponse.json({ remaining: (await pending()).length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Lit le site des commerces à qui il manque un email ou un téléphone, par lot.
export async function POST() {
  try {
    const todo = await pending();
    const batch = todo.slice(0, BATCH);
    const results = await Promise.all(batch.map((p) => readWebsite(p.website!).catch(() => ({ ok: false, email: null, phones: [] as string[], socials: [] as string[] }))));
    let emails = 0, phones = 0;
    // Écritures l'une après l'autre : un même email ne doit pas être attribué à deux commerces
    for (let i = 0; i < batch.length; i++) {
      const r = results[i];
      const taken = r.email ? await emailTaken(r.email, batch[i].id) : false;
      await patchProspect(batch[i].id, (p) => {
        const patch: Partial<Prospect> = { enriched_at: nowIso() };
        if (!p.email && r.email && !taken) { patch.email = r.email; emails++; }
        if (!p.phones.length && r.phones.length) { patch.phones = r.phones.slice(0, 2); phones++; }
        if (!p.socials.length && r.socials.length) patch.socials = r.socials;
        return patch;
      });
    }
    return NextResponse.json({ read: batch.length, emails, phones, remaining: todo.length - batch.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
