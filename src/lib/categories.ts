// Les métiers de klubbi.fr, et ceux où une carte de fidélité a du sens. `pitch` = accroche du site, `hook` = phrase utilisée au téléphone et par email,
// `reward` = exemple de récompense pour ce métier.
// L'ordre compte : un commerce prend le premier métier qui lui correspond (pizzeria avant restaurant).
export type CategoryKey =
  | "food_truck" | "pizzeria" | "fast_food" | "cafe" | "bar" | "bakery" | "nails" | "hair" | "beauty"
  | "florist" | "butcher" | "grocery" | "car_wash" | "restaurant"
  | "dessert" | "cosmetics" | "tattoo" | "fitness" | "pet_groomer" | "pet_store" | "clothing" | "shoes" | "thrift" | "jewelry" | "optician" | "books" | "toys" | "gifts" | "sports" | "vape" | "laundry" | "repair_shop" | "phone" | "garage" | "leisure";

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
  dessert: {
    label: "Glaciers, bubble tea et jus", one: "boutique", reward: "une boisson ou une glace offerte au 8e passage",
    hook: "vos clients sont jeunes, ils aiment tester, et l'adresse d'à côté les tente vite",
    osm: (t) => is(t.amenity, /^ice_cream$/) || is(t.shop, /^(ice_cream|bubble_tea)$/) || (is(t.amenity, /^(cafe|fast_food)$/) && is(t.cuisine, /^(bubble_tea|ice_cream|juice|frozen_yogurt)$/)), overture: /^(bubble_tea_shop|ice_cream_shop|gelato_shop|smoothie_juice_bar|frozen_yogurt_shop|donut_shop)$/, naf: ["56.10C", "10.52Z"],
  },
  fast_food: {
    label: "Fast-foods", one: "restaurant", reward: "un menu offert au 10e passage",
    hook: "à l'heure du rush, personne n'a le temps de tamponner des cartes en carton",
    osm: (t) => is(t.amenity, /^(fast_food|food_court)$/), overture: /fast_food|burger|kebab|taco_|sandwich|chicken_rest|hot_dog|salad_bar|poke_/, naf: ["56.10C"],
  },
  cafe: {
    label: "Cafés et coffee shops", one: "café", reward: "le 10e café offert",
    hook: "beaucoup de clients prennent leur café au plus près, sans avoir d'adresse attitrée",
    osm: (t) => is(t.amenity, /^cafe$/) || is(t.shop, /^(coffee|tea)$/), overture: /coffee|^cafe$|tea_room/, naf: ["56.30Z"],
  },
  bar: {
    label: "Bars et pubs", one: "bar", reward: "une tournée offerte au 10e passage",
    hook: "vos habitués font vivre le lieu, mais rien ne les récompense vraiment",
    osm: (t) => is(t.amenity, /^(bar|pub|biergarten)$/), overture: /(^|_)(bar|pub)$|^bar_tabac|brewery/, naf: ["56.30Z"],
  },
  bakery: {
    label: "Boulangeries", one: "boulangerie", reward: "une viennoiserie offerte au 10e passage",
    hook: "les cartes en carton finissent perdues au fond d'un portefeuille",
    osm: (t) => is(t.shop, /^(bakery|pastry|chocolate|confectionery)$/), overture: /bakery|patisserie|pastry|chocolat|dessert_shop|candy_store/, naf: ["10.71C", "10.71D", "47.24Z"],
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
    osm: (t) => is(t.shop, /^(convenience|wine|alcohol|greengrocer|farm|health_food|spices)$/), overture: /grocery|greengrocer|produce_store|health_food|wine_spirits|liquor|wine_shop|specialty_food|convenience_store/, naf: ["47.11B", "47.21Z", "47.25Z", "47.29Z"],
  },
  cosmetics: {
    label: "Parfumeries et cosmétiques", one: "boutique", reward: "un soin offert au 6e achat",
    hook: "un produit de beauté se rachète tous les deux ou trois mois, et souvent sur internet",
    osm: (t) => is(t.shop, /^(cosmetics|perfumery|hairdresser_supply)$/), overture: /^(cosmetics_and_fragrance_store|beauty_supply_store|hair_supply_store)$/, naf: ["47.75Z"],
  },
  tattoo: {
    label: "Tatoueurs et pierceurs", one: "studio", reward: "une retouche ou un bijou offert",
    hook: "entre deux projets, un client peut très bien choisir un autre artiste",
    osm: (t) => is(t.shop, /^(tattoo|piercing)$/), overture: /^(tattoo_and_piercing|tattoo|piercing)$/, naf: ["96.09Z"],
  },
  fitness: {
    label: "Salles de sport et studios", one: "salle", reward: "une séance offerte au 10e passage",
    hook: "beaucoup d'inscrits arrêtent de venir après quelques semaines",
    osm: (t) => is(t.leisure, /^(fitness_centre|dance)$/), overture: /^(gym|pilates_studio|yoga_studio|boxing_gym|boxing_class|dance_studio|martial_arts_club|rock_climbing_gym|fitness_studio)$/, naf: ["93.13Z", "93.12Z", "85.51Z"],
  },
  pet_groomer: {
    label: "Toiletteurs pour chiens", one: "salon de toilettage", reward: "un toilettage offert au 8e passage",
    hook: "entre deux toilettages, il se passe un ou deux mois pendant lesquels le client peut aller ailleurs",
    osm: (t) => is(t.shop, /^pet_grooming$/), overture: /^(pet_groomer)$/, naf: ["96.09Z"],
  },
  pet_store: {
    label: "Animaleries", one: "animalerie", reward: "un paquet de friandises offert au 6e achat",
    hook: "les croquettes se rachètent tous les mois, et un clic sur internet suffit pour vous perdre",
    osm: (t) => is(t.shop, /^pet$/), overture: /^(pet_store|pet_food_store|aquarium_store)$/, naf: ["47.76Z"],
  },
  clothing: {
    label: "Vêtements", one: "boutique", reward: "un bon de 10 € au 5e achat",
    hook: "une cliente qui a aimé votre boutique peut mettre des mois à repasser devant",
    osm: (t) => is(t.shop, /^(clothes|boutique|fashion|lingerie)$/), overture: /^(clothing_store|womens_clothing_store|mens_clothing_store|childrens_clothing_store|fashion_boutique|lingerie_store|designer_clothing|sportswear_store|swimwear_store|fashion_and_apparel_store)$/, naf: ["47.71Z"],
  },
  shoes: {
    label: "Chaussures et maroquinerie", one: "boutique", reward: "un bon de 10 € au 4e achat",
    hook: "on achète rarement deux paires de suite au même endroit sans une bonne raison",
    osm: (t) => is(t.shop, /^(shoes|bag|leather|fashion_accessories)$/), overture: /^(shoe_store|leather_goods_store|luggage_store|handbag_store|fashion_accessories_store|hat_store)$/, naf: ["47.72A", "47.72B"],
  },
  thrift: {
    label: "Friperies et dépôts-vente", one: "friperie", reward: "une pièce offerte au 8e passage",
    hook: "vos arrivages changent tout le temps, mais vos clients ne le savent pas",
    osm: (t) => is(t.shop, /^(second_hand|charity)$/), overture: /^(second_hand_clothing_store|second_hand_store|thrift_store|vintage_store|consignment_shop)$/, naf: ["47.79Z"],
  },
  jewelry: {
    label: "Bijouteries et horlogeries", one: "bijouterie", reward: "un nettoyage de bijou offert à chaque visite",
    hook: "un client vient pour un cadeau, puis on ne le revoit plus pendant un an",
    osm: (t) => is(t.shop, /^(jewelry|watches)$/), overture: /^(jewelry_store|watch_store|jewelry_repair_service|watch_repair_service)$/, naf: ["47.77Z", "95.25Z"],
  },
  optician: {
    label: "Opticiens", one: "magasin d'optique", reward: "un bon sur les accessoires ou les solaires",
    hook: "entre deux paires de lunettes, un client peut vous oublier",
    osm: (t) => is(t.shop, /^optician$/), overture: /^(eyewear_store|optician)$/, naf: ["47.78A"],
  },
  books: {
    label: "Librairies et presse", one: "librairie", reward: "un carnet ou un marque-page offert au 8e passage",
    hook: "vos lecteurs vous aiment bien, mais commander en ligne est devenu un réflexe",
    osm: (t) => is(t.shop, /^(books|newsagent|stationery)$/), overture: /^(bookstore|used_bookstore|comic_books_store|newspaper_and_magazines_store|office_supply_store)$/, naf: ["47.61Z", "47.62Z"],
  },
  toys: {
    label: "Jouets, jeux et loisirs créatifs", one: "boutique", reward: "un petit jeu offert au 6e achat",
    hook: "les parents viennent à Noël et aux anniversaires, puis vous oublient",
    osm: (t) => is(t.shop, /^(toys|games|video_games|craft|fabric|haberdashery|sewing|art|wool)$/), overture: /^(toy_store|hobby_shop|arts_crafts_and_hobby_store|craft_store|fabric_store|video_game_store|embroidery_and_crochet_store|party_supply_store)$/, naf: ["47.65Z", "47.51Z", "47.78C"],
  },
  gifts: {
    label: "Cadeaux et décoration", one: "boutique", reward: "un bon de 10 € au 6e achat",
    hook: "vos clients ont un cadeau à faire plusieurs fois par an, mais ne pensent pas toujours à vous",
    osm: (t) => is(t.shop, /^(gift|interior_decoration|houseware|candles|household_linen)$/), overture: /^(gift_shop|home_goods_store|candle_store|kitchen_supply_store|linen_store|home_decor_store)$/, naf: ["47.78C", "47.59B", "47.53Z"],
  },
  sports: {
    label: "Sport et vélos", one: "magasin", reward: "une révision offerte au 5e passage",
    hook: "un client équipé chez vous fait souvent son entretien ou son prochain achat ailleurs",
    osm: (t) => is(t.shop, /^(sports|bicycle|outdoor)$/), overture: /^(sporting_goods_store|bike_store|bike_repair_maintenance|outdoor_store|golf_store|ski_and_snowboard_shop)$/, naf: ["47.64Z", "95.29Z"],
  },
  vape: {
    label: "Cigarettes électroniques", one: "boutique", reward: "un accessoire offert au 8e passage",
    hook: "vos clients rachètent très souvent, et il y a une boutique à chaque coin de rue",
    osm: (t) => is(t.shop, /^e-cigarette$/), overture: /^(smoke_and_vape_store|vape_store|electronic_cigarette_store)$/, naf: ["47.78C", "47.26Z"],
  },
  laundry: {
    label: "Pressings et laveries", one: "pressing", reward: "une chemise ou une machine offerte au 10e passage",
    hook: "vos clients viennent au plus près, et changent dès qu'une autre adresse s'ouvre",
    osm: (t) => is(t.shop, /^(dry_cleaning|laundry)$/), overture: /^(dry_cleaning|laundromat|laundry_service)$/, naf: ["96.01B"],
  },
  repair_shop: {
    label: "Cordonniers et retouches", one: "atelier", reward: "une petite retouche offerte au 6e passage",
    hook: "les clients viennent pour une urgence, puis oublient tout ce que vous savez faire d'autre",
    osm: (t) => is(t.shop, /^(shoe_repair|tailor|sewing_repair)$/) || is(t.craft, /^(shoemaker|tailor|dressmaker)$/), overture: /^(shoe_repair|sewing_and_alterations|tailor)$/, naf: ["95.23Z", "95.29Z", "14.13Z"],
  },
  phone: {
    label: "Téléphonie et réparation", one: "boutique", reward: "une protection d'écran offerte au 3e passage",
    hook: "un client vient pour un écran cassé, puis ne revient que s'il se souvient de vous",
    osm: (t) => is(t.shop, /^(mobile_phone|mobile_phone_accessories|electronics_repair)$/), overture: /^(mobile_phone_repair|mobile_phone_store|mobile_phone_accessory_store)$/, naf: ["95.12Z", "47.42Z"],
  },
  garage: {
    label: "Garages et motos", one: "garage", reward: "un contrôle offert avant les vacances",
    hook: "entre deux révisions, vos clients comparent les prix et peuvent partir ailleurs",
    osm: (t) => is(t.shop, /^(car_repair|tyres|motorcycle|motorcycle_repair)$/), overture: /^(automotive_repair|auto_body_shop|tire_shop|tire_dealer_and_repair|motorcycle_repair|scooter_dealer|auto_glass_service|oil_change_station)$/, naf: ["45.20A", "45.20B", "45.40Z"],
  },
  leisure: {
    label: "Loisirs et sorties", one: "établissement", reward: "une partie offerte au 6e passage",
    hook: "les groupes viennent une fois, s'amusent bien, puis essaient autre chose",
    osm: (t) => is(t.leisure, /^(bowling_alley|escape_game|amusement_arcade|trampoline_park|miniature_golf)$/), overture: /^(escape_room|bowling_alley|arcade|karaoke_venue|laser_tag|trampoline_park|miniature_golf_course|indoor_playcenter|go_kart_track|pool_billiards|axe_throwing)$/, naf: ["93.29Z", "93.11Z"],
  },
  car_wash: {
    label: "Centres de lavage auto", one: "centre de lavage", reward: "un lavage offert au 8e passage",
    hook: "vos clients lavent leur voiture là où ils passent, sans raison particulière de revenir chez vous",
    // 45.20A couvre aussi les garages : le registre sert seulement à compléter les fiches trouvées
    osm: (t) => is(t.amenity, /^car_wash$/), overture: /^(car_wash|auto_detailing)$/, naf: ["45.20A"],
  },
  restaurant: {
    label: "Restaurants", one: "restaurant", reward: "un dessert offert au 8e passage",
    hook: "les clients du midi changent d'adresse tous les jours, même quand ils ont aimé",
    osm: (t) => is(t.amenity, /^restaurant$/), overture: /restaurant|brasserie|bistro|steakhouse|diner$|creperie|pancake_house/, naf: ["56.10A"],
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

// Familles, dans l'ordre d'affichage du formulaire
export const CATEGORY_GROUPS: { label: string; keys: CategoryKey[] }[] = [
  { label: "Manger et boire", keys: ["restaurant", "fast_food", "pizzeria", "food_truck", "cafe", "bar", "bakery", "dessert", "butcher", "grocery"] },
  { label: "Beauté et bien-être", keys: ["hair", "nails", "beauty", "cosmetics", "tattoo", "fitness"] },
  { label: "Animaux", keys: ["pet_groomer", "pet_store"] },
  { label: "Boutiques", keys: ["florist", "clothing", "shoes", "thrift", "jewelry", "optician", "books", "toys", "gifts", "sports", "vape"] },
  { label: "Services et loisirs", keys: ["car_wash", "laundry", "repair_shop", "phone", "garage", "leisure"] },
];
export const CATEGORY_DISPLAY: CategoryKey[] = CATEGORY_GROUPS.flatMap((g) => g.keys);

export const categoryLabel = (k: string | null) => (k && CATEGORIES[k as CategoryKey]?.label) || "Commerce";
