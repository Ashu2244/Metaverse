/* =============================================================================
 * main.js — UI controller: glues the 3D scene, menu, cart, chat & audio
 * ========================================================================== */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const f = KG.formatINR;
  const isMobile = () => innerWidth <= 760;
  const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const state = {
    seatedTable: null,
    lastTable: null,
    seating: false,
    pendingDish: null,
    activeDish: null,
    category: 'All',
    menuOpen: false,
    cartOpen: false,
    chatOpen: false,
  };

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  function start() {
    $('#loader-status').textContent = 'Lighting the candles…';
    // Let the loader paint before the (synchronous) scene build.
    requestAnimationFrame(() =>
      setTimeout(() => {
        KG.scene.init($('#stage'), {
          onHoverTable,
          onSeatStart,
          onSeated,
          onStood,
          onMenuTent: () => openMenu(),
          onOccupied: (id) => toast(`Table ${id} is occupied — pick a glowing table ✨`),
          onFrame,
        });
        KG.people.init({
          onWaiterClick: () => {
            openChat();
            KG.people.waiter.wave();
            KG.people.waiter.say('Yes? How can I help you? 😊', 3);
            KG.game.track('hello');
          },
        });
        KG.game.init({ toast, onReward: (d) => KG.cart.setDiscount(d) });
        $('#progress-bar').style.width = '100%';
        $('#loader-status').textContent = 'Your table is ready.';
        const btn = $('#enter-btn');
        btn.disabled = false;
        btn.focus();
      }, 30)
    );

    renderMenu(true);
    renderCart();
    bindUI();
    bindJoystick();
    KG.cart.onChange(onCartChange);

    KG.waiter.init({
      addToCart: (id, q) => KG.cart.add(id, q),
      removeFromCart: (id) => KG.cart.remove(id),
      previewDish: (id) => previewDish(id, { fromChat: true }),
      openCart: () => openCart(),
      openMenu: () => openMenu(),
    });
  }

  function enter() {
    $('#loader').classList.add('gone');
    if ($('#sound-on-enter').checked) setSound(true);
    setTimeout(() => {
      const g = KG.waiter.greeting();
      addBotMessage(g.text, g.chips);
      KG.people.waiter.wave();
      KG.people.waiter.say('Namaste! 🙏 Pick any glowing table — I\'ll come to you.', 5);
    }, 900);
    setTimeout(() => $('#hint').classList.add('fade'), 9000);
  }

  // ---------------------------------------------------------------------------
  // Scene callbacks
  // ---------------------------------------------------------------------------
  function onHoverTable(info) {
    const tip = $('#table-tip');
    if (!info) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.innerHTML = info.occupied
      ? `<b>Table ${info.id}</b> · occupied`
      : `<b>Table ${info.id}</b> · ${info.seats} seats — click to sit`;
    tip.style.left = info.x + 'px';
    tip.style.top = info.y + 'px';
  }

  function onSeatStart(id) {
    state.seating = true;
    state.seatedTable = id;
    state.lastTable = id;
    $('#hint').classList.add('fade');
    $('#table-tip').hidden = true;
    $('#mode-btn').disabled = true;
    $('#status-line').textContent = `Taking a seat at Table ${id}…`;
    $('#seat-bar').hidden = true;
  }

  function onSeated(id) {
    state.seating = false;
    $('#seat-label').textContent = `🍽️ Table ${id}`;
    $('#seat-bar').hidden = false;
    $('#status-line').textContent = `Seated at Table ${id}`;
    $('#cart-sub').textContent = `Dine-in · Table ${id}`;
    KG.game.track('sit');
    KG.people.waiter.goToTable(id, () => {
      KG.people.waiter.wave();
      KG.people.waiter.say(`Welcome to Table ${id}! Tap the menu card — or just ask me 😊`, 5);
    });
    if (state.pendingDish) {
      const d = state.pendingDish;
      state.pendingDish = null;
      showDishOnTable(d);
    } else {
      toast('Tap the menu card on your table to order 📖');
    }
  }

  function onStood() {
    state.seatedTable = null;
    $('#mode-btn').disabled = false;
    $('#status-line').textContent = 'Choose a glowing table';
    $('#seat-bar').hidden = true;
    $('#dish-card').hidden = true;
    KG.people.waiter.goHome();
  }

  // Keep the "Open Menu" CTA glued to the 3D menu card on the table.
  function onFrame() {
    const cta = $('#open-menu-cta');
    const pos = state.seatedTable && !state.seating && !state.menuOpen && !state.cartOpen ? KG.scene.menuAnchorScreenPos() : null;
    if (!pos) { cta.hidden = true; return; }
    cta.hidden = false;
    cta.style.left = pos.x + 'px';
    cta.style.top = pos.y + 'px';
  }

  // ---------------------------------------------------------------------------
  // Menu panel
  // ---------------------------------------------------------------------------
  function renderMenu(animate = false) {
    const cats = ['All', ...new Set(KG.menu.map((d) => d.category))];
    $('#menu-cats').innerHTML = cats
      .map((c) => `<button class="chip ${c === state.category ? 'active' : ''}" data-cat="${c}">${c}</button>`)
      .join('');

    const list = KG.menu.filter((d) => state.category === 'All' || d.category === state.category);
    $('#menu-list').innerHTML = list
      .map(
        (d, i) => `
      <article class="dish ${animate ? 'anim' : ''} ${state.activeDish === d.id ? 'active' : ''}" data-dish="${d.id}" style="animation-delay:${i * 50}ms">
        <div class="dish-thumb">${d.emoji}</div>
        <div>
          <h4><span class="veg" title="Vegetarian"></span>${d.name}</h4>
          <p>${d.desc}</p>
          <div class="dish-row">
            <span><span class="price">${f(d.price)}</span>${d.tags[0] ? `<span class="tag">${d.tags[0]}</span>` : ''}</span>
            ${qtyControl(d.id)}
          </div>
        </div>
      </article>`
      )
      .join('');
  }

  /** "Add" button, or a −/qty/+ stepper if already in the cart. */
  function qtyControl(id) {
    const q = KG.cart.qty(id);
    return q
      ? `<div class="stepper" data-stop><button data-dec="${id}" aria-label="Decrease">−</button><span>${q}</span><button data-inc="${id}" aria-label="Increase">+</button></div>`
      : `<button class="add-btn" data-add="${id}" data-stop>Add +</button>`;
  }

  function openMenu() {
    closeCart();
    if (isMobile()) closeChat();
    state.menuOpen = true;
    $('#menu-panel').classList.add('open');
    $('#menu-panel').setAttribute('aria-hidden', 'false');
    $('#menu-btn').classList.add('on');
    syncPanelClass();
  }

  function closeMenu() {
    state.menuOpen = false;
    $('#menu-panel').classList.remove('open');
    $('#menu-panel').setAttribute('aria-hidden', 'true');
    $('#menu-btn').classList.remove('on');
    syncPanelClass();
  }

  /** Lets CSS move floating UI out of the way of an open side panel. */
  function syncPanelClass() {
    document.body.classList.toggle('panel-open', state.menuOpen || state.cartOpen);
  }

  // ---------------------------------------------------------------------------
  // Dish preview (3D) + info card
  // ---------------------------------------------------------------------------
  function previewDish(id, { fromChat = false } = {}) {
    state.activeDish = id;
    document.querySelectorAll('#menu-list .dish').forEach((el) => el.classList.toggle('active', el.dataset.dish === id));
    if (isMobile()) closeMenu();
    if (isMobile() && fromChat) closeChat();

    if (state.seatedTable && !state.seating) {
      showDishOnTable(id);
    } else {
      // Not seated yet: sit at the last/nearest table first, then serve the dish.
      state.pendingDish = id;
      if (!state.seating) {
        const t = state.lastTable || KG.scene.nearestTableId();
        toast(`Seating you at Table ${t} to preview the dish…`);
        KG.scene.sitAt(t);
      }
    }
  }

  function showDishOnTable(id) {
    KG.scene.showDish(id);
    renderDishCard(id);
    KG.game.track('preview', id);
    KG.people.waiter.serve();
  }

  function renderDishCard(id) {
    const d = KG.menuById[id];
    if (!d) return;
    $('#dish-emoji').textContent = d.emoji;
    $('#dish-name').textContent = d.name;
    const spice = d.spice ? '🌶️'.repeat(d.spice) : 'Not spicy';
    $('#dish-meta').innerHTML = `<span>🟢 Veg</span><span>${spice}</span><span>🔥 ${d.kcal} kcal</span><span>⏱ ${d.prepMins} min</span>`;
    $('#dish-desc').textContent = d.desc;
    $('#dish-ingredients').innerHTML = d.ingredients.map((x) => `<span>${escapeHTML(x)}</span>`).join('');
    $('#dish-price').textContent = f(d.price);
    $('#dish-qty').innerHTML = qtyControl(d.id).replace('Add +', 'Add to order');
    $('#dish-card').hidden = false;
  }

  // ---------------------------------------------------------------------------
  // Cart drawer
  // ---------------------------------------------------------------------------
  function renderCart() {
    const items = KG.cart.items();
    const { subtotal, gst, total } = KG.cart.totals();
    $('#cart-list').innerHTML = items
      .map(
        (l) => `
      <div class="cart-line">
        <div class="dish-thumb">${l.emoji}</div>
        <div><h5>${l.name}</h5><small>${f(l.price)} each</small></div>
        <div class="right">
          <strong class="price">${f(l.lineTotal)}</strong>
          <div class="stepper"><button data-dec="${l.id}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-inc="${l.id}" aria-label="Increase">+</button></div>
        </div>
      </div>`
      )
      .join('');
    $('#cart-empty').hidden = items.length > 0;
    $('#cart-list').hidden = items.length === 0;
    $('#checkout').hidden = items.length === 0;
    $('#t-sub').textContent = f(subtotal);
    const disc = KG.cart.getDiscount();
    const { discount } = KG.cart.totals();
    $('#t-disc-row').hidden = !discount;
    if (disc) $('#t-disc-label').textContent = `🎟️ ${disc.code} (−${Math.round(disc.rate * 100)}%)`;
    $('#t-disc').textContent = '−' + f(discount);
    $('#t-gst').textContent = KG.config.currency + gst.toFixed(2);
    $('#t-total').textContent = f(total);

    const badge = $('#cart-badge');
    const count = KG.cart.count();
    badge.hidden = count === 0;
    badge.textContent = count;
  }

  function onCartChange(change) {
    renderCart();
    renderMenu();
    if (state.activeDish && !$('#dish-card').hidden) renderDishCard(state.activeDish);
    if (change.type === 'add') {
      const d = KG.menuById[change.id];
      toast(`Added ${change.qty} × ${d.name} ✅`);
      const badge = $('#cart-badge');
      badge.classList.remove('bump');
      void badge.offsetWidth;
      badge.classList.add('bump');
    }
  }

  function openCart() {
    closeMenu();
    if (isMobile()) closeChat();
    state.cartOpen = true;
    $('#cart-drawer').classList.add('open');
    $('#cart-drawer').setAttribute('aria-hidden', 'false');
    $('#scrim').hidden = false;
    syncPanelClass();
  }

  function closeCart() {
    state.cartOpen = false;
    $('#cart-drawer').classList.remove('open');
    $('#cart-drawer').setAttribute('aria-hidden', 'true');
    $('#scrim').hidden = true;
    syncPanelClass();
  }

  function placeOrder(e) {
    e.preventDefault();
    if (!KG.cart.count()) return toast('Your order is empty');
    const orderType = document.querySelector('input[name="otype"]:checked').value;
    const notes = $('#c-notes').value.trim();
    if (orderType === 'Delivery' && notes.length < 8) {
      $('#c-notes').focus();
      return toast('Please add your delivery address in the notes 🛵');
    }
    const orderId = KG.cart.newOrderId();
    const link = KG.cart.whatsAppLink({
      name: $('#c-name').value.trim(),
      phone: $('#c-phone').value.trim(),
      table: orderType === 'Dine-in' ? state.seatedTable || state.lastTable : null,
      orderType,
      notes,
      orderId,
    });
    window.open(link, '_blank', 'noopener');
    toast('Opening WhatsApp… 📲');
    KG.game.track('order');
    KG.people.waiter.say('Order sent to the kitchen! 👨‍🍳', 4);
    addBotMessage(`Your order **${orderId}** is ready to send on WhatsApp. Once you hit send, the kitchen starts cooking! 👨‍🍳`, ['Recommend a dessert']);
  }

  // ---------------------------------------------------------------------------
  // Chat (AI waiter)
  // ---------------------------------------------------------------------------
  function openChat() {
    if (isMobile()) { closeMenu(); closeCart(); }
    state.chatOpen = true;
    $('#chat').classList.add('opened');
    $('#chat-panel').hidden = false;
    $('.fab-dot').hidden = true;
    const log = $('#chat-log');
    log.scrollTop = log.scrollHeight;
    if (!isMobile()) $('#chat-input').focus();
  }

  function closeChat() {
    state.chatOpen = false;
    $('#chat').classList.remove('opened');
    $('#chat-panel').hidden = true;
  }

  /** Very small, safe markdown: **bold** only. */
  const fmt = (s) => escapeHTML(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

  function addMessage(text, who) {
    const el = document.createElement('div');
    el.className = 'msg ' + who;
    el.innerHTML = fmt(text);
    $('#chat-log').appendChild(el);
    $('#chat-log').scrollTop = $('#chat-log').scrollHeight;
    return el;
  }

  function addBotMessage(text, chips = []) {
    addMessage(text, 'bot');
    $('#chat-chips').innerHTML = chips.map((c) => `<button class="chip" data-say="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join('');
    if (!state.chatOpen) $('.fab-dot').hidden = false;
  }

  async function send(text) {
    text = text.trim();
    if (!text) return;
    addMessage(text, 'user');
    $('#chat-chips').innerHTML = '';
    const typing = addMessage('', 'bot');
    typing.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    KG.game.track('hello');
    const reply = await KG.waiter.ask(text);
    typing.remove();
    addBotMessage(reply.text, reply.chips);
    KG.people.waiter.say(reply.text);
  }

  // ---------------------------------------------------------------------------
  // Sound & camera mode
  // ---------------------------------------------------------------------------
  function setSound(on) {
    on ? KG.audio.start() : KG.audio.stop();
    const b = $('#sound-btn');
    b.classList.toggle('on', on);
    b.querySelector('.ico').textContent = on ? '🎷' : '🔇';
  }

  function toggleMode() {
    const next = KG.scene.getMode() === 'orbit' ? 'walk' : 'orbit';
    const m = KG.scene.setMode(next);
    const b = $('#mode-btn');
    b.querySelector('.ico').textContent = m === 'walk' ? '🚶' : '🧭';
    b.querySelector('.lbl').textContent = m === 'walk' ? 'Walk' : 'Orbit';
    b.classList.toggle('on', m === 'walk');
    const touch = matchMedia('(pointer:coarse)').matches;
    $('#joystick').hidden = !(m === 'walk' && touch);
    const hint = $('#hint');
    hint.innerHTML =
      m === 'walk'
        ? touch
          ? '🚶 Joystick to walk · drag to look · tap a glowing table to sit'
          : '🚶 <b>WASD</b> / arrows to walk · drag to look · <b>Shift</b> to hurry'
        : '✨ Tap a <b>glowing table</b> to take a seat · drag to look around';
    hint.classList.remove('fade');
    clearTimeout(toggleMode.t);
    toggleMode.t = setTimeout(() => hint.classList.add('fade'), 6000);
  }

  // ---------------------------------------------------------------------------
  // Event wiring
  // ---------------------------------------------------------------------------
  function bindUI() {
    $('#enter-btn').addEventListener('click', enter);
    $('#mode-btn').addEventListener('click', toggleMode);
    $('#sound-btn').addEventListener('click', () => setSound(!KG.audio.isPlaying()));
    $('#menu-btn').addEventListener('click', () => (state.menuOpen ? closeMenu() : openMenu()));
    $('#cart-btn').addEventListener('click', () => (state.cartOpen ? closeCart() : openCart()));
    $('#open-menu-cta').addEventListener('click', openMenu);
    $('#seat-menu').addEventListener('click', openMenu);
    $('#seat-stand').addEventListener('click', () => {
      closeMenu();
      $('#dish-card').hidden = true;
      $('#open-menu-cta').hidden = true;
      $('#seat-bar').hidden = true;
      KG.scene.standUp();
    });
    $('#scrim').addEventListener('click', closeCart);
    $('#empty-menu-btn').addEventListener('click', openMenu);
    $('#checkout').addEventListener('submit', placeOrder);
    $('#clear-cart').addEventListener('click', () => {
      if (confirm('Clear your whole order?')) KG.cart.clear();
    });
    $('#chat-fab').addEventListener('click', openChat);
    $('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#chat-input');
      send(input.value);
      input.value = '';
    });

    // Close buttons
    document.querySelectorAll('[data-close]').forEach((b) =>
      b.addEventListener('click', () => {
        const what = b.dataset.close;
        if (what === 'menu') closeMenu();
        if (what === 'cart') closeCart();
        if (what === 'chat') closeChat();
        if (what === 'dish') $('#dish-card').hidden = true;
      })
    );

    // Delegated clicks: categories, dishes, add / steppers, chat chips
    document.addEventListener('click', (e) => {
      const t = e.target;
      const cat = t.closest('[data-cat]');
      if (cat) { state.category = cat.dataset.cat; renderMenu(true); return; }

      const add = t.closest('[data-add]');
      if (add) { KG.cart.add(add.dataset.add, 1); return; }
      const inc = t.closest('[data-inc]');
      if (inc) { KG.cart.setQty(inc.dataset.inc, KG.cart.qty(inc.dataset.inc) + 1); return; }
      const dec = t.closest('[data-dec]');
      if (dec) { KG.cart.setQty(dec.dataset.dec, KG.cart.qty(dec.dataset.dec) - 1); return; }
      if (t.closest('[data-stop]')) return;

      const dish = t.closest('[data-dish]');
      if (dish) { previewDish(dish.dataset.dish); return; }

      const say = t.closest('[data-say]');
      if (say) send(say.dataset.say);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (state.cartOpen) closeCart();
      else if (KG.game.isQuestsOpen()) KG.game.closeQuests();
      else if (state.menuOpen) closeMenu();
      else if (state.chatOpen) closeChat();
      else if (state.seatedTable) $('#seat-stand').click();
    });
  }

  /** On-screen joystick for walk mode on touch devices. */
  function bindJoystick() {
    const pad = $('#joystick');
    const knob = $('#joy-knob');
    let active = null;
    const R = 40;
    const move = (e) => {
      const r = pad.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      KG.scene.setJoystick(dx / R, dy / R);
    };
    pad.addEventListener('pointerdown', (e) => { active = e.pointerId; pad.setPointerCapture(e.pointerId); move(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === active) move(e); });
    const end = () => { active = null; knob.style.transform = ''; KG.scene.setJoystick(0, 0); };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  KG.main = { start };
})();
