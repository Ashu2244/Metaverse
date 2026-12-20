/* =============================================================================
 * waiter.js — "Arjun", the AI waiter
 * -----------------------------------------------------------------------------
 * Two brains:
 *   1. LLM (optional): if KG.config.llm.endpoint is set, messages go to an
 *      OpenAI-compatible /chat/completions endpoint. The model can trigger
 *      actions by emitting tags such as [ADD:margherita:2] or [SHOW:lava-cake].
 *   2. Rule-based fallback (default, offline): intent matching with context
 *      memory ("add it", "what's in it?") that can recommend dishes, answer
 *      ingredient / allergen / price questions and manage the order.
 *
 * KG.waiter.init(hooks) — hooks: { addToCart, removeFromCart, previewDish,
 *                                  openCart, openMenu }
 * KG.waiter.ask(text)   — Promise<{ text, chips[] }>
 * ========================================================================== */
(function () {
  const Wt = (KG.waiter = {});
  const menu = KG.menu;
  const byId = KG.menuById;
  const f = KG.formatINR;
  let hooks = {};
  const memory = { lastDish: null };
  const history = []; // for the LLM

  Wt.name = 'Arjun';
  Wt.init = (h) => (hooks = h || {});

  // ---------------------------------------------------------------------------
  // Language helpers
  // ---------------------------------------------------------------------------
  const ALIASES = {
    margherita: ['margherita', 'margarita', 'pizza'],
    alfredo: ['alfredo', 'pasta', 'fettuccine', 'white sauce'],
    'paneer-tikka': ['paneer tikka', 'paneer', 'tikka', 'kebab'],
    'cold-coffee': ['cold coffee', 'iced coffee', 'frappe', 'coffee'],
    'lava-cake': ['lava cake', 'choco lava', 'lava', 'chocolate cake', 'cake', 'brownie'],
  };
  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, teen: 3 };

  /** Finds dishes mentioned in the text with an optional quantity before each. */
  function findDishes(text) {
    const found = [];
    Object.entries(ALIASES).forEach(([id, words]) => {
      for (const w of words) {
        const idx = text.search(new RegExp(`\\b${w}s?\\b`));
        if (idx === -1) continue;
        const before = ' ' + text.slice(Math.max(0, idx - 18), idx);
        const m = before.match(/\s(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|ek|teen)\s*(x\s*)?(more\s+|plates?\s+of\s+|of\s+|more\s+of\s+)?(\w+\s+)?$/);
        let qty = 1;
        if (m) qty = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUMBER_WORDS[m[1]] || 1;
        found.push({ id, qty: Math.max(1, Math.min(qty, 20)), idx });
        break;
      }
    });
    return found.sort((a, b) => a.idx - b.idx);
  }

  const has = (text, re) => re.test(text);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const spiceLabel = (n) => ['not spicy at all', 'mildly spicy', 'medium spicy 🌶️🌶️', 'properly hot 🌶️🌶️🌶️'][n] || 'not spicy';
  const dishChips = (d) => [`Add ${d.short}`, `Show ${d.short} in 3D`, `What's in the ${d.short}?`];

  function cartSummary() {
    const items = KG.cart.items();
    if (!items.length) return null;
    const { subtotal, gst, total } = KG.cart.totals();
    const lines = items.map((l) => `• ${l.qty} × ${l.name} — ${f(l.lineTotal)}`).join('\n');
    return `${lines}\nSubtotal ${f(subtotal)} + GST ${f(gst)}\n**Total: ${f(total)}**`;
  }

  // ---------------------------------------------------------------------------
  // Rule-based brain
  // ---------------------------------------------------------------------------
  function rules(raw) {
    const text = ' ' + raw.toLowerCase().replace(/[’']/g, "'").replace(/[^\w\s'?]/g, ' ').replace(/\s+/g, ' ') + ' ';
    let dishes = findDishes(text);
    const refersToIt = has(text, /\b(it|that|this|same|one more)\b/);
    if (!dishes.length && refersToIt && memory.lastDish) {
      // "add 2 of it", "make that three", "two more"
      const q = text.match(/\b(\d+|two|three|four|five|six|seven|eight|nine|ten)\b/);
      const qty = q ? (/^\d+$/.test(q[1]) ? parseInt(q[1], 10) : NUMBER_WORDS[q[1]]) : 1;
      dishes = [{ id: memory.lastDish, qty: Math.max(1, Math.min(qty, 20)) }];
    }
    const first = dishes[0] && byId[dishes[0].id];
    if (first) memory.lastDish = first.id;

    // --- greetings & small talk ---
    if (!first && has(text, /^\s*(hi|hello|hey|hola|namaste|good (morning|evening|afternoon)|yo)\b/)) {
      return {
        text: pick([
          `Namaste! 🙏 I'm ${Wt.name}, your waiter tonight. Hungry for something cheesy, spicy, or sweet?`,
          `Hello and welcome to ${KG.config.restaurantName}! I can recommend dishes, explain ingredients, or take your order.`,
        ]),
        chips: ['Recommend something', 'Something spicy', 'Show the menu'],
      };
    }
    if (has(text, /\b(thank|thanks|thx|shukriya|dhanyavad)\b/)) {
      return { text: pick(['My pleasure! 😊 Anything else I can get you?', 'Always happy to help. Enjoy your meal!']), chips: ['View my order', 'Recommend a dessert'] };
    }

    // --- game: hints, coins, rewards ---
    if (has(text, /\b(spoon|spoons|hint|hidden|treasure|secret)\b/)) {
      return { text: KG.game.spoonHint(), chips: ['How do I earn coins?'] };
    }
    if (has(text, /\b(coin|coins|quest|quests|level|reward|rewards|discount|coupon|offer|points)\b/)) {
      const r = KG.game.reward();
      return {
        text:
          'Earn coins by exploring: take a seat, chat with me, preview dishes in 3D, walk around, and hunt for 3 hidden golden spoons 🥄. ' +
          'Levels unlock real discounts — Regular 5%, Foodie 10%, VIP 15% — applied automatically to your order.' +
          (r ? `\nYou already have **${r.code}** (${Math.round(r.rate * 100)}% off) 🎟️` : ''),
        chips: ['Give me a hint', 'Recommend something'],
      };
    }

    // --- remove from order ---
    if (has(text, /\b(remove|cancel|delete|drop|don't want|dont want|no more|take off)\b/)) {
      if (!first) return { text: 'Sure — which item should I remove?', chips: KG.cart.items().map((l) => `Remove ${l.short}`) };
      const ok = hooks.removeFromCart && hooks.removeFromCart(first.id);
      return ok
        ? { text: `Done, I've removed the ${first.name} from your order.`, chips: ['View my order'] }
        : { text: `The ${first.name} isn't in your order yet, so nothing to remove 🙂`, chips: dishChips(first) };
    }

    // --- checkout ---
    if (has(text, /\b(place|confirm|checkout|check out|send|finali[sz]e)\b.*\border\b|\b(bill|pay|payment|whatsapp|checkout)\b/)) {
      const s = cartSummary();
      hooks.openCart && hooks.openCart();
      return s
        ? { text: `Here's your order so far:\n${s}\n\nI've opened the cart — tap **Place Order via WhatsApp** and the kitchen gets it instantly.`, chips: [] }
        : { text: "Your order is empty right now. Shall I suggest something?", chips: ['Recommend something'] };
    }

    // --- show cart ---
    if (has(text, /\b(my order|my cart|cart|what did i order|order so far|total|how much is (the|my) (total|bill))\b/) && !has(text, /\badd\b/)) {
      const s = cartSummary();
      return s
        ? { text: `Your order:\n${s}`, chips: ['Place the order', 'Recommend a dessert'] }
        : { text: 'Nothing in your order yet. Our Margherita Pizza is the crowd favourite!', chips: ['Add Pizza', 'Recommend something'] };
    }

    // --- add to order ---
    if (first && has(text, /^\s*(and\s+|also\s+)?(\d+|a|an|one|two|three|four|five)\s|\b(add|order|want|i'll have|ill have|i will have|get me|give me|bring|i'll take|ill take|take|lao|chahiye|one more|plus|also)\b/)) {
      dishes.forEach((d) => hooks.addToCart && hooks.addToCart(d.id, d.qty));
      const summary = dishes.map((d) => `${d.qty} × ${byId[d.id].name}`).join(' and ');
      const pair = byId[first.pairing];
      const alreadyHasPair = pair && KG.cart.qty(pair.id) > 0;
      return {
        text:
          `Great choice! Added ${summary} to your order ✅` +
          (pair && !alreadyHasPair ? `\nIt pairs beautifully with our ${pair.name} (${f(pair.price)}). Want one?` : ''),
        chips: pair && !alreadyHasPair ? [`Add ${pair.short}`, 'View my order', 'Place the order'] : ['View my order', 'Place the order'],
      };
    }

    // --- ingredients ---
    if (has(text, /\b(ingredient|ingredients|what's in|whats in|what is in|made of|made with|contain|contains|recipe|inside)\b/)) {
      if (!first) return { text: 'Which dish would you like to know about?', chips: menu.map((d) => `What's in the ${d.short}?`) };
      return {
        text: `The **${first.name}** is made with: ${first.ingredients.join(', ')}.\n${first.veg ? '🟢 100% vegetarian' : '🔴 Non-veg'} · ~${first.kcal} kcal · contains ${first.allergens.join(' & ') || 'no major allergens'}.`,
        chips: dishChips(first).filter((c) => !c.startsWith("What's")),
      };
    }

    // --- allergies / dietary ---
    if (has(text, /\b(gluten|wheat|celiac|coeliac)\b/)) {
      const ok = menu.filter((d) => !d.allergens.includes('gluten'));
      return { text: `Gluten-free options: ${ok.map((d) => d.name).join(', ')}. The pizza, pasta and lava cake contain wheat.`, chips: ok.map((d) => `Add ${d.short}`) };
    }
    if (has(text, /\b(lactose|dairy|milk free|vegan)\b/)) {
      return { text: 'Honest answer: every dish on tonight\'s menu contains dairy. The kitchen can make the Paneer Tikka with tofu and skip the curd marinade — just mention it in the order notes.', chips: ['Add Paneer Tikka'] };
    }
    if (has(text, /\b(nut|nuts|peanut|almond|cashew)\b/)) {
      return { text: 'Good news — none of tonight\'s dishes use nuts, and we prepare them in a nut-free station. ✅', chips: ['Recommend something'] };
    }
    if (has(text, /\b(egg|eggs|eggless)\b/)) {
      return { text: 'Everything is eggless — including the Chocolate Lava Cake. 🍫', chips: ['Add Lava Cake'] };
    }
    if (has(text, /\b(jain|no onion|without onion|no garlic)\b/)) {
      return { text: 'Jain versions are possible for the Margherita Pizza and Paneer Tikka (no onion / garlic). Add the request in order notes 🙏', chips: ['Add Pizza', 'Add Paneer Tikka'] };
    }
    if (has(text, /\b(veg|vegetarian|non veg|nonveg|chicken|meat)\b/) && !first) {
      return { text: "We're a 100% vegetarian kitchen 🟢 — every dish on the menu is veg.", chips: ['Recommend something'] };
    }

    // --- price ---
    if (has(text, /\b(price|cost|how much|rate|kitna|charges?)\b/)) {
      if (first) return { text: `The ${first.name} is ${f(first.price)} (+5% GST).`, chips: dishChips(first) };
      return { text: 'Here are tonight\'s prices:\n' + menu.map((d) => `${d.emoji} ${d.name} — ${f(d.price)}`).join('\n'), chips: ['Recommend something'] };
    }

    // --- show in 3D ---
    if (first && has(text, /\b(show|see|preview|3d|look|view|display)\b/)) {
      hooks.previewDish && hooks.previewDish(first.id);
      return { text: `Here's the ${first.name} on your plate 👀 — drag to look around it. ${first.desc}`, chips: [`Add ${first.short}`, `What's in the ${first.short}?`] };
    }

    // --- spice question about a dish ---
    if (first && has(text, /\b(spicy|spice|hot|mirchi|teekha)\b/)) {
      return { text: `The ${first.name} is ${spiceLabel(first.spice)}.${first.spice >= 2 ? ' I can ask the chef to tone it down if you like.' : ''}`, chips: dishChips(first) };
    }

    // --- recommendations ---
    const mood =
      has(text, /\b(spicy|spice|hot|desi|indian|tandoor|chatpata)\b/) ? 'spicy' :
      has(text, /\b(sweet|dessert|chocolate|sugar|meetha)\b/) ? 'sweet' :
      has(text, /\b(drink|thirsty|beverage|cold|coffee|refresh)\b/) ? 'drink' :
      has(text, /\b(light|snack|starter|small|diet|healthy)\b/) ? 'light' :
      has(text, /\b(cheap|budget|affordable|under|less money)\b/) ? 'budget' :
      has(text, /\b(two|2|couple|date|combo|share|friends)\b/) ? 'combo' :
      has(text, /\b(recommend|suggest|best|popular|special|signature|should i|hungry|famous|surprise|what's good|whats good|must try)\b/) ? 'general' : null;

    if (mood) {
      const R = {
        spicy: ['paneer-tikka', 'Craving heat? The **Paneer Tikka** is our chef\'s special — smoky, tandoor-charred and medium spicy.'],
        sweet: ['lava-cake', 'For something sweet, the **Chocolate Lava Cake** is a must — warm, eggless, with a molten centre.'],
        drink: ['cold-coffee', 'Our signature **Cold Coffee** — double-shot espresso blended with vanilla ice cream. Super refreshing!'],
        light: ['paneer-tikka', 'For something lighter, the **Paneer Tikka** (~420 kcal) is protein-packed and satisfying.'],
        budget: ['cold-coffee', `Best value: the **Cold Coffee** at ${f(179)}, or pair it with the Lava Cake for ${f(398)} total.`],
        combo: ['margherita', `Perfect for two: **Margherita Pizza + Pasta Alfredo + 2 Cold Coffees** — ${f(349 + 329 + 179 * 2)} before GST. Shall I add the combo?`],
        general: ['margherita', 'Our bestseller is the **Margherita Pizza** — wood-fired sourdough, fresh mozzarella and basil. Guests love it with a Cold Coffee.'],
      }[mood];
      const d = byId[R[0]];
      memory.lastDish = d.id;
      hooks.previewDish && hooks.previewDish(d.id);
      const chips = mood === 'combo' ? ['Add 1 pizza, 1 pasta and 2 coffee', 'Show Pizza in 3D'] : [`Add ${d.short}`, `What's in the ${d.short}?`, 'Something else'];
      return { text: R[1] + "\nI've placed it on your plate so you can see it in 3D.", chips };
    }

    // --- dish mentioned on its own → describe it ---
    if (first) {
      return {
        text: `${first.emoji} **${first.name}** — ${f(first.price)}\n${first.desc}\n${spiceLabel(first.spice)} · ~${first.kcal} kcal · ready in ~${first.prepMins} min.`,
        chips: dishChips(first),
      };
    }

    // --- general info ---
    if (has(text, /\b(menu|options|what do you have|dishes|items)\b/)) {
      hooks.openMenu && hooks.openMenu();
      return { text: 'Opening the menu for you 📖\n' + menu.map((d) => `${d.emoji} ${d.name} — ${f(d.price)}`).join('\n'), chips: ['Recommend something'] };
    }
    if (has(text, /\b(time|timing|open|close|hours)\b/)) return { text: "We're open every day, 11 AM – 11 PM. Kitchen takes last orders at 10:30 PM.", chips: [] };
    if (has(text, /\b(wifi|wi fi|internet|password)\b/)) return { text: 'Wi-Fi: **KitchenGarden_Guest** · password **eatgreen2026** 📶', chips: [] };
    if (has(text, /\b(where|location|address|parking)\b/)) return { text: "We're in Sector 17, Mohali — free parking right behind the building. 🚗", chips: [] };
    if (has(text, /\b(wait|how long|time to|ready|prep)\b/)) return { text: 'Most dishes are ready in 10–18 minutes; drinks in about 5.', chips: [] };
    if (has(text, /\b(something else|other|another|different)\b/)) {
      const d = pick(menu.filter((m) => m.id !== memory.lastDish));
      memory.lastDish = d.id;
      return { text: `How about the **${d.name}**? ${d.desc}`, chips: dishChips(d) };
    }

    return {
      text: "Sorry, I didn't quite catch that 🙈 I can recommend dishes, tell you what's in them, show them in 3D on your table, or take your order.",
      chips: ['Recommend something', 'What\'s in the Pizza?', 'View my order'],
    };
  }

  // ---------------------------------------------------------------------------
  // Optional LLM brain
  // ---------------------------------------------------------------------------
  function systemPrompt() {
    const menuText = menu
      .map((d) => `- id:${d.id} | ${d.name} | ${f(d.price)} | ${d.category} | ${d.veg ? 'veg' : 'non-veg'} | spice ${d.spice}/3 | ingredients: ${d.ingredients.join(', ')} | allergens: ${d.allergens.join(', ')}`)
      .join('\n');
    return `You are ${Wt.name}, a warm, concise waiter at ${KG.config.restaurantName} (${KG.config.tagline}).
Only recommend items from this menu (prices in INR, +${KG.config.gstRate * 100}% GST):
${menuText}
Current order: ${cartSummary() || 'empty'}.
You can trigger app actions by including tags in your reply (they are hidden from the guest):
[ADD:<id>:<qty>] add to order · [REMOVE:<id>] remove · [SHOW:<id>] show dish in 3D on the table · [CART] open the cart.
Keep replies under 60 words.`;
  }

  async function askLLM(text) {
    const { endpoint, apiKey, model } = KG.config.llm;
    if (!endpoint) return null;
    history.push({ role: 'user', content: text });
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, temperature: 0.6, messages: [{ role: 'system', content: systemPrompt() }, ...history.slice(-12)] }),
    });
    if (!res.ok) throw new Error('LLM HTTP ' + res.status);
    const data = await res.json();
    let reply = (data.choices && data.choices[0].message.content) || '';
    history.push({ role: 'assistant', content: reply });

    // execute action tags
    reply = reply.replace(/\[ADD:([\w-]+):?(\d*)\]/g, (_, id, q) => { if (byId[id]) hooks.addToCart(id, parseInt(q || '1', 10)); return ''; });
    reply = reply.replace(/\[REMOVE:([\w-]+)\]/g, (_, id) => { hooks.removeFromCart(id); return ''; });
    reply = reply.replace(/\[SHOW:([\w-]+)\]/g, (_, id) => { if (byId[id]) hooks.previewDish(id); return ''; });
    reply = reply.replace(/\[CART\]/g, () => { hooks.openCart(); return ''; });
    return { text: reply.trim(), chips: [] };
  }

  /** Main entry: LLM if configured (with graceful fallback), otherwise rules. */
  Wt.ask = async function (text) {
    try {
      const llm = await askLLM(text);
      if (llm && llm.text) return llm;
    } catch (e) {
      console.warn('[waiter] LLM unavailable, falling back to rules:', e);
    }
    // natural "typing" delay so it feels like a person
    await new Promise((r) => setTimeout(r, 450 + Math.random() * 500));
    return rules(text);
  };

  Wt.greeting = () => ({
    text: `Namaste! 🙏 I'm ${Wt.name}, your waiter. Take a seat at any glowing table, then ask me for recommendations — I can even place dishes on your plate in 3D.`,
    chips: ['Recommend something', 'Something spicy', 'Show the menu'],
  });
})();
