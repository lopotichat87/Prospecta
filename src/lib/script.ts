// Trame d'appel propre à chaque commerce, construite à partir de sa fiche et de son métier.
// Rien n'est envoyé : tout est calculé à l'affichage, donc toujours à jour avec le suivi et les notes.
import { CATEGORIES, type CategoryKey } from "./categories";
import { isMobile } from "./contact";
import type { Prospect } from "./pipeline";

type Sector = {
  activity: string; // comment vivent ces commerces
  visits: string; // rythme de passage des clients
  bestTime: string; // quand appeler
  avoid: string; // quand ne pas appeler
  questions: string[]; // questions de découverte
  objection: [string, string]; // objection typique du métier et réponse
  benefit: string; // ce que Klubbi change concrètement pour eux
};

export const SECTORS: Record<CategoryKey, Sector> = {
  restaurant: {
    activity: "Service du midi et du soir, clientèle d'habitués du quartier et de bureaux.",
    visits: "1 à 4 fois par mois pour un habitué",
    bestTime: "entre 15 h et 17 h 30",
    avoid: "le service, de 11 h 30 à 14 h 30 et après 18 h 30",
    questions: ["Vous avez beaucoup d'habitués le midi, ou c'est surtout du passage ?", "Quand un client n'est pas revenu depuis un mois, vous avez un moyen de le relancer ?"],
    objection: ["« Mes clients viennent pour la cuisine, pas pour une carte. »", "Justement, la carte ne change rien à la cuisine : elle donne juste une raison de choisir chez vous plutôt qu'à côté le jour où ils hésitent."],
    benefit: "les clients du midi reviennent chez vous plutôt que de tester une nouvelle adresse",
  },
  fast_food: {
    activity: "Beaucoup de volume, des tickets moyens bas, une clientèle jeune souvent sur téléphone.",
    visits: "chaque semaine pour les réguliers",
    bestTime: "entre 15 h et 17 h",
    avoid: "les rushs de 11 h 30 à 14 h et de 18 h 30 à 21 h 30",
    questions: ["Vous faites plutôt sur place, à emporter ou en livraison ?", "La livraison vous prend combien de commission par commande ?"],
    objection: ["« Je suis déjà sur Uber Eats. »", "Les plateformes prennent jusqu'à 30 %. La carte pousse vos clients à venir chercher sur place, sans commission."],
    benefit: "les réguliers reviennent sur place au lieu de commander via les plateformes",
  },
  pizzeria: {
    activity: "Beaucoup de vente à emporter et de livraison, surtout le soir et le week-end.",
    visits: "2 à 4 fois par mois pour les familles",
    bestTime: "entre 14 h 30 et 17 h 30",
    avoid: "après 18 h et le vendredi ou samedi soir",
    questions: ["La plupart de vos commandes, c'est sur place, à emporter ou en livraison ?", "Vous avez déjà essayé une carte « 10 pizzas achetées, 1 offerte » ?"],
    objection: ["« Mes clients commandent par téléphone. »", "Ils scannent la carte au moment de récupérer la pizza : ça ne change rien à la prise de commande."],
    benefit: "c'est à vous qu'ils pensent le soir où personne ne veut cuisiner",
  },
  food_truck: {
    activity: "Emplacements qui changent selon les jours, clientèle de bureaux et d'événements.",
    visits: "chaque semaine sur le même emplacement",
    bestTime: "en milieu d'après-midi, une fois le camion rangé",
    avoid: "de 11 h à 14 h, pendant le service",
    questions: ["Vos clients savent comment vous retrouver d'une semaine à l'autre ?", "Vous prévenez comment quand vous changez d'emplacement ?"],
    objection: ["« Je n'ai pas de comptoir pour une affiche. »", "Un QR code collé sur le camion ou sur la caisse suffit."],
    benefit: "vous pouvez prévenir vos clients de votre emplacement du jour",
  },
  cafe: {
    activity: "Petits tickets répétés chaque jour, une clientèle de quartier et de passage.",
    visits: "plusieurs fois par semaine",
    bestTime: "entre 14 h et 16 h",
    avoid: "le rush du matin avant 10 h et le midi",
    questions: ["Vous avez déjà une carte à tamponner ?", "Combien de vos clients viennent tous les jours, à votre avis ?"],
    objection: ["« Mon ticket moyen est trop petit pour offrir quelque chose. »", "Un café offert au 10e, c'est 10 % de remise seulement pour ceux qui reviennent vraiment."],
    benefit: "le client de passage devient un habitué",
  },
  bar: {
    activity: "Activité surtout en fin de journée et le week-end, clientèle d'habitués.",
    visits: "chaque semaine pour les habitués",
    bestTime: "entre 15 h et 17 h, avant l'ouverture ou le début de soirée",
    avoid: "les soirées et le lendemain matin",
    questions: ["Vos soirées calmes, c'est quels jours ?", "Vous communiquez comment sur vos événements ?"],
    objection: ["« Je connais tous mes habitués. »", "Klubbi vous aide à remplir les soirées creuses en leur envoyant une offre ce jour-là."],
    benefit: "vous remplissez les soirées creuses avec vos propres habitués",
  },
  bakery: {
    activity: "Passages quotidiens, pic le matin et en fin de journée, beaucoup d'habitués du quartier.",
    visits: "presque tous les jours",
    bestTime: "entre 13 h 30 et 16 h",
    avoid: "avant 10 h et après 17 h",
    questions: ["Vous avez déjà eu une carte à tamponner ? Elle marchait bien ?", "Une boulangerie qui ouvre à côté, ça vous est déjà arrivé ?"],
    objection: ["« Mes clients reviennent déjà tous les jours. »", "Alors ça ne vous coûte presque rien, et ça les garde le jour où une autre boulangerie ouvre dans la rue."],
    benefit: "vos habitués restent chez vous même si une autre boulangerie ouvre à côté",
  },
  hair: {
    activity: "Travail sur rendez-vous, une clientèle fidèle mais qui revient toutes les 4 à 8 semaines.",
    visits: "toutes les 4 à 8 semaines",
    bestTime: "en milieu de matinée en semaine, entre deux clients",
    avoid: "le samedi, la journée la plus chargée",
    questions: ["Vous prenez vos rendez-vous comment, par téléphone ou par une appli ?", "Quand une cliente ne revient pas, vous le remarquez ?"],
    objection: ["« Mes clientes réservent déjà sur Planity. »", "Klubbi ne remplace pas la réservation : il rappelle aux clients de revenir et les récompense quand ils le font."],
    benefit: "un client qui tarde à revenir reçoit un rappel avant d'aller ailleurs",
  },
  beauty: {
    activity: "Soins sur rendez-vous, paniers élevés, une clientèle surtout féminine et attachée à son institut.",
    visits: "toutes les 3 à 6 semaines",
    bestTime: "en milieu de matinée ou en début d'après-midi en semaine",
    avoid: "le samedi et la fin de journée",
    questions: ["Vos clientes viennent pour un soin précis ou elles en essaient plusieurs ?", "Vous avez déjà fait des cartes cadeaux ou des forfaits ?"],
    objection: ["« Je fais déjà des forfaits. »", "Les forfaits se paient d'avance ; la carte récompense celles qui reviennent, sans les engager."],
    benefit: "le lien avec vos clientes se garde entre deux soins",
  },
  nails: {
    activity: "Rendez-vous réguliers pour remplissage, clientèle fidèle mais très sollicitée par la concurrence.",
    visits: "toutes les 3 à 4 semaines",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi et la fin d'après-midi",
    questions: ["Vos clientes reviennent chez vous pour chaque remplissage ?", "Vous communiquez sur Instagram ?"],
    objection: ["« Il y a des ongleries partout, je ne peux pas les retenir. »", "C'est justement pour ça : une pose offerte au 8e passage, c'est une raison de ne pas aller à côté."],
    benefit: "vos clientes reviennent pour chaque remplissage au lieu d'aller à côté",
  },
  florist: {
    activity: "Ventes très concentrées sur les fêtes, et une clientèle régulière plus réduite le reste de l'année.",
    visits: "surtout aux fêtes, plus rarement le reste de l'année",
    bestTime: "en début d'après-midi en semaine",
    avoid: "les semaines de la Saint-Valentin, de la fête des mères et de la Toussaint",
    questions: ["Après la fête des mères, vous revoyez ces clients dans l'année ?", "Vous avez des clients qui viennent chaque semaine ?"],
    objection: ["« Mes clients ne viennent qu'aux fêtes. »", "La carte leur rappelle de passer entre deux fêtes, par exemple avec un bouquet offert au 6e achat."],
    benefit: "les clients des fêtes reviennent aussi le reste de l'année",
  },
  butcher: {
    activity: "Clientèle de quartier fidèle, paniers élevés, gros pics aux fêtes.",
    visits: "chaque semaine pour les familles",
    bestTime: "entre 14 h et 16 h",
    avoid: "le samedi matin et les veilles de fêtes",
    questions: ["Vos clients des fêtes, vous les revoyez le reste de l'année ?", "Vous faites aussi traiteur ou des plats à emporter ?"],
    objection: ["« Je ne fais pas de remise sur la viande. »", "La récompense peut être un plat préparé ou une marinade maison, pas forcément une remise."],
    benefit: "les clients des fêtes deviennent des clients de la semaine",
  },
  grocery: {
    activity: "Commerce de proximité, arrivages réguliers, une clientèle qui passe souvent.",
    visits: "chaque semaine",
    bestTime: "en début d'après-midi en semaine",
    avoid: "la fin de journée et le samedi",
    questions: ["Quand vous recevez un arrivage, vous prévenez vos clients comment ?", "Vous organisez des dégustations ?"],
    objection: ["« Je fais déjà des promos. »", "Les promos profitent à tout le monde ; la carte ne récompense que ceux qui reviennent."],
    benefit: "vous prévenez vos clients quand un arrivage tombe",
  },
};

