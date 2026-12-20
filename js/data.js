/* =============================================================================
 * data.js — Restaurant configuration + menu data
 * -----------------------------------------------------------------------------
 * Everything a restaurant owner would want to customise lives here:
 *   • name / branding
 *   • WhatsApp number that receives orders
 *   • GST rate
 *   • optional LLM endpoint for the AI waiter
 *   • the menu itself
 * ========================================================================== */
window.KG = window.KG || {};

KG.config = {
  restaurantName: 'Kitchen Garden',
  tagline: 'Cafe & Kitchen · Mohali',

  // WhatsApp number in international format, digits only (country code + number).
  // Orders are sent here via a pre-filled https://wa.me/<number>?text=... link.
  whatsappNumber: '919876543210',

  currency: '₹',
  gstRate: 0.05, // 5% GST (standard for non-AC / non-ITC restaurants in India)

  // ---------------------------------------------------------------------------
  // AI waiter — optional LLM hook.
  // Leave `endpoint` empty to use the built-in rule-based waiter (works offline).
  // Any OpenAI-compatible /chat/completions endpoint works. For production, point
  // this at YOUR OWN backend proxy — never ship a real API key in frontend code.
  // ---------------------------------------------------------------------------
  llm: {
    endpoint: '',            // e.g. 'https://your-proxy.example.com/v1/chat/completions'
    apiKey: '',              // only for local experiments
    model: 'gpt-4o-mini',
  },

  // Optional: path/URL to your own looping ambience track (mp3/ogg).
  // If empty, a procedural soft-jazz + cafe-chatter soundscape is synthesised live.
  ambientAudioUrl: '',
};

/**
 * Menu items. `id` is used everywhere (cart, 3D model factory, waiter).
 * `model` maps to a builder in food.js.
 */
KG.menu = [
  {
    id: 'margherita',
    name: 'Margherita Pizza',
    short: 'Pizza',
    category: 'Mains',
    price: 349,
    veg: true,
    spice: 0,
    emoji: '🍕',
    kcal: 780,
    prepMins: 15,
    tags: ['Bestseller', 'Wood-fired'],
    desc: 'Hand-stretched sourdough base, slow-cooked tomato sauce, fresh mozzarella and basil.',
    ingredients: ['Sourdough base', 'San Marzano tomato sauce', 'Fresh mozzarella', 'Basil', 'Extra-virgin olive oil', 'Sea salt'],
    allergens: ['gluten', 'dairy'],
    pairing: 'cold-coffee',
    hot: true,
  },
  {
    id: 'alfredo',
    name: 'Pasta Alfredo',
    short: 'Pasta',
    category: 'Mains',
    price: 329,
    veg: true,
    spice: 0,
    emoji: '🍝',
    kcal: 690,
    prepMins: 12,
    tags: ['Creamy', 'Comfort food'],
    desc: 'Fettuccine tossed in a silky butter-parmesan cream sauce with roasted garlic and cracked pepper.',
    ingredients: ['Fettuccine', 'Butter', 'Fresh cream', 'Parmesan', 'Roasted garlic', 'Black pepper', 'Parsley'],
    allergens: ['gluten', 'dairy'],
    pairing: 'lava-cake',
    hot: true,
  },
  {
    id: 'paneer-tikka',
    name: 'Paneer Tikka',
    short: 'Paneer Tikka',
    category: 'Starters',
    price: 289,
    veg: true,
    spice: 2,
    emoji: '🍢',
    kcal: 420,
    prepMins: 18,
    tags: ['Chef special', 'Tandoor'],
    desc: 'Cottage cheese marinated in hung curd and Kashmiri chilli, charred in the tandoor with peppers and onion.',
    ingredients: ['Paneer', 'Hung curd', 'Kashmiri chilli', 'Garam masala', 'Bell peppers', 'Onion', 'Mustard oil', 'Lemon', 'Mint chutney'],
    allergens: ['dairy'],
    pairing: 'cold-coffee',
    hot: true,
  },
  {
    id: 'cold-coffee',
    name: 'Cold Coffee',
    short: 'Cold Coffee',
    category: 'Beverages',
    price: 179,
    veg: true,
    spice: 0,
    emoji: '🧋',
    kcal: 310,
    prepMins: 5,
    tags: ['Signature', 'Chilled'],
    desc: 'Double-shot espresso blended with chilled milk and vanilla ice cream, topped with whipped cream.',
    ingredients: ['Double-shot espresso', 'Chilled milk', 'Vanilla ice cream', 'Whipped cream', 'Chocolate drizzle'],
    allergens: ['dairy'],
    pairing: 'lava-cake',
    hot: false,
  },
  {
    id: 'lava-cake',
    name: 'Chocolate Lava Cake',
    short: 'Lava Cake',
    category: 'Desserts',
    price: 219,
    veg: true,
    spice: 0,
    emoji: '🍫',
    kcal: 460,
    prepMins: 10,
    tags: ['Eggless', 'Must try'],
    desc: 'Warm eggless dark-chocolate cake with a molten centre, served with vanilla ice cream and a fresh strawberry.',
    ingredients: ['54% dark chocolate', 'Butter', 'Flour', 'Cocoa', 'Brown sugar', 'Vanilla ice cream', 'Strawberry'],
    allergens: ['gluten', 'dairy'],
    pairing: 'cold-coffee',
    hot: true,
  },
];

KG.menuById = Object.fromEntries(KG.menu.map((d) => [d.id, d]));

/** Format a number as Indian rupees, e.g. 1234 -> "₹1,234". */
KG.formatINR = (n) => KG.config.currency + Math.round(n).toLocaleString('en-IN');
