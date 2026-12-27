/* =============================================================================
 * cart.js — Order state + WhatsApp hand-off
 * -----------------------------------------------------------------------------
 * KG.cart.add(id, qty) / setQty / remove / clear / qty(id)
 * KG.cart.items()      lines with { ...dish, qty, lineTotal }
 * KG.cart.total() / count()
 * KG.cart.onChange(fn)
 * KG.cart.whatsappUrl({ table, booking })  pre-filled wa.me link
 * The cart is kept in localStorage so a reload doesn't lose the order.
 * ========================================================================== */
(function () {
  const C = (KG.cart = {});
  const KEY = 'kg-cart-v2';
  const listeners = [];
  let lines = load(); // { dishId: qty }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      return Object.fromEntries(Object.entries(saved).filter(([key, q]) => KG.resolveItem(key) && q > 0));
    } catch (e) {
      return {};
    }
  }

  function changed() {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* private mode */ }
    listeners.forEach((fn) => fn());
  }

  C.onChange = (fn) => listeners.push(fn);
  C.qty = (key) => {
    const r = KG.resolveItem(key);
    return r ? lines[r.key] || 0 : lines[key] || 0;
  };

  C.add = function (key, n = 1) {
    const r = KG.resolveItem(key);
    if (!r) return;
    lines[r.key] = Math.min(20, (lines[r.key] || 0) + n);
    changed();
  };

  C.setQty = function (key, q) {
    const r = KG.resolveItem(key);
    const k = r ? r.key : key;
    if (q <= 0) delete lines[k];
    else lines[k] = Math.min(20, q);
    changed();
  };

  C.remove = function (key) {
    const r = KG.resolveItem(key);
    const k = r ? r.key : key;
    const had = !!lines[k];
    delete lines[k];
    // Also remove any variant keys when called with a bare dish id
    if (!String(key).includes('::')) {
      Object.keys(lines).forEach((lk) => {
        if (lk.startsWith(key + '::')) { delete lines[lk]; }
      });
    }
    changed();
    return had;
  };

  C.clear = function () {
    lines = {};
    changed();
  };

  C.items = () =>
    Object.entries(lines)
      .map(([key, qty]) => {
        const r = KG.resolveItem(key);
        if (!r || qty <= 0) return null;
        return {
          ...r.dish,
          key: r.key,
          variant: r.variant,
          displayName: r.variant ? `${r.dish.name} (${r.variant.label})` : r.dish.name,
          price: r.price,
          qty,
          lineTotal: r.price * qty,
        };
      })
      .filter(Boolean);
  C.count = () => Object.values(lines).reduce((a, b) => a + b, 0);
  C.total = () => C.items().reduce((a, l) => a + l.lineTotal, 0);

  /**
   * table:   { id, label } or null
   * booking: { name, date, time, guests, note } (all optional)
   */
  C.whatsappText = function ({ table, booking = {} } = {}) {
    const f = KG.formatINR;
    const items = C.items();
    const isBooking = !!(booking.date || booking.time);
    const want = isBooking && items.length ? 'book a table and pre-order' : isBooking ? 'book a table' : 'place an order';
    const out = [`Hi ${KG.config.restaurantName}! 🌿`, `I'd like to ${want} (sent from your 3D tour).`, ''];

    if (table) out.push(`🪑 Table ${table.id}${table.label ? ` (${table.label})` : ''}`);
    if (isBooking) {
      const when = [prettyDate(booking.date), prettyTime(booking.time)].filter(Boolean).join(' at ');
      out.push(`📅 ${when || 'Date/time to confirm'} · ${booking.guests || 2} guest${(booking.guests || 2) > 1 ? 's' : ''}`);
    }
    if (booking.name) out.push(`🙋 Name: ${booking.name}`);

    if (items.length) {
      out.push('', '🍽️ Order:');
      items.forEach((l) => out.push(`• ${l.qty} × ${l.displayName || l.name}${!l.variant && l.unit ? ` (${l.unit})` : ''} — ${f(l.lineTotal)}`));
      out.push('', `💰 Total: ${f(C.total())}`);
    }
    if (booking.note) out.push('', `📝 ${booking.note}`);
    out.push('', 'Please confirm. Thank you!');
    return out.join('\n');
  };

  C.whatsappUrl = (opts) => `https://wa.me/${KG.config.whatsappNumber}?text=${encodeURIComponent(C.whatsappText(opts))}`;

  function prettyDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function prettyTime(hm) {
    if (!hm) return '';
    const [h, m] = hm.split(':').map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
})();

/* =============================================================================
 * Local visit / conversion stats + 3-step explorer challenge
 * ========================================================================== */
