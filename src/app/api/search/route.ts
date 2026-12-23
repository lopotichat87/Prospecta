import { NextRequest, NextResponse } from "next/server";
import { runImport } from "@/lib/importer";
import { requireSpace } from "@/lib/space-server";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const { code, radius, categories, chains } = (await req.json()) as { code: string; radius: number; categories: string[]; chains?: boolean };
    return NextResponse.json(await runImport(await requireSpace(), String(code || ""), Number(radius) || 0, categories || [], !!chains));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
