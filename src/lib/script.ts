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
  legal?: string; // règle propre au métier, à connaître avant d'appeler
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
  car_wash: {
    activity: "Lavage à la main, portique ou libre-service, avec une activité qui dépend beaucoup de la météo.",
    visits: "toutes les 2 à 6 semaines, plus souvent pour les VTC et les taxis",
    bestTime: "en milieu de matinée en semaine, ou un jour de pluie",
    avoid: "le samedi, le dimanche matin et les premiers beaux jours",
    questions: ["Vous avez du personnel sur place, ou c'est surtout du libre-service ?", "Vous avez des VTC, des taxis ou des entreprises qui reviennent souvent ?", "Quand il fait mauvais pendant deux semaines, comment vous faites revenir les clients ensuite ?"],
    objection: ["« Les gens viennent quand la voiture est sale, c'est tout. »", "C'est vrai, mais ils ont le choix entre plusieurs lavages. Un lavage offert au 8e passage, c'est une raison de faire le détour jusqu'à chez vous."],
    benefit: "vos clients reviennent chez vous au lieu de s'arrêter au lavage le plus proche",
  },
  dessert: {
    activity: "Clientèle jeune, petits paniers, activité forte l'après-midi et aux beaux jours.",
    visits: "une à plusieurs fois par mois",
    bestTime: "en fin de matinée en semaine",
    avoid: "le mercredi, le week-end et la sortie des cours",
    questions: ["Vos clients viennent surtout du lycée ou des bureaux à côté ?", "En hiver, vous faites comment pour les faire revenir ?"],
    objection: ["« Ma clientèle change tout le temps. »", "Ceux du quartier reviennent s'ils ont une raison de le faire. Une boisson offerte au 8e passage, ça parle tout de suite aux jeunes."],
    benefit: "vos clients finissent leur carte chez vous au lieu de tester la boutique d'à côté",
  },
  cosmetics: {
    activity: "Achats de réassort et cadeaux, avec une forte concurrence des chaînes et d'internet.",
    visits: "tous les 2 à 3 mois",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi et les semaines avant Noël",
    questions: ["Vos clientes rachètent leurs produits chez vous ou en ligne ?", "Vous savez quand une cliente arrive au bout de son produit ?"],
    objection: ["« Elles trouvent moins cher sur internet. »", "Vous avez le conseil, et la carte ajoute une récompense qu'elles perdent en achetant ailleurs."],
    benefit: "vos clientes rachètent chez vous plutôt qu'en ligne",
  },
  tattoo: {
    activity: "Sur rendez-vous, avec beaucoup de demandes par Instagram et une clientèle attachée à l'artiste.",
    visits: "une à deux fois par an, plus souvent pour les bijoux",
    bestTime: "en fin de matinée en semaine",
    avoid: "l'après-midi, pendant les séances",
    questions: ["Vos clients reviennent pour d'autres pièces ?", "Le piercing et les bijoux, ça vous amène du passage régulier ?"],
    objection: ["« On ne se fait pas tatouer toutes les semaines. »", "C'est vrai. La carte marche surtout pour les bijoux, les soins et le parrainage des amis."],
    benefit: "vos clients pensent à vous pour la pièce suivante et en parlent autour d'eux",
  },
  fitness: {
    activity: "Abonnements ou cours à la carte, avec des départs fréquents après la rentrée et janvier.",
    visits: "une à trois fois par semaine pour les assidus",
    bestTime: "entre 14 h et 16 h 30",
    avoid: "les cours du midi et du soir, après 17 h 30",
    questions: ["Vous vendez plutôt des abonnements ou des séances à la carte ?", "Quand quelqu'un ne vient plus depuis trois semaines, vous le voyez ?"],
    objection: ["« Ils sont déjà abonnés. »", "La carte sert à les faire venir, pas à les faire payer. Un abonné qui vient souvent, c'est un abonné qui reste."],
    benefit: "vous repérez ceux qui décrochent et vous leur donnez une raison de revenir",
  },
  pet_groomer: {
    activity: "Sur rendez-vous, une clientèle régulière très attachée à la personne qui s'occupe de son animal.",
    visits: "toutes les 4 à 8 semaines",
    bestTime: "entre 12 h et 14 h",
    avoid: "le samedi et la journée, quand il ou elle a un chien sur la table",
    questions: ["Vos clients reprennent rendez-vous en partant, ou ils vous rappellent ?", "Vous en avez qui laissent passer six mois entre deux toilettages ?"],
    objection: ["« Mes clients sont déjà fidèles. »", "Tant mieux : la carte les remercie, et elle rappelle aux autres de reprendre rendez-vous."],
    benefit: "vos clients reprennent rendez-vous à temps au lieu de laisser passer des mois",
  },
  pet_store: {
    activity: "Rachats réguliers de nourriture et d'accessoires, avec une forte concurrence d'internet et des grandes surfaces.",
    visits: "environ une fois par mois",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi",
    questions: ["Vos clients prennent leurs croquettes chez vous tous les mois ?", "Vous sentez la concurrence des sites internet ?"],
    objection: ["« Les croquettes, c'est une question de prix. »", "Sur le prix, c'est difficile de battre internet. Un cadeau pour l'animal au 6e achat, ça, internet ne le fait pas."],
    benefit: "vos clients rachètent leurs croquettes chez vous chaque mois",
  },
  clothing: {
    activity: "Ventes rythmées par les collections et les soldes, avec une clientèle de quartier qui aime être conseillée.",
    visits: "quelques fois par an, plus pour les habituées",
    bestTime: "en milieu de matinée du mardi au jeudi",
    avoid: "le samedi et les premiers jours de soldes",
    questions: ["Quand une nouvelle collection arrive, vous prévenez vos clientes comment ?", "Vous avez un fichier client aujourd'hui ?"],
    objection: ["« On a déjà les soldes. »", "Les soldes attirent tout le monde. La carte récompense celles qui achètent toute l'année, au prix normal."],
    benefit: "vos clientes repassent à chaque nouvelle collection",
  },
  shoes: {
    activity: "Achats de saison et paniers élevés, avec des familles qui reviennent à la rentrée.",
    visits: "deux à quatre fois par an",
    bestTime: "en milieu de matinée du mardi au jeudi",
    avoid: "le samedi, la rentrée et les soldes",
    questions: ["Les familles reviennent chez vous à chaque rentrée ?", "Vous vendez aussi des accessoires ou des produits d'entretien ?"],
    objection: ["« Mes clients viennent deux fois par an. »", "Justement : la carte garde le lien entre deux saisons, et l'entretien ou les accessoires font repasser."],
    benefit: "vos clients reviennent chez vous à la saison suivante",
  },
  thrift: {
    activity: "Des pièces uniques, des arrivages fréquents et une clientèle jeune qui aime chiner.",
    visits: "une à deux fois par mois pour les passionnés",
    bestTime: "en fin de matinée en semaine",
    avoid: "le samedi",
    questions: ["Quand vous recevez un arrivage, vos clients le savent comment ?", "Vous avez des clients qui passent toutes les semaines ?"],
    objection: ["« Je poste déjà tout sur Instagram. »", "Un post n'est vu que par une partie de vos abonnés. La carte reste dans le téléphone de vos vrais clients."],
    benefit: "vos clients repassent à chaque arrivage",
  },
  jewelry: {
    activity: "Achats rares mais paniers élevés, concentrés sur les fêtes, plus les réparations et les piles.",
    visits: "une à trois fois par an",
    bestTime: "en milieu de matinée du mardi au jeudi",
    avoid: "décembre, la Saint-Valentin et la fête des mères",
    questions: ["Les réparations et les piles vous amènent du passage ?", "Vous savez quand revient l'anniversaire de mariage d'un client ?"],
    objection: ["« On n'achète pas un bijou tous les mois. »", "Non, mais un nettoyage offert fait repasser le client, et c'est là qu'il voit vos nouveautés."],
    benefit: "vos clients repassent en boutique entre deux grandes occasions",
  },
  optician: {
    activity: "Achats espacés, liés à la mutuelle, avec les lentilles et les solaires comme achats plus réguliers.",
    visits: "tous les un à deux ans, plus souvent pour les lentilles",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi",
    questions: ["Vos porteurs de lentilles les rachètent chez vous ?", "Vous recontactez vos clients au bout de deux ans ?"],
    objection: ["« C'est la mutuelle qui décide. »", "Pour les verres, souvent. Pour les solaires, les lentilles et les accessoires, c'est le client qui choisit où il va."],
    benefit: "vos clients reviennent pour leurs lentilles, leurs solaires et leur prochaine paire",
  },
  books: {
    activity: "Une clientèle de quartier fidèle, attachée au conseil, avec un pic à la rentrée et à Noël.",
    visits: "une à deux fois par mois pour les lecteurs réguliers",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi, la rentrée et décembre",
    questions: ["Vous organisez des rencontres ou des dédicaces ?", "Vous avez déjà une carte avec la remise de 5 % ?"],
    objection: ["« Le prix du livre est fixe, je ne peux pas faire de remise. »", "La récompense peut porter sur autre chose que le livre : un carnet, une carte postale, une place à une rencontre."],
    benefit: "vos lecteurs prennent l'habitude de passer chez vous plutôt que de commander en ligne",
    legal: "Le prix du livre neuf est encadré par la loi (remise limitée à 5 %) : propose une récompense hors livres.",
  },
  toys: {
    activity: "Achats plaisir et cadeaux, avec un gros pic à Noël et des passionnés toute l'année.",
    visits: "quelques fois par an, chaque mois pour les passionnés",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le mercredi, le samedi et tout le mois de décembre",
    questions: ["Vous faites des ateliers ou des soirées jeux ?", "Les parents reviennent pour les anniversaires ?"],
    objection: ["« Tout se joue à Noël. »", "La carte sert à faire revenir en mars ou en juin les parents venus en décembre."],
    benefit: "les clients de Noël reviennent pour les anniversaires",
  },
  gifts: {
    activity: "Achats coup de cœur et cadeaux, avec une clientèle de quartier qui aime flâner.",
    visits: "quatre à six fois par an",
    bestTime: "en milieu de matinée du mardi au jeudi",
    avoid: "le samedi et décembre",
    questions: ["Vos clients viennent surtout pour offrir ou pour eux ?", "Vous changez souvent votre vitrine ?"],
    objection: ["« Mes clients viennent au hasard. »", "La carte transforme ce hasard en habitude : ils savent qu'ils ont quelque chose à gagner en revenant."],
    benefit: "c'est chez vous qu'ils pensent à aller pour le prochain cadeau",
  },
  sports: {
    activity: "Vente et atelier, avec une forte activité au printemps et des passionnés fidèles.",
    visits: "deux à quatre fois par an, plus pour les cyclistes du quotidien",
    bestTime: "en milieu de matinée du mardi au jeudi",
    avoid: "le samedi et les premiers beaux jours",
    questions: ["Vous faites aussi l'entretien et la réparation ?", "Les clients qui achètent chez vous reviennent pour la révision ?"],
    objection: ["« Un vélo, ça s'achète une fois. »", "Le vélo oui, mais la révision, les pneus et les accessoires, c'est tous les ans."],
    benefit: "vos clients reviennent pour l'entretien et les accessoires",
  },
  vape: {
    activity: "Rachats très fréquents de liquides et de résistances, avec beaucoup de boutiques concurrentes.",
    visits: "toutes les une à trois semaines",
    bestTime: "en fin de matinée en semaine",
    avoid: "la fin de journée et le samedi",
    questions: ["Vos clients repassent toutes les combien de semaines ?", "Vous avez déjà une carte à tamponner au comptoir ?"],
    objection: ["« Je n'ai pas le droit de faire de la pub. »", "Vous avez raison de faire attention. On regarde ensemble ce qui est autorisé avant de lancer quoi que ce soit."],
    benefit: "vos clients prennent leurs recharges toujours chez vous",
    legal: "La publicité pour le vapotage est interdite ou très encadrée : vérifie avec Klubbi ce qui est permis avant de promettre des offres ou des notifications.",
  },
  laundry: {
    activity: "Clientèle d'habitués du quartier, avec des passages réguliers pour déposer et reprendre.",
    visits: "chaque semaine à une fois par mois",
    bestTime: "en début d'après-midi en semaine",
    avoid: "l'ouverture, la fin de journée et le samedi matin",
    questions: ["Vous avez quelqu'un sur place toute la journée, ou c'est du libre-service ?", "Vous avez des clients qui déposent leurs chemises toutes les semaines ?"],
    objection: ["« Les gens viennent parce que c'est à côté. »", "Et si un autre ouvre à côté aussi ? La carte leur donne une raison de rester chez vous."],
    benefit: "vos habitués gardent leur pressing même si un concurrent ouvre à côté",
  },
  repair_shop: {
    activity: "Petits services du quotidien, avec un patron souvent seul à l'atelier.",
    visits: "quelques fois par an",
    bestTime: "en milieu de matinée en semaine",
    avoid: "le samedi et la fin de journée",
    questions: ["Vos clients savent tout ce que vous réparez ?", "Vous travaillez aussi avec des boutiques du quartier ?"],
    objection: ["« Je suis seul, je n'ai pas le temps. »", "C'est pour ça que c'est simple : le client scanne, et c'est tout. Rien à noter, rien à ranger."],
    benefit: "vos clients pensent à vous dès qu'il y a quelque chose à réparer",
  },
  phone: {
    activity: "Réparations urgentes et vente d'accessoires, avec beaucoup de boutiques proches les unes des autres.",
    visits: "une à trois fois par an",
    bestTime: "en milieu de matinée en semaine",
    avoid: "la fin de journée et le samedi",
    questions: ["Vous vendez beaucoup de coques et de protections ?", "Vos clients reviennent avec le téléphone de toute la famille ?"],
    objection: ["« Un écran, ça ne casse pas tous les mois. »", "Non, mais une coque, un câble ou le téléphone des enfants, ça fait des raisons de repasser."],
    benefit: "c'est votre boutique qu'ils ont sous la main au prochain écran cassé",
  },
  garage: {
    activity: "Révisions, pneus et réparations, une relation de confiance et des clients qui durent des années.",
    visits: "une à deux fois par an",
    bestTime: "entre 14 h et 16 h",
    avoid: "le matin à l'ouverture et la fin de journée, quand les clients déposent ou reprennent leur voiture",
    questions: ["Vous rappelez vos clients quand la révision approche ?", "Vous avez des professionnels avec plusieurs véhicules ?"],
    objection: ["« Mes clients viennent quand ils ont une panne. »", "La carte leur rappelle que vous existez avant la panne : pneus, révision, contrôle avant l'été."],
    benefit: "vos clients reviennent chez vous pour la révision suivante",
  },
  leisure: {
    activity: "Sorties en groupe, en famille ou entre collègues, surtout le soir et le week-end.",
    visits: "deux à quatre fois par an",
    bestTime: "en début d'après-midi du mardi au jeudi",
    avoid: "le mercredi après-midi, le vendredi soir et le week-end",
    questions: ["Vous avez beaucoup de groupes et d'anniversaires ?", "En semaine, vous avez des créneaux difficiles à remplir ?"],
    objection: ["« Une fois la salle faite, ils ne reviennent pas. »", "Ils reviennent pour une autre salle, avec d'autres amis. La carte leur donne une raison de le faire chez vous."],
    benefit: "les groupes reviennent chez vous au lieu de changer de sortie",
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
    ...(s.legal ? [s.legal] : []),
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