export type CallScript = {
  facts: string[];
  phoneFacts: string[];
  warning: string | null;
  steps: { title: string; lines: string[] }[];
  objections: [string, string][];
  voicemail: string;
};

export function buildScript(p: Prospect, caller: string): CallScript {
  const key = (p.category in SECTORS ? p.category : "restaurant") as CategoryKey;
  const s = SECTORS[key], c = CATEGORIES[key];
  const me = caller || "moi";
  const insta = p.socials.some((x) => /instagram/.test(x));
  const mobile = p.phones[0] ? isMobile(p.phones[0]) : false;
  const where = p.city ? ` à ${p.city}` : "";

  const facts = [
    `${p.name} : ${c.one}${where}. ${s.activity}`,
    `Ses clients reviennent ${s.visits}.`,
    p.manager ? `Gérant déclaré au registre : ${p.manager}. Demande-le par son nom.` : "Pas de gérant connu : demande le ou la responsable.",
    p.website ? "A un site : jette un œil à sa carte ou ses tarifs avant d'appeler." : "Pas de site trouvé : un outil simple, sans technique, lui parlera.",
    ...(insta ? ["Actif sur Instagram : parle de la carte comme d'un moyen de faire revenir ses abonnés en boutique."] : []),
    ...(p.contacts ? [`Déjà contacté ${p.contacts} fois. Relis tes notes et l'historique.`] : []),
  ];

  const phoneFacts = [
    `Appelle ${s.bestTime}. Évite ${s.avoid}.`,
    p.phones[0] ? (mobile ? "Le numéro est un mobile : c'est souvent le patron qui répond." : "Le numéro est un fixe : tu tomberas peut-être sur un employé, demande quand rappeler.") : "Aucun numéro trouvé : cherche-le sur Google Maps, puis ajoute-le dans la fiche.",
  ];

  const again = p.status === "callback" || p.status === "no_answer" || p.status === "contacted";
  const steps = [
    {
      title: "Te présenter",
      lines: [
        `Bonjour, ${me} de Klubbi. ${p.manager ? `Je parle bien à ${p.manager} ?` : `Je parle bien au responsable de ${p.name} ?`}`,
        p.status === "callback" ? "Je vous rappelle comme convenu, vous avez deux minutes ?" : again ? "Je vous avais appelé il y a quelques jours, vous avez deux minutes ?" : "Je serai bref, vous avez deux minutes ?",
      ],
    },
    {
      title: "Comprendre son commerce",
      lines: [`J'aide les ${c.label.toLowerCase()} à faire revenir leurs clients. Dans votre métier, ${c.hook}.`, ...s.questions, "Vous avez une carte de fidélité aujourd'hui ?"],
    },
    {
      title: "Présenter Klubbi",
      lines: [
        `Klubbi met votre carte de fidélité dans le téléphone de vos clients. Ils scannent un QR code au comptoir, sans application à installer.`,
        `Pour ${p.name}, on pourrait partir sur ${c.reward}. Et concrètement, ${s.benefit}.`,
      ],
    },
    {
      title: "Proposer la démo",
      lines: ["Je peux vous montrer votre carte en 15 minutes, par téléphone ou en visio. L'essai est gratuit pendant 7 jours.", "Plutôt en début de semaine ou en fin de semaine ?"],
    },
  ];

  const objections: [string, string][] = [
    s.objection,
    ["« C'est combien ? »", "L'essai est gratuit 7 jours, sans engagement. Ensuite le tarif dépend du nombre d'établissements, on fait le devis ensemble pendant la démo."],
    ["« Mes clients ne vont pas s'en servir. »", "Il n'y a rien à installer : un scan et la carte se range dans le téléphone. Si un client l'oublie, vous le retrouvez par son prénom ou son numéro."],
    ["« J'ai déjà une carte en carton. »", `Gardez la même règle, par exemple ${c.reward}. La différence : elle ne se perd pas, et elle relance les clients qui ne reviennent plus.`],
    ["« Je n'ai pas le temps. »", `Je comprends. Je vous rappelle ${s.bestTime.replace(/^entre /, "plutôt entre ").replace(/^en /, "plutôt en ")} ? Ça prend 15 minutes.`],
    ["« Envoyez-moi un mail. »", "Avec plaisir. Je vous l'envoie maintenant ; je vous rappelle jeudi pour en parler deux minutes ?"],
  ];

  const voicemail = `Bonjour, ${me} de Klubbi. J'appelle ${p.name} au sujet d'une carte de fidélité sur téléphone pour les ${c.label.toLowerCase()}, par exemple ${c.reward}. Je vous rappelle ${s.bestTime.replace(/^entre /, "demain entre ").replace(/^en /, "demain en ").replace(/ en semaine$/, "")}, ou vous pouvez me joindre à ce numéro. Bonne journée.`;

  return {
    facts, phoneFacts,
    warning: p.opposed ? "Cette entreprise s'oppose à la prospection commerciale au registre national. Mieux vaut ne pas la démarcher." : null,
    steps, objections, voicemail,
  };
}

export const scriptText = (sc: CallScript) =>
  sc.steps.map((s, i) => `${i + 1}. ${s.title}\n${s.lines.map((l) => `- ${l}`).join("\n")}`).join("\n\n") +
  "\n\nObjections\n" + sc.objections.map(([q, a]) => `${q}\n${a}`).join("\n\n") +
  `\n\nMessage vocal\n${sc.voicemail}`;
