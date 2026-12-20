/* =============================================================================
 * game.js — Gamification layer
 * -----------------------------------------------------------------------------
 * Coins, quests, levels and real rewards:
 *   • quests are completed by exploring (sit, chat, preview dishes, walk,
 *     find hidden golden spoons, place an order)
 *   • coins raise your level: Guest → Regular → Foodie → VIP
 *   • every level unlocks a discount code that is applied in the cart and
 *     included in the WhatsApp order so the restaurant can honour it
 * Progress is saved in localStorage.
 *
 * KG.game.init(hooks)       hooks: { toast, onReward(discount) }
 * KG.game.track(event, arg) events: sit | hello | preview(dishId) | order
 * ========================================================================== */
(function () {
  const T = THREE;
  const G = (KG.game = {});
  const STORAGE_KEY = 'kg-game-v1';
  const $ = (s) => document.querySelector(s);

  const QUESTS = [
    { id: 'sit', icon: '🪑', title: 'Take a seat', desc: 'Sit at any glowing table', coins: 20, goal: 1 },
    { id: 'hello', icon: '👋', title: 'Say hello to Arjun', desc: 'Send a message to the waiter (or click him)', coins: 15, goal: 1 },
    { id: 'taste', icon: '👀', title: 'Taste with your eyes', desc: 'Preview 3 different dishes in 3D', coins: 30, goal: 3 },
    { id: 'critic', icon: '🧐', title: 'Food critic', desc: 'Preview all 5 dishes', coins: 40, goal: 5 },
    { id: 'explorer', icon: '🚶', title: 'Explorer', desc: 'Walk 30 m around the restaurant in Walk mode', coins: 30, goal: 30 },
    { id: 'spoons', icon: '🥄', title: 'Golden spoon hunt', desc: 'Find the 3 hidden golden spoons (+10 each)', coins: 45, goal: 3 },
    { id: 'order', icon: '🧾', title: 'First order', desc: 'Place an order via WhatsApp', coins: 50, goal: 1 },
  ];

  const LEVELS = [
    { name: 'Guest', min: 0, icon: '🙂', reward: null },
    { name: 'Regular', min: 50, icon: '⭐', reward: { code: 'KGREG5', rate: 0.05 } },
    { name: 'Foodie', min: 120, icon: '🍽️', reward: { code: 'KGFOODIE10', rate: 0.1 } },
    { name: 'VIP', min: 220, icon: '👑', reward: { code: 'KGVIP15', rate: 0.15 } },
  ];

  // Hidden spoons — world positions chosen to reward curious exploring
  const SPOONS = [
    { id: 'bar', pos: [3.15, 1.12, -8.35], hint: 'on the counter by the entrance' },
    { id: 'buddha', pos: [-3.05, 0.14, -9.45], hint: "at the Buddha statue's feet near the door" },
    { id: 'planter', pos: [3.2, 1.0, 6.15], hint: 'in the last planter box behind the red velvet seats' },
  ];

  let state = load();
  let hooks = {};
  let lastWalk = 0;

  function load() {
    const fresh = { coins: 0, progress: {}, done: {}, seen: [], spoons: [] };
    try {
      const s = Object.assign(fresh, JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
      s.spoons = s.spoons.filter((id) => SPOONS.some((sp) => sp.id === id)); // spoons can move between versions
      return s;
    } catch (e) {
      return fresh;
    }
  }
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };

  const levelOf = (coins) => [...LEVELS].reverse().find((l) => coins >= l.min);
  const nextLevel = (coins) => LEVELS.find((l) => l.min > coins) || null;

  G.reward = function () {
    const lvl = levelOf(state.coins);
    return lvl.reward ? { ...lvl.reward, label: `${lvl.name} reward` } : null;
  };

  // ---------------------------------------------------------------------------
  // Coins, quest progress, level-ups
  // ---------------------------------------------------------------------------
  function addCoins(n, from) {
    const before = levelOf(state.coins);
    state.coins += n;
    save();
    flyCoins(n, from);
    renderHUD();
    const after = levelOf(state.coins);
    if (after !== before) {
      setTimeout(() => {
        celebrate(`${after.icon} Level up: ${after.name}!`, after.reward ? `Unlocked ${Math.round(after.reward.rate * 100)}% off — code ${after.reward.code}` : '', true);
        hooks.onReward && hooks.onReward(G.reward());
      }, 1400);
    }
  }

  function progress(id, value, absolute = false) {
    const q = QUESTS.find((x) => x.id === id);
    if (!q || state.done[id]) return;
    const cur = state.progress[id] || 0;
    const next = Math.min(q.goal, absolute ? Math.max(cur, value) : cur + value);
    if (next === cur) return;
    state.progress[id] = next;
    if (next >= q.goal) {
      state.done[id] = true;
      save();
      celebrate(`${q.icon} Quest complete: ${q.title}`, `+${q.coins} coins`);
      addCoins(q.coins);
    } else {
      save();
    }
    renderQuests();
  }

  G.track = function (event, arg) {
    if (event === 'sit') progress('sit', 1);
    if (event === 'hello') progress('hello', 1);
    if (event === 'order') progress('order', 1);
    if (event === 'preview' && arg && !state.seen.includes(arg)) {
      state.seen.push(arg);
      save();
      progress('taste', state.seen.length, true);
      progress('critic', state.seen.length, true);
    }
  };

  // ---------------------------------------------------------------------------
  // Golden spoon collectibles (3D)
  // ---------------------------------------------------------------------------
  function makeSpoon() {
    const gold = new T.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, emissive: 0x7a5200, emissiveIntensity: 0.7 });
    const g = new T.Group();
    const bowl = new T.Mesh(new T.SphereGeometry(0.05, 20, 12), gold);
    bowl.scale.set(1, 0.32, 1.35);
    bowl.position.z = 0.1;
    const handle = new T.Mesh(new T.CylinderGeometry(0.008, 0.012, 0.22, 10), gold);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = -0.05;
    g.add(bowl, handle);
    g.rotation.x = -0.5;
    const wrap = new T.Group();
    wrap.add(g);
    // soft glow + generous invisible hit-area so it's easy to tap on phones
    const glow = new T.Sprite(new T.SpriteMaterial({ map: KG.textures.softDot(), color: 0xffd36b, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
    glow.scale.setScalar(0.55);
    wrap.add(glow);
    const hit = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    wrap.add(hit);
    wrap.scale.setScalar(1.3);
    return wrap;
  }

  function spawnSpoons() {
    const live = [];
    SPOONS.forEach((s, i) => {
      if (state.spoons.includes(s.id)) return;
      const obj = makeSpoon();
      obj.position.set(...s.pos);
      const entry = { s, obj, base: s.pos[1], collecting: 0, seed: i * 2.1 };
      KG.scene.add(obj, () => collect(entry));
      live.push(entry);
    });

    KG.scene.onUpdate((dt, time) => {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i];
        if (e.collecting > 0) {
          e.collecting += dt;
          const k = e.collecting / 0.8;
          e.obj.rotation.y += dt * 20;
          e.obj.position.y = e.base + k * 0.8;
          e.obj.scale.setScalar(1.3 * (1 + k * 0.6) * Math.max(0, 1 - k * k));
          if (k >= 1) {
            KG.scene.remove(e.obj);
            live.splice(i, 1);
          }
        } else {
          e.obj.rotation.y += dt * 1.6;
          e.obj.position.y = e.base + Math.sin(time * 2 + e.seed) * 0.04;
        }
      }
    });
  }

  function collect(entry) {
    if (entry.collecting || state.spoons.includes(entry.s.id)) return;
    entry.collecting = 0.0001;
    KG.scene.remove(entry.obj); // stop further clicks…
    KG.scene.add(entry.obj);    // …but keep animating the pickup
    state.spoons.push(entry.s.id);
    save();
    const left = SPOONS.length - state.spoons.length;
    hooks.toast && hooks.toast(left ? `🥄 Golden spoon found! ${left} more hidden…` : '🥄 All golden spoons found!');
    addCoins(10);
    progress('spoons', state.spoons.length, true);
  }

  G.spoonHint = function () {
    const next = SPOONS.find((s) => !state.spoons.includes(s.id));
    return next ? `Psst… one golden spoon is hidden ${next.hint} ✨` : 'You already found all the golden spoons! 🏆';
  };

  // ---------------------------------------------------------------------------
  // UI: HUD, quest panel, celebrations
  // ---------------------------------------------------------------------------
  function renderHUD() {
    const lvl = levelOf(state.coins);
    $('#hud-coins').textContent = state.coins;
    $('#hud-level').textContent = lvl.name;
  }

  function renderQuests() {
    const lvl = levelOf(state.coins);
    const nxt = nextLevel(state.coins);
    const pct = nxt ? ((state.coins - lvl.min) / (nxt.min - lvl.min)) * 100 : 100;
    const reward = G.reward();
    $('#level-card').innerHTML = `
      <div class="lvl-row"><span class="lvl-icon">${lvl.icon}</span>
        <div><strong>${lvl.name}</strong><small>${state.coins} coins${nxt ? ` · ${nxt.min - state.coins} to ${nxt.name}` : ' · max level!'}</small></div></div>
      <div class="bar"><span style="width:${pct}%"></span></div>
      ${reward ? `<div class="coupon">🎟️ <b>${reward.code}</b> · ${Math.round(reward.rate * 100)}% off — auto-applied to your order</div>` : `<div class="coupon dim">🎟️ Reach <b>Regular</b> to unlock 5% off</div>`}`;

    $('#quest-list').innerHTML = QUESTS.map((q) => {
      const p = state.progress[q.id] || 0;
      const done = !!state.done[q.id];
      const val = q.id === 'explorer' ? Math.floor(p) : p;
      return `
        <div class="quest ${done ? 'done' : ''}">
          <span class="q-icon">${done ? '✅' : q.icon}</span>
          <div class="q-body">
            <strong>${q.title}</strong><small>${q.desc}</small>
            <div class="bar thin"><span style="width:${(p / q.goal) * 100}%"></span></div>
          </div>
          <span class="q-coins">${done ? 'Done' : `+${q.coins} 🪙`}<small>${done ? '' : `${val}/${q.goal}`}</small></span>
        </div>`;
    }).join('');
  }

  function flyCoins(n, from) {
    const el = document.createElement('div');
    el.className = 'coin-fly';
    el.textContent = `+${n} 🪙`;
    const hud = $('#hud-btn').getBoundingClientRect();
    el.style.left = (from ? from.x : innerWidth / 2) + 'px';
    el.style.top = (from ? from.y : innerHeight / 2) + 'px';
    document.body.appendChild(el);
    requestAnimationFrame(() => {
      el.style.left = hud.left + hud.width / 2 + 'px';
      el.style.top = hud.top + hud.height / 2 + 'px';
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%,-50%) scale(0.6)';
    });
    setTimeout(() => el.remove(), 1300);
    const btn = $('#hud-btn');
    btn.classList.remove('bump');
    void btn.offsetWidth;
    btn.classList.add('bump');
  }

  const queue = [];
  let showing = false;
  function celebrate(title, sub, big = false) {
    queue.push({ title, sub, big });
    if (!showing) nextCelebration();
  }

  function nextCelebration() {
    const c = queue.shift();
    if (!c) { showing = false; return; }
    showing = true;
    const el = $('#achievement');
    el.innerHTML = `<strong>${c.title}</strong>${c.sub ? `<small>${c.sub}</small>` : ''}`;
    el.classList.toggle('big', c.big);
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    confetti(c.big ? 90 : 40);
    KG.audio && KG.audio.chime && KG.audio.chime(c.big);
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; nextCelebration(); }, 350);
    }, c.big ? 3600 : 2400);
  }

  function confetti(n) {
    const colors = ['#f4b860', '#3fbf7f', '#ff7a6b', '#ffd79a', '#9ff0c4', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      p.style.left = 50 + (Math.random() - 0.5) * 60 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', (Math.random() - 0.5) * 300 + 'px');
      p.style.setProperty('--rot', Math.random() * 720 + 'deg');
      p.style.animationDelay = Math.random() * 0.25 + 's';
      p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 3200);
    }
  }

  function openQuests() {
    renderQuests();
    $('#quest-panel').classList.add('open');
    $('#quest-panel').setAttribute('aria-hidden', 'false');
  }
  function closeQuests() {
    $('#quest-panel').classList.remove('open');
    $('#quest-panel').setAttribute('aria-hidden', 'true');
  }
  G.openQuests = openQuests;
  G.closeQuests = closeQuests;
  G.isQuestsOpen = () => $('#quest-panel').classList.contains('open');

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  G.init = function (h = {}) {
    hooks = h;
    renderHUD();
    renderQuests();
    spawnSpoons();
    hooks.onReward && hooks.onReward(G.reward());

    $('#hud-btn').addEventListener('click', () => (G.isQuestsOpen() ? closeQuests() : openQuests()));
    $('#quest-close').addEventListener('click', closeQuests);
    $('#quest-reset').addEventListener('click', () => {
      if (!confirm('Reset all coins, quests and spoons?')) return;
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    });

    // Explorer quest: poll walk distance (cheap) a few times a second
    let acc = 0;
    KG.scene.onUpdate((dt) => {
      acc += dt;
      if (acc < 0.5) return;
      acc = 0;
      const d = KG.scene.getWalkDistance();
      if (d - lastWalk >= 1) {
        const add = d - lastWalk;
        lastWalk = d;
        progress('explorer', add);
      }
    });
  };
})();
