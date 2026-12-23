import { NextRequest, NextResponse } from "next/server";
import { prospectsOf, type Prospect } from "@/lib/db";
import { lastSearch } from "@/lib/last-search";
import { requireSpace, spaceName } from "@/lib/space-server";
import { store } from "@/lib/store";

// Champs inutiles à l'écran, retirés pour alléger les grandes listes
const slim = (p: Prospect) => ({ ...p, refs: undefined, sources: undefined, siret: undefined, updated_at: undefined });

// ?vue=recherche : les commerces de la dernière recherche. ?vue=suivi : ceux déjà contactés.
export async function GET(req: NextRequest) {
  try {
    const space = await requireSpace();
    const meta = { store: store().kind, caller: (await spaceName(space)) || space };
    if (req.nextUrl.searchParams.get("vue") === "recherche") {
      const r = await lastSearch(space);
      return NextResponse.json({ prospects: (r?.prospects || []).map(slim), search: r?.search || null, meta });
    }
    return NextResponse.json({ prospects: (await prospectsOf(space)).filter((p) => p.status !== "new").map(slim), search: null, meta });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
