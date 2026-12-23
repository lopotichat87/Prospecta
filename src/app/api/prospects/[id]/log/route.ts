import { NextRequest, NextResponse } from "next/server";
import { nowIso, patchFor, withActivity, type Prospect } from "@/lib/db";
import { requireSpace } from "@/lib/space-server";
import { OUTCOMES, STATUSES } from "@/lib/pipeline";

type Ctx = { params: Promise<{ id: string }> };
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

// Note une prise de contact : { status, at? }
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params;
    const { status, at } = (await req.json()) as { status: string; at?: string };
    const o = OUTCOMES.find((x) => x.key === status);
    if (!o) return bad("Statut inconnu");
    const when = o.date && at && !isNaN(Date.parse(at)) ? new Date(at).toISOString() : null;
    if (o.date && !when) return bad("Choisis une date");
    const prospect = await patchFor(await requireSpace(), id, (p) => ({
      status: o.key, next_action_at: when, last_contacted_at: nowIso(), contacts: (p.contacts || 0) + 1, activities: withActivity(p, STATUSES[o.key].label),
    }));
    return NextResponse.json({ prospect });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Annule la dernière action : remet le suivi tel qu'il était
export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    const b = (await req.json()) as Prospect;
    if (!(b.status in STATUSES)) return bad("Statut inconnu");
    const prospect = await patchFor(await requireSpace(), (await params).id, () => ({
      status: b.status, next_action_at: b.next_action_at || null, last_contacted_at: b.last_contacted_at || null,
      contacts: Number(b.contacts) || 0, activities: Array.isArray(b.activities) ? b.activities.slice(-100) : [],
    }));
    return NextResponse.json({ prospect });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
