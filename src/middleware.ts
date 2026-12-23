import { NextRequest, NextResponse } from "next/server";
import { asSpace, SPACE_COOKIE } from "@/lib/spaces";

// Sans code d'accès : la page d'entrée pour les fenêtres, un refus pour les données
function enter(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (asSpace(req.cookies.get(SPACE_COOKIE)?.value) || path === "/acces" || path === "/api/acces" || path.startsWith("/_next/")) return NextResponse.next();
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Entre ton code d'accès.", access: true }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/acces"; url.search = "";
  return NextResponse.redirect(url);
}

// On entre avec le nom de son espace, sans mot de passe : quiconque a l'adresse du site peut entrer.
export function middleware(req: NextRequest) {
  // Un autre site ouvert dans le navigateur ne doit pas pouvoir agir ici
  const site = req.headers.get("sec-fetch-site");
  if (req.method !== "GET" && site && !["same-origin", "none"].includes(site)) return new NextResponse("Refusé", { status: 403 });
  if (process.env.NODE_ENV === "development") {
    // Seulement depuis cet ordinateur : sans mot de passe, le reste du réseau n'a rien à faire ici
    const host = (req.headers.get("host") || "").replace(/:\d+$/, "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(host) ? enter(req) : new NextResponse("Accessible seulement depuis cet ordinateur", { status: 403 });
  }
  return enter(req);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
