// Les 13 métiers de klubbi.fr. `pitch` = accroche du site, `hook` = phrase utilisée au téléphone et par email,
// `reward` = exemple de récompense pour ce métier.
// L'ordre compte : un commerce prend le premier métier qui lui correspond (pizzeria avant restaurant).
export type CategoryKey =
  | "food_truck" | "pizzeria" | "fast_food" | "cafe" | "bar" | "bakery" | "nails" | "hair" | "beauty"
  | "florist" | "butcher" | "grocery" | "restaurant";

type Tags = Record<string, string>;
type Category = {
  label: string;
  one: string; // « votre salon »
  hook: string;
  reward: string;
  osm: (t: Tags) => boolean;
  overture: RegExp; // sur taxonomy.primary
  naf: string[];
};

const is = (v: string | undefined, re: RegExp) => !!v && v.split(";").some((x) => re.test(x.trim()));

export const CATEGORIES: Record<CategoryKey, Category> = {
  food_truck: {
    label: "Food trucks", one: "food truck", reward: "un menu offert au 8e passage",
    hook: "vos clients ne savent pas toujours où vous retrouver d'une semaine à l'autre",
    osm: (t) => is(t.street_vendor, /^yes$/) && is(t.amenity, /^(fast_food|restaurant)$/), overture: /food_truck/, naf: ["56.10C"],
  },
  pizzeria: {
    label: "Pizzerias", one: "pizzeria", reward: "la 8e pizza offerte",
    hook: "le soir où personne ne cuisine, vos clients commandent chez celui auquel ils pensent en premier",
    osm: (t) => is(t.amenity, /^(restaurant|fast_food)$/) && is(t.cuisine, /^pizza$/), overture: /pizza/, naf: ["56.10A", "56.10C"],
  },
  fast_food: {
    label: "Fast-foods", one: "restaurant", reward: "un menu offert au 10e passage",
    hook: "à l'heure du rush, personne n'a le temps de tamponner des cartes en carton",
    osm: (t) => is(t.amenity, /^(fast_food|food_court)$/), overture: /fast_food|burger|kebab|taco_|sandwich|chicken_rest|hot_dog|salad_bar|poke_/, naf: ["56.10C"],
  },
  cafe: {
    label: "Cafés et coffee shops", one: "café", reward: "le 10e café offert",
    hook: "beaucoup de clients prennent leur café au plus près, sans avoir d'adresse attitrée",
    osm: (t) => is(t.amenity, /^cafe$/) || is(t.shop, /^(coffee|tea)$/), overture: /coffee|^cafe$|tea_room|smoothie_juice/, naf: ["56.30Z"],
  },
  bar: {
    label: "Bars et pubs", one: "bar", reward: "une tournée offerte au 10e passage",
    hook: "vos habitués font vivre le lieu, mais rien ne les récompense vraiment",
    osm: (t) => is(t.amenity, /^(bar|pub|biergarten)$/), overture: /(^|_)(bar|pub)$|^bar_tabac|brewery/, naf: ["56.30Z"],
  },
  bakery: {
    label: "Boulangeries", one: "boulangerie", reward: "une viennoiserie offerte au 10e passage",
    hook: "les cartes en carton finissent perdues au fond d'un portefeuille",
    osm: (t) => is(t.shop, /^(bakery|pastry|chocolate|confectionery)$/), overture: /bakery|patisserie|pastry|chocolat|dessert_shop/, naf: ["10.71C", "10.71D", "47.24Z"],
  },
  nails: {
    label: "Ongleries", one: "onglerie", reward: "une pose offerte au 8e passage",
    hook: "entre deux remplissages, une cliente peut facilement réserver ailleurs",
    osm: (t) => is(t.shop, /^nails$/) || (is(t.shop, /^beauty$/) && is(t.beauty, /^nails$/)), overture: /nail_salon/, naf: ["96.02B"],
  },
  hair: {
    label: "Coiffeurs et barbiers", one: "salon", reward: "une coupe offerte au 8e passage",
    hook: "entre deux coupes, il se passe plusieurs semaines pendant lesquelles un autre salon peut prendre la place",
    osm: (t) => is(t.shop, /^(hairdresser|barber)$/), overture: /hair_salon|barber/, naf: ["96.02A"],
  },
  beauty: {
    label: "Beauté et spas", one: "institut", reward: "un soin offert au 8e passage",
    hook: "entre deux soins, le lien avec vos clientes se perd vite",
    osm: (t) => is(t.shop, /^(beauty|massage)$/) || is(t.leisure, /^spa$/), overture: /beauty_salon|(^|_)spa$|^spas$|esthetician|hair_removal|skin_care_and|massage|tanning|eyelash|eyebrow/, naf: ["96.02B", "96.04Z"],
  },
  florist: {
    label: "Fleuristes", one: "boutique", reward: "un bouquet offert au 6e passage",
    hook: "les clients de la Saint-Valentin et de la fête des mères ne reviennent souvent qu'un an plus tard",
    osm: (t) => is(t.shop, /^(florist|garden_centre)$/), overture: /florist|flower_shop|garden_center|flowers_and_gifts/, naf: ["47.76Z"],
  },
  butcher: {
    label: "Boucheries et traiteurs", one: "boucherie", reward: "un plat offert au 8e passage",
    hook: "les clients des fêtes pourraient venir toutes les semaines",
    osm: (t) => is(t.shop, /^(butcher|deli|cheese|seafood)$/) || is(t.craft, /^caterer$/), overture: /butcher|delicatessen|cheese_shop|caterer|seafood_market|fishmonger/, naf: ["47.22Z", "10.13B", "56.21Z"],
  },
  grocery: {
    label: "Épiceries et cavistes", one: "boutique", reward: "une bouteille offerte au 8e passage",
    hook: "vous n'avez pas de moyen simple de prévenir vos clients quand un arrivage tombe",
    osm: (t) => is(t.shop, /^(convenience|wine|alcohol|greengrocer|farm|health_food|spices)$/), overture: /grocery|wine_spirits|liquor|wine_shop|specialty_food|convenience_store/, naf: ["47.11B", "47.21Z", "47.25Z", "47.29Z"],
  },
  restaurant: {
    label: "Restaurants", one: "restaurant", reward: "un dessert offert au 8e passage",
    hook: "les clients du midi changent d'adresse tous les jours, même quand ils ont aimé",
    osm: (t) => is(t.amenity, /^restaurant$/), overture: /restaurant|brasserie|bistro|steakhouse|diner$|creperie|pancake_house/, naf: ["56.10A"],
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

// Ordre d'affichage, comme sur klubbi.fr
export const CATEGORY_DISPLAY: CategoryKey[] = [
  "restaurant", "fast_food", "bar", "bakery", "cafe", "hair", "beauty", "pizzeria", "food_truck", "grocery", "butcher", "florist", "nails",
];

export const categoryLabel = (k: string | null) => (k && CATEGORIES[k as CategoryKey]?.label) || "Commerce";