(function () {
  const E = (KG.engage = {});
  const KEY = 'kg-engage-v1';
  const STEPS = ['kitchen', 'guest', 'dish'];
  const blank = () => ({
    visits: 0,
    dishViews: 0,
    zomatoClicks: 0,
    swiggyClicks: 0,
    dineoutClicks: 0,
    whatsappClicks: 0,
    mapsClicks: 0,
    coins: 0,
    kitchen: false,
    guest: false,
    dish: false,
    rewardSeen: false,
    foundCoins: [],
    visitedCafes: [],
    byCafe: {},
    wheelSpun: false,
    wheelPrize: '',
  });

  function ensureCafeStats(cafeId) {
    state.byCafe = state.byCafe || {};
    if (!state.byCafe[cafeId]) {
      state.byCafe[cafeId] = { visits: 0, dishViews: 0, zomatoClicks: 0, swiggyClicks: 0, dineoutClicks: 0, whatsappClicks: 0, mapsClicks: 0 };
    }
    return state.byCafe[cafeId];
  }

  function load() {
    try {
      return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch (e) {
      return blank();
    }
  }

  let state = load();
  const listeners = [];

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
    listeners.forEach((fn) => fn(E.snapshot()));
  }

  E.onChange = (fn) => listeners.push(fn);
  E.snapshot = () => ({ ...state, done: STEPS.filter((s) => state[s]).length, total: STEPS.length });
  E.steps = () => STEPS.slice();

  E.track = function (key) {
    if (!(key in blank()) || typeof state[key] !== 'number') return E.snapshot();
    state[key] += 1;
    const cid = KG.activeCafeId || 'kitchen-garden';
    const cs = ensureCafeStats(cid);
    if (key in cs) cs[key] += 1;
    save();
    return E.snapshot();
  };

  /** Enter a cafe: tracks per-cafe visit & awards +15 bonus coins first time! */
  E.visitCafe = function (cafeId) {
    state.visitedCafes = state.visitedCafes || [];
    const fresh = !state.visitedCafes.includes(cafeId);
    let bonus = 0;
    if (fresh) {
      state.visitedCafes.push(cafeId);
      bonus = (KG.hub && KG.hub.visitBonusCoins) || 15;
      state.coins += bonus;
    }
    save();
    return { fresh, bonus, snapshot: E.snapshot() };
  };

  E.hasVisitedCafe = (cafeId) => (state.visitedCafes || []).includes(cafeId);

  /** Mark a challenge step once. Returns { fresh, justFinished, coins }. */
  E.complete = function (step) {
    if (!STEPS.includes(step) || state[step]) return { fresh: false, justFinished: false, snapshot: E.snapshot() };
    state[step] = true;
    state.coins += (KG.config.reward && KG.config.reward.coinsPerStep) || 25;
    const justFinished = STEPS.every((s) => state[s]);
    save();
    return { fresh: true, justFinished, snapshot: E.snapshot() };
  };

  E.markRewardSeen = function () {
    state.rewardSeen = true;
    save();
  };

  /** Add bonus Foodie Coins (used by Tandoor Tap & Arjun's Food Quiz). */
  E.addCoins = function (amount) {
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (!n) return E.snapshot();
    state.coins += n;
    save();
    return E.snapshot();
  };

  E.foundCoins = () => (state.foundCoins || []).slice();

  /** Hide-and-seek coin. Awards +20 once. */
  E.findCoin = function (id) {
    state.foundCoins = state.foundCoins || [];
    if (state.foundCoins.includes(id)) return { fresh: false, snapshot: E.snapshot() };
    state.foundCoins.push(id);
    state.coins += 20;
    save();
    return { fresh: true, coins: 20, snapshot: E.snapshot() };
  };

  E.canSpin = () => STEPS.every((s) => state[s]) && !state.wheelSpun;

  const WHEEL = [
    { label: '+30 Foodie Coins', coins: 30 },
    { label: 'Free Masala Papad', code: 'KG-PAPAD' },
    { label: '10% Off', code: 'KG3D-10OFF' },
    { label: 'Free Cold Coffee', code: 'KG-COFFEE' },
  ];

  /** One spin after the explorer challenge. */
  E.spinWheel = function () {
    if (!E.canSpin()) return null;
    const prize = WHEEL[Math.floor(Math.random() * WHEEL.length)];
    state.wheelSpun = true;
    state.wheelPrize = prize.label;
    if (prize.coins) state.coins += prize.coins;
    if (prize.code) {
      state.rewardCode = prize.code;
      state.rewardTitle = prize.label;
    }
    save();
    return prize;
  };

  E.partnerUrl = function (kind) {
    const map = {
      zomato: KG.config.zomatoUrl,
      swiggy: KG.config.swiggyUrl,
      dineout: KG.config.dineoutUrl,
      maps: KG.config.mapsUrl,
    };
    return map[kind] || '';
  };
})();
