import { NextRequest, NextResponse } from "next/server";
import { emailTaken, patchFor, withActivity, type Prospect } from "@/lib/db";
import { requireSpace } from "@/lib/space-server";
import { cleanEmail, normalizePhone } from "@/lib/contact";
import { STATUSES, type Status } from "@/lib/pipeline";

type Ctx = { params: Promise<{ id: string }> };
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params;
    const b = await req.json();
    const patch: Partial<Prospect> = {};
    if ("notes" in b) patch.notes = String(b.notes || "").slice(0, 5000);
    if ("next_action_at" in b) patch.next_action_at = b.next_action_at || null;
    if ("email" in b) {
      patch.email = b.email ? cleanEmail(b.email) : null;
      if (b.email && !patch.email) return bad("Cet email n'est pas valide.");
      if (patch.email && (await emailTaken(patch.email, id))) return bad("Cet email est déjà utilisé par un autre commerce.");
    }
    if ("phones" in b) {
      const phones = (b.phones as string[]).map(normalizePhone);
      if (phones.some((p) => !p)) return bad("Ce numéro n'est pas un numéro français valide.");
      patch.phones = [...new Set(phones as string[])];
    }
    if ("status" in b) {
      if (!(b.status in STATUSES)) return bad("Statut inconnu.");
      patch.status = b.status as Status;
    }
    const prospect = await patchFor(await requireSpace(), id, (p) => ({
      ...patch,
      ...(patch.status && patch.status !== p.status ? { activities: withActivity(p, STATUSES[patch.status].label) } : {}),
    }));
    return NextResponse.json({ prospect });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
