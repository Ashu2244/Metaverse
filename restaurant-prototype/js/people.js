/* =============================================================================
 * people.js — Natural stylized-realistic waiter, chefs & seated guests
 * -----------------------------------------------------------------------------
 * Redesigned with warm, human proportions (tapered torso, sloped shoulders,
 * proper neck, ears, subtle nose bridge, eyes with pupils & blink, eyebrows,
 * warm smile, tailored hair/turban/beard, natural seated & standing poses).
 * Soft matte fabric/skin materials (roughness 0.68–0.88, metalness 0.0).
 *
 * KG.people.init(hooks)           hooks: { onWaiterClick, onGuestClick }
 * KG.people.waiter.goToTable(id)  walk to the guest's table and greet
 * KG.people.waiter.goHome()       walk back to the counter
 * KG.people.waiter.say(text)      speech bubble + talking animation
 * KG.people.waiter.serve()        tray-offering gesture
 * ========================================================================== */
(function () {
  const T = THREE;
  const P = (KG.people = {});

  const skinMat = (color) =>
    new T.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.0 });
  const clothMat = (color, roughness = 0.84) =>
    new T.MeshStandardMaterial({ color, roughness, metalness: 0.0 });
  const hairMat = (color) =>
    new T.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.0 });

  function part(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function joint(x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    return g;
  }

  // Tapered human torso lathe profile (natural waist → ribcage → sloped shoulders)
  const TORSO_GEO = (() => {
    const pts = [
      new T.Vector2(0.01, -0.22),
      new T.Vector2(0.145, -0.21),
      new T.Vector2(0.142, -0.06),
      new T.Vector2(0.165, 0.11),
      new T.Vector2(0.185, 0.22),
      new T.Vector2(0.155, 0.27),
      new T.Vector2(0.068, 0.295),
      new T.Vector2(0.01, 0.30),
    ];
    return new T.LatheGeometry(pts, 20);
  })();

  /** Build a warm, natural-looking human (~1.72 m tall, faces +z). */
  function createPerson(o) {
    const skin = skinMat(o.skin || 0xc48b63);
    const skinWarm = skinMat(o.cheek || 0xb97856);
    const top = clothMat(o.vest || o.shirt || 0xf2efe8, 0.82);
    const sleeve = clothMat(o.shirt || 0xf2efe8, 0.82);
    const pants = clothMat(o.pants || 0x22262e, 0.85);
    const shoes = clothMat(o.shoes || 0x1c1816, 0.65);
    const hair = hairMat(o.hair || 0x1c130e);
    const isFemale = !!o.female;

    const root = new T.Group();
    const body = new T.Group();
    root.add(body);

    // ---- Legs ----
    const legs = [-0.092, 0.092].map((x) => {
      const hip = joint(x, 0.89, 0);
      hip.add(part(new T.CapsuleGeometry(0.068, 0.30, 5, 10), pants, 0, -0.21, 0));
      const knee = joint(0, -0.43, 0);
      knee.add(part(new T.CapsuleGeometry(0.056, 0.30, 5, 10), pants, 0, -0.20, 0));
      // Shoe (rounded toe)
      const shoe = part(new T.CapsuleGeometry(0.044, 0.12, 4, 8), shoes, 0, -0.415, 0.05, Math.PI / 2);
      shoe.scale.set(1.05, 1, 0.72);
      knee.add(shoe);
      hip.add(knee);
      body.add(hip);
      return { hip, knee };
    });

    // ---- Pelvis / waist ----
    const pelvis = part(new T.CylinderGeometry(isFemale ? 0.155 : 0.148, isFemale ? 0.165 : 0.145, 0.17, 16), o.kurta ? top : pants, 0, 0.94, 0);
    pelvis.scale.set(1.06, 1, 0.76);
    body.add(pelvis);

    // ---- Torso ----
    const torso = part(TORSO_GEO, top, 0, 1.24, 0);
    torso.scale.set(isFemale ? 0.94 : 1.02, 1.0, isFemale ? 0.68 : 0.72);
    body.add(torso);

    // Optional kurta hem / dupatta scarf
    if (o.kurta) {
      const hem = part(new T.CylinderGeometry(0.152, 0.185, 0.34, 16), top, 0, 0.82, 0);
      hem.scale.set(1.05, 1, 0.76);
      body.add(hem);
    }
    if (o.scarf) {
      const sc = clothMat(o.scarf, 0.86);
      body.add(part(new T.BoxGeometry(0.08, 0.42, 0.025), sc, -0.1, 1.27, 0.12, -0.06, 0.15, -0.12));
      body.add(part(new T.TorusGeometry(0.085, 0.022, 8, 16, Math.PI * 1.1), sc, 0, 1.49, 0.02, Math.PI / 2 - 0.15, 0, 0));
    }

    // Subtle collar / shirt neckline
    body.add(part(new T.TorusGeometry(0.068, 0.015, 6, 14), sleeve, 0, 1.50, 0.005, Math.PI / 2, 0, 0));

    // Waiter vest front + bowtie + name badge
    if (o.vest) {
      body.add(part(new T.BoxGeometry(0.095, 0.27, 0.02), sleeve, 0, 1.37, 0.118));
      body.add(part(new T.BoxGeometry(0.072, 0.026, 0.025), clothMat(0x18181c, 0.7), 0, 1.485, 0.132));
      body.add(part(new T.SphereGeometry(0.014, 8, 6), clothMat(0x18181c, 0.7), 0, 1.485, 0.142));
      // Gold badge
      body.add(part(new T.BoxGeometry(0.056, 0.018, 0.006), new T.MeshStandardMaterial({ color: 0xd9b060, metalness: 0.65, roughness: 0.32 }), 0.085, 1.39, 0.128));
    }

    // Chef double-breasted buttons
    if (o.chefCoat) {
      const btn = clothMat(0x2d2d32, 0.6);
      [1.22, 1.30, 1.38].forEach((by) => {
        [-0.04, 0.04].forEach((bx) => body.add(part(new T.SphereGeometry(0.0085, 8, 6), btn, bx, by, 0.122)));
      });
    }

    // Apron
    if (o.apron) {
      const ap = clothMat(o.apron, 0.88);
      const skirt = part(new T.BoxGeometry(0.32, 0.46, 0.022), ap, 0, 0.82, 0.122, -0.05);
      body.add(skirt);
      body.add(part(new T.BoxGeometry(0.34, 0.036, 0.22), ap, 0, 1.05, 0));
    }

    // ---- Sloped shoulders & arms ----
    const shoulderX = isFemale ? 0.195 : 0.215;
    const arms = [-1, 1].map((side) => {
      const shoulder = joint(side * shoulderX, 1.45, 0);
      // Shoulder cap for smooth silhouette
      shoulder.add(part(new T.SphereGeometry(0.058, 10, 8), sleeve, 0, 0, 0));
      shoulder.add(part(new T.CapsuleGeometry(0.048, 0.22, 5, 10), sleeve, 0, -0.145, 0));
      const elbow = joint(0, -0.27, 0);
      elbow.add(part(new T.CapsuleGeometry(0.042, 0.20, 5, 10), o.shortSleeve ? skin : sleeve, 0, -0.13, 0));
      // Natural palm/hand
      const hand = part(new T.SphereGeometry(0.038, 10, 8), skin, 0, -0.27, 0.008);
      hand.scale.set(0.85, 1.15, 0.65);
      elbow.add(hand);
      shoulder.add(elbow);
      shoulder.rotation.z = side * 0.07;
      body.add(shoulder);
      return { shoulder, elbow };
    });

    // ---- Neck & naturally proportioned head ----
    const neck = joint(0, 1.51, 0);
    neck.add(part(new T.CylinderGeometry(0.048, 0.056, 0.11, 12), skin, 0, 0.045, 0));

    const headG = new T.Group();
    headG.position.set(0, 0.185, 0.008);
    neck.add(headG);

    // Cranium + tapered jawline
    const head = part(new T.SphereGeometry(0.108, 22, 18), skin, 0, 0.01, 0);
    head.scale.set(0.88, 1.04, 0.96);
    headG.add(head);

    // Ears
    [-0.094, 0.094].forEach((ex) => {
      const ear = part(new T.SphereGeometry(0.022, 8, 6), skin, ex, 0.002, -0.008);
      ear.scale.set(0.45, 1.1, 0.72);
      headG.add(ear);
    });

    // Subtle nose bridge + tip
    const nose = part(new T.CapsuleGeometry(0.011, 0.028, 4, 6), skin, 0, -0.005, 0.101, 0.16);
    nose.scale.set(0.95, 1, 0.85);
    headG.add(nose);

    // Warm subtle cheeks
    [-0.048, 0.048].forEach((cx) => {
      const ch = part(new T.SphereGeometry(0.02, 8, 6), skinWarm, cx, -0.022, 0.084);
      ch.scale.set(1.1, 0.7, 0.3);
      ch.castShadow = false;
      headG.add(ch);
    });

    // Eyes: sclera + dark iris/pupil + blink group
    const scleraMat = new T.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.35, metalness: 0 });
    const pupilMat = new T.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.25, metalness: 0 });
    const eyes = [-0.036, 0.036].map((ex) => {
      const eg = joint(ex, 0.022, 0.089);
      const sc = part(new T.SphereGeometry(0.0135, 10, 8), scleraMat, 0, 0, 0);
      sc.scale.set(1.18, 0.76, 0.55);
      sc.castShadow = false;
      const pu = part(new T.SphereGeometry(0.0075, 8, 6), pupilMat, 0, 0, 0.0058);
      pu.scale.set(1, 1, 0.5);
      pu.castShadow = false;
      eg.add(sc, pu);
      headG.add(eg);
      return eg;
    });

    // Expressive eyebrows
    [-0.036, 0.036].forEach((ex, idx) => {
      const brow = part(new T.CapsuleGeometry(0.0042, 0.024, 3, 5), hair, ex, 0.044, 0.092, 0, 0, Math.PI / 2 + (idx ? -0.08 : 0.08));
      brow.castShadow = false;
      headG.add(brow);
    });

    // Friendly warm smile
    const lipMat = clothMat(isFemale ? 0x9f4e4c : 0x86473d, 0.68);
    const smile = part(new T.TorusGeometry(0.022, 0.0046, 6, 12, Math.PI), lipMat, 0, -0.044, 0.089, 0.15, 0, Math.PI);
    smile.castShadow = false;
    headG.add(smile);

    // Optional facial hair
    if (o.mustache) {
      headG.add(part(new T.CapsuleGeometry(0.007, 0.038, 3, 6), hair, 0, -0.028, 0.095, 0, 0, Math.PI / 2));
    }
    if (o.beard) {
      const bd = part(new T.SphereGeometry(0.072, 12, 10), hair, 0, -0.056, 0.042);
      bd.scale.set(1.02, 0.92, 0.85);
      headG.add(bd);
    }

    // ---- Hair / Turban ----
    if (o.turban) {
      const tMat = clothMat(o.turban, 0.82);
      const wrap1 = part(new T.SphereGeometry(0.118, 18, 14), tMat, 0, 0.048, -0.004);
      wrap1.scale.set(1.02, 0.86, 1.05);
      const wrap2 = part(new T.TorusGeometry(0.102, 0.026, 8, 20), tMat, 0, 0.042, 0.002, Math.PI / 2 - 0.16, 0, 0);
      const knot = part(new T.SphereGeometry(0.044, 10, 8), tMat, 0, 0.105, 0.052);
      knot.scale.set(0.95, 0.72, 0.9);
      headG.add(wrap1, wrap2, knot);
    } else {
      // Base hair dome
      const cap = part(new T.SphereGeometry(0.113, 18, 12, 0, Math.PI * 2, 0, Math.PI * (o.longHair ? 0.60 : 0.52)), hair, 0, 0.022, -0.012, -0.22);
      cap.scale.set(0.90, 1.02, 0.98);
      headG.add(cap);

      // Soft front side-part volume
      if (!o.chefHat) {
        const front = part(new T.CapsuleGeometry(0.032, 0.095, 5, 8), hair, isFemale ? -0.012 : 0.01, 0.088, 0.042, 0.15, 0.15, Math.PI / 2 - 0.12);
        front.scale.set(0.9, 0.95, 0.65);
        headG.add(front);
      }

      // Long hair / bun for female guests
      if (o.longHair) {
        const back = part(new T.CapsuleGeometry(0.082, 0.16, 5, 10), hair, 0, -0.055, -0.068, 0.08);
        back.scale.set(0.98, 1, 0.68);
        headG.add(back);
      }
      if (o.bun) {
        const bn = part(new T.SphereGeometry(0.046, 12, 10), hair, 0, 0.01, -0.118);
        headG.add(bn);
      }
    }

    body.add(neck);

    // Subtle grounded contact-shadow disc beneath character feet
    if (!o.noShadowDisc) {
      const shTex = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const ctx = c.getContext('2d');
        const grd = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
        grd.addColorStop(0, 'rgba(0,0,0,0.42)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();
      const disc = new T.Mesh(
        new T.PlaneGeometry(0.56, 0.56),
        new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.7 })
      );
      disc.name = 'char-shadow';
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.008;
      root.add(disc);
    }

    return {
      root,
      body,
      legs,
      arms,
      neck,
      head: headG,
      eyes,
      blinkT: 2 + Math.random() * 4,
      blinkAnim: 0,
      gltf: false,
    };
  }

  /** Standing chef used by the open kitchen. */
  P.makeChef = (look) => createPerson({ ...look, chefCoat: true, chefHat: true });

  function updateBlink(p, dt) {
    if (!p.eyes) return;
    if (p.blinkAnim > 0) {
      p.blinkAnim = Math.max(0, p.blinkAnim - dt * 6);
      const sy = Math.abs(Math.cos(p.blinkAnim * Math.PI));
      const clamped = Math.max(0.12, sy);
      p.eyes.forEach((e) => (e.scale.y = clamped));
    } else {
      p.blinkT -= dt;
      if (p.blinkT <= 0) {
        p.blinkAnim = 1;
        p.blinkT = 3.2 + Math.random() * 4.5;
      }
    }
  }
  P.updateBlink = updateBlink;

  function seatedPose(p) {
    p.root.position.y = -0.39;
    const sh = p.root.getObjectByName('char-shadow');
    if (sh) sh.visible = false;
    p.legs.forEach((l) => {
      l.hip.rotation.x = -Math.PI / 2 + 0.05;
      l.knee.rotation.x = Math.PI / 2 - 0.05;
    });
  }

  // ---------------------------------------------------------------------------
  // Waiter Arjun
  // ---------------------------------------------------------------------------
  const HOME = new T.Vector3(1.5, 0, -6.9);
  const AISLE_X = 0;

  function createWaiter(onClick) {
    const p = createPerson({
      skin: 0xb97e57,
      cheek: 0xb06e4d,
      vest: 0x222228,
      shirt: 0xf4f1ea,
      apron: 0x2a2623,
      pants: 0x1e2026,
      hair: 0x160f0b,
      mustache: true,
    });

    const tray = new T.Group();
    tray.add(part(new T.CylinderGeometry(0.17, 0.17, 0.012, 28), new T.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.85, roughness: 0.25 })));
    const glass = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.08 });
    tray.add(part(new T.CylinderGeometry(0.03, 0.026, 0.1, 14), glass, 0.06, 0.056, 0.02));
    tray.add(part(new T.CylinderGeometry(0.03, 0.026, 0.1, 14), glass, -0.05, 0.056, -0.04));
    tray.position.set(0, -0.28, 0.08);
    tray.rotation.x = 1.62;
    p.arms[0].elbow.add(tray);

    p.root.position.copy(HOME);
    p.root.rotation.y = 0;
    KG.scene.add(p.root, onClick || undefined);

    return {
      p,
      path: [],
      state: 'idle',
      gestureT: 0,
      phase: 0,
      speed: 1.5,
      facing: null,
      onArrive: null,
      stop: HOME_STOP,
    };
  }

  const V = (x, z) => new T.Vector3(x, 0, z);
  const exitRoute = (stop) => [V(AISLE_X, stop.z)];
  const entryRoute = (stop) => [V(AISLE_X, stop.z), V(stop.x, stop.z)];
  const HOME_STOP = { x: HOME.x, z: HOME.z };

  function tableStop(tableId) {
    const t = KG.scene.getTables().find((tb) => tb.id === tableId);
    if (!t) return HOME_STOP;
    // Stand slightly further back so Arjun's head stays well inside the viewport on shorter screens
    return { x: t.center.x - Math.sign(t.center.x) * 1.15, z: t.center.z - 2.85 };
  }

  function updateWaiter(w, dt, time) {
    const { p } = w;
    const r = p.root;
    updateBlink(p, dt);

    if (w.path.length) {
      const target = w.path[0];
      const dx = target.x - r.position.x, dz = target.z - r.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) {
        w.path.shift();
        if (!w.path.length) {
          w.state = 'idle';
          const cb = w.onArrive;
          w.onArrive = null;
          cb && cb();
        }
      } else {
        const step = Math.min(dist, w.speed * dt);
        r.position.x += (dx / dist) * step;
        r.position.z += (dz / dist) * step;
        const want = Math.atan2(dx, dz);
        let diff = want - r.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        r.rotation.y += diff * Math.min(1, dt * 10);
        w.phase += dt * w.speed * 5.0;
        w.state = 'walk';
      }
    } else if (w.facing) {
      const want = Math.atan2(w.facing.x - r.position.x, w.facing.z - r.position.z);
      let diff = want - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * Math.min(1, dt * 5);
    }

    const [legL, legR] = p.legs;
    const [armL, armR] = p.arms;
    const walking = w.state === 'walk';
    const s = Math.sin(w.phase);
    const lerp = (obj, key, v, k = 10) => (obj[key] += (v - obj[key]) * Math.min(1, dt * k));

    lerp(legL.hip.rotation, 'x', walking ? s * 0.48 : 0);
    lerp(legR.hip.rotation, 'x', walking ? -s * 0.48 : 0);
    lerp(legL.knee.rotation, 'x', walking ? Math.max(0, -s) * 0.65 : 0);
    lerp(legR.knee.rotation, 'x', walking ? Math.max(0, s) * 0.65 : 0);
    p.body.position.y = walking ? Math.abs(Math.cos(w.phase)) * 0.032 : Math.sin(time * 1.55) * 0.0055;

    lerp(armL.shoulder.rotation, 'x', walking ? -0.25 : -0.34);
    lerp(armL.elbow.rotation, 'x', -1.32);

    w.gestureT = Math.max(0, w.gestureT - dt);
    if (w.gestureT <= 0 && (w.state === 'talk' || w.state === 'wave' || w.state === 'serve')) w.state = 'idle';
    let shX = walking ? -s * 0.42 : 0, shZ = 0.07, elX = walking ? -0.22 : -0.1;
    if (w.state === 'talk') {
      shX = -0.5 + Math.sin(time * 5.6) * 0.14;
      elX = -0.85 + Math.sin(time * 8.2) * 0.18;
    } else if (w.state === 'wave') {
      shX = -0.4;
      shZ = 2.45;
      elX = -0.38 + Math.sin(time * 10) * 0.36;
    } else if (w.state === 'serve') {
      shX = -1.15;
      elX = -0.32;
    }
    lerp(armR.shoulder.rotation, 'x', shX, 8);
    lerp(armR.shoulder.rotation, 'z', shZ, 8);
    lerp(armR.elbow.rotation, 'x', elX, 8);

    const talking = w.state === 'talk';
    lerp(p.neck.rotation, 'x', talking ? Math.sin(time * 6.5) * 0.06 : Math.sin(time * 1.2) * 0.02, 6);
    lerp(p.neck.rotation, 'y', w.state === 'idle' && !w.facing ? Math.sin(time * 0.45) * 0.35 : 0, 3);
  }

  // ---------------------------------------------------------------------------
  // 6 Seated Guests
  // ---------------------------------------------------------------------------
  const GUESTS = [
    {
      id: 'meera', name: 'Meera', table: 2, side: 'back',
      look: { female: true, kurta: true, shirt: 0x8f3444, scarf: 0xe6c79c, pants: 0x2a2f3d, hair: 0x24160f, skin: 0xcf9b75, cheek: 0xc28062, longHair: true, bun: true },
      dish: 'kg-biryani',
      blurb: 'College group · sharing biryani',
      lines: {
        order: 'We ordered the Kitchen Garden Special Biryani — chicken, saffron, and it came with raita. Totally worth it.',
        food: 'Honestly really good. The biryani is fragrant and not oily. Spice is medium, we asked for extra raita.',
        best: 'If you like rice, get the Special Biryani. And a Cold Coffee after.',
        fallback: 'We come here after class. Ask me what we ordered, or what I would pick tonight.',
      },
    },
    {
      id: 'rohan', name: 'Rohan', table: 2, side: 'front',
      look: { shirt: 0x3b6e8c, shortSleeve: true, pants: 0x242830, hair: 0x16100c, skin: 0xb27d58, cheek: 0xa46c49 },
      dish: 'cold-coffee',
      blurb: 'College group · cold coffee',
      lines: {
        order: 'Just a Cold Coffee with Ice Cream. ₹90 and it is properly thick.',
        food: 'Food is solid. Hakka Noodles from the next table smelled amazing.',
        best: 'Cold Coffee, always. If you are hungry, add Special Pakoda.',
        fallback: 'I am the coffee person at this table. What do you want to know?',
      },
    },
    {
      id: 'harpreet', name: 'Harpreet', table: 4, side: 'back',
      look: { shirt: 0xd9a84e, pants: 0x2c2e34, hair: 0x16110c, skin: 0xa9724d, cheek: 0x9b623f, turban: 0x244c6e, beard: true, mustache: true },
      dish: 'paneer-tikka',
      blurb: 'Family dinner · Paneer Tikka',
      lines: {
        order: 'Paneer Tikka for the table. Kids finished it before the bread arrived!',
        food: 'Very good. Tikka is smoky, medium spicy, and the mint chutney is fresh.',
        best: 'Paneer Tikka tonight. If someone wants non-veg, the Special Biryani.',
        fallback: 'Family dinner. The tikka is the reason we keep coming back.',
      },
    },
    {
      id: 'ananya', name: 'Ananya', table: 7, side: 'back',
      look: { female: true, kurta: true, shirt: 0x2e6f52, scarf: 0xead4ae, pants: 0x252529, hair: 0x331f12, skin: 0xd9a884, cheek: 0xc98b6c, longHair: true },
      dish: 'kala-jamun',
      blurb: 'Sweet tooth · Kala Jamun',
      lines: {
        order: 'Kala Jamun, two pieces. Warm syrup, not too sweet.',
        food: 'Lovely. We started with pakodas and ended with jamun.',
        best: 'Save room for Kala Jamun. And try the Special Pakoda first.',
        fallback: 'I always order dessert here. Ask me anything.',
      },
    },
    {
      id: 'kabir', name: 'Kabir', table: 7, side: 'front',
      look: { shirt: 0xebe6db, shortSleeve: true, pants: 0x2e3f56, hair: 0x15100c, skin: 0xc28a62, cheek: 0xb27652, mustache: true },
      dish: 'hakka-noodles',
      blurb: 'College group · Hakka Noodles',
      lines: {
        order: 'Hakka Noodles. Veg, light soy, and they toss it fresh in the kitchen.',
        food: 'Really tasty and not too spicy. Good if you want something quick.',
        best: 'Hakka Noodles if you are with friends. Pair it with Cold Coffee.',
        fallback: 'We are a college group. Noodles are our usual order.',
      },
    },
    {
      id: 'simran', name: 'Simran', table: 9, side: 'front',
      look: { female: true, kurta: true, shirt: 0x6b5486, scarf: 0xe9dce8, pants: 0x2c2a30, hair: 0x1c120d, skin: 0xcc966e, cheek: 0xbd7f5e, longHair: true, bun: true },
      dish: 'cold-coffee',
      blurb: 'Regular · recommends Cold Coffee',
      lines: {
        order: 'Cold Coffee with Ice Cream. I get it every time I come.',
        food: 'Consistent. I have been coming for months — paneer dishes are the safest bet.',
        best: 'Cold Coffee, and Paneer Tikka if you are hungry.',
        fallback: 'I am a regular. Ask me what I usually order.',
      },
    },
  ];

  P.guestById = (id) => GUESTS.find((g) => g.id === id);

  P.guestReply = function (id, text) {
    const g = GUESTS.find((x) => x.id === id);
    if (!g) return '…';
    const t = ' ' + String(text).toLowerCase() + ' ';
    if (/\b(order|ordered|khaya|kya liya|what did)\b/.test(t)) return g.lines.order;
    if (/\b(food|taste|kaisa|how is|spicy|accha)\b/.test(t)) return g.lines.food;
    if (/\b(best|recommend|tonight|kya lu|suggest)\b/.test(t)) return g.lines.best;
    return g.lines.fallback;
  };

  function createGuests(hooks) {
    const tables = KG.scene.getTables();
    const byTable = {};
    GUESTS.forEach((g) => ((byTable[g.table] = byTable[g.table] || {})[g.side] = g.dish));
    Object.entries(byTable).forEach(([id, dishes]) => KG.scene.setOccupied(+id, dishes));

    return GUESTS.map((g, i) => {
      const t = tables.find((tb) => tb.id === g.table);
      const p = createPerson(g.look);
      seatedPose(p);
      const back = g.side === 'back';
      p.root.position.x = t.center.x + (i % 2 ? 0.14 : -0.14);
      p.root.position.z = t.center.z + (back ? -0.72 : 0.72);
      p.root.rotation.y = back ? 0 : Math.PI;
      p.root.userData.guestId = g.id;
      KG.scene.add(p.root, () => hooks.onGuestClick && hooks.onGuestClick(g.id));
      return { p, g, seed: i * 1.7, next: 2 + Math.random() * 4, gesture: 0 };
    });
  }

  function updateGuest(g, dt, time) {
    updateBlink(g.p, dt);
    const [armL, armR] = g.p.arms;
    g.next -= dt;
    if (g.next <= 0) {
      g.gesture = 1.6;
      g.next = 4 + Math.random() * 6;
    }
    g.gesture = Math.max(0, g.gesture - dt);
    const eating = g.gesture > 0;
    const k = Math.min(1, dt * 6);
    armR.shoulder.rotation.x += ((eating ? -1.18 : -0.72) - armR.shoulder.rotation.x) * k;
    armR.elbow.rotation.x += ((eating ? -1.55 : -0.58) - armR.elbow.rotation.x) * k;
    armL.shoulder.rotation.x += (-0.72 - armL.shoulder.rotation.x) * k;
    armL.elbow.rotation.x += (-0.58 - armL.elbow.rotation.x) * k;
    g.p.neck.rotation.y = Math.sin(time * 0.65 + g.seed) * 0.3;
    g.p.neck.rotation.x = Math.sin(time * 1.9 + g.seed) * 0.04 + (eating ? 0.12 : 0);
    g.p.body.position.y = Math.sin(time * 1.3 + g.seed) * 0.0045;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------
  let w;
  let guests = [];
  // Kept as no-op since redesigned sculpted humans are now the primary default.
  P.upgradeModels = function () {};

  P.init = function (hooks = {}) {
    w = createWaiter(hooks.onWaiterClick ? () => hooks.onWaiterClick() : null);
    guests = createGuests(hooks);
    const bubble = document.getElementById('waiter-bubble');
    let bubbleTimer = 0;

    function walkTo(stop, onArrive) {
      const pos = w.p.root.position;
      const from = w.path.length ? { x: pos.x, z: pos.z } : w.stop;
      w.facing = null;
      w.path = [...exitRoute(from), ...entryRoute(stop)];
      w.stop = stop;
      w.onArrive = onArrive;
    }

    KG.scene.onUpdate((dt, time) => {
      updateWaiter(w, dt, time);
      guests.forEach((g) => updateGuest(g, dt, time));
      P.guestMarks = guests.map((g) => ({
        id: g.g.id,
        name: g.g.name,
        pos: g.p.root.position.clone().add(new T.Vector3(0, 2.08, 0)),
      }));

      if (bubbleTimer > 0) {
        bubbleTimer -= dt;
        const head = w.p.root.position.clone().add(new T.Vector3(0, 2.02, 0));
        const pos = KG.scene.project(head, true);
        if (pos && bubbleTimer > 0) {
          bubble.hidden = false;
          bubble.style.left = Math.min(innerWidth - 130, Math.max(130, pos.x)) + 'px';
          bubble.style.top = Math.min(innerHeight - 160, Math.max(150, pos.y)) + 'px';
        } else {
          bubble.hidden = true;
        }
      }
    });

    P.waiter = {
      goToTable(id, onArrive) {
        walkTo(tableStop(id), () => {
          w.facing = KG.scene.getCamera().position.clone();
          onArrive && onArrive();
        });
      },
      goHome() {
        walkTo(HOME_STOP, () => (w.facing = new T.Vector3(HOME.x, 0, 5)));
      },
      say(text, seconds = 4.5) {
        const plain = String(text).replace(/\*\*/g, '').split('\n')[0];
        bubble.textContent = plain.length > 90 ? plain.slice(0, 87) + '…' : plain;
        bubbleTimer = seconds;
        if (!w.path.length) {
          w.state = 'talk';
          w.gestureT = Math.min(2.5, seconds);
        }
      },
      wave() {
        if (w.path.length) return;
        w.state = 'wave';
        w.gestureT = 1.8;
      },
      serve() {
        if (w.path.length) return;
        w.state = 'serve';
        w.gestureT = 1.4;
      },
      isWalking: () => w.path.length > 0,
    };
    w.facing = new T.Vector3(HOME.x, 0, 5);
  };
})();
