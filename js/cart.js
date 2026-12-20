/* =============================================================================
 * cart.js — Order state, bill calculation & WhatsApp hand-off
 * -----------------------------------------------------------------------------
 * Pure state module (no DOM). The UI subscribes via KG.cart.onChange(fn).
 * The cart is persisted in localStorage so a refresh doesn't lose the order.
 * ========================================================================== */
(function () {
  const C = (KG.cart = {});
  const STORAGE_KEY = 'kg-cart-v1';
  const listeners = [];
  let lines = load(); // { [dishId]: qty }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      // drop anything that is no longer on the menu
      return Object.fromEntries(Object.entries(raw).filter(([id, q]) => KG.menuById[id] && q > 0));
    } catch (e) {
      return {};
    }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)); } catch (e) { /* private mode */ }
  }

  function emit(change) {
    save();
    listeners.forEach((fn) => fn(change));
  }

  C.onChange = (fn) => listeners.push(fn);

  C.add = function (id, qty = 1) {
    if (!KG.menuById[id] || qty <= 0) return;
    lines[id] = (lines[id] || 0) + qty;
    emit({ type: 'add', id, qty });
  };

  C.setQty = function (id, qty) {
    if (!KG.menuById[id]) return;
    if (qty <= 0) delete lines[id];
    else lines[id] = Math.min(qty, 99);
    emit({ type: 'set', id, qty });
  };

  C.remove = function (id) {
    if (!lines[id]) return false;
    delete lines[id];
    emit({ type: 'remove', id });
    return true;
  };

  C.clear = function () {
    lines = {};
    emit({ type: 'clear' });
  };

  C.qty = (id) => lines[id] || 0;

  /** Cart lines enriched with menu data, in menu order. */
  C.items = () =>
    KG.menu.filter((d) => lines[d.id]).map((d) => ({ ...d, qty: lines[d.id], lineTotal: d.price * lines[d.id] }));

  C.count = () => Object.values(lines).reduce((a, b) => a + b, 0);

  // Reward discount unlocked through gameplay: { code, rate, label } or null
  let discount = null;
  C.setDiscount = function (d) {
    discount = d && d.rate > 0 ? d : null;
    listeners.forEach((fn) => fn({ type: 'discount' }));
  };
  C.getDiscount = () => discount;

  C.totals = function () {
    const subtotal = C.items().reduce((s, l) => s + l.lineTotal, 0);
    const off = discount ? Math.round(subtotal * discount.rate) : 0;
    const gst = Math.round((subtotal - off) * KG.config.gstRate * 100) / 100;
    return { subtotal, discount: off, gst, total: Math.round(subtotal - off + gst) };
  };

  /** Unique-enough order reference, e.g. KG-20261219-2231-7K2 */
  C.newOrderId = function () {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `KG-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}-${rand}`;
  };

  /** Plain-text order ticket formatted for WhatsApp (supports *bold*). */
  C.buildWhatsAppMessage = function ({ name, phone, table, orderType, notes, orderId }) {
    const f = KG.formatINR;
    const { subtotal, discount: off, gst, total } = C.totals();
    const out = [];
    out.push(`*New Order — ${KG.config.restaurantName}*`);
    out.push(`Order ID: ${orderId}`);
    out.push(`Type: ${orderType}${table ? ` · Table ${table}` : ''}`);
    if (name) out.push(`Name: ${name}`);
    if (phone) out.push(`Phone: ${phone}`);
    out.push('------------------------------');
    C.items().forEach((l) => out.push(`${l.qty} x ${l.name}  —  ${f(l.lineTotal)}`));
    out.push('------------------------------');
    out.push(`Subtotal: ${f(subtotal)}`);
    if (off) out.push(`Reward ${discount.code} (-${Math.round(discount.rate * 100)}%): -${f(off)}`);
    out.push(`GST (${Math.round(KG.config.gstRate * 100)}%): ${KG.config.currency}${gst.toFixed(2)}`);
    out.push(`*Total: ${f(total)}*`);
    if (notes) out.push('', `Notes: ${notes}`);
    out.push('', 'Sent from the 3D Digital Menu');
    return out.join('\n');
  };

  C.whatsAppLink = function (details) {
    const num = String(KG.config.whatsappNumber).replace(/\D/g, '');
    return `https://wa.me/${num}?text=${encodeURIComponent(C.buildWhatsAppMessage(details))}`;
  };
})();
