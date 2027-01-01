/* =============================================================================
 * waiter.js — "Arjun", the AI waiter's brain (full Kitchen Garden menu)
 * -----------------------------------------------------------------------------
 * Two brains:
 *   1. LLM (optional): if KG.config.llm.endpoint is set, messages go to an
 *      OpenAI-compatible /chat/completions endpoint (your own proxy — never put
 *      an API key in this file). Action tags: [ADD:<id_or_key>:<qty>],
 *      [REMOVE:<id>], [SHOW:<id>], [CART], [BOOK].
 *   2. Rule-based (default, works offline): dynamically searches the entire
 *      KG.menu (with Half/Full variant detection, category browsing, veg/non-veg
 *      filtering, English + Hinglish, and short-term memory).
 *
 * KG.waiter.init(hooks)  hooks: { addToCart, removeFromCart, previewDish,
 *                                 openCart, openMenu, bookTable, seatedTable }
 * KG.waiter.ask(text)    Promise<{ text, chips[] }>
 * ========================================================================== */
(function () {
  const Wt = (KG.waiter = {});
  let menu = KG.menu;
  let byId = KG.menuById;
  const f = KG.formatINR;
  let hooks = {};
  const memory = { lastDish: null };
  const history = [];

  Wt.name = 'Arjun';
  Wt.init = (h) => (hooks = h || {});
  Wt.quickChips = ['Food Quiz', 'Best sellers?', 'Veg options?', 'Book this table'];

  // ---------------------------------------------------------------------------
  // Arjun's Food Quiz (3-question mini trivia inside chat)
  // ---------------------------------------------------------------------------
  const QUIZ_POOL = [
    {
      q: 'Which Kitchen Garden special comes in 12 crispy pieces for ₹170?',
      opts: ['Special Pakoda', 'Veg Spring Roll', 'Cheese Finger'],
      ans: 0,
      win: 'Ekdum sahi! 🧆 Special Pakoda is our crunchy hero.',
      miss: 'Close! It’s **Kitchen Garden Special Pakoda** (₹170, 12 pc).',
    },
    {
      q: 'What makes our Paneer Tikka get that signature smoky flavour?',
      opts: ['Microwave', 'Clay Tandoor', 'Boiling'],
      ans: 1,
      win: 'Wah ustaad! 🔥 Straight out of our clay tandoor.',
      miss: 'Arre nahi — it’s charred fresh in the **Clay Tandoor**!',
    },
    {
      q: 'In our menu, how much extra is the Boneless upgrade on non-veg curries & Chinese?',
      opts: ['₹20 extra', '₹50 extra', '₹100 extra'],
      ans: 1,
      win: '10/10 memory! ✅ Boneless is **₹50 extra**.',
      miss: 'Good guess! It’s **₹50 extra** for boneless.',
    },
    {
      q: 'What tops our Cold Coffee with Ice Cream (₹90)?',
      opts: ['Vanilla scoop', 'Mint leaf', 'Butter cube'],
      ans: 0,
      win: 'Bilkul sahi! 🧋 Thick coffee + creamy **Vanilla scoop**.',
      miss: 'Haha, no butter! It’s topped with a **Vanilla scoop**.',
    },
    {
      q: 'Which spicy Chinese classic is tossed on high flame in a wok?',
      opts: ['Hakka Noodles', 'Dal Makhni', 'Raita'],
      ans: 0,
      win: 'Chef Mei approves! 🍜 **Hakka Noodles** on high flame!',
      miss: 'That’s **Hakka Noodles** — pure wok magic!',
    },
    {
      q: 'What is served alongside Kitchen Garden Special Biryani (₹300)?',
      opts: ['Ketchup', 'Raita', 'Jam'],
      ans: 1,
      win: 'Solid foodie! 🍛 Saffron biryani + cool **Raita**.',
      miss: 'Always **Raita** — biryani’s best friend!',
    },
    {
      q: 'Which sweet is dipped in warm cardamom sugar syrup (2 pc for ₹60)?',
      opts: ['Kala Jamun', 'Peanut Masala', 'Masala Papad'],
      ans: 0,
      win: 'Meetha ho jaye! 🍮 Warm **Kala Jamun** FTW.',
      miss: 'It’s **Kala Jamun** — 2 pieces for ₹60!',
    },
    {
      q: 'Which flatbread is famous for its flaky, multi-layered swirl?',
      opts: ['Plain Roti', 'Lacha Parantha', 'Boondi Raita'],
      ans: 1,
      win: 'Crunch confirmed! 🫓 **Lacha Parantha** (₹39).',
      miss: 'That’s **Lacha Parantha** — crispy layered goodness!',
    },
  ];
  let quiz = null; // { list: [...3], idx: 0, score: 0 }

  function startQuiz() {
    const pool = QUIZ_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    quiz = { list: pool, idx: 0, score: 0 };
    const first = quiz.list[0];
    return {
      text: `🎮 **Arjun’s Food Quiz** (3 questions · finish for **+15 Foodie Coins**!)\n\n**Q1/3:** ${first.q}`,
      chips: first.opts.slice(),
    };
  }

  function handleQuizAnswer(raw) {
    const cur = quiz.list[quiz.idx];
    const t = norm(raw);
    const chosen = cur.opts.findIndex((opt) => t === norm(opt) || t.includes(norm(opt)) || norm(opt).includes(t));
    if (chosen === -1) {
      return { text: `Tap one of the 3 options for **Q${quiz.idx + 1}/3**: ${cur.q}`, chips: cur.opts.slice() };
    }
    const right = chosen === cur.ans;
    if (right) quiz.score++;
    const feedback = right ? cur.win : cur.miss;
    quiz.idx++;

    if (quiz.idx < quiz.list.length) {
      const next = quiz.list[quiz.idx];
      return {
        text: `${feedback}\n\n**Q${quiz.idx + 1}/3:** ${next.q}`,
        chips: next.opts.slice(),
      };
    }

    const finalScore = quiz.score;
    quiz = null;
    hooks.awardCoins && hooks.awardCoins(15, "Arjun's Food Quiz");
    const praise =
      finalScore === 3 ? '🏆 Full marks, true Kitchen Garden foodie!' :
      finalScore === 2 ? '😎 Solid score, boss!' :
      '😄 Taste-testing time! Come hungry next visit.';
    return {
      text: `${feedback}\n\n🎉 **Quiz Complete: ${finalScore}/3!**\n${praise}\n**+15 Foodie Coins** added to your wallet!`,
      chips: ['Food Quiz', 'Best sellers?', 'View my order'],
    };
  }

  // Curated aliases for popular dishes & common spellings
  const EXTRA_ALIASES = {
    'paneer-tikka': ['paneer tikka'],
    'kg-pakoda': ['special pakoda', 'kg pakoda', 'kitchen garden pakoda', 'pakoda', 'pakora', 'pakode'],
    'hakka-noodles': ['hakka noodles', 'veg hakka'],
    'kg-biryani': ['special biryani', 'kg biryani', 'kitchen garden biryani'],
    'cold-coffee': ['cold coffee with ice cream', 'cold coffee ice cream', 'iced coffee'],
    'plain-cold-coffee': ['plain cold coffee', 'cold coffee'],
    'kala-jamun': ['kala jamun', 'jamun', 'gulab jamun'],
    'kg-paneer': ['special paneer', 'kg paneer', 'kitchen garden paneer'],
    'kg-tarkari': ['tarkari', 'kg tarkari', 'kitchen garden tarkari'],
    'kg-kofta': ['special kofta', 'kg kofta', 'kitchen garden kofta'],
    'kg-fish': ['special fish', 'kg fish', 'kitchen garden fish'],
    'dal-makhni': ['dal makhni', 'dal makhani', 'black dal'],
    'butter-chicken': ['butter chicken', 'murgh makhani'],
    'tandoori-chicken': ['tandoori chicken', 'tanduri chicken'],
    'chilli-chicken-dry': ['chilli chicken dry', 'chilli chicken'],
    'chilli-chicken-gravy': ['chilli chicken gravy'],
    'paneer-butter-masala': ['paneer butter masala', 'pbm'],
    'kadhai-paneer': ['kadhai paneer', 'kadai paneer'],
    'butter-naan': ['butter naan', 'naan'],
    'garlic-naan': ['garlic naan'],
    'lacha-parantha': ['lacha parantha', 'lachha paratha', 'lacha paratha'],
    'virgin-mojito': ['virgin mojito', 'mint mojito'],
    'oreo-bliss-thick-shake': ['oreo shake', 'oreo bliss', 'oreo thick shake'],
    'kitkat-thick-shake': ['kitkat shake', 'kitkat thick shake', 'skit kitkat'],
    'corn-salt-n-paper-crispy-corn': ['crispy corn', 'corn salt n paper', 'corn salt and pepper'],
  };

  // Pre-build search phrases sorted longest-first so "Paneer Tikka Butter Masala"
  // matches before "Paneer Tikka".
  let SEARCH_INDEX = [];
  function rebuildIndex() {
    menu = KG.menu;
    byId = KG.menuById;
    const entries = [];
    menu.forEach((d) => {
      const names = new Set([d.name.toLowerCase(), (d.short || '').toLowerCase()]);
      (EXTRA_ALIASES[d.id] || []).forEach((a) => names.add(a.toLowerCase()));
      names.forEach((phrase) => {
        const clean = phrase.replace(/[’']/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        if (clean.length >= 3) entries.push({ id: d.id, phrase: clean, len: clean.length });
      });
    });
    SEARCH_INDEX = entries.sort((a, b) => b.len - a.len);
  }
  rebuildIndex();
  Wt.refresh = function () {
    memory.lastDish = null;
    quiz = null;
    history.length = 0;
    rebuildIndex();
  };

  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ek: 1, do: 2, teen: 3, char: 4 };
  const NUM = '(\\d+|a|an|one|two|three|four|five|six|ek|do|teen|char)';

  function norm(s) {
    return String(s).toLowerCase().replace(/[’']/g, '').replace(/\bpanner\b/g, 'paneer').replace(/\bparatha\b/g, 'parantha').replace(/\bmakhani\b/g, 'makhni').replace(/\bbiriyani\b/g, 'biryani').replace(/[^\w\s?]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function detectVariant(text, d) {
    if (!d || !d.variants || !d.variants.length) return null;
    if (/\bfull\b|\blarge\b/.test(text)) return d.variants.find((v) => /full|large/.test(v.key)) || d.variants[1] || d.variants[0];
    if (/\bhalf\b|\bsmall\b/.test(text)) return d.variants.find((v) => /half|small/.test(v.key)) || d.variants[0];
    if (/\bwhite\b/.test(text)) return d.variants.find((v) => v.key === 'white') || null;
    if (/\bred\b/.test(text)) return d.variants.find((v) => v.key === 'red') || null;
    return null;
  }

  function findDishes(rawText) {
    const t = ' ' + norm(rawText) + ' ';
    const found = [];
    const claimed = [];
    const overlaps = (start, end) => claimed.some(([s, e]) => start < e && end > s);

    for (const entry of SEARCH_INDEX) {
      const re = new RegExp(`\\b${entry.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      const m = t.match(re);
      if (!m) continue;
      const start = m.index;
      const end = start + m[0].length;
      if (overlaps(start, end)) continue;
      if (found.some((x) => x.id === entry.id)) continue;
      claimed.push([start, end]);

      const before = ' ' + t.slice(Math.max(0, start - 18), start);
      const qm = before.match(new RegExp(`\\s${NUM}\\s*(x\\s*)?(plates?\\s+of\\s+|half\\s+|full\\s+|of\\s+|more\\s+)?$`));
      let qty = 1;
      if (qm) qty = /^\d+$/.test(qm[1]) ? parseInt(qm[1], 10) : NUMBER_WORDS[qm[1]] || 1;
      const d = byId[entry.id];
      const variant = detectVariant(t, d);
      found.push({ id: entry.id, key: variant ? `${entry.id}::${variant.key}` : entry.id, variant, qty: Math.max(1, Math.min(qty, 20)), idx: start });
      if (found.length >= 4) break;
    }
    return found.sort((a, b) => a.idx - b.idx);
  }

  const has = (text, re) => re.test(text);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const vegMark = (d) => (d.veg ? '🟢' : '🔴');
  const priceText = (d) =>
    d.variants && d.variants.length
      ? d.variants.map((v) => `${v.label} ${f(v.price)}`).join(' / ')
      : `${f(d.price)}${d.unit ? ` (${d.unit})` : ''}`;
  const line = (d) => `${vegMark(d)} ${d.name} — ${priceText(d)}`;
  const dishChips = (d) => {
    const chips = [];
    if (d.variants && d.variants.length) {
      chips.push(`Add ${d.short} ${d.variants[0].label}`);
      if (d.variants[1]) chips.push(`Add ${d.short} ${d.variants[1].label}`);
    } else {
      chips.push(`Add ${d.short}`);
    }
    if (d.has3d) chips.push(`Show ${d.short} in 3D`);
    return chips;
  };

  function cartSummary() {
    const items = KG.cart.items();
    if (!items.length) return null;
    return items.map((l) => `• ${l.qty} × ${l.displayName || l.name} — ${f(l.lineTotal)}`).join('\n') + `\n**Total: ${f(KG.cart.total())}**`;
  }

  function showOnTable(d) {
    if (!d) return false;
    memory.lastDish = d.id;
    if (d.has3d) {
      hooks.previewDish && hooks.previewDish(d.id);
      return true;
    }
    return false;
  }

  // Category matcher for browsing sections of the full menu
  const CAT_QUERIES = [
    { re: /\b(shake|shakes|thick shake|milkshake|milk shake)\b/, cat: 'Beverages', sub: 'Shakes', title: 'Shakes' },
    { re: /\b(mojito|mojitos|mocktail|mocktails)\b/, cat: 'Beverages', sub: 'Mojito', title: 'Mojitos' },
    { re: /\b(tea|chai|coffee|drink|drinks|beverage|beverages|lassi|jaljeera)\b/, cat: 'Beverages', title: 'Beverages' },
    { re: /\b(soup|soups)\b/, cat: 'Chinese', sub: 'Soup', title: 'Soups' },
    { re: /\b(noodle|noodles|chowmein)\b/, cat: 'Chinese', sub: 'Noodles', title: 'Noodles' },
    { re: /\b(starter|starters|snack|snacks|pakoda|pakora|sandwich|papad|egg|eggs|omelette)\b/, cat: 'Starters', title: 'Starters' },
    { re: /\b(chinese|manchurian|chilli|fried rice)\b/, cat: 'Chinese', title: 'Chinese' },
    { re: /\b(soya|chaap)\b/, cat: 'Tandoor', sub: 'Soya Chaap', title: 'Soya Chaap' },
    { re: /\b(tandoor|tandoori|kebab|kabab|tikka)\b/, cat: 'Tandoor', title: 'Tandoor' },
    { re: /\b(roti|naan|parantha|paratha|kulcha|bread|breads)\b/, cat: 'Roti & Naan', title: 'Roti & Naan' },
    { re: /\b(dal|daal|rajma)\b/, cat: 'Main Course', sub: 'Dal', title: 'Dal & Rajma' },
    { re: /\b(biryani|biriyani|pulao|rice)\b/, cat: 'Main Course', sub: 'Biryani|Pulao', title: 'Biryani & Rice' },
    { re: /\b(mutton|rogan josh|laal maas)\b/, cat: 'Main Course', sub: 'Mutton', title: 'Mutton (Seasonal)' },
    { re: /\b(fish|amritsari fish)\b/, sub: 'Fish', title: 'Fish' },
    { re: /\b(salad|raita|curd)\b/, cat: 'Salad & Raita', title: 'Salad & Raita' },
    { re: /\b(ice cream|sweet|sweets|dessert|desserts|meetha|ras malai|gajar pak)\b/, cat: 'Sweets', title: 'Ice Cream & Sweets' },
    { re: /\b(main course|curry|gravy|paneer dishes|kofta|mushroom)\b/, cat: 'Main Course', title: 'Main Course' },
  ];

  // ---------------------------------------------------------------------------
  // Rule-based brain
  // ---------------------------------------------------------------------------
  function rules(raw) {
    const text = ' ' + norm(raw) + ' ';
    if (quiz) return handleQuizAnswer(raw);
    if (has(text, /\b(food quiz|quiz|trivia|play quiz)\b/)) return startQuiz();
    let dishes = findDishes(raw);
    if (!dishes.length && memory.lastDish && has(text, /\b(it|that|this|same|one more|more)\b/) && !has(text, /\btable\b/)) {
      const q = text.match(new RegExp(`\\b${NUM}\\b`));
      const qty = q ? (/^\d+$/.test(q[1]) ? parseInt(q[1], 10) : NUMBER_WORDS[q[1]]) : 1;
      const d = byId[memory.lastDish];
      const v = detectVariant(text, d);
      dishes = [{ id: memory.lastDish, key: v ? `${memory.lastDish}::${v.key}` : memory.lastDish, variant: v, qty: Math.max(1, Math.min(qty || 1, 20)) }];
    }
    const first = dishes[0] && byId[dishes[0].id];
    if (first) memory.lastDish = first.id;
    const table = hooks.seatedTable && hooks.seatedTable();

    const hinglish = has(text, /\b(kya|hai|hain|kitna|kitni|batao|bataiye|chahiye|mujhe|theek|accha|nahi|haan|ji|bhai|yaar|dikhao|lao|rate)\b/);

    // --- greetings & thanks ---
    if (!first && has(text, /^\s*(hi|hello|hey|namaste|sat sri akal|good (morning|evening|afternoon))\b/)) {
      return {
        text: hinglish
          ? `Namaste ji! 🙏 Main ${Wt.name} hoon. Poora ${menu.length}-dish menu mere paas hai — price, veg/non-veg, Half/Full ya order, kuch bhi poochho!`
          : `Namaste! 🙏 I'm ${Wt.name}. I know all ${menu.length} dishes on the Kitchen Garden menu — ask for prices, categories, Half/Full options, or order right here.`,
        chips: Wt.quickChips,
      };
    }
    if (has(text, /\b(thank|thanks|thx|shukriya|dhanyavad)\b/)) {
      return { text: pick(['My pleasure! 😊 Anything else?', 'Shukriya! Enjoy your meal.']), chips: ['View my order', 'Best sellers?'] };
    }

    // --- book a table ---
    if (has(text, /\b(book|booking|reserve|reservation)\b/)) {
      hooks.bookTable && hooks.bookTable();
      return table
        ? { text: `Lovely — Table ${table} it is! 🪑 Pick a date, time and number of guests, then tap **Order / Book via WhatsApp** to confirm.`, chips: ['Best sellers?'] }
        : { text: 'Happy to book you in! First tap any glowing table in the hall to pick your spot — then choose a date and time.', chips: ['Best sellers?'] };
    }

    // --- remove ---
    if (has(text, /\b(remove|cancel|delete|drop|dont want|nahi chahiye)\b/)) {
      if (!first) return { text: 'Sure — which item should I remove?', chips: KG.cart.items().slice(0, 4).map((l) => `Remove ${l.short}`) };
      const ok = hooks.removeFromCart && hooks.removeFromCart(dishes[0].key || first.id);
      return ok
        ? { text: `Done, ${first.name} is off your order.`, chips: ['View my order'] }
        : { text: `${first.name} isn't in your order yet 🙂`, chips: dishChips(first) };
    }

    // --- checkout / cart ---
    if (has(text, /\b(whatsapp|checkout|check out|bill|pay|place (the |my )?order|confirm)\b/)) {
      hooks.openCart && hooks.openCart();
      const s = cartSummary();
      return s
        ? { text: `Here's your order:\n${s}\n\nTap **Order / Book via WhatsApp** in the cart to send it straight to the kitchen.`, chips: [] }
        : { text: 'Your order is empty right now. Shall I suggest something?', chips: ['Best sellers?'] };
    }
    if (has(text, /\b(my order|my cart|cart|order so far|total)\b/) && !has(text, /\badd\b/)) {
      const s = cartSummary();
      if (s) hooks.openCart && hooks.openCart();
      return s
        ? { text: `Your order:\n${s}`, chips: ['Place the order', 'Book this table'] }
        : { text: 'Nothing in your order yet. Our Special Biryani and Paneer Tikka are guest favourites!', chips: ['Add Special Biryani', 'Veg options?'] };
    }

    // --- add ---
    if (first && has(text, new RegExp(`^\\s*(and\\s+|also\\s+)?${NUM}\\s|\\b(add|order|want|ill have|get me|give me|bring|take|lao|chahiye|plus|half|full)\\b`))) {
      dishes.forEach((d) => hooks.addToCart && hooks.addToCart(d.key, d.qty));
      const summary = dishes
        .map((d) => {
          const item = byId[d.id];
          return `${d.qty} × ${item.name}${d.variant ? ` (${d.variant.label})` : ''}`;
        })
        .join(' and ');
      return {
        text: `Added ${summary} ✅ — total so far ${f(KG.cart.total())}.`,
        chips: ['View my order', 'Place the order', ...(first.has3d ? [`Show ${first.short} in 3D`] : [])],
      };
    }

    // --- show in 3D ---
    if (first && has(text, /\b(show|see|preview|3d|look|view|display|dikhao)\b/)) {
      const shown = showOnTable(first);
      if (shown) {
        return { text: `Here's the ${first.name} on your plate 👀 Drag to look at it from any side.`, chips: dishChips(first) };
      }
      return {
        text: `${first.name} (${priceText(first)}) is on the menu — we don't have a 3D plate for it yet, but I can add it to your order!`,
        chips: dishChips(first),
      };
    }

    // --- best sellers / house specials (safe for all 6 cafes) ---
    if (has(text, /\b(best|bestseller|bestsellers|popular|famous|special|specials|signature|recommend|suggest|must try|whats good)\b/)) {
      const preferred = ['kg-biryani', 'paneer-tikka', 'kg-pakoda', 'kg-paneer', 'kg-kofta', 'kg-tarkari', 'kg-fish']
        .map((id) => byId[id])
        .filter(Boolean);
      const picks = preferred.length ? preferred : menu.filter((d) => d.special || d.has3d).slice(0, 6);
      const list = picks.length ? picks : menu.slice(0, 5);
      const topPick = list[0];
      if (topPick) showOnTable(topPick);
      const cafeName = (KG.config && KG.config.restaurantName) || 'House';
      return {
        text: `${cafeName} Specials:\n${list.map(line).join('\n')}${topPick && topPick.has3d ? `\n\nI've put **${topPick.name}** on your table in 3D!` : ''}`,
        chips: list.slice(0, 3).map((d) => `Add ${d.short}`),
      };
    }

    // --- boneless note ---
    if (has(text, /\b(boneless)\b/)) {
      return { text: 'Boneless option is available on Non-Veg Chinese & Curry dishes for **₹50 extra**. Just mention it in the order note!', chips: ['Chicken curries?', 'Chinese menu'] };
    }

    // --- a specific dish lookup ---
    if (first) {
      const spice = ['not spicy', 'mild', 'medium spicy', 'spicy'][first.spice] || 'mild';
      const extra = first.bonelessExtra ? ' · Boneless ₹50 extra' : first.seasonal ? ' · Seasonal' : '';
      return {
        text: `${first.emoji} **${first.name}** — ${priceText(first)}\n${vegMark(first)} ${first.veg ? 'Veg' : 'Non-veg'} · ${first.sub || first.category} · ${spice}${extra}\n${first.has3d ? '3D preview available! ' : ''}${first.desc}`,
        chips: dishChips(first),
      };
    }

    // --- veg / non-veg overview (safe for all 6 cafes) ---
    if (has(text, /\b(veg|vegetarian|non veg|nonveg|jain)\b/)) {
      const isNV = has(text, /\bnon ?veg\b/);
      const list = menu.filter((d) => (isNV ? !d.veg : d.veg));
      const sample = list.slice(0, 6);
      if (!sample.length) {
        return { text: isNV ? 'This outlet is pure veg / no non-veg items listed! 🟢' : 'Ask me about any dish on the menu!', chips: ['Best sellers?'] };
      }
      hooks.openMenu && hooks.openMenu('All');
      return {
        text: `${isNV ? 'Non-Veg 🔴' : 'Veg 🟢'} (${list.length} dishes). Top picks:\n${sample.map(line).join('\n')}\nUse the ${isNV ? '🔴' : '🟢'} filter in the menu to see all of them!`,
        chips: sample.slice(0, 3).map((d) => `Add ${d.short}`),
      };
    }

    // --- category browsing ---
    for (const cq of CAT_QUERIES) {
      if (has(text, cq.re)) {
        const subRe = cq.sub ? new RegExp(cq.sub, 'i') : null;
        const matches = menu.filter((d) => (!cq.cat || d.category === cq.cat) && (!subRe || subRe.test(d.sub || '') || subRe.test(d.name)));
        if (matches.length) {
          if (cq.cat && hooks.openMenu) hooks.openMenu(cq.cat);
          const shown = matches.slice(0, 8);
          const more = matches.length > shown.length ? `\n…and ${matches.length - shown.length} more in the menu!` : '';
          return {
            text: `**${cq.title}** (${matches.length} items):\n${shown.map(line).join('\n')}${more}`,
            chips: shown.slice(0, 3).map((d) => `Add ${d.short}`),
          };
        }
      }
    }

    // --- spice / prep time / kitchen (safe for all 6 cafes) ---
    if (has(text, /\b(spice|spicy|teekha|mirchi|how hot)\b/)) {
      const d = byId['paneer-tikka'] || menu.find((x) => x.spice >= 2) || menu[0];
      if (d) showOnTable(d);
      const spicyList = menu.filter((x) => x.spice >= 2).map((x) => x.short).slice(0, 3).join(', ');
      return {
        text: spicyList
          ? `Spice levels can be adjusted on request! Spicier picks here: **${spicyList}**.`
          : `Our dishes here are mild and freshly crafted — spice can be adjusted on request!`,
        chips: d ? dishChips(d) : ['Best sellers?'],
      };
    }
    if (has(text, /\b(prep|ready|how long|kitni der|kitne time|wait|minutes)\b/)) {
      return { text: 'Shakes/coffee take ~5 mins, Starters & Chinese ~10–15 mins, and Tandoor & Main Course ~18–22 mins.', chips: ['Best sellers?'] };
    }
    if (has(text, /\b(chef|kitchen|tandoor|wok|kadhai|cook)\b/)) {
      return { text: 'Our open kitchen is through the arch at the back. The kadhai, wok and clay tandoor are all live — tap **Visit Kitchen** to walk in!', chips: ['Best sellers?', 'Tandoor menu'] };
    }

    // --- full menu / prices ---
    if (has(text, /\b(menu|options|what do you have|dishes|items|khana|price|cost|rate|kitna)\b/)) {
      hooks.openMenu && hooks.openMenu('All');
      return {
        text: `I've opened the full **${menu.length}-dish menu** 📖 Use the search bar, 🟢/🔴 filter, and category tabs to browse. Boneless ₹50 extra on non-veg items.`,
        chips: ['Best sellers?', 'Starters', 'Chinese', 'Tandoor'],
      };
    }

    // --- contact / location ---
    if (has(text, /\b(where|location|address|directions)\b/)) {
      return { text: `We're at ${KG.config.address}. 📍`, chips: ['Book this table'] };
    }
    if (has(text, /\b(phone|call|number|contact|email|instagram|insta|timing|timings|open|close|hours)\b/)) {
      return { text: `📞 ${KG.config.phone}\n✉️ ${KG.config.email}\n📸 @${KG.config.instagram}\nMessage us on WhatsApp for timings and bookings.`, chips: ['Book this table'] };
    }

    return {
      text: `I didn't catch that 🙈 Ask me for any of our ${menu.length} dishes by name (e.g. "Butter Chicken half", "Dal Makhni price", "Oreo Shake"), or browse categories like Starters, Chinese, Tandoor & Beverages!`,
      chips: Wt.quickChips,
    };
  }

  // ---------------------------------------------------------------------------
  // Optional LLM brain
  // ---------------------------------------------------------------------------
  function systemPrompt() {
    const menuText = menu.map((d) => `- ${d.id} | ${d.name} | ${priceText(d)} | ${d.category} | ${d.veg ? 'veg' : 'non-veg'}${d.has3d ? ' | 3D' : ''}`).join('\n');
    const table = hooks.seatedTable && hooks.seatedTable();
    return `You are ${Wt.name}, a warm, concise waiter at ${KG.config.restaurantName} (${KG.config.tagline}, ${KG.config.address}).
Only recommend items from this official menu (INR):
${menuText}
Boneless is ₹50 extra on non-veg Chinese & curry dishes.
Guest is ${table ? 'seated at table ' + table : 'not seated yet'}. Current order: ${cartSummary() || 'empty'}.
Trigger app actions with hidden tags: [ADD:<id or id::half or id::full>:<qty>] [REMOVE:<id>] [SHOW:<id>] (only for 3D items) [CART] [BOOK].
Keep replies under 70 words.`;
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
    reply = reply.replace(/\[ADD:([\w:-]+):?(\d*)\]/g, (_, key, q) => { if (KG.resolveItem(key)) hooks.addToCart(key, parseInt(q || '1', 10)); return ''; });
    reply = reply.replace(/\[REMOVE:([\w:-]+)\]/g, (_, key) => { hooks.removeFromCart(key); return ''; });
    reply = reply.replace(/\[SHOW:([\w-]+)\]/g, (_, id) => { if (byId[id] && byId[id].has3d) hooks.previewDish(id); return ''; });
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
    await new Promise((r) => setTimeout(r, 350 + Math.random() * 400));
    return rules(text);
  };

  Wt.greeting = () => {
    const cafe = KG.getActiveCafe && KG.getActiveCafe();
    return {
      text: (cafe && cafe.waiterGreeting) || `Namaste! 🙏 I'm ${Wt.name}, your waiter. Ask me about our ${(KG.menu || []).length} dishes or tap a glowing table to preview 3D dishes.`,
      chips: Wt.quickChips,
    };
  };
})();
