import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import { gunzipSync, gzipSync } from "zlib";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

// Stockage : Firestore si les clés FIREBASE_* sont remplies, sinon un fichier sur ce Mac (.data/prospecteur.json).
// Serveur uniquement.
export type Coll = "prospects" | "recherches" | "suivis" | "espaces";
export type Doc = { id: string } & Record<string, unknown>;

interface Store {
  kind: "firestore" | "local";
  all(coll: Coll): Promise<Doc[]>;
  get(coll: Coll, id: string): Promise<Doc | null>;
  put(coll: Coll, docs: Doc[]): Promise<void>; // crée ou fusionne
  remove(coll: Coll, ids: string[]): Promise<void>;
}

const LOCAL_FILE = path.join(process.cwd(), ".data", "prospecteur.json");

export function firebaseConfigured() {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  return !!FIREBASE_PROJECT_ID && !!FIREBASE_CLIENT_EMAIL && !!FIREBASE_PRIVATE_KEY && FIREBASE_PRIVATE_KEY.length > 500;
}

// Firestore compte chaque document lu ou écrit (50 000 lectures par jour en gratuit) : les fiches, par milliers,
// sont regroupées en 64 paquets compressés. Tout relire coûte 64 lectures au lieu d'une par commerce.
const PACKED: Coll = "prospects";
const PACKS = 64;
const packOf = (id: string) => String(createHash("md5").update(id).digest()[0] % PACKS).padStart(2, "0");
type Pack = Record<string, Doc>;
const unpack = (d: FirebaseFirestore.DocumentSnapshot): Pack => (d.exists ? JSON.parse(gunzipSync(d.get("gz") as Buffer).toString("utf8")) : {});

function firestoreStore(): Store {
  let app = getApps()[0];
  if (!app) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    app = process.env.FIRESTORE_EMULATOR_HOST
      ? initializeApp({ projectId: projectId || "demo-prospecteur" })
      : initializeApp({
          credential: cert({ projectId, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n") }),
        });
  }
  const db: Firestore = getFirestore(app);
  const toDoc = (d: FirebaseFirestore.DocumentSnapshot) => ({ ...d.data(), id: d.id }) as Doc;
  const packs = db.collection("fiches");
  // Relit et réécrit chaque paquet touché dans une transaction : deux modifications en même temps ne s'écrasent pas
  const editPacks = async (ids: string[], edit: (pack: Pack, id: string) => void) => {
    const groups = new Map<string, string[]>();
    for (const id of ids) groups.set(packOf(id), [...(groups.get(packOf(id)) || []), id]);
    const todo = [...groups];
    for (let i = 0; i < todo.length; i += 8) {
      await Promise.all(todo.slice(i, i + 8).map(([key, list]) => db.runTransaction(async (t) => {
        const pack = unpack(await t.get(packs.doc(key)));
        list.forEach((id) => edit(pack, id));
        t.set(packs.doc(key), { gz: gzipSync(JSON.stringify(pack)), n: Object.keys(pack).length });
      }, { maxAttempts: 10 })));
    }
  };
  return {
    kind: "firestore",
    all: async (c) => c === PACKED ? (await packs.get()).docs.flatMap((d) => Object.values(unpack(d))) : (await db.collection(c).get()).docs.map(toDoc),
    get: async (c, id) => {
      if (c === PACKED) return unpack(await packs.doc(packOf(id)).get())[id] || null;
      const d = await db.collection(c).doc(id).get();
      return d.exists ? toDoc(d) : null;
    },
    put: async (c, docs) => {
      if (c === PACKED) {
        const patches = new Map<string, Doc>();
        for (const d of docs) patches.set(d.id, { ...patches.get(d.id), ...d });
        return editPacks([...patches.keys()], (pack, id) => { pack[id] = { ...pack[id], ...patches.get(id)! }; });
      }
      for (let i = 0; i < docs.length; i += 400) {
        const batch = db.batch();
        for (const { id, ...data } of docs.slice(i, i + 400)) {
          batch.set(db.collection(c).doc(id), JSON.parse(JSON.stringify(data)), { merge: true });
        }
        await batch.commit();
      }
    },
    remove: async (c, ids) => {
      if (c === PACKED) return editPacks(ids, (pack, id) => { delete pack[id]; });
      for (let i = 0; i < ids.length; i += 400) {
        const batch = db.batch();
        ids.slice(i, i + 400).forEach((id) => batch.delete(db.collection(c).doc(id)));
        await batch.commit();
      }
    },
  };
}

function localStore(): Store {
  if (process.env.VERCEL) throw new Error("Firebase n'est pas configuré : ajoute FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL et FIREBASE_PRIVATE_KEY dans Vercel.");
  type Data = Record<Coll, Record<string, Doc>>;
  const data: Data = { prospects: {}, recherches: {}, suivis: {}, espaces: {}, ...(fs.existsSync(LOCAL_FILE) ? JSON.parse(fs.readFileSync(LOCAL_FILE, "utf8")) : {}) };
  const save = () => {
    fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_FILE + ".tmp", JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(LOCAL_FILE + ".tmp", LOCAL_FILE); // remplacement atomique : jamais de fichier à moitié écrit
  };
  const copy = <T,>(x: T): T => structuredClone(x);
  return {
    kind: "local",
    all: async (c) => copy(Object.values(data[c])),
    get: async (c, id) => (data[c][id] ? copy(data[c][id]) : null),
    put: async (c, docs) => {
      for (const d of docs) data[c][d.id] = { ...data[c][d.id], ...JSON.parse(JSON.stringify(d)) };
      save();
    },
    remove: async (c, ids) => {
      ids.forEach((id) => delete data[c][id]);
      save();
    },
  };
}

// globalThis : une seule instance, partagée entre les routes et conservée au rechargement à chaud
const g = globalThis as unknown as { __store4?: Store; __cache?: Map<Coll, { at: number; docs: Map<string, Doc> }> };

export function store(): Store {
  return (g.__store4 ??= firebaseConfigured() ? firestoreStore() : localStore());
}

// Firestore facture chaque lecture : on garde la liste en mémoire un court moment.
const TTL = 30000;
const cache = () => (g.__cache ??= new Map());

export async function cachedAll<T extends { id: string }>(coll: Coll): Promise<T[]> {
  const hit = cache().get(coll);
  if (hit && Date.now() - hit.at < TTL) return [...hit.docs.values()] as unknown as T[];
  const docs = await store().all(coll);
  cache().set(coll, { at: Date.now(), docs: new Map(docs.map((d) => [d.id, d])) });
  return docs as unknown as T[];
}

export async function putDocs<T extends { id: string }>(coll: Coll, docs: (Partial<T> & { id: string })[]) {
  if (!docs.length) return;
  await store().put(coll, docs as Doc[]);
  const c = cache().get(coll);
  if (c) for (const d of docs) c.docs.set(d.id, { ...c.docs.get(d.id), ...d } as Doc);
}

export async function removeDocs(coll: Coll, ids: string[]) {
  if (!ids.length) return;
  await store().remove(coll, ids);
  const c = cache().get(coll);
  if (c) ids.forEach((id) => c.docs.delete(id));
}
