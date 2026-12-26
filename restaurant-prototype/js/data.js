/* =============================================================================
 * data.js — Restaurant configuration + menu data
 * -----------------------------------------------------------------------------
 * Everything a restaurant owner would want to customise lives here:
 *   • name / branding
 *   • WhatsApp number that receives orders and bookings
 *   • optional LLM endpoint for the AI waiter
 *   • the menu itself
 * ========================================================================== */
window.KG = window.KG || {};

KG.config = {
  restaurantName: 'Kitchen Garden',
  tagline: 'Cafe & Kitchen · Mohali',
  address: 'Near Honda Agency, Ambala–Chandigarh Highway',
  phone: '96465 29019',
  instagram: 'thekitchen_garden',

  // WhatsApp number in international format, digits only (country code + number).
  // Orders are sent here via a pre-filled https://wa.me/<number>?text=... link.
  // 96465 29019 is the phone number printed on the restaurant's menu card.
  whatsappNumber: '919646529019',

  // Partner pages for the order drawer. Swap these when the owner shares exact links.
  // Zomato matches this outlet (Near Honda Agency, same phone). Swiggy has no
  // confirmed listing yet, so that button opens a search. Dineout / table booking
  // currently lives on the Zomato book page for this restaurant.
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

  // ---------------------------------------------------------------------------
  // AI waiter — optional LLM hook.
  // Leave `endpoint` empty to use the built-in rule-based waiter (works offline).
  // Any OpenAI-compatible /chat/completions endpoint works. For production, point
  // this at YOUR OWN backend proxy — never ship a real API key in frontend code.
  // ---------------------------------------------------------------------------
  llm: {
    endpoint: '',            // e.g. 'https://your-proxy.example.com/v1/chat/completions'
    model: 'gpt-4o-mini',
  },

  // Optional: path/URL to your own looping ambience track (mp3/ogg).
  // If empty, a procedural soft-jazz + cafe-chatter soundscape is synthesised live.
  ambientAudioUrl: '',
};

/**
 * Menu items, with names and prices from the Kitchen Garden menu card.
 * `id` is used everywhere (cart, 3D model in food.js, waiter).
 * Descriptions and spice levels are written for the demo — check with the kitchen.
 */
KG.menu = [
  {
    id: 'paneer-tikka',
    name: 'Paneer Tikka',
    short: 'Paneer Tikka',
    category: 'Tandoor',
    price: 259,
    veg: true,
    spice: 2,
    prepMins: 18,
    emoji: '🍢',
    tags: ['Bestseller', 'Tandoor'],
    desc: 'Cottage cheese, peppers and onion marinated in spiced curd and charred in the tandoor. Served with mint chutney.',
    hot: true,
    glbUrl: '',
  },
  {
    id: 'kg-pakoda',
    name: 'Kitchen Garden Special Pakoda',
    short: 'Special Pakoda',
    category: 'Starters',
    price: 170,
    unit: '12 pc',
    veg: true,
    spice: 1,
    prepMins: 12,
    emoji: '🧆',
    tags: ['House special'],
    desc: 'Our signature crispy mixed pakodas, fried golden and served hot with green chutney.',
    hot: true,
    glbUrl: '',
  },
  {
    id: 'hakka-noodles',
    name: 'Hakka Noodles',
    short: 'Hakka Noodles',
    category: 'Chinese',
    price: 140,
    veg: true,
    spice: 1,
    prepMins: 10,
    emoji: '🍜',
    tags: ['Indo-Chinese'],
    desc: 'Wok-tossed noodles with cabbage, carrot, capsicum and spring onion in a light soy-garlic seasoning.',
    hot: true,
    glbUrl: '',
  },
  {
    id: 'kg-biryani',
    name: 'Kitchen Garden Special Biryani',
    short: 'Special Biryani',
    category: 'Main Course',
    price: 300,
    veg: false,
    spice: 2,
    prepMins: 20,
    emoji: '🍛',
    tags: ['House special', 'Chicken'],
    desc: 'Fragrant long-grain basmati layered with spiced chicken, saffron and fried onions. Comes with raita.',
    hot: true,
    glbUrl: '',
  },
  {
    id: 'cold-coffee',
    name: 'Cold Coffee with Ice Cream',
    short: 'Cold Coffee',
    category: 'Beverages',
    price: 90,
    veg: true,
    spice: 0,
    prepMins: 5,
    emoji: '🧋',
    tags: ['Chilled'],
    desc: 'Creamy blended cold coffee topped with a scoop of vanilla ice cream.',
    hot: false,
    glbUrl: '',
  },
  {
    id: 'kala-jamun',
    name: 'Kala Jamun',
    short: 'Kala Jamun',
    category: 'Sweets',
    price: 60,
    unit: '2 pc',
    veg: true,
    spice: 0,
    prepMins: 4,
    emoji: '🍮',
    tags: ['Dessert'],
    desc: 'Dark, caramelised milk-solid dumplings soaked in warm cardamom sugar syrup.',
    hot: true,
    glbUrl: '',
  },
];

KG.menuById = Object.fromEntries(KG.menu.map((d) => [d.id, d]));

/** Format a number as Indian rupees, e.g. 1234 -> "₹1,234". */
KG.formatINR = (n) => KG.config.currency + Math.round(n).toLocaleString('en-IN');
