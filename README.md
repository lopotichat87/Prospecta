# Prospecteur

Trouver les commerçants d'une ville, leur numéro et leur email, puis suivre qui a été contacté pour leur proposer la carte de fidélité [Klubbi](https://klubbi.fr).

L'app n'envoie rien : tu contactes de ton côté, avec un script d'appel prêt pour chaque commerce, puis tu notes le résultat.

## Les espaces

On entre avec un code : `anisjjb`, `rxnprime` ou `adel` (liste dans `src/lib/spaces.ts`, affichée sur la page d'entrée). Chaque espace a sa dernière recherche, ses statuts, ses notes, ses rappels et son historique. Les coordonnées et les horaires des commerces sont communs. Les codes séparent les suivis, ils ne protègent pas les données : en ligne, garde aussi `APP_PASSWORD`.

## Les deux fenêtres

- **Recherche** : une ville (ou un rayon de 2, 5 ou 10 km), un ou plusieurs métiers, et les commerces s'affichent dans la liste et sur la carte.
- **Suivi** : tous ceux dont tu as noté l'avancement (contacté, pas de réponse, à rappeler, intéressé, démo prévue, client, pas intéressé), avec dates de rappel et notes.

## Lancer

```bash
npm install
npm run dev -- -p 3001
```

Puis http://localhost:3001. Choisis ton espace avec son code.

## D'où viennent les données

| Source | Ce qu'elle apporte |
| --- | --- |
| [Overture Maps](https://overturemaps.org) | La base principale : nom, adresse, téléphone, email, site |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Compléments et horaires. Souvent saturé : la recherche continue sans lui |
| [Recherche d'entreprises](https://recherche-entreprises.api.gouv.fr) | Gérant, SIRET, fermetures, opposition à la prospection |
| [API Géo](https://geo.api.gouv.fr) | Villes et contours |
| Sites des commerces | Emails et numéros manquants, lus après la recherche ; horaires, lus à l'ouverture d'une fiche |

Le fond de carte vient d'[OpenFreeMap](https://openfreemap.org). Aucune clé n'est nécessaire.

Les grandes enseignes et les commerces sans aucun contact sont laissés de côté. Relancer une recherche complète les fiches sans toucher au suivi.

## Où sont les données

Sans clés Firebase : dans `.data/prospecteur.json`, sur ton ordinateur.

Avec Firebase (projet `prospecteur-12b6e`, base Firestore en Europe, règles de `firestore.rules`) :

1. Paramètres du projet > Comptes de service > Générer une nouvelle clé privée.
2. `node scripts/brancher-firebase.mjs` : lit la clé dans Téléchargements, copie les données de l'ordinateur, puis remplit `.env.local`.
3. Relance l'app.

Les fiches sont rangées en 64 paquets compressés (collection `fiches`) pour rester dans l'offre gratuite. En ligne, Firebase est obligatoire, ainsi que `APP_PASSWORD`.

## Prospection : à savoir

- Une fiche signalée « opposition à la prospection » correspond à une entreprise qui a demandé à ne pas être démarchée à partir du registre.
- Par email, présente-toi, écris pour leur activité professionnelle et propose un moyen simple de refuser.
- Quelqu'un refuse : note « Pas intéressé » et ne le recontacte pas.

## Structure

```
src/lib/sources/     une source par fichier, et la fusion des doublons
src/lib/importer.ts  recherche complète, de la ville aux fiches
src/lib/enrich.ts    lecture des sites des commerces
src/lib/store.ts     Firestore ou fichier local
src/lib/categories.ts métiers et arguments Klubbi
src/components/      carte, formulaire, liste, fiche
```
