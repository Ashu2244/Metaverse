import type { MenuItem } from "@/types";

export const OUTLET = {
  name: "Kitchen Garden Restaurant",
  city: "Dera Bassi, Mohali (Ambala–Chandigarh Highway)",
  serviceNote:
    "Explore the vibe in 3D, pick your table, and order from the full Kitchen Garden menu.",
} as const;

const g = {
  shakes: "from-amber-600/90 to-orange-800/90",
  mojito: "from-sky-700/90 to-emerald-900/90",
  hot: "from-stone-700/90 to-amber-950/90",
  toast: "from-rose-700/90 to-amber-900/90",
  pakoda: "from-amber-800/90 to-stone-900/90",
  chinese: "from-emerald-900/90 to-amber-950/90",
  tandoor: "from-red-800/90 to-amber-950/90",
  main: "from-moss/90 to-stone-900/90",
  salad: "from-emerald-800/90 to-sky-900/90",
  sweets: "from-amber-700/90 to-rose-950/90",
};

function item(p: {
  id: string;
  name: string;
  description: string;
  category: string;
  subcategory?: string;
  veg: boolean;
  spicy?: boolean;
  kind?: MenuItem["kind"];
  imageGradient: string;
  prices: MenuItem["prices"];
}): MenuItem {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    category: p.category,
    subcategory: p.subcategory,
    veg: p.veg,
    spicy: p.spicy,
    kind: p.kind,
    imageGradient: p.imageGradient,
    prices: p.prices,
  };
}

