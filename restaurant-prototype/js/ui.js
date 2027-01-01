/* =============================================================================
 * ui.js — In-restaurant overlays
 * -----------------------------------------------------------------------------
 *   • hover tooltip for tables
 *   • seated bar ("Open Menu" / "Stand up")
 *   • glass menu panel — picking a dish puts it on your plate in 3D
 *   • "Ask Waiter" chat with quick-reply chips
 *   • cart / order-summary drawer with booking details + WhatsApp hand-off
 *
 * KG.ui.init()                 bind everything (once)
 * KG.ui.seated(id) / stood()   called by main.js from scene callbacks
 * KG.ui.hoverTable(info)       tooltip for the table under the mouse
 * KG.ui.closeTop()             close the top-most panel (Escape); false if none
 * ========================================================================== */
(function () {
  const U = (KG.ui = {});
  const $ = (sel) => document.querySelector(sel);
  const f = KG.formatINR;
  const mobile = () => innerWidth <= 720;

  const state = {
    seated: null,        // table id the guest is sitting at
    lastTable: null,     // remembered for the order even after standing up
    onPlate: null,       // dish id shown on the plate
    pendingDish: null,   // dish to show once the sit-down glide finishes
    chatStarted: false,
    busy: false,
    menuCategory: '3D Specials',
    menuDiet: 'all',     // 'all' | 'veg' | 'nonveg'
    menuSearch: '',
  };

  const tableLabel = (id) => {
    const t = KG.scene.getTables().find((tb) => tb.id === id);
    if (!t) return '';
    const cafe = KG.getActiveCafe && KG.getActiveCafe();
    if (cafe && cafe.layout && cafe.layout.boothLabel) return cafe.layout.boothLabel;
    return t.style === 'velvet' ? 'Espresso leather booth' : 'Leather booth';
  };

  U.init = function () {
    renderMenu();
    renderCart();
    KG.cart.onChange(() => { renderCart(); renderMenuQty(); });

    $('#open-menu').addEventListener('click', () => U.openMenu());
    $('#stand-up').addEventListener('click', () => KG.scene.standUp());
    $('#menu-close').addEventListener('click', closeMenu);
    $('#cart-btn').addEventListener('click', () => (isOpen('#cart-drawer') ? closeCart() : U.openCart()));
    $('#cart-close').addEventListener('click', closeCart);
    $('#chat-fab').addEventListener('click', () => (isOpen('#chat-panel') ? closeChat() : U.openChat()));
    $('#chat-close').addEventListener('click', closeChat);
    $('#scrim').addEventListener('click', () => { closeCart(); if (mobile()) { closeChat(); closeMenu(); } });
    $('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#chat-input');
      const text = input.value.trim();
      if (text) { input.value = ''; send(text); }
    });
    $('#wa-btn').addEventListener('click', sendWhatsApp);
    $('#zomato-btn').addEventListener('click', () => openPartner('zomato', 'zomatoClicks'));
    $('#swiggy-btn').addEventListener('click', () => openPartner('swiggy', 'swiggyClicks'));
    $('#dineout-btn').addEventListener('click', () => openPartner('dineout', 'dineoutClicks'));
    $('#maps-btn').addEventListener('click', () => openPartner('maps', 'mapsClicks'));
    $('#hub-close').addEventListener('click', () => U.closeHub());
    $('#bk-minus').addEventListener('click', () => setGuests(guests() - 1));
    $('#bk-plus').addEventListener('click', () => setGuests(guests() + 1));
    $('#bk-date').min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

    bindLife();
    bindEngage();
    KG.waiter.init({
      addToCart: (id, q) => { KG.cart.add(id, q); bumpCart(); },
      removeFromCart: (id) => KG.cart.remove(id),
      previewDish: (id) => U.previewDish(id),
      openCart: () => U.openCart(),
      openMenu: (cat) => U.openMenu(cat),
      bookTable: () => U.openCart({ booking: true }),
      seatedTable: () => state.seated,
      awardCoins: (amount, label) => {
        if (!KG.engage || !KG.engage.addCoins) return;
        KG.engage.addCoins(amount);
        toast(`${label || 'Bonus'} · +${amount} Foodie Coins`, false);
        KG.audio && KG.audio.chime && KG.audio.chime(true);
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Table hover tooltip + seating
  // ---------------------------------------------------------------------------
  U.hoverTable = function (info) {
    const tip = $('#table-tip');
    if (!info) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.classList.toggle('busy', info.occupied);
    tip.innerHTML = info.occupied
      ? `<b>Table ${info.id}</b> · Occupied`
      : `<b>Table ${info.id}</b> · ${tableLabel(info.id)} · <span>Click to sit</span>`;
    tip.style.left = info.x + 'px';
    tip.style.top = info.y + 'px';
  };

  U.seated = function (id) {
    state.seated = id;
    state.lastTable = id;
    state.onPlate = null;
    document.body.classList.add('is-seated');
    $('#seat-title').textContent = `Table ${id}`;
    $('#seat-sub').textContent = tableLabel(id);
    $('#seat-bar').hidden = false;
    $('#inspect-btn').textContent = 'Rotate / Inspect';
    $('#ar-btn').hidden = !(mobile() || matchMedia('(pointer:coarse)').matches);
    closeExplore();
    renderCart();
    if (state.pendingDish) {
      const d = state.pendingDish;
      state.pendingDish = null;
      U.previewDish(d);
    }
  };

  U.stood = function () {
    state.seated = null;
    state.onPlate = null;
    document.body.classList.remove('is-seated');
    $('#seat-bar').hidden = true;
    closeMenu();
    renderMenuQty();
  };

  U.isSeated = () => state.seated;

  /** Puts a dish on the guest's plate — sitting them at the nearest free table first if needed. */
  U.previewDish = function (id) {
    if (!KG.menuById[id]) return;
    if (!state.seated) {
      state.pendingDish = id;
      KG.scene.sitAt(state.lastTable && isFree(state.lastTable) ? state.lastTable : KG.scene.nearestTableId());
      return;
    }
    state.pendingDish = null;
    KG.scene.showDish(id);
    state.onPlate = id;
    renderMenuQty();
    KG.engage && KG.engage.track('dishViews');
    noteStep('dish', 'Dish previewed in 3D');
  };

  const isFree = (id) => { const t = KG.scene.getTables().find((tb) => tb.id === id); return t && !t.occupied; };

  // ---------------------------------------------------------------------------
  // Menu panel (full menu with search, diet filter, category tabs & Half/Full)
  // ---------------------------------------------------------------------------
  const MENU_TABS = () => ['3D Specials', 'All', ...(KG.categories || []).filter((c) => c !== '3D Specials')];

  function matchesFilter(d) {
    if (state.menuDiet === 'veg' && !d.veg) return false;
    if (state.menuDiet === 'nonveg' && d.veg) return false;
    const q = state.menuSearch.trim().toLowerCase();
    if (q) {
      const hay = `${d.name} ${d.short} ${d.category} ${d.sub || ''} ${(d.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    }
    if (state.menuCategory === '3D Specials') return !!d.has3d;
    if (state.menuCategory === 'All') return true;
    return d.category === state.menuCategory;
  }

  function dishActionHtml(d) {
    if (d.variants && d.variants.length) {
      return `<div class="dish-variants">${d.variants.map((v) => {
        const key = `${d.id}::${v.key}`;
        const q = KG.cart.qty(key);
        return `<div class="var-row">
          <span class="var-label">${esc(v.label)} <b>${f(v.price)}</b></span>
          <span class="dish-qty" data-key="${key}">
            ${q
              ? `<button type="button" data-act="minus" aria-label="One less ${esc(v.label)}">−</button><span>${q}</span><button type="button" data-act="plus" aria-label="One more ${esc(v.label)}">+</button>`
              : `<button type="button" class="add" data-act="add">Add</button>`}
          </span>
        </div>`;
      }).join('')}</div>`;
    }
    const q = KG.cart.qty(d.id);
    return `<div class="dish-qty" data-key="${d.id}">${q
      ? `<button type="button" data-act="minus" aria-label="One less">−</button><span>${q}</span><button type="button" data-act="plus" aria-label="One more">+</button>`
      : `<button type="button" class="add" data-act="add">Add</button>`}</div>`;
  }

  function renderTabs() {
    const box = $('#menu-tabs');
    if (!box) return;
    box.innerHTML = MENU_TABS().map((c) => {
      const on = !state.menuSearch.trim() && state.menuCategory === c;
      return `<button type="button" role="tab" data-cat="${esc(c)}" class="${on ? 'on' : ''}" aria-selected="${on}">${esc(c)}</button>`;
    }).join('');
  }

  /** Called by KG.setActiveCafe() whenever the user enters a different cafe. */
  U.onCafeChanged = function (cafe) {
    state.menuCategory = cafe.id === 'kitchen-garden' ? '3D Specials' : 'All';
    state.menuSearch = '';
    state.menuDiet = 'all';
    state.chatStarted = false;
    const searchEl = $('#menu-search');
    if (searchEl) searchEl.value = '';
    const logEl = $('#chat-log');
    if (logEl) logEl.innerHTML = '';
    renderTabs();
    renderMenuItems();
    renderCart();
    renderHub();
  };

  /** Render the Indiranagar 3D Food Street hub grid. */
  function renderHub() {
    const grid = $('#hub-grid');
    if (!grid || !KG.cafes) return;
    const snap = KG.engage ? KG.engage.snapshot() : { coins: 0 };
    const pp = KG.engage && KG.engage.getPassport ? KG.engage.getPassport() : null;
    const coinsEl = $('#hub-coins');
    if (coinsEl) {
      coinsEl.textContent = pp
        ? `${pp.rank.icon} ${pp.rank.title} · ${snap.coins} Coins · ${pp.stampCount}/${pp.totalCafes} Stamps`
        : `${snap.coins} Foodie Coins`;
    }
    grid.innerHTML = KG.cafes
      .map((c) => {
        const visited = KG.engage && KG.engage.hasVisitedCafe && KG.engage.hasVisitedCafe(c.id);
        const bonus = (KG.hub && KG.hub.visitBonusCoins) || 15;
        return `
      <article class="cafe-card" style="--cafe-color:${esc(c.theme.primary || '#f6c65b')}">
        <div class="cafe-top">
          <span class="cafe-badge">${c.emoji} ${esc(c.category)}</span>
          <span class="cafe-visit${visited ? ' done' : ''}">${visited ? '✓ Visited' : `+${bonus} coins`}</span>
        </div>
        <h3>${esc(c.name)}</h3>
        <p class="cafe-meta">${esc(c.area)} · ${c.dishes.length} signature items</p>
        <p class="cafe-cost">${esc(c.costForTwo)} for two</p>
        <div class="cafe-actions">
          <button type="button" class="cafe-enter" data-enter-cafe="${esc(c.id)}">Enter 3D →</button>
          <a class="cafe-map" href="${esc(c.links.maps || '#')}" target="_blank" rel="noopener" aria-label="Open ${esc(c.name)} in Google Maps">📍</a>
        </div>
      </article>`;
      })
      .join('');
    grid.querySelectorAll('[data-enter-cafe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.enterCafe;
        U.closeHub();
        KG.main && KG.main.enterCafe && KG.main.enterCafe(cid);
      });
    });
  }

  U.openHub = function () {
    U.closeAll();
    U.setKitchen(false);
    renderHub();
    const hub = $('#hub');
    if (hub) {
      hub.hidden = false;
      hub.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  };

  U.closeHub = function () {
    const hub = $('#hub');
    if (hub) hub.hidden = true;
  };

  function renderMenuItems() {
    const list = $('#menu-list');
    const items = KG.menu.filter(matchesFilter);
    if (!items.length) {
      list.innerHTML = `<li class="menu-empty">No dishes found. Try another search or switch filter.</li>`;
      return;
    }
    list.innerHTML = items
      .map((d) => {
        const priceLabel = d.variants && d.variants.length
          ? d.variants.map((v) => `${v.label} <b>${f(v.price)}</b>`).join(' · ')
          : `<b>${f(d.price)}</b>${d.unit ? ` · ${esc(d.unit)}` : ''}`;
        const badge3d = d.has3d
          ? `<span class="dish-3d"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5zm0 0v10m0 0 9-5m-9 5-9-5m9 5v10"/></svg><em>${state.onPlate === d.id ? 'On your table' : 'View in 3D'}</em></span>`
          : '';
        const tags = [];
        if (d.special) tags.push('Special');
        if (d.seasonal) tags.push('Seasonal');
        const subText = [d.sub || d.category, ...tags].filter(Boolean).join(' · ');
        const tag = d.has3d ? 'button' : 'div';
        const thumb = d.image
          ? `<span class="dish-thumb"><img src="${esc(d.image)}?v=5.6.5" alt="${esc(d.name)}" loading="lazy" decoding="async" onerror="this.parentElement.innerHTML='${d.emoji}'" /></span>`
          : `<span class="dish-emoji" aria-hidden="true">${d.emoji}</span>`;
        return `
      <li class="dish${state.onPlate === d.id ? ' on' : ''}${d.has3d ? ' has-3d' : ''}" data-id="${d.id}">
        <${tag} class="dish-main"${d.has3d ? ` type="button" aria-label="Show ${esc(d.name)} on your table"` : ''}>
          ${thumb}
          <span class="dish-info">
            <span class="dish-name"><i class="vd ${d.veg ? 'veg' : 'nonveg'}" title="${d.veg ? 'Veg' : 'Non-veg'}"></i>${esc(d.name)}</span>
            ${d.has3d || d.special || d.bonelessExtra ? `<span class="dish-desc">${esc(d.desc)}</span>` : ''}
            <span class="dish-meta">${priceLabel} · ${esc(subText)}</span>
          </span>
          ${badge3d}
        </${tag}>
        ${dishActionHtml(d)}
      </li>`;
      })
      .join('');
    const foot = $('#menu-foot');
    if (foot) {
      const isKG = !KG.activeCafeId || KG.activeCafeId === 'kitchen-garden';
      foot.textContent = `${items.length} dish${items.length === 1 ? '' : 'es'} · 🟢 veg 🔴 non-veg${isKG ? ' · Boneless ₹50 extra' : ''}`;
    }
  }

  function renderMenu() {
    renderTabs();
    renderMenuItems();

    $('#menu-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      state.menuCategory = b.dataset.cat;
      if (state.menuSearch) {
        state.menuSearch = '';
        $('#menu-search').value = '';
      }
      renderTabs();
      renderMenuItems();
      $('#menu-list').scrollTop = 0;
    });

    $('#menu-search').addEventListener('input', (e) => {
      state.menuSearch = e.target.value;
      renderTabs();
      renderMenuItems();
    });

    document.querySelectorAll('.diet-seg [data-diet]').forEach((b) => {
      b.addEventListener('click', () => {
        state.menuDiet = b.dataset.diet;
        document.querySelectorAll('.diet-seg [data-diet]').forEach((x) => {
          const on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderMenuItems();
      });
    });

    $('#menu-list').addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const qtyBox = e.target.closest('[data-key]');
        if (!qtyBox) return;
        const key = qtyBox.dataset.key;
        const r = KG.resolveItem(key);
        if (!r) return;
        const a = act.dataset.act;
        if (a === 'add') {
          KG.cart.add(key, 1);
          bumpCart();
          toast(`Added ${r.variant ? `${r.dish.short} (${r.variant.label})` : r.dish.short} to your order`);
        }
        if (a === 'plus') KG.cart.add(key, 1);
        if (a === 'minus') KG.cart.setQty(key, KG.cart.qty(key) - 1);
        return;
      }
      const main = e.target.closest('.dish.has-3d .dish-main');
      if (main) {
        const li = main.closest('.dish');
        U.previewDish(li.dataset.id);
        if (mobile()) collapseMenu(true);
      }
    });
    $('#menu-handle').addEventListener('click', () => collapseMenu(!$('#menu-panel').classList.contains('collapsed')));
  }

  function renderMenuQty() {
    document.querySelectorAll('#menu-list .dish').forEach((li) => {
      const id = li.dataset.id;
      const d = KG.menuById[id];
      if (!d) return;
      li.classList.toggle('on', state.onPlate === id);
      const em = li.querySelector('.dish-3d em');
      if (em) em.textContent = state.onPlate === id ? 'On your table' : 'View in 3D';
      const qtyBoxes = li.querySelectorAll('.dish-qty[data-key]');
      qtyBoxes.forEach((box) => {
        const key = box.dataset.key;
        const q = KG.cart.qty(key);
        box.innerHTML = q
          ? `<button type="button" data-act="minus" aria-label="One less">−</button><span>${q}</span><button type="button" data-act="plus" aria-label="One more">+</button>`
          : `<button type="button" class="add" data-act="add">Add</button>`;
      });
    });
  }

  U.openMenu = function (cat) {
    closeExplore();
    if (mobile()) { closeChat(); closeCart(); }
    window.scrollTo(0, 0);
    if (cat && MENU_TABS().includes(cat)) {
      state.menuCategory = cat;
      state.menuSearch = '';
      $('#menu-search').value = '';
      renderTabs();
      renderMenuItems();
    }
    $('#menu-panel').hidden = false;
    collapseMenu(false);
    $('#menu-table').textContent = state.seated ? `Table ${state.seated} · ${KG.menu.length} dishes · tap 3D dishes to preview` : `${KG.menu.length} dishes · tap a 3D dish to preview on a table`;
    syncSheets();
  };

  function collapseMenu(on) {
    $('#menu-panel').classList.toggle('collapsed', on);
    syncSheets();
  }

  function closeMenu() {
    $('#menu-panel').hidden = true;
    syncSheets();
  }

  // ---------------------------------------------------------------------------
  // Cart drawer + WhatsApp
  // ---------------------------------------------------------------------------
  function renderCart() {
    const items = KG.cart.items();
    const count = KG.cart.count();
    const badge = $('#cart-count');
    badge.textContent = count;
    badge.hidden = !count;

    $('#cart-lines').innerHTML = items.length
      ? items
          .map(
            (l) => `
        <li data-id="${l.key || l.id}">
          <span class="cl-emoji" aria-hidden="true">${l.image ? `<img src="${esc(l.image)}?v=5.6.5" alt="${esc(l.displayName || l.name)}" loading="lazy" decoding="async" onerror="this.parentElement.textContent='${l.emoji}'" />` : l.emoji}</span>
          <span class="cl-info"><b>${esc(l.displayName || l.name)}</b><small>${f(l.price)}${!l.variant && l.unit ? ` · ${esc(l.unit)}` : ''}</small></span>
          <span class="stepper">
            <button type="button" data-act="minus" aria-label="One less ${esc(l.displayName || l.name)}">−</button>
            <span>${l.qty}</span>
            <button type="button" data-act="plus" aria-label="One more ${esc(l.displayName || l.name)}">+</button>
          </span>
          <span class="cl-total">${f(l.lineTotal)}</span>
        </li>`
          )
          .join('')
      : `<li class="empty">Your order is empty.<br /><button type="button" id="cart-to-menu">Browse the menu</button></li>`;
    $('#cart-total').textContent = f(KG.cart.total());
    $('#cart-items-count').textContent = count ? `${count} item${count > 1 ? 's' : ''}` : 'No dishes yet';

    const t = state.seated || state.lastTable;
    $('#bk-table').innerHTML = t
      ? `<b>Table ${t}</b> · ${tableLabel(t)}`
      : 'No table picked yet — tap a glowing table in 3D';
    $('#bk-table').classList.toggle('none', !t);
  }

  document.addEventListener('click', (e) => {
    const li = e.target.closest('#cart-lines li[data-id]');
    if (li) {
      const id = li.dataset.id;
      const a = e.target.closest('[data-act]');
      if (a) KG.cart.setQty(id, KG.cart.qty(id) + (a.dataset.act === 'plus' ? 1 : -1));
    }
    if (e.target.id === 'cart-to-menu') { closeCart(); U.openMenu(); }
  });

  const guests = () => parseInt($('#bk-guests').textContent, 10) || 2;
  const setGuests = (n) => ($('#bk-guests').textContent = Math.max(1, Math.min(20, n)));

  U.openCart = function ({ booking = false } = {}) {
    closeExplore();
    if (mobile()) { closeChat(); closeMenu(); }
    else closeChat();
    renderCart();
    $('#cart-drawer').hidden = false;
    $('#scrim').hidden = false;
    $('#wa-error').hidden = true;
    requestAnimationFrame(() => $('#cart-drawer').classList.add('open'));
    if (booking) {
      $('#booking').open = true;
      $('#booking').scrollIntoView({ block: 'nearest' });
    }
  };

  function closeCart() {
    const d = $('#cart-drawer');
    if (d.hidden) return;
    d.classList.remove('open');
    $('#scrim').hidden = true;
    setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 300);
  }

  function sendWhatsApp() {
    const booking = {
      name: $('#bk-name').value.trim(),
      date: $('#bk-date').value,
      time: $('#bk-time').value,
      guests: guests(),
      note: $('#bk-note').value.trim(),
    };
    const hasBooking = booking.date || booking.time;
    if (!KG.cart.count() && !hasBooking) {
      const err = $('#wa-error');
      err.hidden = false;
      err.textContent = 'Add a dish, or pick a date & time to book a table.';
      return;
    }
    const t = state.seated || state.lastTable;
    const url = KG.cart.whatsappUrl({ table: t ? { id: t, label: tableLabel(t) } : null, booking });
    KG.engage && KG.engage.track('whatsappClicks');
    window.open(url, '_blank', 'noopener');
    KG.people && KG.people.waiter && KG.people.waiter.say('Thank you! 🙏 The restaurant will confirm on WhatsApp.', 4);
  }

  function openPartner(kind, trackKey) {
    const url = KG.engage && KG.engage.partnerUrl(kind);
    if (!url) return;
    KG.engage.track(trackKey);
    window.open(url, '_blank', 'noopener');
  }

  function bumpCart() {
    const b = $('#cart-btn');
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
  }

  // ---------------------------------------------------------------------------
  // Waiter chat
  // ---------------------------------------------------------------------------
  U.openChat = function () {
    closeExplore();
    if (mobile()) { closeMenu(); closeCart(); }
    else closeCart();
    const p = $('#chat-panel');
    p.hidden = false;
    $('#chat-fab').classList.add('active');
    requestAnimationFrame(() => { p.classList.add('open'); syncSheets(); });
    if (!state.chatStarted) {
      state.chatStarted = true;
      const g = KG.waiter.greeting();
      addMsg('waiter', g.text);
      setChips(g.chips);
    }
    if (!mobile()) setTimeout(() => $('#chat-input').focus({ preventScroll: true }), 250);
    KG.people && KG.people.waiter && KG.people.waiter.wave();
  };

  function closeChat() {
    const p = $('#chat-panel');
    if (p.hidden) return;
    p.classList.remove('open');
    $('#chat-fab').classList.remove('active');
    syncSheets();
    setTimeout(() => { if (!p.classList.contains('open')) p.hidden = true; }, 250);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function addMsg(who, text) {
    const li = document.createElement('li');
    li.className = 'msg ' + who;
    li.innerHTML = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    $('#chat-log').appendChild(li);
    $('#chat-log').scrollTop = $('#chat-log').scrollHeight;
    return li;
  }

  function setChips(chips) {
    const box = $('#chat-chips');
    box.innerHTML = '';
    (chips && chips.length ? chips : KG.waiter.quickChips).forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.addEventListener('click', () => send(c));
      box.appendChild(b);
    });
  }

  async function send(text) {
    if (state.busy) return;
    state.busy = true;
    addMsg('guest', text);
    $('#chat-chips').innerHTML = '';
    const typing = addMsg('waiter typing', '');
    typing.innerHTML = '<i></i><i></i><i></i>';
    try {
      const r = await KG.waiter.ask(text);
      typing.remove();
      addMsg('waiter', r.text);
      setChips(r.chips);
      KG.people && KG.people.waiter && KG.people.waiter.say(r.text, 4);
      speak(r.text);
    } catch (e) {
      typing.remove();
      addMsg('waiter', 'Sorry, something went wrong. Please try again.');
      setChips();
    }
    state.busy = false;
  }

  // ---------------------------------------------------------------------------
  // Misc
  // ---------------------------------------------------------------------------
  let toastTimer;
  function toast(text, withCart = true) {
    const t = $('#toast');
    t.innerHTML = withCart ? `${esc(text)} <button type="button">View</button>` : esc(text);
    if (withCart) t.querySelector('button').onclick = () => U.openCart();
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  const isOpen = (sel) => !$(sel).hidden;

  /** Phones: the waiter button hides while the menu or chat sheet covers the bottom. */
  function syncSheets() {
    const open = !$('#menu-panel').hidden || $('#chat-panel').classList.contains('open');
    document.body.classList.toggle('sheet-open', open);
    if (KG.scene && KG.scene.setSheetOpen) KG.scene.setSheetOpen(open);
  }

  U.closeTop = function () {
    if (isOpen('#game-modal')) return closeGame(), true;
    if (isOpen('#wheel-modal')) return closeWheel(), true;
    if (isOpen('#ar-modal')) return closeAR(), true;
    if (isOpen('#reward-modal')) return closeReward(), true;
    if (isOpen('#stats-modal')) return closeStats(), true;
    if (isOpen('#cart-drawer')) return closeCart(), true;
    if (isOpen('#diner-panel')) return closeDiner(), true;
    if (isOpen('#chat-panel')) return closeChat(), true;
    if (isOpen('#menu-panel')) return closeMenu(), true;
    if (!$('#explore-card').hidden) return closeExplore(), true;
    return false;
  };

  U.closeAll = function () {
    closeCart();
    closeChat();
    closeMenu();
    closeDiner();
    closeReward();
    closeWheel();
    closeGame();
    closeAR();
    closeStats();
    closeExplore();
    $('#table-tip').hidden = true;
    $('#chef-bubble').hidden = true;
  };

  // ---------------------------------------------------------------------------
  // Kitchen visit, chefs, diners, voice
  // ---------------------------------------------------------------------------
  let dinerId = null;
  let chefTimer = 0;
  let chefBubbleId = null;
  const voiceOn = () => $('#voice-btn').getAttribute('aria-pressed') === 'true';

  function speak(text) {
    if (!voiceOn() || !window.speechSynthesis) return;
    const plain = String(text).replace(/\*\*/g, '').replace(/[🟢🔴🙏😊👀📖🪑✅]/g, '');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plain);
    u.rate = 1.02;
    u.pitch = 1;
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find((v) => /en-IN|hi-IN/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || null;
    speechSynthesis.speak(u);
  }

  function bindLife() {
    $('#kitchen-btn').addEventListener('click', () => {
      if (KG.scene.inKitchen()) return;
      closeDiner();
      KG.scene.visitKitchen();
    });
    $('#back-dining').addEventListener('click', () => KG.scene.backToDining());
    $('#voice-btn').addEventListener('click', () => {
      const on = !voiceOn();
      $('#voice-btn').setAttribute('aria-pressed', on);
      $('#voice-btn').classList.toggle('on', on);
      if (!on && window.speechSynthesis) speechSynthesis.cancel();
    });

    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (Rec) {
      $('#mic-btn').hidden = false;
      const rec = new Rec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      $('#mic-btn').addEventListener('click', () => {
        try { rec.start(); $('#mic-btn').classList.add('hot'); } catch (e) { /* already started */ }
      });
      rec.onresult = (e) => {
        const said = e.results[0][0].transcript;
        $('#mic-btn').classList.remove('hot');
        if (said) send(said);
      };
      rec.onend = () => $('#mic-btn').classList.remove('hot');
      rec.onerror = () => $('#mic-btn').classList.remove('hot');
    }

    $('#diner-close').addEventListener('click', closeDiner);
    $('#diner-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('#diner-input').value.trim();
      if (text) { $('#diner-input').value = ''; dinerSay(text); }
    });

    KG.kitchen.onChef = (id) => {
      const st = KG.kitchen.station(id);
      if (!st) return;
      KG.kitchen.flare && KG.kitchen.flare(id);
      const bubble = $('#chef-bubble');
      bubble.hidden = false;
      bubble.textContent = `${st.name}: ${st.line}`;
      chefBubbleId = id;
      chefTimer = 4.5;
    };

    KG.scene.onUpdate((dt) => {
      if (chefTimer > 0) {
        chefTimer -= dt;
        const pos = chefBubbleId && KG.kitchen.chefWorld(chefBubbleId) && KG.scene.project(KG.kitchen.chefWorld(chefBubbleId), true);
        if (pos && chefTimer > 0) {
          $('#chef-bubble').style.left = Math.min(innerWidth - 140, Math.max(140, pos.x)) + 'px';
          $('#chef-bubble').style.top = Math.min(innerHeight - 160, Math.max(120, pos.y)) + 'px';
        } else $('#chef-bubble').hidden = true;
      }
      placeGuestMarks();
    });
  }

  U.setKitchen = function (on) {
    $('#back-dining').hidden = !on;
    $('#kitchen-btn').classList.toggle('on', on);
    document.body.classList.toggle('in-kitchen', on);
    closeExplore();
    if (on) noteStep('kitchen', 'Live kitchen visited');
  };

  function placeGuestMarks() {
    const layer = $('#guest-marks');
    const marks = KG.people.guestMarks || [];
    if (layer.childElementCount !== marks.length) {
      layer.innerHTML = '';
      marks.forEach((m) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'guest-mark';
        b.dataset.id = m.id;
        b.title = 'Talk to ' + m.name;
        b.setAttribute('aria-label', 'Talk to ' + m.name);
        b.textContent = '💬';
        b.addEventListener('click', () => U.openDiner(m.id));
        layer.appendChild(b);
      });
    }
    marks.forEach((m, i) => {
      const el = layer.children[i];
      const p = KG.scene.project(m.pos);
      if (!p || KG.scene.inKitchen() || KG.scene.getSeated() || dinerId) { el.hidden = true; return; }
      el.hidden = false;
      el.style.left = p.x + 'px';
      el.style.top = p.y + 'px';
    });
  }

  U.openDiner = function (id) {
    const g = KG.people.guestById(id);
    if (!g) return;
    dinerId = id;
    closeChat();
    closeExplore();
    $('#diner-name').textContent = g.name;
    $('#diner-blurb').textContent = g.blurb;
    $('#diner-log').innerHTML = '';
    dinerLine('them', `Hi! I'm ${g.name}.`);
    const chips = $('#diner-chips');
    chips.innerHTML = '';
    ['What did you order?', 'How is the food here?', 'Best dish for tonight?'].forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.addEventListener('click', () => dinerSay(c));
      chips.appendChild(b);
    });
    $('#diner-panel').hidden = false;
    noteStep('guest', 'Talked to ' + g.name);
    const tables = KG.scene.getTables();
    const t = tables.find((tb) => tb.id === g.table);
    if (t) KG.scene.focusGuest(t.center.x, t.center.z + (g.side === 'back' ? -0.8 : 0.8));
  };

  function dinerLine(who, text) {
    const li = document.createElement('li');
    li.className = 'msg ' + (who === 'me' ? 'guest' : 'waiter');
    li.textContent = text;
    $('#diner-log').appendChild(li);
    $('#diner-log').scrollTop = $('#diner-log').scrollHeight;
  }

  function dinerSay(text) {
    dinerLine('me', text);
    dinerLine('them', KG.people.guestReply(dinerId, text));
  }

  function closeDiner() {
    if ($('#diner-panel').hidden) return;
    $('#diner-panel').hidden = true;
    dinerId = null;
    KG.scene.releaseFocus();
  }

  // ---------------------------------------------------------------------------
  // Explorer challenge, partner stats, reward unlock
  // ---------------------------------------------------------------------------
  const STEP_COPY = {
    kitchen: 'Visit the Live Kitchen',
    guest: 'Talk to a seated guest',
    dish: 'Preview a dish in 3D',
  };

  function bindEngage() {
    renderExplore();
    KG.engage && KG.engage.onChange(renderExplore);
    $('#explore-btn').addEventListener('click', () => {
      const open = $('#explore-card').hidden;
      if (open) {
        closeChat();
        closeMenu();
        closeCart();
      }
      $('#explore-card').hidden = !open;
      $('#explore-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $('#stats-close').addEventListener('click', closeStats);
    $('#stats-scrim').addEventListener('click', closeStats);
    $('#reward-close').addEventListener('click', closeReward);
    $('#reward-scrim').addEventListener('click', closeReward);
    $('#reward-copy').addEventListener('click', copyReward);
    $('#explore-reward').addEventListener('click', () => {
      closeExplore();
      openReward();
    });
    $('#explore-wheel').addEventListener('click', () => {
      closeExplore();
      openWheel();
    });
    $('#inspect-btn').addEventListener('click', () => {
      const on = KG.scene.toggleInspect && KG.scene.toggleInspect();
      $('#inspect-btn').textContent = on ? 'Back to table' : 'Rotate / Inspect';
    });
    $('#ar-btn').addEventListener('click', openAR);
    $('#ar-close').addEventListener('click', closeAR);
    $('#ar-scrim').addEventListener('click', closeAR);
    $('#wheel-spin').addEventListener('click', spinWheel);
    $('#wheel-close').addEventListener('click', closeWheel);
    $('#wheel-scrim').addEventListener('click', closeWheel);
    $('#play-btn').addEventListener('click', openGame);
    $('#explore-play').addEventListener('click', () => { closeExplore(); openGame(); });
    $('#game-close').addEventListener('click', closeGame);
    $('#game-scrim').addEventListener('click', closeGame);
    $('#game-done-btn').addEventListener('click', closeGame);
    $('#game-start-btn').addEventListener('click', startGame);
    $('#game-again-btn').addEventListener('click', startGame);
    if (new URLSearchParams(location.search).get('stats') === '1') openStats();
  }

  function renderExplore() {
    if (!KG.engage) return;
    const snap = KG.engage.snapshot();
    const pp = KG.engage.getPassport ? KG.engage.getPassport() : null;
    $('#explore-label').textContent = `${snap.done}/3 Rewards`;
    $('#explore-coins').textContent = pp
      ? `${pp.rank.icon} ${pp.rank.title} · ${snap.coins} Coins · 🔥 ${pp.streakDays}d · ${pp.stampCount}/${pp.totalCafes}`
      : `${snap.coins} Foodie Coins`;
    $('#explore-btn').classList.toggle('done', snap.done === 3);
    $('#explore-steps').innerHTML = KG.engage.steps().map((id) =>
      `<li class="${snap[id] ? 'done' : ''}"><span>${snap[id] ? '✓' : '○'}</span>${STEP_COPY[id]}</li>`
    ).join('') + (pp && pp.megaCode ? `<li class="done"><span>👑</span>All-Cafe VIP Code: <b>${pp.megaCode}</b></li>` : '');
    $('#explore-reward').hidden = snap.done !== 3;
    $('#explore-wheel').hidden = !(snap.done === 3 && KG.engage.canSpin());
  }

  function closeExplore() {
    $('#explore-card').hidden = true;
    $('#explore-btn').setAttribute('aria-expanded', 'false');
  }

  function noteStep(step, label) {
    if (!KG.engage) return;
    const result = KG.engage.complete(step);
    if (!result.fresh) return;
    const coins = (KG.config.reward && KG.config.reward.coinsPerStep) || 25;
    toast(`${label} · +${coins} Foodie Coins`, false);
    if (result.justFinished) setTimeout(openWheel, 700);
  }

  function openStats() {
    const snap = KG.engage.snapshot();
    const rows = [
      ['Shared Foodie Coins', `${snap.coins} coins`],
      ['Total 3D visits', snap.visits],
      ['Total dish views', snap.dishViews],
      ['Zomato clicks', snap.zomatoClicks],
      ['Swiggy clicks', snap.swiggyClicks],
      ['Dineout clicks', snap.dineoutClicks],
      ['WhatsApp clicks', snap.whatsappClicks],
      ['Google Maps clicks', snap.mapsClicks || 0],
    ];
    let html = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    if (KG.cafes && snap.byCafe) {
      html += `<p class="stats-cafe-title">Per-Cafe Breakdown</p>`;
      KG.cafes.forEach((c) => {
        const s = snap.byCafe[c.id] || { visits: 0, dishViews: 0, zomatoClicks: 0, swiggyClicks: 0, dineoutClicks: 0 };
        html += `<div><dt>${esc(c.shortName)} (${s.visits} visits · ${s.dishViews} views)</dt><dd>Z:${s.zomatoClicks} S:${s.swiggyClicks} D:${s.dineoutClicks}</dd></div>`;
      });
    }
    $('#stats-list').innerHTML = html;
    $('#stats-modal').hidden = false;
    $('#stats-scrim').hidden = false;
  }

  function closeStats() {
    $('#stats-modal').hidden = true;
    $('#stats-scrim').hidden = true;
  }

  U.foundCoin = function (id, mesh) {
    const result = KG.engage && KG.engage.findCoin(id);
    if (!result || !result.fresh) return;
    if (mesh) mesh.removeFromParent();
    toast(`Golden Foodie Coin · +${result.coins}`, false);
  };

  let wheelTurning = false;
  function openWheel() {
    if (!KG.engage || !KG.engage.canSpin()) {
      toast('Complete all 3 rewards to unlock the Mystery Wheel!', false);
      return;
    }
    $('#wheel-result').hidden = true;
    $('#wheel-spin').hidden = false;
    $('#mystery-wheel').style.transform = 'rotate(0deg)';
    $('#wheel-modal').hidden = false;
    $('#wheel-scrim').hidden = false;
    closeExplore();
  }
  function closeWheel() {
    $('#wheel-modal').hidden = true;
    $('#wheel-scrim').hidden = true;
  }

  // ---------------------------------------------------------------------------
  // Tandoor Tap — 20-second Arcade Catcher Mini-Game
  // ---------------------------------------------------------------------------
  const BEST_KEY = 'kg-tandoor-best';
  const GAME_ITEMS = [
    { emoji: '🍢', pts: 10, kind: 'good', label: 'Paneer Tikka' },
    { emoji: '🍛', pts: 10, kind: 'good', label: 'Biryani' },
    { emoji: '🍜', pts: 10, kind: 'good', label: 'Hakka Noodles' },
    { emoji: '🧋', pts: 10, kind: 'good', label: 'Cold Coffee' },
    { emoji: '🪙', pts: 25, kind: 'coin', label: 'Golden Coin' },
    { emoji: '🔥', pts: -10, kind: 'bad', label: 'Burnt Coal' },
    { emoji: '🌶️', pts: -10, kind: 'bad', label: 'Extra-Hot Chilli' },
  ];
  let gameRAF = null;
  let gameSpawnT = 0;
  let gameActive = false;
  let gameScore = 0;
  let gameTimeLeft = 20;
  let gameLastTs = 0;
  let activeDrops = [];

  const getBestScore = () => {
    try { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) { return 0; }
  };
  const setBestScore = (v) => {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* private mode */ }
  };

  function clearDrops() {
    activeDrops.forEach((d) => d.el.remove());
    activeDrops = [];
  }

  function openGame() {
    closeExplore();
    closeChat();
    closeMenu();
    closeCart();
    stopGameLoop();
    clearDrops();
    gameScore = 0;
    gameTimeLeft = 20;
    $('#game-score').textContent = '0';
    $('#game-time').textContent = '20s';
    $('#game-best').textContent = String(getBestScore());
    $('#game-start').hidden = false;
    $('#game-over').hidden = true;
    $('#game-modal').hidden = false;
    $('#game-scrim').hidden = false;
  }

  function closeGame() {
    stopGameLoop();
    clearDrops();
    $('#game-modal').hidden = true;
    $('#game-scrim').hidden = true;
  }

  function stopGameLoop() {
    gameActive = false;
    if (gameRAF) { cancelAnimationFrame(gameRAF); gameRAF = null; }
  }

  function showGamePop(x, y, text, cls) {
    const p = document.createElement('span');
    p.className = 'game-pop' + (cls ? ' ' + cls : '');
    p.textContent = text;
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    $('#game-arena').appendChild(p);
    setTimeout(() => p.remove(), 680);
  }

  function spawnDrop() {
    const arena = $('#game-arena');
    const w = arena.clientWidth || 320;
    const r = Math.random();
    let spec;
    if (r < 0.12) spec = GAME_ITEMS[4]; // Golden Coin (12%)
    else if (r < 0.36) spec = GAME_ITEMS[5 + Math.floor(Math.random() * 2)]; // Hazards (24%)
    else spec = GAME_ITEMS[Math.floor(Math.random() * 4)]; // Tasty dishes (64%)

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'game-item' + (spec.kind === 'bad' ? ' bad' : spec.kind === 'coin' ? ' coin' : '');
    el.textContent = spec.emoji;
    el.setAttribute('aria-label', spec.label);
    const x = 36 + Math.random() * Math.max(40, w - 72);
    el.style.left = x + 'px';
    const drop = { el, x, y: -52, speed: 120 + Math.random() * 110, spec, hit: false };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!gameActive || drop.hit) return;
      drop.hit = true;
      gameScore = Math.max(0, gameScore + spec.pts);
      $('#game-score').textContent = String(gameScore);
      showGamePop(drop.x, Math.max(24, drop.y + 26), spec.pts > 0 ? `+${spec.pts}` : String(spec.pts), spec.kind === 'bad' ? 'neg' : spec.kind === 'coin' ? 'coin' : '');
      if (spec.kind === 'bad') {
        arena.classList.remove('shake');
        void arena.offsetWidth;
        arena.classList.add('shake');
        try { navigator.vibrate && navigator.vibrate(40); } catch (err) { /* unsupported */ }
      }
      el.remove();
    });

    arena.appendChild(el);
    activeDrops.push(drop);
  }

  function startGame() {
    stopGameLoop();
    clearDrops();
    gameScore = 0;
    gameTimeLeft = 20;
    gameSpawnT = 0.1;
    gameActive = true;
    gameLastTs = performance.now();
    $('#game-score').textContent = '0';
    $('#game-time').textContent = '20s';
    $('#game-best').textContent = String(getBestScore());
    $('#game-start').hidden = true;
    $('#game-over').hidden = true;
    gameRAF = requestAnimationFrame(tickGame);
  }

  function tickGame(ts) {
    if (!gameActive) return;
    const dt = Math.min(0.08, (ts - gameLastTs) / 1000);
    gameLastTs = ts;
    gameTimeLeft = Math.max(0, gameTimeLeft - dt);
    $('#game-time').textContent = Math.ceil(gameTimeLeft) + 's';

    gameSpawnT -= dt;
    if (gameSpawnT <= 0) {
      spawnDrop();
      gameSpawnT = Math.max(0.32, 0.62 - (20 - gameTimeLeft) * 0.012);
    }

    const h = ($('#game-arena').clientHeight || 360) + 60;
    for (let i = activeDrops.length - 1; i >= 0; i--) {
      const d = activeDrops[i];
      if (d.hit) { activeDrops.splice(i, 1); continue; }
      d.y += d.speed * dt;
      d.el.style.transform = `translate3d(0, ${d.y}px, 0)`;
      if (d.y > h) {
        d.el.remove();
        activeDrops.splice(i, 1);
      }
    }

    if (gameTimeLeft <= 0) {
      finishGame();
      return;
    }
    gameRAF = requestAnimationFrame(tickGame);
  }

  function finishGame() {
    stopGameLoop();
    clearDrops();
    const prevBest = getBestScore();
    const isNew = gameScore > prevBest;
    const best = isNew ? gameScore : prevBest;
    if (isNew) setBestScore(best);
    $('#game-best').textContent = String(best);

    // Balanced conversion: 0 coins if score is 0, else +10 to +50 Foodie Coins
    const coins = gameScore <= 0 ? 0 : Math.min(50, Math.max(10, Math.round(gameScore / 4)));
    if (coins > 0 && KG.engage && KG.engage.addCoins) {
      KG.engage.addCoins(coins);
      toast(`Tandoor Tap · +${coins} Foodie Coins`, false);
    }
    KG.audio && KG.audio.chime && KG.audio.chime(coins >= 30);

    $('#game-final-score').textContent = `${gameScore} pts`;
    $('#game-coins-earned').textContent = coins > 0 ? `+${coins} Foodie Coins` : 'Try again for coins!';
    $('#game-best-note').textContent = isNew && gameScore > 0 ? '🏆 New personal best!' : `Best score: ${best} pts`;
    $('#game-over').hidden = false;
  }
  function spinWheel() {
    if (wheelTurning || !KG.engage || !KG.engage.canSpin()) return;
    wheelTurning = true;
    const prize = KG.engage.spinWheel();
    const turns = 5 * 360 + Math.floor(Math.random() * 360);
    const wheel = $('#mystery-wheel');
    wheel.style.transition = 'transform 2.6s cubic-bezier(.15,.7,.1,1)';
    wheel.style.transform = `rotate(${turns}deg)`;
    $('#wheel-spin').hidden = true;
    setTimeout(() => {
      wheelTurning = false;
      const result = $('#wheel-result');
      result.hidden = false;
      result.textContent = prize ? prize.label : 'Better luck next visit';
      toast(prize ? prize.label : 'Spin complete', false);
      renderExplore();
    }, 2700);
  }

  let arScript;
  function ensureViewer() {
    if (customElements.get('model-viewer')) return Promise.resolve();
    if (arScript) return arScript;
    arScript = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.type = 'module';
      s.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('model-viewer failed'));
      document.head.appendChild(s);
    });
    return arScript;
  }
  async function openAR() {
    const id = KG.scene.currentDishId && KG.scene.currentDishId();
    const dish = id && KG.menuById[id];
    if (!dish || !dish.glbUrl) {
      toast('AR preview for this dish is coming soon! Drag on the plate to inspect it in 3D.', false);
      return;
    }
    try { await ensureViewer(); } catch (e) {
      toast('AR viewer could not load.', false);
      return;
    }
    $('#ar-title').textContent = dish.name;
    const viewer = $('#ar-model');
    viewer.setAttribute('src', dish.glbUrl);
    viewer.setAttribute('alt', dish.name);
    $('#ar-modal').hidden = false;
    $('#ar-scrim').hidden = false;
  }
  function closeAR() {
    $('#ar-modal').hidden = true;
    $('#ar-scrim').hidden = true;
  }

  function openReward() {
    if (!KG.engage || KG.engage.snapshot().done < 3) {
      toast('Complete all 3 explorer steps to unlock your reward!', false);
      return;
    }
    const reward = KG.config.reward || {};
    $('#reward-code').textContent = reward.code || 'KG3D-10OFF';
    $('#reward-detail').textContent = `${reward.title || '10% Off or Free Cold Coffee'} — ${reward.detail || 'Demo reward for dine-in.'}`;
    $('#reward-modal').hidden = false;
    $('#reward-scrim').hidden = false;
    KG.engage.markRewardSeen();
  }

  function closeReward() {
    $('#reward-modal').hidden = true;
    $('#reward-scrim').hidden = true;
  }

  async function copyReward() {
    const code = $('#reward-code').textContent;
    const markCopied = () => {
      $('#reward-copy').textContent = 'Copied';
      setTimeout(() => { $('#reward-copy').textContent = 'Copy code'; }, 1600);
    };
    try {
      await navigator.clipboard.writeText(code);
      markCopied();
      return;
    } catch (e) { /* fall through to a selectable fallback */ }
    const ta = document.createElement('textarea');
    ta.value = code;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    if (ok) markCopied();
    else {
      const range = document.createRange();
      range.selectNodeContents($('#reward-code'));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast('Copy this code: ' + code, false);
    }
  }
})();
