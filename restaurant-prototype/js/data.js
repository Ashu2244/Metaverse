/* =============================================================================
 * data.js — Restaurant configuration + full Kitchen Garden menu data
 * -----------------------------------------------------------------------------
 * Everything a restaurant owner would want to customise lives here:
 *   • name / branding / contact
 *   • WhatsApp number that receives orders and bookings
 *   • optional LLM endpoint for the AI waiter
 *   • the complete menu (sourced from the official 24-page Kitchen Garden card)
 * ========================================================================== */
window.KG = window.KG || {};

KG.config = {
  restaurantName: 'Kitchen Garden',
  tagline: 'Cafe & Kitchen · Dera Bassi, Mohali',
  address: 'SCO 448, Ambala–Chandigarh Highway, Near Honda Agency, Dera Bassi, Punjab 140507',
  phone: '96465 29019',
  email: 'officialkitchengarden@gmail.com',
  instagram: 'thekitchen_garden',

  // WhatsApp number in international format, digits only (country code + number).
  whatsappNumber: '919646529019',

  // Partner pages for the order drawer.
  zomatoUrl: 'https://www.zomato.com/chandigarh/the-kitchen-garden-dera-bassi-zirakpur',
  swiggyUrl: 'https://www.swiggy.com/search?query=The%20Kitchen%20Garden%20Dera%20Bassi',
  dineoutUrl: 'https://www.zomato.com/chandigarh/the-kitchen-garden-dera-bassi-zirakpur/book',

  // Demo reward unlocked after the 3-step explorer challenge.
  reward: {
    code: 'KG3D-10OFF',
    title: '10% Off or Free Cold Coffee',
    detail: 'Demo reward for dine-in. Show this code at the counter.',
    coinsPerStep: 25,
  },

  currency: '₹',

  // Optional LLM hook (leave empty to use the built-in offline waiter brain).
  llm: {
    endpoint: '',
    model: 'gpt-4o-mini',
  },

  // Optional path/URL to a looping ambience track (mp3/ogg).
  ambientAudioUrl: '',
};

/**
 * Category order shown in the menu tabs.
 */
KG.categories = [
  '3D Specials',
  'Starters',
  'Chinese',
  'Tandoor',
  'Main Course',
  'Roti & Naan',
  'Beverages',
  'Salad & Raita',
  'Sweets',
];

// ---- Helpers to keep the full menu compact & owner-editable ----------------
const CAT_EMOJI = {
  'Starters': '🥗',
  'Chinese': '🥡',
  'Tandoor': '🔥',
  'Main Course': '🍛',
  'Roti & Naan': '🫓',
  'Beverages': '🥤',
  'Salad & Raita': '🥒',
  'Sweets': '🍨',
};

function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const usedIds = new Set();
function makeId(name, preferred) {
  let id = preferred || slug(name);
  let i = 2;
  while (usedIds.has(id)) id = (preferred || slug(name)) + '-' + i++;
  usedIds.add(id);
  return id;
}

/**
 * Build a menu item.
 * `price`: number OR [{ key, label, price }] for Half/Full or Small/Large.
 */
function dish(name, category, sub, price, veg, opts = {}) {
  const isVariants = Array.isArray(price);
  const id = makeId(name, opts.id);
  return {
    id,
    name,
    short: opts.short || name,
    category,
    sub,
    price: isVariants ? price[0].price : price,
    variants: isVariants ? price : null,
    unit: opts.unit || '',
    veg: !!veg,
    spice: opts.spice != null ? opts.spice : 1,
    prepMins: opts.prepMins != null ? opts.prepMins : 15,
    emoji: opts.emoji || CAT_EMOJI[category] || '🍽️',
    tags: opts.tags || (opts.special ? ['House special'] : []),
    desc: opts.desc || `${sub} · ${veg ? 'Veg' : 'Non-veg'}${opts.seasonal ? ' · Seasonal' : ''}`,
    hot: opts.hot != null ? opts.hot : category !== 'Beverages' && category !== 'Salad & Raita' && category !== 'Sweets',
    has3d: !!opts.has3d,
    special: !!opts.special,
    seasonal: !!opts.seasonal,
    bonelessExtra: !!opts.bonelessExtra,
    glbUrl: opts.glbUrl || '',
  };
}

const hf = (half, full, hLabel = 'Half', fLabel = 'Full') => [
  { key: 'half', label: hLabel, price: half },
  { key: 'full', label: fLabel, price: full },
];

/**
 * Official Kitchen Garden Menu (24-page menu card).
 * The 6 flagship dishes with 3D models come first with `has3d: true`.
 */
