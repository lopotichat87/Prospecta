// Espace de la personne connectée. Serveur uniquement.
import { cookies } from "next/headers";
import { config } from "./config";
import { asSpace, OWNER, SPACE_COOKIE, type Space } from "./spaces";
import { putDocs, store } from "./store";

export async function currentSpace(): Promise<Space | null> {
  return asSpace((await cookies()).get(SPACE_COOKIE)?.value);
}
export async function requireSpace(): Promise<Space> {
  const s = await currentSpace();
  if (!s) throw new Error("Entre ton code d'accès.");
  return s;
}

// Prénom utilisé dans les scripts et affiché en haut
export async function spaceName(space: Space): Promise<string | null> {
  const d = await store().get("espaces", space);
  return (d?.name as string) || (space === OWNER ? config.caller : null);
}
export const setSpaceName = (space: Space, name: string) => putDocs("espaces", [{ id: space, name } as { id: string }]);