export const MENU: MenuItem[] = [
  // Shakes
  item({ id: "shake-oreo", name: "Oreo Bliss Thick Shake", description: "Creamy thick shake with Oreo crunch.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 130 }] }),
  item({ id: "shake-kitkat", name: "Kit Kat Thick Shake", description: "Chocolate wafer thick shake.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 120 }] }),
  item({ id: "shake-butterscotch", name: "Butterscotch Thick Shake", description: "Butterscotch sweetness, thick and chilled.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 100 }] }),
  item({ id: "shake-vanilla", name: "Vanilla Milk Shake", description: "Classic vanilla shake.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 90 }] }),
  item({ id: "shake-banana", name: "Banana Milk Shake", description: "Banana shake, smooth and sweet.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 110 }] }),
  item({ id: "shake-mango", name: "Mango Milk Shake", description: "Mango shake, summer vibes.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 110 }] }),
  item({ id: "shake-dryfruit", name: "Dry Fruit Milk Shake", description: "Rich dry fruits blend.", category: "Shakes", veg: true, kind: "drink", imageGradient: g.shakes, prices: [{ label: "Regular", priceInr: 140 }] }),

  // Mojito
  item({ id: "mojito-sprite-mint", name: "Sprite Mint Mojito", description: "Mint + sprite, super refreshing.", category: "Mojito", veg: true, kind: "drink", imageGradient: g.mojito, prices: [{ label: "Regular", priceInr: 100 }] }),
  item({ id: "mojito-virgin", name: "Virgin Mojito", description: "Classic virgin mojito.", category: "Mojito", veg: true, kind: "drink", imageGradient: g.mojito, prices: [{ label: "Regular", priceInr: 90 }] }),
  item({ id: "mojito-watermelon", name: "Watermelon Mojito", description: "Watermelon twist with mint.", category: "Mojito", veg: true, kind: "drink", imageGradient: g.mojito, prices: [{ label: "Regular", priceInr: 90 }] }),

  // Hot & Cold
  item({ id: "hc-tea", name: "Tea", description: "Classic chai.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 30 }] }),
  item({ id: "hc-hot-masala-tea", name: "Hot Masala Tea", description: "Masala chai.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 35 }] }),
  item({ id: "hc-lemon-tea", name: "Lemon Tea", description: "Lemon tea.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 35 }] }),
  item({ id: "hc-ginger-tea", name: "Ginger Tea", description: "Ginger tea.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 35 }] }),
  item({ id: "hc-hot-milk", name: "Hot Milk", description: "Warm milk.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "hc-coffee", name: "Coffee", description: "Coffee.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "hc-black-coffee", name: "Black Coffee", description: "Black coffee.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "hc-cold-coffee", name: "Cold Coffee", description: "Cold coffee.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "hc-cold-coffee-icecream", name: "Cold Coffee with Ice Cream", description: "Cold coffee topped with ice cream.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 90 }] }),
  item({ id: "hc-jaljeera", name: "Jaljeera", description: "Jeera spicy cooler.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "hc-lassi", name: "Lassi (Sweet/Salted)", description: "Sweet or salted lassi.", category: "Hot & Cold", veg: true, kind: "drink", imageGradient: g.hot, prices: [{ label: "Sweet", priceInr: 60 }, { label: "Salted", priceInr: 60 }] }),

  // Sandwich & Toast
  item({ id: "st-veg-sandwich", name: "Veg Sandwich", description: "Fresh veg sandwich.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 85 }] }),
  item({ id: "st-cheese-sandwich", name: "Cheese Sandwich", description: "Cheesy sandwich.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 100 }] }),
  item({ id: "st-grilled-sandwich", name: "Grilled Sandwich", description: "Grilled sandwich.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 130 }] }),
  item({ id: "st-butter-toast", name: "Butter Toast", description: "Butter toast.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "st-jam-toast", name: "Jam Toast", description: "Jam toast.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 40 }] }),
  item({ id: "st-jam-bread", name: "Jam Bread", description: "Jam bread.", category: "Starters", subcategory: "Sandwich & Toast", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 40 }] }),
  item({ id: "st-bread-omelette", name: "Bread Omelette", description: "Omelette in bread.", category: "Starters", subcategory: "Sandwich & Toast", veg: false, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 95 }] }),

  // Pakoda
  item({ id: "pk-veg", name: "Veg Pakoda (12pc)", description: "Crispy veg pakoda.", category: "Starters", subcategory: "Pakoda", veg: true, spicy: true, kind: "starter", imageGradient: g.pakoda, prices: [{ label: "12pc", priceInr: 150 }] }),
  item({ id: "pk-paneer", name: "Paneer Pakoda (12pc)", description: "Paneer pakoda.", category: "Starters", subcategory: "Pakoda", veg: true, spicy: true, kind: "starter", imageGradient: g.pakoda, prices: [{ label: "12pc", priceInr: 240 }] }),
  item({ id: "pk-kg-special", name: "Kitchen Garden Special Pakoda (12pc)", description: "House special pakoda.", category: "Starters", subcategory: "Pakoda", veg: true, spicy: true, kind: "starter", imageGradient: g.pakoda, prices: [{ label: "12pc", priceInr: 170 }] }),
  item({ id: "pk-chicken", name: "Chicken Pakoda", description: "Chicken pakoda.", category: "Starters", subcategory: "Pakoda", veg: false, spicy: true, kind: "starter", imageGradient: g.pakoda, prices: [{ label: "Half", priceInr: 245 }, { label: "Full", priceInr: 450 }] }),
  item({ id: "pk-mushroom", name: "Mushroom Pakoda", description: "Mushroom pakoda.", category: "Starters", subcategory: "Pakoda", veg: true, spicy: true, kind: "starter", imageGradient: g.pakoda, prices: [{ label: "Regular", priceInr: 200 }] }),

  // Peanut & Papad
  item({ id: "pp-fried-papad", name: "Fried Papad", description: "Crispy papad.", category: "Starters", subcategory: "Peanut & Papad", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 35 }] }),
  item({ id: "pp-roasted-papad", name: "Roasted Papad", description: "Roasted papad.", category: "Starters", subcategory: "Peanut & Papad", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 35 }] }),
  item({ id: "pp-masala-papad", name: "Masala Papad", description: "Masala papad.", category: "Starters", subcategory: "Peanut & Papad", veg: true, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 110 }] }),
  item({ id: "pp-peanut-masala", name: "Peanut Masala", description: "Spicy peanut masala.", category: "Starters", subcategory: "Peanut & Papad", veg: true, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 120 }] }),

  // Starters (Veg / Non-Veg)
  item({ id: "sv-paneer-65", name: "Paneer 65", description: "Crispy paneer starter.", category: "Starters", subcategory: "Starters (Veg)", veg: true, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 230 }] }),
  item({ id: "sv-paneer-papdi-kebab", name: "Paneer Papdi Kebab", description: "Paneer papdi kebab.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 230 }] }),
  item({ id: "sv-veg-spring-roll", name: "Veg Spring Roll", description: "Veg spring roll.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 99 }] }),
  item({ id: "sv-cheese-spring-roll", name: "Cheese Spring Roll", description: "Cheese spring roll.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 115 }] }),
  item({ id: "sv-finger-chips", name: "Finger Chips", description: "Crispy fries.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 99 }] }),
  item({ id: "sv-cheese-finger", name: "Cheese Finger", description: "Cheese finger.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 190 }] }),
  item({ id: "sv-cheese-corn-ball", name: "Cheese Corn Ball", description: "Cheese corn balls.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 250 }] }),
  item({ id: "sv-hong-kong-kebab", name: "Hong Kong Kebab", description: "Hong Kong style kebab.", category: "Starters", subcategory: "Starters (Veg)", veg: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 250 }] }),

  item({ id: "snv-chicken-lollipop", name: "Chicken Lollipop", description: "Chicken lollipop.", category: "Starters", subcategory: "Starters (Non-Veg)", veg: false, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "4pc", priceInr: 250 }, { label: "8pc", priceInr: 460 }] }),
  item({ id: "snv-chicken-spring-roll", name: "Chicken Spring Roll", description: "Chicken spring roll.", category: "Starters", subcategory: "Starters (Non-Veg)", veg: false, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 200 }] }),
  item({ id: "snv-chicken-65", name: "Chicken 65", description: "Chicken 65.", category: "Starters", subcategory: "Starters (Non-Veg)", veg: false, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 299 }] }),

  // Eggs
  item({ id: "egg-omelette", name: "Egg Omelette", description: "Omelette.", category: "Eggs", veg: false, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 70 }] }),
  item({ id: "egg-bhurji", name: "Egg Bhurji", description: "Egg bhurji.", category: "Eggs", veg: false, spicy: true, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 75 }] }),
  item({ id: "egg-half-fried", name: "Egg Half Fried", description: "Half fried egg.", category: "Eggs", veg: false, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 60 }] }),
  item({ id: "egg-boiled", name: "Boiled Egg", description: "Boiled egg.", category: "Eggs", veg: false, kind: "starter", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 50 }] }),

  // Chinese soups (Veg)
  item({ id: "soup-veg", name: "Veg Soup", description: "Veg soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 75 }] }),
  item({ id: "soup-tomato", name: "Tomato Soup", description: "Tomato soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 75 }] }),
  item({ id: "soup-hot-sour-veg", name: "Hot & Sour (Veg)", description: "Hot & sour soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 85 }] }),
  item({ id: "soup-cream-mushroom", name: "Cream of Mushroom", description: "Cream of mushroom soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 95 }] }),
  item({ id: "soup-manchow-veg", name: "Veg Manchow Soup", description: "Manchow soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 99 }] }),
  item({ id: "soup-lemon-coriander-veg", name: "Lemon Coriander Soup (Veg)", description: "Lemon coriander soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 99 }] }),
  item({ id: "soup-clear-veg", name: "Veg Clear Soup", description: "Clear soup.", category: "Chinese", subcategory: "Veg Soup", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 79 }] }),

  // Chinese soups (Non-veg)
  item({ id: "soup-chicken", name: "Chicken Soup", description: "Chicken soup.", category: "Chinese", subcategory: "Non-Veg Soup", veg: false, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 130 }] }),
  item({ id: "soup-cream-chicken", name: "Cream of Chicken", description: "Cream of chicken soup.", category: "Chinese", subcategory: "Non-Veg Soup", veg: false, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "soup-manchow-chicken", name: "Chicken Manchow Soup", description: "Chicken manchow soup.", category: "Chinese", subcategory: "Non-Veg Soup", veg: false, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "soup-lemon-coriander-chicken", name: "Chicken Lemon Coriander", description: "Lemon coriander soup.", category: "Chinese", subcategory: "Non-Veg Soup", veg: false, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 150 }] }),
  item({ id: "soup-hot-sour-chicken", name: "Chicken Hot & Sour", description: "Hot & sour soup.", category: "Chinese", subcategory: "Non-Veg Soup", veg: false, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 145 }] }),

  // Noodles (Veg)
  item({ id: "noodles-veg", name: "Veg Noodles", description: "Veg noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 99 }] }),
  item({ id: "noodles-cheese", name: "Cheese Noodles", description: "Cheese noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 145 }] }),
  item({ id: "noodles-singapore-veg", name: "Singapore Noodles (Veg)", description: "Singapore noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "noodles-hakka-veg", name: "Hakka Noodles (Veg)", description: "Hakka noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "noodles-garlic-veg", name: "Garlic Noodles (Veg)", description: "Garlic noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "noodles-manchow-fried", name: "Manchow Fried Noodles (Veg)", description: "Manchow fried noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "noodles-mushroom-veg", name: "Mushroom Noodles (Veg)", description: "Mushroom noodles.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 140 }] }),
  item({ id: "chopsy-veg", name: "Veg Chopsy", description: "Veg chopsy.", category: "Chinese", subcategory: "Noodles (Veg)", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 185 }] }),

  // Noodles (Non-Veg)
  item({ id: "noodles-chicken", name: "Chicken Noodles", description: "Chicken noodles.", category: "Chinese", subcategory: "Noodles (Non-Veg)", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 175 }] }),
  item({ id: "noodles-singapore-chicken", name: "Chicken Singapore Noodles", description: "Singapore noodles.", category: "Chinese", subcategory: "Noodles (Non-Veg)", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 180 }] }),
  item({ id: "noodles-hakka-chicken", name: "Chicken Hakka Noodles", description: "Hakka noodles.", category: "Chinese", subcategory: "Noodles (Non-Veg)", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 180 }] }),
  item({ id: "noodles-garlic-chicken", name: "Chicken Garlic Noodles", description: "Garlic noodles.", category: "Chinese", subcategory: "Noodles (Non-Veg)", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 190 }] }),

  // Chinese Veg Main
  item({ id: "cv-paneer-chilli-gravy", name: "Paneer Chilli Gravy", description: "Paneer chilli gravy.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 270 }] }),
  item({ id: "cv-paneer-chilli-dry", name: "Paneer Chilli Dry", description: "Paneer chilli dry.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 250 }] }),
  item({ id: "cv-chilli-potato", name: "Chilli Potato", description: "Chilli potato.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 195 }] }),
  item({ id: "cv-honey-chilli-cauliflower", name: "Honey Chilli Cauliflower", description: "Honey chilli cauliflower.", category: "Chinese", subcategory: "Veg Main", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "cv-honey-chilli-potato", name: "Honey Chilli Potato", description: "Honey chilli potato.", category: "Chinese", subcategory: "Veg Main", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "cv-mushroom-chilli-gravy", name: "Mushroom Chilli Gravy", description: "Mushroom chilli gravy.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 250 }] }),
  item({ id: "cv-mushroom-chilli-dry", name: "Mushroom Chilli Dry", description: "Mushroom chilli dry.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 240 }] }),
  item({ id: "cv-veg-manchurian-gravy", name: "Veg Manchurian Gravy", description: "Veg manchurian gravy.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 220 }] }),
  item({ id: "cv-veg-manchurian-dry", name: "Veg Manchurian Dry", description: "Veg manchurian dry.", category: "Chinese", subcategory: "Veg Main", veg: true, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 200 }] }),
  item({ id: "cv-veg-fried-rice", name: "Veg Fried Rice", description: "Veg fried rice.", category: "Chinese", subcategory: "Rice", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 170 }] }),
  item({ id: "cv-mushroom-fried-rice", name: "Mushroom Fried Rice", description: "Mushroom fried rice.", category: "Chinese", subcategory: "Rice", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 190 }] }),
  item({ id: "cv-cheese-fried-rice", name: "Cheese Fried Rice", description: "Cheese fried rice.", category: "Chinese", subcategory: "Rice", veg: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "cv-crispy-veg", name: "Crispy Veg", description: "Crispy veg.", category: "Chinese", subcategory: "Veg Main", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 195 }] }),
  item({ id: "cv-crispy-corn", name: "Crispy Corn", description: "Crispy corn.", category: "Chinese", subcategory: "Veg Main", veg: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 175 }] }),

  // Chinese Non-Veg
  item({ id: "cnv-chicken-fried-rice", name: "Chicken Fried Rice", description: "Chicken fried rice.", category: "Chinese", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 210 }] }),
  item({ id: "cnv-egg-fried-rice", name: "Egg Fried Rice", description: "Egg fried rice.", category: "Chinese", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "cnv-chilli-chicken-dry", name: "Chilli Chicken Dry", description: "Chilli chicken dry.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 260 }, { label: "Full", priceInr: 480 }] }),
  item({ id: "cnv-chilli-chicken-gravy", name: "Chilli Chicken Gravy", description: "Chilli chicken gravy.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 270 }, { label: "Full", priceInr: 490 }] }),
  item({ id: "cnv-garlic-chicken", name: "Garlic Chicken", description: "Garlic chicken.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 260 }, { label: "Full", priceInr: 480 }] }),
  item({ id: "cnv-chicken-manchurian-dry", name: "Chicken Manchurian Dry", description: "Chicken manchurian dry.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 260 }, { label: "Full", priceInr: 470 }] }),
  item({ id: "cnv-chicken-manchurian-gravy", name: "Chicken Manchurian Gravy", description: "Chicken manchurian gravy.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 270 }, { label: "Full", priceInr: 480 }] }),
  item({ id: "cnv-chicken-golden-fry", name: "Chicken Golden Fry", description: "Golden fry chicken.", category: "Chinese", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.chinese, prices: [{ label: "Half", priceInr: 250 }, { label: "Full", priceInr: 470 }] }),
  item({ id: "cnv-egg-chilli", name: "Egg Chilli", description: "Egg chilli.", category: "Chinese", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 270 }] }),

  // Fish
  item({ id: "fish-pakoda", name: "Fish Pakoda", description: "Fish pakoda.", category: "Fish", veg: false, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 330 }] }),
  item({ id: "fish-chips", name: "Fish Chips", description: "Fish chips.", category: "Fish", veg: false, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 330 }] }),
  item({ id: "fish-amritsari", name: "Amritsari Fish", description: "Amritsari fish.", category: "Fish", veg: false, spicy: true, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 345 }] }),
  item({ id: "fish-finger", name: "Fish Finger", description: "Fish finger.", category: "Fish", veg: false, kind: "starter", imageGradient: g.chinese, prices: [{ label: "Regular", priceInr: 320 }] }),

  // Tandoor (Veg)
  item({ id: "t-paneer-tikka", name: "Paneer Tikka", description: "Paneer tikka.", category: "Tandoor", subcategory: "Veg", veg: true, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 259 }] }),
  item({ id: "t-paneer-malai", name: "Paneer Malai Tikka", description: "Malai paneer tikka.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 279 }] }),
  item({ id: "t-guchi-tikka", name: "Guchi Tikka", description: "Guchi tikka.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 229 }] }),
  item({ id: "t-guchi-malai", name: "Guchi Malai Tikka", description: "Guchi malai tikka.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 249 }] }),
  item({ id: "t-paneer-angara", name: "Paneer Angara Tikka", description: "Angara paneer tikka.", category: "Tandoor", subcategory: "Veg", veg: true, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 289 }] }),
  item({ id: "t-peshawari-paneer", name: "Peshawari Paneer Tikka", description: "Peshawari paneer tikka.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 269 }] }),
  item({ id: "t-veg-seekh", name: "Veg Seekh Kebab", description: "Veg seekh kebab.", category: "Tandoor", subcategory: "Veg", veg: true, spicy: true, kind: "starter", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 230 }] }),
  item({ id: "t-hara-bhara", name: "Hara Bhara Kebab", description: "Hara bhara kebab.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "starter", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "t-dahi-kebab", name: "Dahi Kebab", description: "Dahi kebab.", category: "Tandoor", subcategory: "Veg", veg: true, kind: "starter", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 199 }] }),

  // Tandoor (Non-Veg)
  item({ id: "t-tandoori-chicken", name: "Tandoori Chicken", description: "Tandoori chicken.", category: "Tandoor", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Half", priceInr: 250 }, { label: "Full", priceInr: 460 }] }),
  item({ id: "t-afghani-chicken", name: "Afghani Chicken", description: "Afghani chicken.", category: "Tandoor", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Half", priceInr: 260 }, { label: "Full", priceInr: 470 }] }),
  item({ id: "t-nawabi-chicken", name: "Nawabi Chicken", description: "Nawabi chicken.", category: "Tandoor", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Half", priceInr: 280 }, { label: "Full", priceInr: 490 }] }),
  item({ id: "t-achari-chicken-tikka", name: "Achari Chicken Tikka", description: "Achari chicken tikka.", category: "Tandoor", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 299 }] }),
  item({ id: "t-chicken-tikka", name: "Chicken Tikka", description: "Chicken tikka.", category: "Tandoor", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 289 }] }),
  item({ id: "t-malai-chicken-tikka", name: "Malai Chicken Tikka", description: "Malai chicken tikka.", category: "Tandoor", subcategory: "Non-Veg", veg: false, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 309 }] }),
  item({ id: "t-kalmi-chicken", name: "Kalmi Chicken", description: "Kalmi chicken.", category: "Tandoor", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 320 }] }),
  item({ id: "t-chicken-seekh", name: "Chicken Seekh Kebab", description: "Chicken seekh kebab.", category: "Tandoor", subcategory: "Non-Veg", veg: false, spicy: true, kind: "starter", imageGradient: g.tandoor, prices: [{ label: "Regular", priceInr: 350 }] }),

  // Main course (Dal)
  item({ id: "mc-dal-makhni", name: "Dal Makhni", description: "Dal makhni.", category: "Main Course", subcategory: "Dal", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 209 }] }),
  item({ id: "mc-dal-punjabi", name: "Dal Punjabi Tadka", description: "Punjabi tadka dal.", category: "Main Course", subcategory: "Dal", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 199 }] }),
  item({ id: "mc-dal-handi", name: "Dal Handi", description: "Handi dal.", category: "Main Course", subcategory: "Dal", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 219 }] }),
  item({ id: "mc-rajma", name: "Rajma Rasila", description: "Rajma rasila.", category: "Main Course", subcategory: "Dal", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 199 }] }),

  // Main course (Non-Veg main)
  item({ id: "nmc-butter-chicken", name: "Butter Chicken", description: "Butter chicken.", category: "Main Course", subcategory: "Non-Veg Main", veg: false, spicy: true, kind: "main", imageGradient: g.main, prices: [{ label: "Half", priceInr: 269 }, { label: "Full", priceInr: 489 }] }),
  item({ id: "nmc-kadhai-chicken", name: "Kadhai Chicken", description: "Kadhai chicken.", category: "Main Course", subcategory: "Non-Veg Main", veg: false, spicy: true, kind: "main", imageGradient: g.main, prices: [{ label: "Half", priceInr: 269 }, { label: "Full", priceInr: 489 }] }),

  // Biryani
  item({ id: "biryani-veg", name: "Veg Biryani", description: "Veg biryani.", category: "Biryani", subcategory: "Veg", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 189 }] }),
  item({ id: "biryani-chicken", name: "Chicken Biryani", description: "Chicken biryani.", category: "Biryani", subcategory: "Non-Veg", veg: false, spicy: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 259 }] }),

  // Rice
  item({ id: "rice-zeera", name: "Zeera Rice", description: "Jeera rice.", category: "Rice", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 110 }] }),
  item({ id: "rice-steam", name: "Steam Rice", description: "Steam rice.", category: "Rice", veg: true, kind: "main", imageGradient: g.main, prices: [{ label: "Regular", priceInr: 99 }] }),

  // Roti & Naan
  item({ id: "rn-plain-roti", name: "Plain Roti", description: "Tandoori roti.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 15 }] }),
  item({ id: "rn-butter-roti", name: "Butter Roti", description: "Butter roti.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 20 }] }),
  item({ id: "rn-plain-naan", name: "Plain Naan", description: "Plain naan.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 45 }] }),
  item({ id: "rn-butter-naan", name: "Butter Naan", description: "Butter naan.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 55 }] }),
  item({ id: "rn-garlic-naan", name: "Garlic Naan", description: "Garlic naan.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 60 }] }),
  item({ id: "rn-cheese-naan", name: "Cheese Naan", description: "Cheese naan.", category: "Roti & Naan", veg: true, kind: "main", imageGradient: g.toast, prices: [{ label: "Regular", priceInr: 70 }] }),

  // Salad & Sweets
  item({ id: "salad-green", name: "Green Salad", description: "Fresh green salad.", category: "Salad & Sweets", subcategory: "Salad & Raita", veg: true, kind: "starter", imageGradient: g.salad, prices: [{ label: "Regular", priceInr: 59 }] }),
  item({ id: "raita-boondi", name: "Boondi Raita", description: "Boondi raita.", category: "Salad & Sweets", subcategory: "Salad & Raita", veg: true, kind: "starter", imageGradient: g.salad, prices: [{ label: "Regular", priceInr: 79 }] }),
  item({ id: "sweet-kala-jamun", name: "Kala Jamun", description: "Kala jamun.", category: "Salad & Sweets", subcategory: "Ice Cream & Sweets", veg: true, kind: "dessert", imageGradient: g.sweets, prices: [{ label: "1pc", priceInr: 30 }, { label: "2pc", priceInr: 60 }] }),
  item({ id: "sweet-ras-malai", name: "Ras Malai", description: "Ras malai.", category: "Salad & Sweets", subcategory: "Ice Cream & Sweets", veg: true, kind: "dessert", imageGradient: g.sweets, prices: [{ label: "Regular", priceInr: 50 }] }),
  item({ id: "sweet-gajar-pak", name: "Gajar Pak", description: "Gajar pak.", category: "Salad & Sweets", subcategory: "Ice Cream & Sweets", veg: true, kind: "dessert", imageGradient: g.sweets, prices: [{ label: "Regular", priceInr: 80 }] }),
];

export const CATEGORY_ORDER: string[] = [
  "Shakes",
  "Mojito",
  "Hot & Cold",
  "Starters",
  "Eggs",
  "Chinese",
  "Fish",
  "Tandoor",
  "Main Course",
  "Biryani",
  "Rice",
  "Roti & Naan",
  "Salad & Sweets",
];

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CATEGORY_ORDER.map((c) => [c, c]),
);
