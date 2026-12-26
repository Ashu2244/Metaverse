/* =============================================================================
 * waiter.js — "Arjun", the AI waiter's brain
 * -----------------------------------------------------------------------------
 * Two brains:
 *   1. LLM (optional): if KG.config.llm.endpoint is set, messages go to an
 *      OpenAI-compatible /chat/completions endpoint (your own proxy — never put
 *      an API key in this file). The model triggers app actions with tags such
 *      as [ADD:paneer-tikka:2], [SHOW:kg-biryani], [CART] or [BOOK].
 *   2. Rule-based (default, works offline): intent matching with a little
 *      memory ("add it", "two more").
 *
 * KG.waiter.init(hooks)  hooks: { addToCart, removeFromCart, previewDish,
 *                                 openCart, openMenu, bookTable, seatedTable }
 * KG.waiter.ask(text)    Promise<{ text, chips[] }>
 * ========================================================================== */
(function () {
  const Wt = (KG.waiter = {});
  const menu = KG.menu;
  const byId = KG.menuById;
  const f = KG.formatINR;
  let hooks = {};
  const memory = { lastDish: null };
  const history = [];

  Wt.name = 'Arjun';
  Wt.init = (h) => (hooks = h || {});
  Wt.quickChips = ['Best sellers?', 'Veg options?', 'How spicy?', 'Book this table'];

  const ALIASES = {
    'paneer-tikka': ['paneer tikka', 'paneer', 'tikka', 'tandoor'],
    'kg-pakoda': ['special pakoda', 'pakoda', 'pakora', 'pakode', 'fritter'],
    'hakka-noodles': ['hakka noodles', 'hakka', 'noodles', 'noodle', 'chowmein', 'chinese'],
    'kg-biryani': ['special biryani', 'biryani', 'biriyani', 'rice', 'chicken'],
    'cold-coffee': ['cold coffee', 'coffee', 'shake'],
    'kala-jamun': ['kala jamun', 'jamun', 'gulab jamun', 'sweet dish'],
  };
  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ek: 1, do: 2, teen: 3, char: 4 };
  const NUM = '(\\d+|a|an|one|two|three|four|five|six|ek|do|teen|char)';

  function findDishes(text) {
    const found = [];
    Object.entries(ALIASES).forEach(([id, words]) => {
      for (const w of words) {
        const idx = text.search(new RegExp(`\\b${w}s?\\b`));
        if (idx === -1) continue;
        const before = ' ' + text.slice(Math.max(0, idx - 16), idx);
        const m = before.match(new RegExp(`\\s${NUM}\\s*(x\\s*)?(plates?\\s+of\\s+|of\\s+|more\\s+)?(\\w+\\s+)?$`));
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
  const vegMark = (d) => (d.veg ? '🟢' : '🔴');
  const line = (d) => `${vegMark(d)} ${d.name}${d.unit ? ` (${d.unit})` : ''} — ${f(d.price)}`;
  const dishChips = (d) => [`Add ${d.short}`, `Show ${d.short} in 3D`];

  function cartSummary() {
    const items = KG.cart.items();
    if (!items.length) return null;
    return items.map((l) => `• ${l.qty} × ${l.name} — ${f(l.lineTotal)}`).join('\n') + `\n**Total: ${f(KG.cart.total())}**`;
  }

  function showOnTable(d) {
    memory.lastDish = d.id;
    hooks.previewDish && hooks.previewDish(d.id);
  }

  // ---------------------------------------------------------------------------
  // Rule-based brain
  // ---------------------------------------------------------------------------
  function rules(raw) {
    const text = ' ' + raw.toLowerCase().replace(/[’']/g, "'").replace(/[^\w\s'?]/g, ' ').replace(/\s+/g, ' ') + ' ';
    let dishes = findDishes(text);
    if (!dishes.length && memory.lastDish && has(text, /\b(it|that|this|same|one more|more)\b/) && !has(text, /\btable\b/)) {
      const q = text.match(new RegExp(`\\b${NUM}\\b`));
      const qty = q ? (/^\d+$/.test(q[1]) ? parseInt(q[1], 10) : NUMBER_WORDS[q[1]]) : 1;
      dishes = [{ id: memory.lastDish, qty: Math.max(1, Math.min(qty || 1, 20)) }];
    }
    const first = dishes[0] && byId[dishes[0].id];
    if (first) memory.lastDish = first.id;
    const table = hooks.seatedTable && hooks.seatedTable();

    // --- greetings & thanks ---
    const hinglish = has(text, /\b(kya|hai|hain|kitna|kitni|batao|bataiye|chahiye|mujhe|theek|accha|nahi|haan|ji|bhai|yaar|spicy hai|kitne time)\b/);
    if (!first && has(text, /^\s*(hi|hello|hey|namaste|sat sri akal|good (morning|evening|afternoon))\b/)) {
      return { text: hinglish
        ? `Namaste ji! 🙏 Main ${Wt.name} hoon. Best sellers, veg options, spice level — kuch bhi poochho.`
        : `Namaste! 🙏 I'm ${Wt.name}. Ask me for our best sellers, veg options, or I can book you a table.`, chips: Wt.quickChips };
    }
    if (has(text, /\b(thank|thanks|thx|shukriya|dhanyavad)\b/)) {
      return { text: pick(['My pleasure! 😊 Anything else?', 'Shukriya! Enjoy your meal.']), chips: ['View my order', 'Best sellers?'] };
    }

    // --- book a table ---
    if (has(text, /\b(book|booking|reserve|reservation)\b/)) {
      hooks.bookTable && hooks.bookTable();
      return table
        ? { text: `Lovely — Table ${table} it is! 🪑 Pick a date, time and number of guests, then tap **Order / Book via WhatsApp** to confirm with the restaurant.`, chips: ['Best sellers?'] }
        : { text: 'Happy to book you in! First tap any glowing table in the hall to pick your spot — then choose a date and time.', chips: ['Best sellers?'] };
    }

    // --- remove ---
    if (has(text, /\b(remove|cancel|delete|drop|don't want|dont want|nahi chahiye)\b/)) {
      if (!first) return { text: 'Sure — which item should I remove?', chips: KG.cart.items().map((l) => `Remove ${l.short}`) };
      const ok = hooks.removeFromCart && hooks.removeFromCart(first.id);
      return ok
        ? { text: `Done, the ${first.name} is off your order.`, chips: ['View my order'] }
        : { text: `The ${first.name} isn't in your order yet 🙂`, chips: dishChips(first) };
    }

    // --- checkout / cart ---
    if (has(text, /\b(whatsapp|checkout|check out|bill|pay|place (the |my )?order|confirm)\b/)) {
      hooks.openCart && hooks.openCart();
      const s = cartSummary();
      return s
        ? { text: `Here's your order:\n${s}\n\nTap **Order / Book via WhatsApp** in the cart and it goes straight to the restaurant.`, chips: [] }
        : { text: 'Your order is empty right now. Shall I suggest something?', chips: ['Best sellers?'] };
    }
    if (has(text, /\b(my order|my cart|cart|order so far|total)\b/) && !has(text, /\badd\b/)) {
      const s = cartSummary();
      if (s) hooks.openCart && hooks.openCart();
      return s
        ? { text: `Your order:\n${s}`, chips: ['Place the order', 'Book this table'] }
        : { text: 'Nothing in your order yet. Our Special Biryani is a guest favourite!', chips: ['Add Special Biryani', 'Veg options?'] };
    }

    // --- add ---
    if (first && has(text, new RegExp(`^\\s*(and\\s+|also\\s+)?${NUM}\\s|\\b(add|order|want|i'll have|ill have|get me|give me|bring|take|lao|chahiye|plus)\\b`))) {
      dishes.forEach((d) => hooks.addToCart && hooks.addToCart(d.id, d.qty));
      const summary = dishes.map((d) => `${d.qty} × ${byId[d.id].name}`).join(' and ');
      return { text: `Added ${summary} ✅ — total so far ${f(KG.cart.total())}.`, chips: ['View my order', 'Place the order', `Show ${first.short} in 3D`] };
    }

    // --- show in 3D ---
    if (first && has(text, /\b(show|see|preview|3d|look|view|display|dikhao)\b/)) {
      showOnTable(first);
      return { text: `Here's the ${first.name} on your plate 👀 Drag to look at it from any side. ${first.desc}`, chips: [`Add ${first.short}`] };
    }

    // --- best sellers ---
    if (has(text, /\b(best|bestseller|bestsellers|popular|famous|special|signature|recommend|suggest|must try|what's good|whats good)\b/)) {
      const picks = ['kg-biryani', 'paneer-tikka', 'kg-pakoda'].map((id) => byId[id]);
      showOnTable(picks[0]);
      return {
        text: `Guests love these:\n${picks.map(line).join('\n')}\n\nI've put the Special Biryani on your table so you can take a look.`,
        chips: ['Add Special Biryani', 'Show Paneer Tikka in 3D', 'Veg options?'],
      };
    }

    // --- veg / non-veg ---
    if (has(text, /\b(veg|vegetarian|non veg|nonveg|jain)\b/) && !first) {
      if (has(text, /\bnon ?veg\b/)) {
        const nv = menu.filter((d) => !d.veg);
        return { text: `Non-veg from tonight's picks:\n${nv.map(line).join('\n')}\nThe full menu has lots more chicken, mutton and fish.`, chips: nv.map((d) => `Add ${d.short}`) };
      }
      const veg = menu.filter((d) => d.veg);
      showOnTable(byId['paneer-tikka']);
      return { text: `Veg options 🟢\n${veg.map(line).join('\n')}`, chips: ['Add Paneer Tikka', 'Show Special Pakoda in 3D', 'Show Hakka Noodles in 3D'] };
    }

    // --- spice / prep time (before price: "kitna spicy" is not a price question) ---
    if (has(text, /\b(spice|spicy|teekha|mirchi|how hot|kitna spicy)\b/)) {
      const d = first || byId['paneer-tikka'];
      const level = ['not spicy', 'mild', 'medium spicy', 'quite spicy'][d.spice] || 'mild';
      showOnTable(d);
      return { text: hinglish
        ? `${d.name} ${level} hai. Kam spicy chahiye to kitchen ko bol dena. Maine plate pe dikha diya.`
        : `The ${d.name} is ${level}. We can tone it down if you like. I've put it on your table.`, chips: dishChips(d) };
    }
    if (has(text, /\b(prep|ready|how long|kitni der|kitne time|wait|minutes)\b/)) {
      if (first) return { text: `${first.name} takes about ${first.prepMins} minutes.`, chips: dishChips(first) };
      return { text: 'Most plates are ready in 10–20 minutes. Cold Coffee is about 5.', chips: ['Best sellers?'] };
    }
    if (has(text, /\b(chef|kitchen|tandoor|wok|kadhai|cook)\b/) && !first) {
      return { text: 'Our open kitchen is through the arch at the back. The kadhai and wok are both working, and the tandoor stays fired for Paneer Tikka. Tap Visit Kitchen to walk in.', chips: ['Best sellers?', 'Veg options?'] };
    }

    // --- price ---
    if (has(text, /\b(price|cost|how much|rate|kitna|kitne)\b/)) {
      if (first) return { text: `${line(first)}.`, chips: dishChips(first) };
      return { text: 'Prices:\n' + menu.map(line).join('\n'), chips: ['Best sellers?'] };
    }

    // --- moods ---
    const mood =
      has(text, /\b(chatpata|something spicy)\b/) ? 'paneer-tikka' :
      has(text, /\b(sweet|dessert|meetha)\b/) ? 'kala-jamun' :
      has(text, /\b(drink|thirsty|beverage|cold|coffee)\b/) ? 'cold-coffee' :
      has(text, /\b(snack|starter|light|tea time|chai)\b/) ? 'kg-pakoda' :
      has(text, /\b(cheap|budget|affordable)\b/) ? 'hakka-noodles' : null;
    if (mood && !first) {
      const d = byId[mood];
      showOnTable(d);
      return { text: `Try the **${d.name}** (${f(d.price)}). ${d.desc}\nIt's on your plate now 👀`, chips: dishChips(d) };
    }

    // --- a dish on its own ---
    if (first) {
      const spice = ['not spicy', 'mild', 'medium', 'spicy'][first.spice];
      return { text: `${first.emoji} **${first.name}** — ${f(first.price)}${first.unit ? ` (${first.unit})` : ''}\n${first.desc}\n${first.veg ? 'Veg' : 'Non-veg'} · ${spice} · about ${first.prepMins} min.`, chips: dishChips(first) };
    }

    // --- info ---
    if (has(text, /\b(menu|options|what do you have|dishes|items|khana)\b/)) {
      hooks.openMenu && hooks.openMenu();
      return { text: 'Opening the menu 📖\n' + menu.map(line).join('\n'), chips: ['Best sellers?'] };
    }
    if (has(text, /\b(where|location|address|directions)\b/)) {
      return { text: `We're at ${KG.config.address}. 📍`, chips: ['Book this table'] };
    }
    if (has(text, /\b(phone|call|number|contact|timing|timings|open|close|hours)\b/)) {
      return { text: `Call or WhatsApp us on ${KG.config.phone} for timings and anything else. 📞`, chips: ['Book this table'] };
    }

    return {
      text: "Sorry, I didn't catch that 🙈 I can suggest dishes, show them on your table in 3D, take your order or book a table.",
      chips: Wt.quickChips,
    };
  }

  // ---------------------------------------------------------------------------
  // Optional LLM brain
  // ---------------------------------------------------------------------------
  function systemPrompt() {
    const menuText = menu.map((d) => `- id:${d.id} | ${d.name} | ${f(d.price)}${d.unit ? ' ' + d.unit : ''} | ${d.category} | ${d.veg ? 'veg' : 'non-veg'} | ${d.desc}`).join('\n');
    const table = hooks.seatedTable && hooks.seatedTable();
    return `You are ${Wt.name}, a warm, concise waiter at ${KG.config.restaurantName} (${KG.config.tagline}, ${KG.config.address}).
Only recommend items from this menu (prices in INR):
${menuText}
Guest is ${table ? 'seated at table ' + table : 'not seated yet'}. Current order: ${cartSummary() || 'empty'}.
Trigger app actions with hidden tags: [ADD:<id>:<qty>] [REMOVE:<id>] [SHOW:<id>] (show dish in 3D) [CART] (open cart) [BOOK] (open booking).
Keep replies under 60 words.`;
  }

  async function askLLM(text) {
    const { endpoint, model } = KG.config.llm;
    if (!endpoint) return null;
    history.push({ role: 'user', content: text });
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0.6, messages: [{ role: 'system', content: systemPrompt() }, ...history.slice(-12)] }),
    });
    if (!res.ok) throw new Error('LLM HTTP ' + res.status);
    const data = await res.json();
    let reply = (data.choices && data.choices[0].message.content) || '';
    history.push({ role: 'assistant', content: reply });
    reply = reply.replace(/\[ADD:([\w-]+):?(\d*)\]/g, (_, id, q) => { if (byId[id]) hooks.addToCart(id, parseInt(q || '1', 10)); return ''; });
    reply = reply.replace(/\[REMOVE:([\w-]+)\]/g, (_, id) => { hooks.removeFromCart(id); return ''; });
    reply = reply.replace(/\[SHOW:([\w-]+)\]/g, (_, id) => { if (byId[id]) hooks.previewDish(id); return ''; });
    reply = reply.replace(/\[CART\]/g, () => { hooks.openCart(); return ''; });
    reply = reply.replace(/\[BOOK\]/g, () => { hooks.bookTable(); return ''; });
    return { text: reply.trim(), chips: Wt.quickChips };
  }

  Wt.ask = async function (text) {
    try {
      const llm = await askLLM(text);
      if (llm && llm.text) return llm;
    } catch (e) {
      console.warn('[waiter] LLM unavailable, using built-in replies:', e);
    }
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 450)); // feels like typing
    return rules(text);
  };

  Wt.greeting = () => ({
    text: `Namaste! 🙏 I'm ${Wt.name}, your waiter. Ask me anything — or tap a glowing table to sit down and see dishes on your plate in 3D.`,
    chips: Wt.quickChips,
  });
})();
