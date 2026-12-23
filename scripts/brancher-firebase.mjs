// Branche l'app sur Firebase, puis y copie les données de cet ordinateur.
// À lancer une fois la clé privée téléchargée depuis la console : node scripts/brancher-firebase.mjs [fichier.json]
// N'affiche jamais la clé. Relançable : ce qui est déjà dans Firebase n'est pas remplacé.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROJET = "prospecteur-12b6e";
const root = path.join(import.meta.dirname, "..");
const stop = (m) => { console.error(m); process.exit(1); };

const file = process.argv[2] || ["Downloads", "Desktop"].map((d) => path.join(os.homedir(), d))
  .flatMap((d) => fs.readdirSync(d).filter((f) => f.startsWith(PROJET) && f.endsWith(".json")).map((f) => path.join(d, f))).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
if (!file) stop(`Aucune clé ${PROJET}-….json dans Téléchargements ni sur le Bureau. Génère-la dans Firebase, puis relance.`);
const key = JSON.parse(fs.readFileSync(file, "utf8"));
if (key.project_id !== PROJET || !key.client_email || !key.private_key) stop("Ce fichier n'est pas la clé du projet " + PROJET + ".");

const vars = { FIREBASE_PROJECT_ID: key.project_id, FIREBASE_CLIENT_EMAIL: key.client_email, FIREBASE_PRIVATE_KEY: JSON.stringify(key.private_key) };
Object.assign(process.env, { ...vars, FIREBASE_PRIVATE_KEY: key.private_key });

const { store } = await import("../src/lib/store.ts");
const s = store();
if (s.kind !== "firestore") stop("La clé semble incomplète.");
const local = JSON.parse(fs.readFileSync(path.join(root, ".data/prospecteur.json"), "utf8"));
for (const coll of ["espaces", "recherches", "suivis", "prospects"]) {
  const docs = Object.values(local[coll] || {});
  const there = new Set((await s.all(coll)).map((d) => d.id));
  const todo = docs.filter((d) => !there.has(d.id));
  if (todo.length) await s.put(coll, todo);
  const after = new Map((await s.all(coll)).map((d) => [d.id, d]));
  const missing = docs.filter((d) => !after.has(d.id)).length;
  const sorted = (o) => JSON.stringify(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  const diff = todo.filter((d) => coll === "prospects" && after.has(d.id) && sorted(after.get(d.id)) !== sorted(d)).length;
  if (missing || diff) stop(`${coll} : ${missing} manquants, ${diff} différents. Rien n'est perdu sur l'ordinateur, relance.`);
  console.log(`${coll} : ${docs.length} vérifiés, dont ${todo.length} copiés`);
}

// Le branchement se fait en dernier : si la copie échoue, l'app continue avec les données de l'ordinateur
const envFile = path.join(root, ".env.local");
let env = fs.readFileSync(envFile, "utf8");
for (const [k, v] of Object.entries(vars)) {
  const line = new RegExp(`^${k}=.*$`, "m");
  env = line.test(env) ? env.replace(line, () => `${k}=${v}`) : `${env.trimEnd()}\n${k}=${v}\n`;
}
fs.writeFileSync(envFile, env, { mode: 0o600 });
console.log("Terminé : Prospecta est branché sur Firebase.");
process.exit(0);
