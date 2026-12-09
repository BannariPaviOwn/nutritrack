/** Short recipe stubs keyed by stable meal_menu_items seed ids. */
export type RecipeSeed = {
  description: string;
  ingredients: string;
  instructions: string;
  prep_minutes: number;
};

export const RECIPE_SEEDS: Record<string, RecipeSeed> = {
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01": {
    description:
      "Soaked green gram dosa with groundnut chutney — light, protein-rich breakfast.",
    ingredients:
      "1 cup green gram (soaked overnight)\n2 tbsp rice (optional)\nSalt to taste\nOil for roasting\n\nChutney: ½ cup roasted groundnuts, green chilli, garlic, salt, water",
    instructions:
      "1. Grind soaked green gram (and rice) to a smooth batter; ferment 4–6 hours if warm.\n2. Season with salt. Pour thin dosa on a hot tawa; cook both sides with a little oil.\n3. Blend chutney ingredients with water. Serve dosa hot with chutney.",
    prep_minutes: 35,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02": {
    description: "Simple boiled channa salad with lemon and onion.",
    ingredients:
      "1 cup boiled chickpeas (channa)\n½ onion, finely chopped\nCucumber / tomato (optional)\nLemon juice, salt, black pepper, coriander",
    instructions:
      "1. Soak and boil chickpeas until soft (or use canned, rinsed).\n2. Mix with onion, veggies, lemon, salt, and pepper.\n3. Garnish with coriander and serve cool.",
    prep_minutes: 15,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03": {
    description: "Savoury wheat upma with mixed vegetables.",
    ingredients:
      "1 cup wheat rava (semolina)\n1½ cups water\n½ cup mixed veggies (carrot, peas, beans)\nMustard, curry leaves, green chilli, onion, oil, salt",
    instructions:
      "1. Dry-roast rava lightly; set aside.\n2. Temper mustard, curry leaves, chilli; sauté onion and veggies.\n3. Add water + salt; when boiling, stir in rava. Cover on low heat until fluffy.",
    prep_minutes: 25,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04": {
    description: "Millet vermicelli (semiya) upma with paneer or veggies.",
    ingredients:
      "1 cup millet semiya\n1½ cups water\n½ cup paneer cubes or mixed veggies\nMustard, curry leaves, green chilli, oil, salt",
    instructions:
      "1. Roast millet semiya briefly.\n2. Temper spices; sauté veggies/paneer.\n3. Add water + salt; stir in semiya; cook covered until soft.",
    prep_minutes: 20,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05": {
    description: "Fresh green peas salad with mild seasoning.",
    ingredients:
      "1 cup boiled green peas\nOnion, cucumber, tomato\nLemon, salt, pepper, coriander",
    instructions:
      "1. Boil or steam peas; cool.\n2. Toss with chopped veggies, lemon, salt, and pepper.\n3. Finish with coriander.",
    prep_minutes: 15,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06": {
    description: "Soft millet idly with vegetable chutney or sambar.",
    ingredients:
      "Millet idly batter (fermented)\nIdly steamer\nVeg chutney or sambar to serve",
    instructions:
      "1. Grease idly moulds; pour batter.\n2. Steam 10–12 minutes until cooked through.\n3. Serve hot with chutney or sambar.",
    prep_minutes: 20,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb07": {
    description: "Crisp millet paniyaram with guava-leaf chutney.",
    ingredients:
      "Millet paniyaram / kuzhi paniyaram batter\nOil for paniyaram pan\nGuava leaf chutney: guava leaves, coconut, chilli, salt",
    instructions:
      "1. Heat paniyaram pan; oil each mould lightly.\n2. Pour batter; cook covered, flip once golden.\n3. Grind chutney; serve with paniyaram.",
    prep_minutes: 30,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb11": {
    description: "Light clear soup with beans, corn, and broccoli.",
    ingredients:
      "Beans, sweet corn, broccoli florets\nGarlic, pepper, salt\nWater or light stock",
    instructions:
      "1. Sauté garlic lightly; add chopped veggies.\n2. Add water/stock; simmer until tender.\n3. Season with salt and pepper; serve warm.",
    prep_minutes: 20,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb12": {
    description: "Horsegram and yellow pumpkin soup — grounding mid-meal.",
    ingredients:
      "½ cup horsegram (soaked)\n1 cup yellow pumpkin cubes\nGarlic, cumin, salt, pepper, water",
    instructions:
      "1. Pressure-cook soaked horsegram with pumpkin and garlic.\n2. Mash or blend partly for body.\n3. Season with cumin, salt, pepper; serve hot.",
    prep_minutes: 35,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb13": {
    description: "Tomato–moringa soup with a few pulses for protein.",
    ingredients:
      "Tomatoes, moringa leaves\nSmall handful cooked pulses (moong / toor)\nGarlic, pepper, salt",
    instructions:
      "1. Cook tomatoes and garlic; blend.\n2. Add moringa leaves and pulses; simmer briefly.\n3. Season and serve.",
    prep_minutes: 25,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb21": {
    description: "Ragi kali (finger millet ball) with greens or chicken curry.",
    ingredients:
      "1 cup ragi flour\nWater, salt\nKeerai curry or chicken curry to serve",
    instructions:
      "1. Boil water with salt; whisk in ragi flour without lumps.\n2. Cook on low until thick; shape into kali.\n3. Serve with keerai or chicken curry.",
    prep_minutes: 30,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22": {
    description:
      "Karuppu kavuni (black rice) kanji with curry-leaf thuvayal.",
    ingredients:
      "½ cup karuppu kavuni rice (soaked)\nWater, salt\nThuvayal: curry leaves, coconut, chilli, tamarind, salt",
    instructions:
      "1. Cook soaked black rice with extra water to soft kanji consistency.\n2. Grind thuvayal ingredients.\n3. Serve kanji warm with thuvayal.",
    prep_minutes: 45,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb23": {
    description: "Millet rice with bottle-gourd kootu or poriyal.",
    ingredients:
      "1 cup cooked millet rice\nBottle gourd, moong dal (for kootu) or grated coconut (poriyal)\nMustard, curry leaves, salt",
    instructions:
      "1. Cook millet rice as usual.\n2. Make bottle-gourd kootu (dal + gourd) or dry poriyal.\n3. Serve together hot.",
    prep_minutes: 40,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb24": {
    description: "Comforting sambar rice with mixed vegetables.",
    ingredients:
      "Cooked rice\nSambar (toor dal, tamarind, sambar powder, veggies)\nGhee optional",
    instructions:
      "1. Prepare vegetable sambar.\n2. Mix with hot rice (and a drop of ghee if desired).\n3. Serve with extra veggies on the side.",
    prep_minutes: 40,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb25": {
    description: "Kambu (pearl millet) kali with fish curry.",
    ingredients: "1 cup kambu / bajra flour\nWater, salt\nFish curry to serve",
    instructions:
      "1. Cook kambu flour in boiling salted water until thick.\n2. Shape kali.\n3. Serve with fish curry.",
    prep_minutes: 35,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb26": {
    description: "Millet rice with spicy horsegram chutney.",
    ingredients:
      "Cooked millet rice\nRoasted horsegram, chilli, garlic, salt, water",
    instructions:
      "1. Roast and grind horsegram with chilli and garlic.\n2. Adjust salt and water to chutney texture.\n3. Serve over hot millet rice.",
    prep_minutes: 30,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb27": {
    description: "Millet rice paired with a non-veg curry of choice.",
    ingredients:
      "Cooked millet rice\nChicken / egg / fish curry\nSalt and spices as per curry",
    instructions:
      "1. Cook millet rice.\n2. Prepare preferred non-veg curry.\n3. Serve rice with curry on the side.",
    prep_minutes: 45,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb31": {
    description: "Light barley kanji with soft-cooked vegetables.",
    ingredients: "½ cup barley (soaked)\nMixed veggies\nSalt, pepper, water",
    instructions:
      "1. Cook soaked barley with extra water to porridge consistency.\n2. Add veggies mid-way until soft.\n3. Season lightly; serve warm.",
    prep_minutes: 40,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb32": {
    description: "Millet dosa with chow-chow (chayote) chutney.",
    ingredients:
      "Millet dosa batter\nChow chow, coconut, chilli, salt for chutney\nOil for dosa",
    instructions:
      "1. Spread batter on hot tawa; cook both sides.\n2. Steam or boil chow chow; grind with coconut and chilli.\n3. Serve dosa with chutney.",
    prep_minutes: 25,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb33": {
    description: "Whole-wheat chapathi with capsicum or rajma curry.",
    ingredients:
      "Wheat flour dough\nCapsicum curry or cooked rajma gravy\nOil/ghee as needed",
    instructions:
      "1. Roll and cook chapathis on a tawa.\n2. Prepare capsicum or rajma curry.\n3. Serve hot together.",
    prep_minutes: 35,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb34": {
    description: "Soft ragi roti with coconut chutney.",
    ingredients: "Ragi flour, hot water, salt\nCoconut chutney",
    instructions:
      "1. Knead soft ragi dough with hot water and salt.\n2. Pat or roll rotis; cook on tawa both sides.\n3. Serve with coconut chutney.",
    prep_minutes: 25,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb35": {
    description: "Red rice puttu with mild veg stew or coconut milk.",
    ingredients:
      "Red rice puttu flour, water, salt\nVeg stew or thin coconut milk",
    instructions:
      "1. Moisten flour; steam in puttu maker in layers.\n2. Warm veg stew or coconut milk.\n3. Serve puttu with stew/milk.",
    prep_minutes: 35,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb36": {
    description: "Protein-rich adai dosa with onion chutney.",
    ingredients: "Adai batter (rice + dals)\nOnion chutney\nOil for roasting",
    instructions:
      "1. Spread thick adai on tawa; cook both sides.\n2. Blend onion chutney.\n3. Serve hot.",
    prep_minutes: 25,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb37": {
    description: "Millet dosa with non-veg curry on the side.",
    ingredients: "Millet dosa batter\nChicken / fish / egg curry\nOil for dosa",
    instructions:
      "1. Cook thin millet dosas.\n2. Warm preferred non-veg curry.\n3. Serve dosa with curry.",
    prep_minutes: 30,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb41": {
    description: "Infused water with amla and mint — cooling between meals.",
    ingredients:
      "2–3 amla slices or 1 tsp amla powder\nFresh mint leaves\n1 litre water",
    instructions:
      "1. Add amla and mint to water.\n2. Steep 20–30 minutes (or overnight in fridge).\n3. Sip through the day.",
    prep_minutes: 5,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb42": {
    description: "Warm cinnamon infusion.",
    ingredients: "1 small cinnamon stick\n1 cup hot water",
    instructions:
      "1. Steep cinnamon in hot water 5–10 minutes.\n2. Strain and sip warm.",
    prep_minutes: 10,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb43": {
    description: "Fennel seed digestive drink.",
    ingredients: "1 tsp fennel seeds\n1 cup hot water",
    instructions:
      "1. Crush fennel lightly; steep in hot water.\n2. Strain after 5 minutes; drink warm.",
    prep_minutes: 8,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb44": {
    description: "Orange-peel infused water.",
    ingredients: "Clean orange peel strips\n1 litre water",
    instructions:
      "1. Add peel to water; steep 15–30 minutes.\n2. Optionally chill; sip through the day.",
    prep_minutes: 5,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb45": {
    description: "Bay leaf and clove aromatic infusion.",
    ingredients: "1 bay leaf\n2–3 cloves\n1 cup hot water",
    instructions:
      "1. Steep bay leaf and cloves in hot water.\n2. Strain after 5–8 minutes; sip.",
    prep_minutes: 8,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb46": {
    description: "Cumin (jeera) water.",
    ingredients: "1 tsp cumin seeds\n1 cup water",
    instructions:
      "1. Boil cumin in water 3–5 minutes.\n2. Strain; drink warm.",
    prep_minutes: 8,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb47": {
    description: "Guava-leaf tea-style infusion.",
    ingredients: "4–5 washed guava leaves\n1 cup water",
    instructions:
      "1. Boil leaves 5 minutes; steep.\n2. Strain and sip warm (not overly strong).",
    prep_minutes: 10,
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb51": {
    description:
      "Early-morning drink mix: fenugreek, lady's finger, chia.",
    ingredients:
      "½ tsp soaked fenugreek\n2–3 lady's finger pieces (optional soak water)\n1 tsp chia seeds\n1 glass water",
    instructions:
      "1. Soak fenugreek / chia overnight; optionally soak lady's finger.\n2. Stir into a glass of water in the morning.\n3. Drink on an empty stomach if advised by your coach.",
    prep_minutes: 5,
  },
};