KG.menu = [
  // ---- Flagship 3D Preview Dishes ----
  dish('Paneer Tikka', 'Tandoor', 'Veg Tandoor', 259, true, {
    id: 'paneer-tikka',
    has3d: true,
    emoji: '🍢',
    spice: 2,
    prepMins: 18,
    tags: ['Bestseller', 'Tandoor', '3D'],
    desc: 'Cottage cheese, peppers and onion marinated in spiced curd and charred in the tandoor. Served with mint chutney.',
  }),
  dish('Kitchen Garden Special Pakoda', 'Starters', 'Pakoda', 170, true, {
    id: 'kg-pakoda',
    short: 'Special Pakoda',
    unit: '12 pc',
    has3d: true,
    special: true,
    emoji: '🧆',
    spice: 1,
    prepMins: 12,
    tags: ['House special', '3D'],
    desc: 'Our signature crispy mixed pakodas, fried golden and served hot with green chutney.',
  }),
  dish('Hakka Noodles', 'Chinese', 'Veg Noodles', 140, true, {
    id: 'hakka-noodles',
    has3d: true,
    emoji: '🍜',
    spice: 1,
    prepMins: 10,
    tags: ['Indo-Chinese', '3D'],
    desc: 'Wok-tossed noodles with cabbage, carrot, capsicum and spring onion in a light soy-garlic seasoning.',
  }),
  dish('Kitchen Garden Special Biryani', 'Main Course', 'Non-Veg Biryani', 300, false, {
    id: 'kg-biryani',
    short: 'Special Biryani',
    has3d: true,
    special: true,
    emoji: '🍛',
    spice: 2,
    prepMins: 20,
    tags: ['House special', 'Chicken', '3D'],
    desc: 'Fragrant long-grain basmati layered with spiced chicken, saffron and fried onions. Comes with raita.',
  }),
  dish('Cold Coffee with Ice Cream', 'Beverages', 'Hot & Cold', 90, true, {
    id: 'cold-coffee',
    short: 'Cold Coffee',
    has3d: true,
    emoji: '🧋',
    spice: 0,
    prepMins: 5,
    hot: false,
    tags: ['Chilled', '3D'],
    desc: 'Creamy blended cold coffee topped with a scoop of vanilla ice cream.',
  }),
  dish('Kala Jamun', 'Sweets', 'Ice Cream & Sweets', 60, true, {
    id: 'kala-jamun',
    unit: '2 pc',
    has3d: true,
    emoji: '🍮',
    spice: 0,
    prepMins: 4,
    hot: true,
    tags: ['Dessert', '3D'],
    desc: 'Dark, caramelised milk-solid dumplings soaked in warm cardamom sugar syrup. (1 pc ₹30 / 2 pc ₹60)',
  }),

  // ---- Beverages: Shakes (p.3) ----
  dish('Oreo Bliss Thick Shake', 'Beverages', 'Shakes', 130, true, { emoji: '🥤', spice: 0, prepMins: 5 }),
  dish('Kitkat Thick Shake', 'Beverages', 'Shakes', 120, true, { emoji: '🥤', spice: 0, prepMins: 5 }),
  dish('Butterscotch Thick Shake', 'Beverages', 'Shakes', 100, true, { emoji: '🥤', spice: 0, prepMins: 5 }),
  dish('Vanilla Milk Shake', 'Beverages', 'Shakes', 90, true, { emoji: '🥛', spice: 0, prepMins: 5 }),
  dish('Banana Milk Shake', 'Beverages', 'Shakes', 110, true, { emoji: '🍌', spice: 0, prepMins: 5 }),
  dish('Mango Milk Shake', 'Beverages', 'Shakes', 110, true, { emoji: '🥭', spice: 0, prepMins: 5 }),
  dish('Dry Fruit Milk Shake', 'Beverages', 'Shakes', 140, true, { emoji: '🥤', spice: 0, prepMins: 6 }),

  // ---- Beverages: Mojito (p.3) ----
  dish('Sprite Mint Mojito', 'Beverages', 'Mojito', 100, true, { emoji: '🍹', spice: 0, prepMins: 4 }),
  dish('Virgin Mojito', 'Beverages', 'Mojito', 90, true, { emoji: '🍹', spice: 0, prepMins: 4 }),
  dish('Watermelon Mojito', 'Beverages', 'Mojito', 90, true, { emoji: '🍉', spice: 0, prepMins: 4 }),

  // ---- Beverages: Hot & Cold (p.4) ----
  dish('Tea', 'Beverages', 'Hot & Cold', 30, true, { emoji: '🍵', spice: 0, prepMins: 5, hot: true }),
  dish('Hot Masala Tea', 'Beverages', 'Hot & Cold', 35, true, { emoji: '🍵', spice: 1, prepMins: 5, hot: true }),
  dish('Lemon Tea', 'Beverages', 'Hot & Cold', 35, true, { emoji: '🍋', spice: 0, prepMins: 5, hot: true }),
  dish('Ginger Tea', 'Beverages', 'Hot & Cold', 35, true, { emoji: '🍵', spice: 1, prepMins: 5, hot: true }),
  dish('Hot Milk', 'Beverages', 'Hot & Cold', 50, true, { emoji: '🥛', spice: 0, prepMins: 4, hot: true }),
  dish('Coffee', 'Beverages', 'Hot & Cold', 50, true, { emoji: '☕', spice: 0, prepMins: 5, hot: true }),
  dish('Cold Coffee', 'Beverages', 'Hot & Cold', 80, true, { id: 'plain-cold-coffee', emoji: '🧋', spice: 0, prepMins: 5 }),
  dish('Black Coffee', 'Beverages', 'Hot & Cold', 50, true, { emoji: '☕', spice: 0, prepMins: 4, hot: true }),
  dish('Jaljeera', 'Beverages', 'Hot & Cold', 50, true, { emoji: '🥤', spice: 1, prepMins: 3 }),
  dish('Lassi Sweet/Salted', 'Beverages', 'Hot & Cold', 60, true, { emoji: '🥛', spice: 0, prepMins: 4 }),

  // ---- Starters: Sandwich & Toast (p.5) ----
  dish('Veg Sandwich', 'Starters', 'Sandwich & Toast', 85, true, { emoji: '🥪', spice: 1, prepMins: 10 }),
  dish('Cheese Sandwich', 'Starters', 'Sandwich & Toast', 100, true, { emoji: '🥪', spice: 0, prepMins: 10 }),
  dish('Grilled Sandwich', 'Starters', 'Sandwich & Toast', 130, true, { emoji: '🥪', spice: 1, prepMins: 12 }),
  dish('Butter Toast', 'Starters', 'Sandwich & Toast', 50, true, { emoji: '🍞', spice: 0, prepMins: 6 }),
  dish('Jam Toast', 'Starters', 'Sandwich & Toast', 40, true, { emoji: '🍞', spice: 0, prepMins: 5 }),
  dish('Jam Bread', 'Starters', 'Sandwich & Toast', 40, true, { emoji: '🍞', spice: 0, prepMins: 4 }),
  dish('Bread Omelette', 'Starters', 'Sandwich & Toast', 95, false, { emoji: '🍳', spice: 1, prepMins: 10, tags: ['Egg'] }),

  // ---- Starters: Pakoda (p.5) ----
  dish('Veg Pakoda', 'Starters', 'Pakoda', 150, true, { unit: '12 pc', emoji: '🧆', spice: 1, prepMins: 12 }),
  dish('Paneer Pakoda', 'Starters', 'Pakoda', 240, true, { unit: '12 pc', emoji: '🧆', spice: 1, prepMins: 14 }),
  dish('Chicken Pakoda', 'Starters', 'Pakoda', hf(245, 450), false, { emoji: '🍗', spice: 2, prepMins: 15 }),
  dish('Mushroom Pakoda', 'Starters', 'Pakoda', 200, true, { emoji: '🧆', spice: 1, prepMins: 12 }),

  // ---- Starters: Peanut & Pappad (p.5) ----
  dish('Fried Papad', 'Starters', 'Peanut & Pappad', 35, true, { emoji: '🍘', spice: 0, prepMins: 4 }),
  dish('Roasted Papad', 'Starters', 'Peanut & Pappad', 35, true, { emoji: '🍘', spice: 0, prepMins: 4 }),
  dish('Masala Papad', 'Starters', 'Peanut & Pappad', 110, true, { emoji: '🍘', spice: 1, prepMins: 6 }),
  dish('Peanut Masala', 'Starters', 'Peanut & Pappad', 120, true, { emoji: '🥜', spice: 2, prepMins: 6 }),

  // ---- Starters: Veg (p.6) ----
  dish('Paneer 65', 'Starters', 'Veg Starters', 230, true, { unit: '8 pc', emoji: '🍢', spice: 2, prepMins: 15 }),
  dish('Paneer Papad Kabab', 'Starters', 'Veg Starters', 230, true, { emoji: '🍢', spice: 1, prepMins: 15 }),
  dish('Veg Spring Roll', 'Starters', 'Veg Starters', 99, true, { emoji: '🥟', spice: 1, prepMins: 12 }),
  dish('Cheese Spring Roll', 'Starters', 'Veg Starters', 115, true, { emoji: '🥟', spice: 1, prepMins: 12 }),
  dish('Finger Chips', 'Starters', 'Veg Starters', 99, true, { emoji: '🍟', spice: 0, prepMins: 10 }),
  dish('Cheese Finger', 'Starters', 'Veg Starters', 190, true, { emoji: '🧀', spice: 1, prepMins: 12 }),
  dish('Cheese Corn Ball', 'Starters', 'Veg Starters', 250, true, { emoji: '🧀', spice: 1, prepMins: 14 }),
  dish('Hong Kong Kabab', 'Starters', 'Veg Starters', 250, true, { emoji: '🍢', spice: 2, prepMins: 15 }),

  // ---- Starters: Non-Veg & Eggs (p.6) ----
  dish('Chicken Lollipop', 'Starters', 'Non-Veg Starters', hf(250, 460, 'Half (4pc)', 'Full (8pc)'), false, { emoji: '🍗', spice: 2, prepMins: 16 }),
  dish('Chicken Spring Roll', 'Starters', 'Non-Veg Starters', 200, false, { emoji: '🥟', spice: 1, prepMins: 14 }),
  dish('Chicken 65', 'Starters', 'Non-Veg Starters', 299, false, { emoji: '🍗', spice: 2, prepMins: 16 }),
  dish('Egg Omelette', 'Starters', 'Eggs', 70, false, { emoji: '🍳', spice: 1, prepMins: 8, tags: ['Egg'] }),
  dish('Egg Bhurji', 'Starters', 'Eggs', 75, false, { emoji: '🍳', spice: 1, prepMins: 10, tags: ['Egg'] }),
  dish('Egg Half Fried', 'Starters', 'Eggs', 60, false, { emoji: '🍳', spice: 0, prepMins: 6, tags: ['Egg'] }),
  dish('Boiled Egg', 'Starters', 'Eggs', 50, false, { emoji: '🥚', spice: 0, prepMins: 5, tags: ['Egg'] }),

  // ---- Chinese: Soups (p.7) ----
  dish('Veg Soup', 'Chinese', 'Veg Soup', 75, true, { emoji: '🥣', spice: 0, prepMins: 10 }),
  dish('Tomato Soup', 'Chinese', 'Veg Soup', 75, true, { emoji: '🥣', spice: 0, prepMins: 10 }),
  dish('Hot N Sour Soup', 'Chinese', 'Veg Soup', 85, true, { emoji: '🥣', spice: 2, prepMins: 10 }),
  dish('Cream of Mushroom Soup', 'Chinese', 'Veg Soup', 95, true, { emoji: '🥣', spice: 0, prepMins: 12 }),
  dish('Veg Manchow Soup', 'Chinese', 'Veg Soup', 99, true, { emoji: '🥣', spice: 2, prepMins: 12 }),
  dish('Lemon Coriander Soup', 'Chinese', 'Veg Soup', 99, true, { emoji: '🥣', spice: 1, prepMins: 10 }),
  dish('Veg Clear Soup', 'Chinese', 'Veg Soup', 79, true, { emoji: '🥣', spice: 0, prepMins: 10 }),
  dish('Chicken Soup', 'Chinese', 'Non-Veg Soup', 130, false, { emoji: '🥣', spice: 0, prepMins: 12 }),
  dish('Cream of Chicken Soup', 'Chinese', 'Non-Veg Soup', 140, false, { emoji: '🥣', spice: 0, prepMins: 12 }),
  dish('Chicken Manchow Soup', 'Chinese', 'Non-Veg Soup', 140, false, { emoji: '🥣', spice: 2, prepMins: 12 }),
  dish('Chicken Lemon Coriander Soup', 'Chinese', 'Non-Veg Soup', 150, false, { emoji: '🥣', spice: 1, prepMins: 12 }),
  dish('Chicken Hot N Sour Soup', 'Chinese', 'Non-Veg Soup', 145, false, { emoji: '🥣', spice: 2, prepMins: 12 }),

  // ---- Chinese: Noodles (p.8) ----
  dish('Veg Noodles', 'Chinese', 'Veg Noodles', 99, true, { emoji: '🍜', spice: 1, prepMins: 10 }),
  dish('Cheese Noodles', 'Chinese', 'Veg Noodles', 145, true, { emoji: '🍜', spice: 1, prepMins: 12 }),
  dish('Singapuri Noodles', 'Chinese', 'Veg Noodles', 140, true, { emoji: '🍜', spice: 2, prepMins: 12 }),
  dish('Garlic Noodles', 'Chinese', 'Veg Noodles', 140, true, { emoji: '🍜', spice: 1, prepMins: 10 }),
  dish('Manchow Fried Noodles', 'Chinese', 'Veg Noodles', 140, true, { emoji: '🍜', spice: 2, prepMins: 12 }),
  dish('Mushroom Noodles', 'Chinese', 'Veg Noodles', 140, true, { emoji: '🍜', spice: 1, prepMins: 12 }),
  dish('Veg Chopsuey', 'Chinese', 'Veg Noodles', 185, true, { emoji: '🍜', spice: 1, prepMins: 14 }),
  dish('Chicken Noodles', 'Chinese', 'Non-Veg Noodles', 175, false, { emoji: '🍜', spice: 1, prepMins: 12 }),
  dish('Chicken Singapuri Noodles', 'Chinese', 'Non-Veg Noodles', 180, false, { emoji: '🍜', spice: 2, prepMins: 14 }),
  dish('Chicken Hakka Noodles', 'Chinese', 'Non-Veg Noodles', 180, false, { emoji: '🍜', spice: 1, prepMins: 12 }),
  dish('Chicken Garlic Noodles', 'Chinese', 'Non-Veg Noodles', 190, false, { emoji: '🍜', spice: 1, prepMins: 12 }),

  // ---- Chinese: Veg (p.9) ----
  dish('Paneer Chilli Gravy', 'Chinese', 'Veg Chinese', 270, true, { spice: 2, prepMins: 15 }),
  dish('Paneer Chilli Dry', 'Chinese', 'Veg Chinese', 250, true, { spice: 2, prepMins: 15 }),
  dish('Chilli Potato', 'Chinese', 'Veg Chinese', 195, true, { spice: 2, prepMins: 14 }),
  dish('Honey Chilli Cauliflower', 'Chinese', 'Veg Chinese', 199, true, { spice: 2, prepMins: 14 }),
  dish('Honey Chilli Potato', 'Chinese', 'Veg Chinese', 199, true, { spice: 2, prepMins: 14 }),
  dish('Mushroom Chilli Gravy', 'Chinese', 'Veg Chinese', 250, true, { spice: 2, prepMins: 15 }),
  dish('Mushroom Chilli Dry', 'Chinese', 'Veg Chinese', 240, true, { spice: 2, prepMins: 15 }),
  dish('Veg Chops', 'Chinese', 'Veg Chinese', 185, true, { spice: 1, prepMins: 14 }),
  dish('Veg Manchurian Gravy', 'Chinese', 'Veg Chinese', 220, true, { spice: 2, prepMins: 15 }),
  dish('Veg Manchurian Dry', 'Chinese', 'Veg Chinese', 200, true, { spice: 2, prepMins: 14 }),
  dish('Cheese Manchurian Gravy', 'Chinese', 'Veg Chinese', 260, true, { spice: 2, prepMins: 15 }),
  dish('Cheese Manchurian Dry', 'Chinese', 'Veg Chinese', 250, true, { spice: 2, prepMins: 15 }),
  dish('Veg Fried Rice', 'Chinese', 'Veg Chinese', 170, true, { emoji: '🍚', spice: 1, prepMins: 12 }),
  dish('Cheese Kurkura', 'Chinese', 'Veg Chinese', 200, true, { spice: 1, prepMins: 12 }),
  dish('Mushroom Fried Rice', 'Chinese', 'Veg Chinese', 190, true, { emoji: '🍚', spice: 1, prepMins: 12 }),
  dish('Cheese Fried Rice', 'Chinese', 'Veg Chinese', 199, true, { emoji: '🍚', spice: 1, prepMins: 12 }),
  dish('Crispy Veg', 'Chinese', 'Veg Chinese', 195, true, { spice: 2, prepMins: 14 }),
  dish("Corn Salt 'N' Paper (Crispy Corn)", 'Chinese', 'Veg Chinese', 175, true, { short: 'Crispy Corn', spice: 2, prepMins: 12 }),

  // ---- Chinese: Non-Veg & Fish (p.10 & p.12) ----
  dish('Chicken Fried Rice', 'Chinese', 'Non-Veg Chinese', 210, false, { emoji: '🍚', spice: 1, prepMins: 14 }),
  dish('Egg Fried Rice', 'Chinese', 'Non-Veg Chinese', 199, false, { emoji: '🍚', spice: 1, prepMins: 12, tags: ['Egg'] }),
  dish('Chilli Chicken Dry', 'Chinese', 'Non-Veg Chinese', hf(260, 480), false, { spice: 2, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Chilli Chicken Gravy', 'Chinese', 'Non-Veg Chinese', hf(270, 490), false, { spice: 2, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Garlic Chicken', 'Chinese', 'Non-Veg Chinese', hf(260, 480), false, { spice: 2, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Chicken Manchurian Dry', 'Chinese', 'Non-Veg Chinese', hf(260, 470), false, { spice: 2, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Chicken Manchurian Gravy', 'Chinese', 'Non-Veg Chinese', hf(270, 480), false, { spice: 2, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Chicken Golden Fry', 'Chinese', 'Non-Veg Chinese', hf(250, 470), false, { spice: 1, prepMins: 16, bonelessExtra: true, desc: 'Non-Veg Chinese · Boneless ₹50 extra' }),
  dish('Egg Chilli', 'Chinese', 'Non-Veg Chinese', 270, false, { spice: 2, prepMins: 14, tags: ['Egg'] }),
  dish('Fish Pakoda', 'Chinese', 'Fish Chinese', 330, false, { emoji: '🐟', spice: 2, prepMins: 16 }),
  dish('Fish Chips', 'Chinese', 'Fish Chinese', 330, false, { emoji: '🐟', spice: 1, prepMins: 16 }),
  dish('Amritsari Fish', 'Chinese', 'Fish Chinese', 345, false, { emoji: '🐟', spice: 2, prepMins: 18 }),
  dish('Fish Finger', 'Chinese', 'Fish Chinese', 320, false, { emoji: '🐟', spice: 1, prepMins: 16 }),
  dish('Fish Fried', 'Chinese', 'Fish Chinese (Seasonal)', 340, false, { emoji: '🐟', spice: 2, prepMins: 16, seasonal: true }),
  dish("Fish 'N' Chips", 'Chinese', 'Fish Chinese (Seasonal)', 340, false, { emoji: '🐟', spice: 1, prepMins: 16, seasonal: true }),

  // ---- Tandoor: Veg (p.11) ----
  dish('Paneer Malai Tikka', 'Tandoor', 'Veg Tandoor', 279, true, { emoji: '🍢', spice: 1, prepMins: 18 }),
  dish('Guchi Tikka', 'Tandoor', 'Veg Tandoor', 229, true, { emoji: '🍢', spice: 2, prepMins: 18 }),
  dish('Guchi Malai Tikka', 'Tandoor', 'Veg Tandoor', 249, true, { emoji: '🍢', spice: 1, prepMins: 18 }),
  dish('Paneer Angara Tikka', 'Tandoor', 'Veg Tandoor', 289, true, { emoji: '🍢', spice: 3, prepMins: 18 }),
  dish('Peshawari Paneer Tikka', 'Tandoor', 'Veg Tandoor', 269, true, { emoji: '🍢', spice: 2, prepMins: 18 }),
  dish('Veg Seekh Kebab', 'Tandoor', 'Veg Tandoor', 230, true, { emoji: '🍢', spice: 2, prepMins: 16 }),
  dish('Hara Bhara Kebab', 'Tandoor', 'Veg Tandoor', 199, true, { emoji: '🍢', spice: 1, prepMins: 15 }),
  dish('Dahi Ke Kebab', 'Tandoor', 'Veg Tandoor', 199, true, { emoji: '🍢', spice: 1, prepMins: 15 }),
  dish('Paneer Papad Kebab (Tandoor)', 'Tandoor', 'Veg Tandoor', 220, true, { emoji: '🍢', spice: 1, prepMins: 16 }),
  dish('Pahadi Paneer Tikka', 'Tandoor', 'Veg Tandoor', 270, true, { emoji: '🍢', spice: 2, prepMins: 18 }),
  dish('Guchi Angara Tikka', 'Tandoor', 'Veg Tandoor', 270, true, { emoji: '🍢', spice: 3, prepMins: 18 }),

  // ---- Tandoor: Non-Veg (p.11) ----
  dish('Tandoori Chicken', 'Tandoor', 'Non-Veg Tandoor', hf(250, 460), false, { emoji: '🍗', spice: 2, prepMins: 22 }),
  dish('Afghani Chicken', 'Tandoor', 'Non-Veg Tandoor', hf(260, 470), false, { emoji: '🍗', spice: 1, prepMins: 22 }),
  dish('Nawabi Chicken', 'Tandoor', 'Non-Veg Tandoor', hf(280, 490), false, { emoji: '🍗', spice: 2, prepMins: 22 }),
  dish('Achari Chicken Tikka', 'Tandoor', 'Non-Veg Tandoor', 299, false, { unit: '8 pc', emoji: '🍢', spice: 2, prepMins: 20 }),
  dish('Chicken Tikka', 'Tandoor', 'Non-Veg Tandoor', 289, false, { unit: '8 pc', emoji: '🍢', spice: 2, prepMins: 20 }),
  dish('Malai Chicken Tikka', 'Tandoor', 'Non-Veg Tandoor', 309, false, { unit: '8 pc', emoji: '🍢', spice: 1, prepMins: 20 }),
  dish('Kalmi Chicken', 'Tandoor', 'Non-Veg Tandoor', 320, false, { unit: '4 pc', emoji: '🍗', spice: 2, prepMins: 22 }),
  dish('Chicken Seekh Kebab', 'Tandoor', 'Non-Veg Tandoor', 350, false, { unit: '8 pc', emoji: '🍢', spice: 2, prepMins: 18 }),
  dish('Chicken Angara Tikka', 'Tandoor', 'Non-Veg Tandoor', 320, false, { unit: '8 pc', emoji: '🍢', spice: 3, prepMins: 20 }),

  // ---- Tandoor: Fish Seasonal (p.12) ----
  dish('Fish Tikka', 'Tandoor', 'Fish Tandoor (Seasonal)', 349, false, { emoji: '🐟', spice: 2, prepMins: 20, seasonal: true }),
  dish('Fish Afghani Tikka', 'Tandoor', 'Fish Tandoor (Seasonal)', 369, false, { emoji: '🐟', spice: 1, prepMins: 20, seasonal: true }),
  dish('Fish Malai Tikka', 'Tandoor', 'Fish Tandoor (Seasonal)', 359, false, { emoji: '🐟', spice: 1, prepMins: 20, seasonal: true }),
  dish('Fish Achari Tikka', 'Tandoor', 'Fish Tandoor (Seasonal)', 349, false, { emoji: '🐟', spice: 2, prepMins: 20, seasonal: true }),
  dish('Fish Hara Masala', 'Tandoor', 'Fish Tandoor (Seasonal)', 369, false, { emoji: '🐟', spice: 2, prepMins: 20, seasonal: true }),
  dish('Fish Angara Tikka', 'Tandoor', 'Fish Tandoor (Seasonal)', 379, false, { emoji: '🐟', spice: 3, prepMins: 20, seasonal: true }),

  // ---- Tandoor: Soya Chaap (p.13) ----
  dish('Tandoori Soya Chaap', 'Tandoor', 'Soya Chaap Snacks', 220, true, { emoji: '🍢', spice: 2, prepMins: 16 }),
  dish('Haryali Soya Chaap', 'Tandoor', 'Soya Chaap Snacks', 239, true, { emoji: '🍢', spice: 2, prepMins: 16 }),
  dish('Achari Soya Chaap', 'Tandoor', 'Soya Chaap Snacks', 249, true, { emoji: '🍢', spice: 2, prepMins: 16 }),
  dish('Malai Chaap', 'Tandoor', 'Soya Chaap Snacks', 239, true, { emoji: '🍢', spice: 1, prepMins: 16 }),
  dish('Afghani Chaap', 'Tandoor', 'Soya Chaap Snacks', 249, true, { emoji: '🍢', spice: 1, prepMins: 16 }),
  dish('Soya Chaap N Curry', 'Tandoor', 'Soya Chaap Main Course', 250, true, { emoji: '🍛', spice: 2, prepMins: 18 }),
  dish('Chaap Masala', 'Tandoor', 'Soya Chaap Main Course', 260, true, { emoji: '🍛', spice: 2, prepMins: 18 }),

  // ---- Main Course: Dal (p.14) ----
  dish('Dal Makhni', 'Main Course', 'Dal', 209, true, { spice: 1, prepMins: 18 }),
  dish('Dal Punjabi Tadka', 'Main Course', 'Dal', 199, true, { spice: 2, prepMins: 15 }),
  dish('Dal Handi', 'Main Course', 'Dal', 219, true, { spice: 2, prepMins: 18 }),
  dish('Dal Punchmail', 'Main Course', 'Dal', 199, true, { spice: 1, prepMins: 16 }),
  dish('Dal Bukhara', 'Main Course', 'Dal', 219, true, { spice: 1, prepMins: 18 }),
  dish('Zeera Hing Dal', 'Main Course', 'Dal', 199, true, { spice: 1, prepMins: 14 }),
  dish('Dal Peshawari', 'Main Course', 'Dal', 209, true, { spice: 2, prepMins: 16 }),
  dish('Rajma Rasila', 'Main Course', 'Dal', 199, true, { spice: 2, prepMins: 16 }),
  dish('Dhaba Dal', 'Main Course', 'Dal', 199, true, { spice: 2, prepMins: 15 }),

  // ---- Main Course: Paneer (p.14–15) ----
  dish('Paneer Lababdaar', 'Main Course', 'Paneer', 269, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Khurchan', 'Main Course', 'Paneer', 279, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Saag Wala', 'Main Course', 'Paneer', 259, true, { spice: 1, prepMins: 18 }),
  dish('Kadhai Paneer', 'Main Course', 'Paneer', 279, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Tofani', 'Main Course', 'Paneer', 285, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Butter Masala', 'Main Course', 'Paneer', 259, true, { spice: 1, prepMins: 18 }),
  dish('Paneer Tikka Achari Masala', 'Main Course', 'Paneer', 299, true, { spice: 2, prepMins: 20 }),
  dish('Shahi Paneer', 'Main Course', 'Paneer', [
    { key: 'red', label: 'Red Gravy', price: 249 },
    { key: 'white', label: 'White Gravy', price: 259 },
  ], true, { spice: 1, prepMins: 18 }),
  dish('Paneer Pasanda', 'Main Course', 'Paneer', 269, true, { spice: 1, prepMins: 20 }),
  dish('Paneer Takka Tak', 'Main Course', 'Paneer', 269, true, { spice: 2, prepMins: 18 }),
  dish('Cheese Tomato', 'Main Course', 'Paneer', 249, true, { spice: 1, prepMins: 16 }),
  dish('Paneer Kolhapuri', 'Main Course', 'Paneer', 265, true, { spice: 3, prepMins: 18 }),
  dish('Paneer Do Pyaza', 'Main Course', 'Paneer', 269, true, { spice: 2, prepMins: 18 }),
  dish('Palak Paneer', 'Main Course', 'Paneer', 249, true, { spice: 1, prepMins: 16 }),
  dish('Cheese Lemon', 'Main Course', 'Paneer', 279, true, { spice: 1, prepMins: 18 }),
  dish('Paneer Makhni', 'Main Course', 'Paneer', 260, true, { spice: 1, prepMins: 18 }),
  dish('Paneer Zafrani', 'Main Course', 'Paneer', 269, true, { spice: 1, prepMins: 18 }),
  dish('Paneer Tikka Butter Masala', 'Main Course', 'Paneer', 299, true, { spice: 2, prepMins: 20 }),
  dish('Paneer Tikka Lababdaar', 'Main Course', 'Paneer', 299, true, { spice: 2, prepMins: 20 }),
  dish('Paneer Khada Masala', 'Main Course', 'Paneer', 259, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Malai Pyaz', 'Main Course', 'Paneer', 259, true, { spice: 1, prepMins: 18 }),
  dish('Chef Special Paneer', 'Main Course', 'Paneer', 280, true, { spice: 2, prepMins: 18, tags: ['Chef special'] }),
  dish('Paneer Kleji', 'Main Course', 'Paneer', 250, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Reshmi', 'Main Course', 'Paneer', 260, true, { spice: 1, prepMins: 18 }),
  dish('Kitchen Garden Special Paneer', 'Main Course', 'Paneer', 300, true, {
    id: 'kg-paneer',
    short: 'KG Special Paneer',
    special: true,
    spice: 2,
    prepMins: 20,
    tags: ['House special'],
    desc: 'Signature Kitchen Garden house-special paneer curry.',
  }),
  dish('Paneer Hyderabadi', 'Main Course', 'Paneer', 269, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Dhaba', 'Main Course', 'Paneer', 259, true, { spice: 2, prepMins: 18 }),
  dish('Paneer Lehsuni', 'Main Course', 'Paneer', 269, true, { spice: 2, prepMins: 18 }),
  dish('Kaju Curry', 'Main Course', 'Paneer', 299, true, { spice: 1, prepMins: 18 }),
  dish('Masala Kaju', 'Main Course', 'Paneer', 309, true, { spice: 2, prepMins: 18 }),
  dish('Afghani Paneer', 'Main Course', 'Paneer', 289, true, { spice: 1, prepMins: 18 }),

  // ---- Main Course: Vegetable (p.16) ----
  dish('Mix Vegetable', 'Main Course', 'Vegetable', 199, true, { spice: 1, prepMins: 16 }),
  dish('Zeera Aloo', 'Main Course', 'Vegetable', 179, true, { spice: 1, prepMins: 14 }),
  dish('Pindi Chana', 'Main Course', 'Vegetable', 179, true, { spice: 2, prepMins: 16 }),
  dish('Kitchen Garden Tarkari', 'Main Course', 'Vegetable', 199, true, {
    id: 'kg-tarkari',
    special: true,
    spice: 2,
    prepMins: 16,
    tags: ['House special'],
    desc: 'Signature mixed seasonal vegetable tarkari.',
  }),
  dish('Khumb Hara Dhaniya (Mushroom)', 'Main Course', 'Vegetable', 199, true, { short: 'Khumb Hara Dhaniya', spice: 1, prepMins: 16 }),
  dish('Mattar Methi Malai', 'Main Course', 'Vegetable', 179, true, { spice: 1, prepMins: 16 }),
  dish('Navratan Korma', 'Main Course', 'Vegetable', 190, true, { spice: 1, prepMins: 18 }),
  dish('Veg Kolhapuri', 'Main Course', 'Vegetable', 189, true, { spice: 3, prepMins: 16 }),
  dish('Kadhai Veg', 'Main Course', 'Vegetable', 189, true, { spice: 2, prepMins: 16 }),
  dish('Subz Miloni', 'Main Course', 'Vegetable', 199, true, { spice: 1, prepMins: 16 }),
  dish('Veg Falguni', 'Main Course', 'Vegetable', 189, true, { spice: 2, prepMins: 16 }),
  dish('Veg Kheema', 'Main Course', 'Vegetable', 199, true, { spice: 2, prepMins: 16 }),
  dish('Lab-e-Laziz (Veg)', 'Main Course', 'Vegetable', 249, true, { spice: 2, prepMins: 18 }),
  dish('Palak Corn', 'Main Course', 'Vegetable', 189, true, { spice: 1, prepMins: 16 }),
  dish('Aloo Pyaz Jaipuri', 'Main Course', 'Vegetable', 179, true, { spice: 2, prepMins: 15 }),
  dish('Butter Bowl with Gravy', 'Main Course', 'Vegetable', 179, true, { spice: 1, prepMins: 15 }),
  dish('Chana Masala', 'Main Course', 'Vegetable', 189, true, { spice: 2, prepMins: 16 }),
  dish('Dum Aloo Kashmiri', 'Main Course', 'Vegetable', 189, true, { spice: 1, prepMins: 18 }),
  dish('Dum Aloo Banarasi', 'Main Course', 'Vegetable', 189, true, { spice: 2, prepMins: 18 }),
  dish('Amritsari Aloo', 'Main Course', 'Vegetable', 179, true, { spice: 2, prepMins: 15 }),
  dish('Dum Aloo', 'Main Course', 'Vegetable', 179, true, { spice: 2, prepMins: 16 }),
  dish('Stuffed Tomato', 'Main Course', 'Vegetable', 199, true, { spice: 1, prepMins: 18 }),
  dish('Veg Diwani Handi', 'Main Course', 'Vegetable', 209, true, { spice: 2, prepMins: 18 }),

  // ---- Main Course: Mushroom & Kofta (p.17) ----
  dish('Mushroom Matar', 'Main Course', 'Mushroom', 199, true, { spice: 2, prepMins: 16 }),
  dish('Mushroom Methi Malai', 'Main Course', 'Mushroom', 199, true, { spice: 1, prepMins: 16 }),
  dish('Mushroom Do Pyaza', 'Main Course', 'Mushroom', 219, true, { spice: 2, prepMins: 16 }),
  dish('Mushroom Masala', 'Main Course', 'Mushroom', 219, true, { spice: 2, prepMins: 16 }),
  dish('Mushroom Kolhapuri', 'Main Course', 'Mushroom', 209, true, { spice: 3, prepMins: 16 }),
  dish('Lab-e-Laziz (Mushroom)', 'Main Course', 'Mushroom', 249, true, { spice: 2, prepMins: 18 }),
  dish('Malai Kofta', 'Main Course', 'Kofta', [
    { key: 'white', label: 'White Gravy', price: 230 },
    { key: 'red', label: 'Red Gravy', price: 239 },
  ], true, { spice: 1, prepMins: 18 }),
  dish('Veg Kofta', 'Main Course', 'Kofta', 199, true, { spice: 2, prepMins: 18 }),
  dish('Kitchen Garden Special Kofta', 'Main Course', 'Kofta', 239, true, {
    id: 'kg-kofta',
    short: 'KG Special Kofta',
    special: true,
    spice: 2,
    prepMins: 20,
    tags: ['House special'],
    desc: 'Signature Kitchen Garden house-special kofta curry.',
  }),
  dish('Lakhnavi Kofta', 'Main Course', 'Kofta', 229, true, { spice: 1, prepMins: 18 }),

  // ---- Main Course: Non-Veg (p.18) ----
  ...[
    ['Butter Chicken', 269, 489, 1],
    ['Kadahi Chicken', 269, 489, 2],
    ['Lemon Chicken', 259, 479, 1],
    ['Chicken Curry Home Style', 259, 469, 2],
    ['Chicken Tikka Lababdaar', 299, 519, 2],
    ['Cream Chicken', 259, 469, 1],
    ['Handi Chicken', 259, 469, 2],
    ['Kali Mirch Chicken', 259, 469, 2],
    ['Chicken Masala', 269, 479, 2],
    ['Chicken Tikka Butter Masala', 299, 519, 2],
    ['Chicken Kebab Curry', 259, 469, 2],
    ['Chicken Karachi', 289, 499, 2],
    ['Chicken Cafiyar', 259, 479, 2],
    ['Reshmi Chicken', 259, 469, 1],
    ['Chicken Korma', 269, 469, 1],
    ['Chicken Hyderabadi', 259, 489, 2],
    ['Chicken Patiala', 269, 479, 2],
    ['Chicken Dilruba', 269, 479, 2],
    ['Chicken Mehbuba', 269, 479, 2],
    ['Rada Chicken', 310, 529, 3],
    ['Chicken Changeji', 269, 479, 2],
    ['Tawa Chicken', 269, 489, 2],
  ].map(([name, half, full, spice]) =>
    dish(name, 'Main Course', 'Non-Veg Curry', hf(half, full), false, {
      spice,
      prepMins: 22,
      bonelessExtra: true,
      desc: 'Non-Veg Curry · Boneless ₹50 extra',
    })
  ),

  // ---- Main Course: Biryani & Rice (p.19) ----
  dish('Veg Biryani', 'Main Course', 'Veg Biryani', 189, true, { emoji: '🍚', spice: 2, prepMins: 18 }),
  dish('Veg Hyderabadi Biryani', 'Main Course', 'Veg Biryani', 229, true, { emoji: '🍚', spice: 2, prepMins: 20 }),
  dish('Mushroom Biryani', 'Main Course', 'Veg Biryani', 229, true, { emoji: '🍚', spice: 2, prepMins: 20 }),
  dish('Veg Dum Biryani', 'Main Course', 'Veg Biryani', 229, true, { emoji: '🍚', spice: 2, prepMins: 20 }),
  dish('Nawabi Tarkari Biryani', 'Main Course', 'Veg Biryani', 229, true, { emoji: '🍚', spice: 2, prepMins: 20 }),
  dish('Matka Biryani', 'Main Course', 'Veg Biryani', 229, true, { emoji: '🍚', spice: 2, prepMins: 22 }),
  dish('Chicken Biryani', 'Main Course', 'Non-Veg Biryani', 259, false, { emoji: '🍛', spice: 2, prepMins: 20 }),
  dish('Chicken Hyderabadi Biryani', 'Main Course', 'Non-Veg Biryani', 279, false, { emoji: '🍛', spice: 2, prepMins: 22 }),
  dish('Chicken Dum Biryani', 'Main Course', 'Non-Veg Biryani', 299, false, { emoji: '🍛', spice: 2, prepMins: 22 }),
  dish('Veg Pulao', 'Main Course', 'Pulao & Rice', 130, true, { emoji: '🍚', spice: 0, prepMins: 12 }),
  dish('Matar Pulao', 'Main Course', 'Pulao & Rice', 130, true, { emoji: '🍚', spice: 0, prepMins: 12 }),
  dish('Onion Pulao', 'Main Course', 'Pulao & Rice', 130, true, { emoji: '🍚', spice: 0, prepMins: 12 }),
  dish('Mushroom Pulao', 'Main Course', 'Pulao & Rice', 150, true, { emoji: '🍚', spice: 0, prepMins: 14 }),
  dish('Kashmiri Pulao', 'Main Course', 'Pulao & Rice', 160, true, { emoji: '🍚', spice: 0, prepMins: 15 }),
  dish('Zeera Rice', 'Main Course', 'Pulao & Rice', 110, true, { emoji: '🍚', spice: 0, prepMins: 10 }),
  dish('Steam Rice', 'Main Course', 'Pulao & Rice', 99, true, { emoji: '🍚', spice: 0, prepMins: 10 }),

  // ---- Main Course: Mutton & Fish (p.20) ----
  dish('Mutton Homestyle', 'Main Course', 'Mutton (Seasonal)', 359, false, { spice: 2, prepMins: 25, seasonal: true }),
  dish('Mutton Laal Maas', 'Main Course', 'Mutton (Seasonal)', 369, false, { spice: 3, prepMins: 25, seasonal: true }),
  dish('Mutton Jodhpuri', 'Main Course', 'Mutton (Seasonal)', 379, false, { spice: 2, prepMins: 25, seasonal: true }),
  dish('Mutton Saag', 'Main Course', 'Mutton (Seasonal)', 369, false, { spice: 2, prepMins: 25, seasonal: true }),
  dish('Rogan Josh', 'Main Course', 'Mutton (Seasonal)', 389, false, { spice: 2, prepMins: 25, seasonal: true }),
  dish('Mutton Ishtu', 'Main Course', 'Mutton (Seasonal)', 399, false, { spice: 2, prepMins: 25, seasonal: true }),
  dish('Fish Curry', 'Main Course', 'Fish Curry', 350, false, { emoji: '🐟', spice: 2, prepMins: 22 }),
  dish('Kitchen Garden Special Fish', 'Main Course', 'Fish Curry', 360, false, {
    id: 'kg-fish',
    short: 'KG Special Fish',
    emoji: '🐟',
    special: true,
    spice: 2,
    prepMins: 22,
    tags: ['House special'],
    desc: 'Signature Kitchen Garden special fish curry.',
  }),

  // ---- Tandoori Roti & Naan (p.21) ----
  ...[
    ['Plain Roti', 15],
    ['Butter Roti', 20],
    ['Misi Roti', 35],
    ['Jungli Roti', 35],
    ['Plain Naan', 45],
    ['Butter Naan', 55],
    ['Lacha Parantha', 39],
    ['Aloo Parantha', 50],
    ['Gobhi Parantha', 50],
    ['Mix Parantha', 60],
    ['Paneer Parantha', 65],
    ['Pudina Parantha', 40],
    ['Aloo Pyaz Parantha', 55],
    ['Amritsari Kulcha', 65],
    ['Onion Kulcha', 65],
    ['Aloo Kulcha', 55],
    ['Paneer Kulcha', 65],
    ['Stuffed Naan', 65],
    ['Garlic Naan', 60],
    ['Cheese Naan', 70],
  ].map(([name, price]) => dish(name, 'Roti & Naan', 'Tandoori Roti & Naan', price, true, { spice: 0, prepMins: 8 })),

  // ---- Salad & Raita (p.22) ----
  ...[
    ['Green Salad', 59],
    ['Onion Salad', 39],
    ['Cucumber Salad', 49],
    ['Punjabi Salad', 49],
    ['Russian Salad', 99],
    ['Mix Raita', 99],
    ['Pineapple Raita', 129],
    ['Boondi Raita', 79],
    ['Pudina Raita', 69],
    ['Plain Curd', 50],
  ].map(([name, price]) => dish(name, 'Salad & Raita', 'Salad & Raita', price, true, { spice: 0, prepMins: 5 })),

  // ---- Ice Cream & Sweets (p.22) ----
  dish('Vanilla Ice Cream', 'Sweets', 'Ice Cream & Sweets', 55, true, { emoji: '🍨', spice: 0, prepMins: 3, hot: false }),
  dish('Strawberry Ice Cream', 'Sweets', 'Ice Cream & Sweets', 55, true, { emoji: '🍨', spice: 0, prepMins: 3, hot: false }),
  dish('Butter Scotch Ice Cream', 'Sweets', 'Ice Cream & Sweets', 55, true, { emoji: '🍨', spice: 0, prepMins: 3, hot: false }),
  dish('Kesar Pista Ice Cream', 'Sweets', 'Ice Cream & Sweets', 55, true, { emoji: '🍨', spice: 0, prepMins: 3, hot: false }),
  dish('Chocolate Ice Cream', 'Sweets', 'Ice Cream & Sweets', 65, true, { emoji: '🍨', spice: 0, prepMins: 3, hot: false }),
  dish('Tutti Frutti', 'Sweets', 'Ice Cream & Sweets', hf(60, 100, 'Small', 'Large'), true, { emoji: '🍨', spice: 0, prepMins: 4, hot: false }),
  dish('Ras Malai', 'Sweets', 'Ice Cream & Sweets', 50, true, { emoji: '🍮', spice: 0, prepMins: 4, seasonal: true }),
  dish('Gajar Pak', 'Sweets', 'Ice Cream & Sweets', 80, true, { emoji: '🍮', spice: 0, prepMins: 5, seasonal: true, hot: true }),
];

// ---- Map every menu dish to its local real photo in assets/dishes/ ----------
function resolveDishImage(d) {
  if (d.image) return d.image;
  const n = d.name.toLowerCase();
  const s = (d.sub || '').toLowerCase();
  const c = d.category;

  // Exact flagship dishes
  if (d.id === 'paneer-tikka') return 'assets/dishes/paneer-tikka.jpg';
  if (d.id === 'kg-pakoda') return 'assets/dishes/kg-pakoda.jpg';
  if (d.id === 'hakka-noodles') return 'assets/dishes/hakka-noodles.jpg';
  if (d.id === 'kg-biryani') return 'assets/dishes/kg-biryani.jpg';
  if (d.id === 'cold-coffee' || d.id === 'plain-cold-coffee') return 'assets/dishes/cold-coffee.jpg';
  if (d.id === 'kala-jamun') return 'assets/dishes/kala-jamun.jpg';

  // Beverages
  if (s === 'shakes' || n.includes('shake')) return 'assets/dishes/shake.jpg';
  if (s === 'mojito' || n.includes('mojito')) return 'assets/dishes/mojito.jpg';
  if (n.includes('lassi') || n.includes('jaljeera')) return 'assets/dishes/lassi.jpg';
  if (n.includes('coffee')) return 'assets/dishes/coffee.jpg';
  if (n.includes('tea') || n.includes('milk')) return 'assets/dishes/masala-chai.jpg';

  // Starters
  if (s === 'sandwich & toast') {
    if (n.includes('omelette')) return 'assets/dishes/omelette.jpg';
    if (n.includes('toast') || n.includes('bread')) return 'assets/dishes/toast.jpg';
    return 'assets/dishes/sandwich.jpg';
  }
  if (s === 'pakoda') return n.includes('chicken') ? 'assets/dishes/chicken-lollipop.jpg' : 'assets/dishes/kg-pakoda.jpg';
  if (s === 'peanut & pappad') return n.includes('peanut') ? 'assets/dishes/peanut-masala.jpg' : 'assets/dishes/papad.jpg';
  if (s === 'eggs') return 'assets/dishes/omelette.jpg';
  if (n.includes('spring roll')) return 'assets/dishes/spring-roll.jpg';
  if (n.includes('finger chips') || n.includes('cheese finger') || n.includes('kurkura')) return 'assets/dishes/fries.jpg';
  if (n.includes('lollipop') || n.includes('chicken 65') || n.includes('golden fry')) return 'assets/dishes/chicken-lollipop.jpg';
  if (n.includes('kabab') || n.includes('kebab')) return d.veg ? 'assets/dishes/veg-kebab.jpg' : 'assets/dishes/chicken-tikka.jpg';
  if (n.includes('paneer 65') || n.includes('cheese corn')) return 'assets/dishes/chilli-paneer.jpg';

  // Chinese
  if (s.includes('soup')) return 'assets/dishes/soup.jpg';
  if (s.includes('noodles') || n.includes('chopsuey')) return 'assets/dishes/hakka-noodles.jpg';
  if (n.includes('fried rice')) return 'assets/dishes/fried-rice.jpg';
  if (n.includes('manchurian')) return 'assets/dishes/manchurian.jpg';
  if (n.includes('chilli potato') || n.includes('cauliflower') || n.includes('crispy veg') || n.includes('corn salt')) return 'assets/dishes/chilli-potato.jpg';
  if (n.includes('paneer chilli') || n.includes('cheese manchurian')) return 'assets/dishes/chilli-paneer.jpg';
  if (n.includes('chilli chicken') || n.includes('garlic chicken') || n.includes('egg chilli')) return 'assets/dishes/chilli-chicken.jpg';
  if (s.includes('fish') && c === 'Chinese') return 'assets/dishes/fish-fry.jpg';
  if (c === 'Chinese') return d.veg ? 'assets/dishes/manchurian.jpg' : 'assets/dishes/chilli-chicken.jpg';

  // Tandoor
  if (s.includes('soya chaap') || n.includes('chaap')) return 'assets/dishes/soya-chaap.jpg';
  if (s.includes('fish') && c === 'Tandoor') return 'assets/dishes/fish-fry.jpg';
  if (c === 'Tandoor' && !d.veg) {
    if (n.includes('tikka') || n.includes('seekh')) return 'assets/dishes/chicken-tikka.jpg';
    return 'assets/dishes/tandoori-chicken.jpg';
  }
  if (c === 'Tandoor' && d.veg) {
    if (n.includes('kebab')) return 'assets/dishes/veg-kebab.jpg';
    return 'assets/dishes/paneer-tikka.jpg';
  }

  // Main Course
  if (s === 'dal') {
    if (n.includes('rajma')) return 'assets/dishes/rajma.jpg';
    if (n.includes('makhni') || n.includes('bukhara') || n.includes('handi')) return 'assets/dishes/dal-makhni.jpg';
    return 'assets/dishes/dal-tadka.jpg';
  }
  if (s === 'paneer') {
    if (n.includes('palak') || n.includes('saag')) return 'assets/dishes/palak-paneer.jpg';
    if (n.includes('kadhai') || n.includes('khada') || n.includes('kolhapuri')) return 'assets/dishes/kadhai-paneer.jpg';
    return 'assets/dishes/paneer-curry.jpg';
  }
  if (s === 'vegetable') {
    if (n.includes('chana') || n.includes('chole')) return 'assets/dishes/chana-masala.jpg';
    if (n.includes('dum aloo') || n.includes('aloo')) return 'assets/dishes/dum-aloo.jpg';
    if (n.includes('mushroom') || n.includes('khumb')) return 'assets/dishes/mushroom-curry.jpg';
    if (n.includes('palak')) return 'assets/dishes/palak-paneer.jpg';
    return 'assets/dishes/kadhai-paneer.jpg';
  }
  if (s === 'mushroom') return 'assets/dishes/mushroom-curry.jpg';
  if (s === 'kofta') return 'assets/dishes/malai-kofta.jpg';
  if (s === 'non-veg curry') {
    if (n.includes('butter') || n.includes('tikka butter') || n.includes('cream') || n.includes('korma')) return 'assets/dishes/butter-chicken.jpg';
    return 'assets/dishes/chicken-curry.jpg';
  }
  if (s === 'veg biryani') return 'assets/dishes/veg-biryani.jpg';
  if (s === 'non-veg biryani') return 'assets/dishes/kg-biryani.jpg';
  if (s === 'pulao & rice') return 'assets/dishes/pulao.jpg';
  if (s.includes('mutton')) return 'assets/dishes/mutton-curry.jpg';
  if (s.includes('fish')) return 'assets/dishes/fish-curry.jpg';

  // Roti & Naan
  if (c === 'Roti & Naan') {
    if (n.includes('kulcha')) return 'assets/dishes/kulcha.jpg';
    if (n.includes('parantha')) return 'assets/dishes/parantha.jpg';
    if (n.includes('naan')) return 'assets/dishes/roti.jpg';
    return 'assets/dishes/roti.jpg';
  }

  // Salad & Raita
  if (c === 'Salad & Raita') return n.includes('salad') ? 'assets/dishes/salad.jpg' : 'assets/dishes/raita.jpg';

  // Sweets
  if (c === 'Sweets') {
    if (n.includes('ras malai')) return 'assets/dishes/ras-malai.jpg';
    if (n.includes('gajar')) return 'assets/dishes/gajar-halwa.jpg';
    if (n.includes('ice cream') || n.includes('tutti')) return 'assets/dishes/ice-cream.jpg';
    return 'assets/dishes/kala-jamun.jpg';
  }

  return 'assets/dishes/paneer-curry.jpg';
}

KG.menu.forEach((d) => {
  d.image = resolveDishImage(d);
});

KG.menuById = Object.fromEntries(KG.menu.map((d) => [d.id, d]));

/** Format a number as Indian rupees, e.g. 1234 -> "₹1,234". */
KG.formatINR = (n) => KG.config.currency + Math.round(n).toLocaleString('en-IN');

/**
 * Resolve a cart key like "butter-chicken::half" or "paneer-tikka"
 * into { dish, variant, price, label }.
 */
KG.resolveItem = function (key) {
  const [id, vKey] = String(key).split('::');
  const d = KG.menuById[id];
  if (!d) return null;
  if (d.variants && d.variants.length) {
    const v = d.variants.find((x) => x.key === vKey) || d.variants[0];
    return { key: `${d.id}::${v.key}`, id: d.id, dish: d, variant: v, price: v.price, label: `${d.name} (${v.label})` };
  }
  return { key: d.id, id: d.id, dish: d, variant: null, price: d.price, label: d.unit ? `${d.name} (${d.unit})` : d.name };
};
