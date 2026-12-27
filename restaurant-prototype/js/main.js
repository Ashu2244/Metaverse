/* =============================================================================
 * main.js — homepage ⇄ 3D view controller
 * -----------------------------------------------------------------------------
 * The homepage shows only the restaurant name and a "See in 3D" button. The 3D
 * restaurant is built on first open (behind a curtain), paused while the
 * homepage is showing, and resumed instantly on the next open. Menu, chat and
 * cart overlays live in ui.js.
 * ========================================================================== */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const touch = matchMedia('(pointer:coarse)').matches;
  let built = false;
  let hintTimer;

  const HINTS = {
    orbit: touch ? 'Drag to look around · tap a table to sit' : 'Drag to look around · click a glowing table to sit',
    walk: touch ? 'Use the joystick to walk · drag to look' : '<b>W A S D</b> to walk · drag to look · <b>Shift</b> to hurry',
  };

  function start() {
    KG.main.ready = true;
    KG.ui.init();
    bindHome();
    bindView();
    bindJoystick();
    if (KG.wantHub) {
      KG.wantHub = false;
      KG.ui.openHub();
    } else if (KG.wantOpen) open();
  }

  // ---------------------------------------------------------------------------
  // Homepage
  // ---------------------------------------------------------------------------
  function bindHome() {
    // Gentle 3D tilt on the photo card that follows the pointer (desktop only)
    const card = $('#hero-photo');
    if (!touch && card) {
      document.addEventListener('pointermove', (e) => {
        if (!$('#view').hidden) return;
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        card.style.transform = `perspective(900px) rotateY(${-8 + x * 10}deg) rotateX(${y * -8}deg)`;
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Opening / closing the 3D view
  // ---------------------------------------------------------------------------
  function open() {
    KG.wantOpen = false;
    const view = $('#view');
    view.hidden = false;
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      document.body.classList.add('in-3d'); // next frame so the fade runs
      window.scrollTo(0, 0);
    });

    if (!built) {
      const curtain = $('#curtain');
      curtain.hidden = false;
      $('#bar-fill').style.width = '70%';
      $('#curtain-status').textContent = 'Setting the tables…';
      // let the curtain paint before the (synchronous) scene build
      requestAnimationFrame(() =>
        setTimeout(async () => {
          const fill = $('#bar-fill');
          const status = $('#curtain-status');
          status.textContent = 'Opening the doors…';
          fill.style.width = '46%';
          // Heavy 1k textures and plant models keep loading after the room is visible.
          const heavy = KG.assets && KG.assets.load(() => {});
          await KG.scene.init($('#stage'), sceneCallbacks());
          const activeCafe = KG.getActiveCafe && KG.getActiveCafe();
          if (activeCafe && KG.scene.applyCafeTheme) KG.scene.applyCafeTheme(activeCafe.theme, activeCafe.id);
          if (activeCafe && KG.kitchen && KG.kitchen.setCafe) KG.kitchen.setCafe(activeCafe);
          if (heavy && heavy.then) {
            heavy.then(() => KG.scene.upgradeFromAssets && KG.scene.upgradeFromAssets())
              .catch((err) => console.warn('Background textures skipped.', err));
          }
          built = true;
          fill.style.width = '100%';
          status.textContent = 'Welcome in!';
          curtain.classList.add('gone');
          // Show the room before staff models and the rest of the cast finish.
          requestAnimationFrame(() => {
            curtain.hidden = true;
            curtain.classList.remove('gone');
            KG.people.init({
              onWaiterClick: () => KG.ui.openChat(),
              onGuestClick: (id) => KG.ui.openDiner(id),
            });
            if (KG.assets && KG.assets.pendingPeople) {
              KG.assets.pendingPeople.then(() => {
                KG.people.upgradeModels && KG.people.upgradeModels();
                KG.kitchen.upgradeModels && KG.kitchen.upgradeModels();
              });
            }
          });
          enterScene(true);
        }, 40)
      );
    } else {
      KG.scene.resume();
      enterScene(false);
    }
  }

  function enterCafe(cafeId) {
    if (cafeId && KG.setActiveCafe) KG.setActiveCafe(cafeId);
    open();
    const visit = KG.engage && KG.engage.visitCafe && KG.engage.visitCafe(KG.activeCafeId);
    if (visit && visit.fresh && visit.bonus > 0) {
      setTimeout(() => {
        KG.audio && KG.audio.chime && KG.audio.chime(true);
        showHint(`Welcome to ${KG.config.restaurantName}! +${visit.bonus} Foodie Coins bonus`);
      }, 1200);
    }
  }

  function enterScene(first) {
    setSound(true);
    KG.engage && KG.engage.track('visits');
    if (KG.scene.getSeated()) return; // came back while still sitting at a table
    setMode('orbit', true);
    KG.scene.intro();
    showHint(HINTS.orbit);
    setTimeout(() => {
      KG.people.waiter.wave();
      KG.people.waiter.say(first ? `Welcome to ${KG.config.restaurantName}! 🙏 Tap a glowing table to sit` : `Welcome back to ${KG.config.restaurantName}! 🙏`, 4.5);
    }, first ? 2600 : 1600);
  }

  /** Scene → UI glue for table hover, sitting down and standing up. */
  function sceneCallbacks() {
    return {
      onHoverTable: (info) => KG.ui.hoverTable(info),
      onOccupied: (id) => showHint(`Table ${id} is taken — pick a glowing table`),
      onMenuTent: () => KG.ui.openMenu(),
      onSeatStart: () => {
        KG.ui.hoverTable(null);
        $('#joystick').hidden = true;
        $('#hint').classList.remove('show');
      },
      onSeated: (id) => {
        KG.ui.seated(id);
        showHint(touch ? 'Drag to look around your table' : 'Drag to look around your table · scroll to zoom');
        KG.people.waiter.goToTable(id, () => {
          KG.people.waiter.wave();
          KG.people.waiter.say(`Welcome to table ${id}! Tap “Open Menu” when you're ready 🙂`, 4.5);
        });
      },
      onStood: () => {
        KG.ui.stood();
        KG.people.waiter.goHome();
        setMode(KG.scene.getMode(), true);
      },
      onKitchen: (on) => KG.ui.setKitchen(on),
      onFrame: () => {},
    };
  }

  function close() {
    setSound(false);
    KG.ui.closeAll();
    KG.ui.setKitchen(false);
    $('#joystick').hidden = true;
    $('#waiter-bubble').hidden = true;
    document.body.classList.remove('in-3d');
    setTimeout(() => {
      $('#view').hidden = true;
      KG.scene.pause();
    }, 450);
  }

  // ---------------------------------------------------------------------------
  // 3D view controls
  // ---------------------------------------------------------------------------
  function bindView() {
    $('#home-btn').addEventListener('click', () => {
      KG.ui.openHub && KG.ui.openHub();
    });
    document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $('#sound-btn').addEventListener('click', () => setSound(!KG.audio.isPlaying()));
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || $('#view').hidden) return;
      if (KG.ui.closeTop()) return;
      if (KG.scene.getSeated()) KG.scene.standUp();
      else if (KG.scene.inKitchen()) KG.scene.backToDining();
      else close();
    });
  }

  function setMode(m, silent) {
    if (!silent && KG.scene.getSeated()) return showHint('Stand up first to look around or walk');
    if (!silent && KG.scene.inKitchen()) {
      KG.scene.backToDining();
      return;
    }
    const actual = silent ? m : KG.scene.setMode(m);
    document.querySelectorAll('[data-mode]').forEach((b) => {
      const on = b.dataset.mode === actual;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    $('#joystick').hidden = !(actual === 'walk' && touch);
    if (!silent) showHint(HINTS[actual]);
  }

  function setSound(on) {
    on ? KG.audio.start() : KG.audio.stop();
    $('#sound-btn').classList.toggle('on', on);
  }

  function showHint(html) {
    const h = $('#hint');
    h.innerHTML = html;
    h.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => h.classList.remove('show'), 5000);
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

  KG.main = { start, open, enterCafe, openHub: () => KG.ui.openHub(), ready: false };
})();
