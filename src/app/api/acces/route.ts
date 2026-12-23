import { NextRequest, NextResponse } from "next/server";
import { setSpaceName, spaceName } from "@/lib/space-server";
import { asSpace, SPACE_COOKIE } from "@/lib/spaces";

// Ouvre un espace avec son code. La première fois, demande le prénom pour les scripts.
export async function POST(req: NextRequest) {
  try {
    const b = (await req.json()) as { code?: string; name?: string };
    const space = asSpace(String(b.code || ""));
    if (!space) return NextResponse.json({ error: "Ce code n'existe pas." }, { status: 400 });
    const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 30);
    if (name) await setSpaceName(space, name);
    else if (!(await spaceName(space))) return NextResponse.json({ needName: true });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SPACE_COOKIE, space, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 365 * 86400 });
    return res;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
