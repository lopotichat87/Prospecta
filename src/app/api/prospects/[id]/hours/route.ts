import { NextRequest, NextResponse } from "next/server";
import { nowIso, patchProspect, type Prospect } from "@/lib/db";
import { packHours } from "@/lib/hours";
import { findHours } from "@/lib/sources/hours";
import { store } from "@/lib/store";

export const maxDuration = 60;
const MONTH = 30 * 86400000;

// Horaires d'un commerce, cherchés à l'ouverture de sa fiche puis gardés un mois
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const p = (await store().get("prospects", id)) as unknown as Prospect | null;
    if (!p) return NextResponse.json({ error: "Ce commerce n'existe plus." }, { status: 404 });
    if (p.hours_at && Date.now() - +new Date(p.hours_at) < MONTH) return NextResponse.json({ hours: p.hours || null, hours_at: p.hours_at });
    const { hours, complete } = await findHours(p);
    if (!hours && !complete) return NextResponse.json({ hours: p.hours || null, hours_at: null, unavailable: true });
    const patch = { hours: hours && packHours(hours), hours_at: nowIso() };
    await patchProspect(id, () => patch);
    return NextResponse.json(patch);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
