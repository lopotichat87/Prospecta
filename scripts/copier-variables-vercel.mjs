// Copie dans le presse-papiers les 3 variables à coller dans Vercel. N'affiche jamais la clé.
// Lancer : node scripts/copier-variables-vercel.mjs
import { execFileSync } from "node:child_process";
import path from "node:path";
process.loadEnvFile(path.join(import.meta.dirname, "../.env.local"));
const { FIREBASE_PROJECT_ID: id, FIREBASE_CLIENT_EMAIL: mail, FIREBASE_PRIVATE_KEY: key } = process.env;
if (!id || !mail || !key || key.length < 500) { console.error("Firebase n'est pas branché : lance d'abord scripts/brancher-firebase.mjs."); process.exit(1); }
// Fenêtres du Mac, plus simples que le terminal
const ask = (script) => {
  try { return execFileSync("osascript", ["-e", `tell application "System Events"\nactivate\n${script}\nend tell`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { console.log("Fenêtre fermée, rien n'a été copié."); process.exit(1); }
};
execFileSync("pbcopy", { input: `FIREBASE_PROJECT_ID="${id}"\nFIREBASE_CLIENT_EMAIL="${mail}"\nFIREBASE_PRIVATE_KEY=${JSON.stringify(key.replace(/\\n/g, "\n"))}\n` });
console.log("Copié.");
ask(`display dialog "C'est copié !" & return & return & "1. Va sur la page Vercel." & return & "2. Clique dans la case Key." & return & "3. Appuie sur Cmd + V." & return & "4. Clique sur Save." with title "Prospecta" buttons {"Compris"} default button "Compris"`);
