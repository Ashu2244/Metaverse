/* =============================================================================
 * people.js — Waiter avatar + other guests (NPCs)
 * -----------------------------------------------------------------------------
 * Uses rigged CC0 GLB people when they load (walk / idle / wave). If a model
 * is missing, the original procedural humanoids stay as a fallback.
 *
 * KG.people.init(hooks)           hooks: { onWaiterClick }
 * KG.people.waiter.goToTable(id)  walk to the guest's table and greet
 * KG.people.waiter.goHome()       walk back to the bar
 * KG.people.waiter.say(text)      speech bubble + talking animation
 * KG.people.waiter.serve()        tray-offering gesture
 * ========================================================================== */
(function () {
  const T = THREE;
  const P = (KG.people = {});

  const mat = (color, roughness = 0.7) => new T.MeshStandardMaterial({ color, roughness });

  function part(geo, material, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  function joint(x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    return g;
  }

  // ---------------------------------------------------------------------------
  // Procedural fallback (~1.75 m tall, faces +z)
  // ---------------------------------------------------------------------------
  function createPerson(o) {
    const skin = mat(o.skin || 0xc98c64, 0.6);
    const shirt = mat(o.shirt || 0xf2efe8, 0.8);
    const pants = mat(o.pants || 0x1f2328, 0.8);
    const shoes = mat(0x141414, 0.4);
    const hair = mat(o.hair || 0x1b120c, 0.9);

    const root = new T.Group();
    const body = new T.Group();
    root.add(body);

    const legs = [-0.1, 0.1].map((x) => {
      const hip = joint(x, 0.92, 0);
      hip.add(part(new T.CapsuleGeometry(0.075, 0.32, 4, 10), pants, 0, -0.22, 0));
      const knee = joint(0, -0.45, 0);
      knee.add(part(new T.CapsuleGeometry(0.065, 0.32, 4, 10), pants, 0, -0.22, 0));
      knee.add(part(new T.BoxGeometry(0.11, 0.07, 0.24), shoes, 0, -0.43, 0.05));
      hip.add(knee);
      body.add(hip);
      return { hip, knee };
    });

    body.add(part(new T.BoxGeometry(0.34, 0.16, 0.2), pants, 0, 0.98, 0));
    const torso = part(new T.CapsuleGeometry(0.17, 0.34, 6, 14), o.vest ? mat(o.vest, 0.55) : shirt, 0, 1.3, 0);
    torso.scale.set(1.08, 1, 0.72);
    body.add(torso);
    if (o.vest) {
      body.add(part(new T.BoxGeometry(0.1, 0.3, 0.02), shirt, 0, 1.38, 0.125));
      body.add(part(new T.BoxGeometry(0.09, 0.035, 0.03), mat(0x111111, 0.4), 0, 1.5, 0.14));
    }
    if (o.apron) {
      const apron = part(new T.BoxGeometry(0.38, 0.55, 0.02), mat(o.apron, 0.85), 0, 0.82, 0.14);
      apron.rotation.x = -0.06;
      body.add(apron);
      body.add(part(new T.BoxGeometry(0.4, 0.04, 0.24), mat(o.apron, 0.85), 0, 1.08, 0));
    }

    const arms = [-1, 1].map((side) => {
      const shoulder = joint(side * 0.23, 1.5, 0);
      shoulder.add(part(new T.CapsuleGeometry(0.055, 0.22, 4, 10), shirt, 0, -0.15, 0));
      const elbow = joint(0, -0.3, 0);
      elbow.add(part(new T.CapsuleGeometry(0.048, 0.2, 4, 10), shirt, 0, -0.13, 0));
      elbow.add(part(new T.SphereGeometry(0.05, 12, 10), skin, 0, -0.29, 0));
      shoulder.add(elbow);
      shoulder.rotation.z = side * 0.08;
      body.add(shoulder);
      return { shoulder, elbow };
    });

    const neck = joint(0, 1.6, 0);
    neck.add(part(new T.CylinderGeometry(0.05, 0.055, 0.08, 10), skin, 0, 0.03, 0));
    const head = part(new T.SphereGeometry(0.115, 24, 18), skin, 0, 0.17, 0);
    head.scale.set(0.95, 1.08, 1);
    neck.add(head);
    const hairCap = part(new T.SphereGeometry(0.122, 24, 12, 0, Math.PI * 2, 0, Math.PI * (o.longHair ? 0.62 : 0.5)), hair, 0, 0.19, -0.01);
    hairCap.rotation.x = -0.25;
    neck.add(hairCap);
    if (o.longHair) neck.add(part(new T.CapsuleGeometry(0.1, 0.18, 4, 10), hair, 0, 0.08, -0.07));
    const eye = new T.SphereGeometry(0.014, 8, 8);
    const eyeMat = mat(0x111111, 0.2);
    [-0.04, 0.04].forEach((x) => neck.add(part(eye, eyeMat, x, 0.19, 0.105)));
    const smile = part(new T.TorusGeometry(0.03, 0.006, 6, 12, Math.PI), mat(0x7a3a2a, 0.5), 0, 0.12, 0.105);
    smile.rotation.z = Math.PI;
    neck.add(smile);
    if (o.mustache) neck.add(part(new T.BoxGeometry(0.06, 0.012, 0.01), hair, 0, 0.145, 0.112));
    body.add(neck);

    return { root, body, legs, arms, neck, gltf: false };
  }

  function boneMap(root) {
    const bones = {};
    root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    return bones;
  }

  function play(person, name, fade = 0.2) {
    if (!person.actions || !person.actions[name]) return;
    const next = person.actions[name];
    if (person.current === next) return;
    next.reset().fadeIn(fade).play();
    if (person.current) person.current.fadeOut(fade);
    person.current = next;
  }

  function spawnGltf(kind) {
    const src = KG.assets && KG.assets.characters && KG.assets.characters[kind];
    if (!src || !T.cloneSkinned) return null;
    const root = T.cloneSkinned(src.scene);
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    const mixer = new T.AnimationMixer(root);
    const actions = {};
    (src.animations || []).forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); });
    const bones = boneMap(root);
    const person = {
      root,
      body: root,
      neck: bones.neck || root,
      mixer,
      actions,
      bones,
      current: null,
      gltf: true,
      legs: [
        { hip: { rotation: bones.thigh_L ? bones.thigh_L.rotation : { x: 0 } }, knee: { rotation: bones.calf_L ? bones.calf_L.rotation : { x: 0 } } },
        { hip: { rotation: bones.thigh_R ? bones.thigh_R.rotation : { x: 0 } }, knee: { rotation: bones.calf_R ? bones.calf_R.rotation : { x: 0 } } },
      ],
      arms: [
        { shoulder: { rotation: bones.upperarm_L ? bones.upperarm_L.rotation : { x: 0, z: 0 } }, elbow: { rotation: bones.forearm_L ? bones.forearm_L.rotation : { x: 0 } } },
        { shoulder: { rotation: bones.upperarm_R ? bones.upperarm_R.rotation : { x: 0, z: 0 } }, elbow: { rotation: bones.forearm_R ? bones.forearm_R.rotation : { x: 0 } } },
      ],
    };
    play(person, 'idle', 0);
    return person;
  }

  // Sit overlay is applied after the idle clip, as local twists. The tevy
  // thigh bones rest with a ~180° bind rotation, so writing Euler angles
  // directly folds the legs the wrong way.
  const SIT = { hipDrop: 0.4, thigh: 1.42, calf: -1.48, foot: 0.22, spine: 0.1, forearm: -0.55 };
  P.sit = SIT;
  const _sitQ = new T.Quaternion();
  const _sitX = new T.Vector3(1, 0, 0);

  function twist(bone, angle) {
    if (!bone || !angle) return;
    _sitQ.setFromAxisAngle(_sitX, angle);
    bone.quaternion.multiply(_sitQ);
  }

  function applySit(person) {
    if (!person.seated || !person.bones) return;
    const b = person.bones;
    if (b.hips) b.hips.position.y -= SIT.hipDrop;
    twist(b.thigh_L, SIT.thigh);
    twist(b.thigh_R, SIT.thigh);
    twist(b.calf_L, SIT.calf);
    twist(b.calf_R, SIT.calf);
    twist(b.foot_L, SIT.foot);
    twist(b.foot_R, SIT.foot);
    twist(b.spine, SIT.spine);
    twist(b.forearm_L, SIT.forearm);
    twist(b.forearm_R, SIT.forearm);
  }
  P.applySit = applySit;

  function sitGltf(person) {
    person.seated = true;
    play(person, 'idle', 0);
  }

  /** Standing chef used by the open kitchen. */
  P.makeChef = (look, kind = 'walker') => spawnGltf(kind) || createPerson(look);

  function seatedPose(p) {
    if (p.gltf) return sitGltf(p);
    p.root.position.y = -0.42;
    p.legs.forEach((l) => {
      l.hip.rotation.x = -Math.PI / 2;
      l.knee.rotation.x = Math.PI / 2;
    });
  }

  // ---------------------------------------------------------------------------
  // Waiter
  // ---------------------------------------------------------------------------
  const HOME = new T.Vector3(1.5, 0, -6.9);
  const AISLE_X = 0;

  function createWaiter(onClick) {
    const p = spawnGltf('walker') || createPerson({ skin: 0xb97a55, vest: 0x1d1d22, apron: 0xf4f1ea, pants: 0x18181c, hair: 0x120b07, mustache: true });

    const tray = new T.Group();
    tray.add(part(new T.CylinderGeometry(0.17, 0.17, 0.012, 32), new T.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.2 })));
    const glass = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 });
    tray.add(part(new T.CylinderGeometry(0.03, 0.026, 0.1, 14), glass, 0.06, 0.056, 0.02));
    tray.add(part(new T.CylinderGeometry(0.03, 0.026, 0.1, 14), glass, -0.05, 0.056, -0.04));

    if (p.gltf && p.bones.hand_L) {
      tray.position.set(0.02, 0.04, 0.08);
      tray.rotation.set(1.2, 0, 0.2);
      p.bones.hand_L.add(tray);
      if (p.bones.chest) {
        const vest = new T.Group();
        vest.add(part(new T.BoxGeometry(0.3, 0.36, 0.04), mat(0x1a1a1e, 0.62), 0, 0.02, 0.1));
        vest.add(part(new T.BoxGeometry(0.08, 0.34, 0.03), mat(0xf4f1ea, 0.7), 0, 0.03, 0.125));
        vest.add(part(new T.BoxGeometry(0.07, 0.02, 0.01), new T.MeshStandardMaterial({ color: 0xc79a4b, metalness: 1, roughness: 0.3 }), 0.08, 0.12, 0.13));
        p.bones.chest.add(vest);
      }
    } else {
      tray.position.set(0, -0.3, 0.06);
      tray.rotation.x = 1.65;
      p.arms[0].elbow.add(tray);
      const badge = part(new T.BoxGeometry(0.06, 0.02, 0.005), new T.MeshStandardMaterial({ color: 0xc79a4b, metalness: 1, roughness: 0.3 }), 0.09, 1.42, 0.13);
      p.body.add(badge);
    }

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
    return { x: t.center.x - Math.sign(t.center.x) * 1.05, z: t.center.z - 2.2 };
  }

  function updateWaiter(w, dt, time) {
    const { p } = w;
    const r = p.root;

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
        w.phase += dt * w.speed * 5.2;
        w.state = 'walk';
      }
    } else if (w.facing) {
      const want = Math.atan2(w.facing.x - r.position.x, w.facing.z - r.position.z);
      let diff = want - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * Math.min(1, dt * 5);
    }

    if (p.gltf) {
      if (w.state === 'walk') play(p, 'walk');
      else if (w.state === 'wave') play(p, 'wave');
      else if (w.state === 'talk') play(p, 'look_around');
      else play(p, 'idle');
      p.mixer.update(dt);
      if (w.state === 'idle' && p.bones && p.bones.neck) {
        p.bones.neck.rotation.y += Math.sin(time * 0.55) * 0.16;
        p.bones.neck.rotation.x += Math.sin(time * 1.35) * 0.035;
      }
      if (p.bones && p.bones.spine && w.state === 'idle') {
        p.bones.spine.rotation.x += Math.sin(time * 1.5) * 0.012;
      }
      w.gestureT = Math.max(0, w.gestureT - dt);
      if (w.gestureT <= 0 && (w.state === 'talk' || w.state === 'wave' || w.state === 'serve')) w.state = 'idle';
      return;
    }

    const [legL, legR] = p.legs;
    const [armL, armR] = p.arms;
    const walking = w.state === 'walk';
    const s = Math.sin(w.phase);
    const lerp = (obj, key, v, k = 10) => (obj[key] += (v - obj[key]) * Math.min(1, dt * k));

    lerp(legL.hip.rotation, 'x', walking ? s * 0.5 : 0);
    lerp(legR.hip.rotation, 'x', walking ? -s * 0.5 : 0);
    lerp(legL.knee.rotation, 'x', walking ? Math.max(0, -s) * 0.7 : 0);
    lerp(legR.knee.rotation, 'x', walking ? Math.max(0, s) * 0.7 : 0);
    p.body.position.y = walking ? Math.abs(Math.cos(w.phase)) * 0.035 : Math.sin(time * 1.6) * 0.006;

    lerp(armL.shoulder.rotation, 'x', walking ? -0.25 : -0.35);
    lerp(armL.elbow.rotation, 'x', -1.35);

    w.gestureT = Math.max(0, w.gestureT - dt);
    if (w.gestureT <= 0 && (w.state === 'talk' || w.state === 'wave' || w.state === 'serve')) w.state = 'idle';
    let shX = walking ? -s * 0.45 : 0, shZ = 0.08, elX = walking ? -0.25 : -0.1;
    if (w.state === 'talk') {
      shX = -0.55 + Math.sin(time * 6) * 0.15;
      elX = -0.9 + Math.sin(time * 9) * 0.2;
    } else if (w.state === 'wave') {
      shX = -0.4;
      shZ = 2.5;
      elX = -0.4 + Math.sin(time * 12) * 0.45;
    } else if (w.state === 'serve') {
      shX = -1.2;
      elX = -0.3;
    }
    lerp(armR.shoulder.rotation, 'x', shX, 8);
    lerp(armR.shoulder.rotation, 'z', shZ, 8);
    lerp(armR.elbow.rotation, 'x', elX, 8);

    const talking = w.state === 'talk';
    lerp(p.neck.rotation, 'x', talking ? Math.sin(time * 7) * 0.08 : 0, 6);
    lerp(p.neck.rotation, 'y', w.state === 'idle' && !w.facing ? Math.sin(time * 0.5) * 0.4 : 0, 3);
  }

  // ---------------------------------------------------------------------------
  // Other guests (NPCs)
  // ---------------------------------------------------------------------------
  const GUESTS = [
    { id: 'meera', name: 'Meera', table: 2, side: 'back', model: 'hiker', look: { shirt: 0x8a2f3b, pants: 0x2a3550, hair: 0x2b1a10, skin: 0xd2a07c, longHair: true }, dish: 'kg-biryani',
      blurb: 'College group · sharing biryani',
      lines: {
        order: 'We ordered the Kitchen Garden Special Biryani — chicken, saffron, and it came with raita. Totally worth it.',
        food: 'Honestly really good. The biryani is fragrant and not oily. Spice is medium, we asked for extra raita.',
        best: 'If you like rice, get the Special Biryani. And a Cold Coffee after.',
        fallback: 'We come here after class. Ask me what we ordered, or what I would pick tonight.',
      } },
    { id: 'rohan', name: 'Rohan', table: 2, side: 'front', model: 'walker', look: { shirt: 0x3b6e8f, pants: 0x222222, hair: 0x0e0a08, skin: 0xb07b56 }, dish: 'cold-coffee',
      blurb: 'College group · cold coffee',
      lines: {
        order: 'Just a Cold Coffee with Ice Cream. ₹90 and it is properly thick.',
        food: 'Food is solid. Hakka Noodles from the next table smelled amazing.',
        best: 'Cold Coffee, always. If you are hungry, add Special Pakoda.',
        fallback: 'I am the coffee person at this table. What do you want to know?',
      } },
    { id: 'harpreet', name: 'Harpreet', table: 4, side: 'back', model: 'dog', look: { shirt: 0xe0b860, pants: 0x3a3a3a, hair: 0x15100c, skin: 0xa86d48, mustache: true }, dish: 'paneer-tikka',
      blurb: 'Family dinner · Paneer Tikka',
      lines: {
        order: 'Paneer Tikka for the table. Kids finished it before the bread arrived!',
        food: 'Very good. Tikka is smoky, medium spicy, and the mint chutney is fresh.',
        best: 'Paneer Tikka tonight. If someone wants non-veg, the Special Biryani.',
        fallback: 'Family dinner. The tikka is the reason we keep coming back.',
      } },
    { id: 'ananya', name: 'Ananya', table: 7, side: 'back', model: 'hiker', look: { shirt: 0x2f6b4a, pants: 0x1c1c1c, hair: 0x4a2a14, skin: 0xe0b08e, longHair: true }, dish: 'kala-jamun',
      blurb: 'Sweet tooth · Kala Jamun',
      lines: {
        order: 'Kala Jamun, two pieces. Warm syrup, not too sweet.',
        food: 'Lovely. We started with pakodas and ended with jamun.',
        best: 'Save room for Kala Jamun. And try the Special Pakoda first.',
        fallback: 'I always order dessert here. Ask me anything.',
      } },
    { id: 'kabir', name: 'Kabir', table: 7, side: 'front', model: 'walker', look: { shirt: 0xf2efe8, pants: 0x30425a, hair: 0x0c0907, skin: 0xc28a62 }, dish: 'hakka-noodles',
      blurb: 'College group · Hakka Noodles',
      lines: {
        order: 'Hakka Noodles. Veg, light soy, and they toss it fresh in the kitchen.',
        food: 'Really tasty and not too spicy. Good if you want something quick.',
        best: 'Hakka Noodles if you are with friends. Pair it with Cold Coffee.',
        fallback: 'We are a college group. Noodles are our usual order.',
      } },
    { id: 'simran', name: 'Simran', table: 9, side: 'front', model: 'hiker', look: { shirt: 0x5b4a8a, pants: 0x2b2b2b, hair: 0x120c08, skin: 0xc8946c }, dish: 'cold-coffee',
      blurb: 'Regular · recommends Cold Coffee',
      lines: {
        order: 'Cold Coffee with Ice Cream. I get it every time I come.',
        food: 'Consistent. I have been coming for months — paneer dishes are the safest bet.',
        best: 'Cold Coffee, and Paneer Tikka if you are hungry.',
        fallback: 'I am a regular. Ask me what I usually order.',
      } },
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
      const p = spawnGltf(g.model) || createPerson(g.look);
      seatedPose(p);
      const back = g.side === 'back';
      p.root.position.x = t.center.x + (p.gltf ? (i % 2 ? 0.27 : -0.27) : 0);
      p.root.position.z = t.center.z + (back ? -0.7 : 0.7);
      p.root.rotation.y = back ? 0 : Math.PI;
      p.root.userData.guestId = g.id;
      KG.scene.add(p.root, () => hooks.onGuestClick && hooks.onGuestClick(g.id));
      return { p, g, seed: i * 1.7, next: 2 + Math.random() * 4, gesture: 0 };
    });
  }

  function updateGuest(g, dt, time) {
    if (g.p.gltf) {
      g.p.mixer.update(dt);
      applySit(g.p);
      const neck = g.p.bones.neck;
      if (neck) {
        neck.rotation.y += Math.sin(time * 0.7 + g.seed) * 0.22;
        neck.rotation.x += Math.sin(time * 1.6 + g.seed) * 0.04;
      }
      if (g.p.bones && g.p.bones.spine) g.p.bones.spine.rotation.x += Math.sin(time * 1.35 + g.seed) * 0.015;
      return;
    }
    const [armL, armR] = g.p.arms;
    g.next -= dt;
    if (g.next <= 0) {
      g.gesture = 1.6;
      g.next = 4 + Math.random() * 6;
    }
    g.gesture = Math.max(0, g.gesture - dt);
    const eating = g.gesture > 0;
    const k = Math.min(1, dt * 6);
    armR.shoulder.rotation.x += ((eating ? -1.25 : -0.75) - armR.shoulder.rotation.x) * k;
    armR.elbow.rotation.x += ((eating ? -1.7 : -0.6) - armR.elbow.rotation.x) * k;
    armL.shoulder.rotation.x += (-0.75 - armL.shoulder.rotation.x) * k;
    armL.elbow.rotation.x += (-0.6 - armL.elbow.rotation.x) * k;
    g.p.neck.rotation.y = Math.sin(time * 0.7 + g.seed) * 0.35;
    g.p.neck.rotation.x = Math.sin(time * 2.3 + g.seed) * 0.05 + (eating ? 0.15 : 0);
    g.p.body.position.y = Math.sin(time * 1.3 + g.seed) * 0.004;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------
  let w;
  let guests = [];
  let hooksRef = {};
  P.upgradeModels = function () {
    if (!KG.assets || !KG.assets.characters || !KG.assets.characters.walker || !w) return;
    if (!w.p.gltf) {
      const pos = w.p.root.position.clone();
      const ry = w.p.root.rotation.y;
      const state = w.state;
      const path = w.path.slice();
      const stop = w.stop;
      const facing = w.facing;
      KG.scene.remove(w.p.root);
      const next = createWaiter(hooksRef.onWaiterClick ? () => hooksRef.onWaiterClick() : null);
      next.p.root.position.copy(pos);
      next.p.root.rotation.y = ry;
      w.p = next.p;
      w.state = state;
      w.path = path;
      w.stop = stop;
      w.facing = facing;
    }
    guests.forEach((g) => {
      if (g.p.gltf || !KG.assets.characters[g.g.model]) return;
      const pos = g.p.root.position.clone();
      const ry = g.p.root.rotation.y;
      KG.scene.remove(g.p.root);
      const p = spawnGltf(g.g.model);
      if (!p) return;
      seatedPose(p);
      p.root.position.copy(pos);
      p.root.rotation.y = ry;
      p.root.userData.guestId = g.g.id;
      KG.scene.add(p.root, () => hooksRef.onGuestClick && hooksRef.onGuestClick(g.g.id));
      g.p = p;
    });
  };

  P.init = function (hooks = {}) {
    hooksRef = hooks;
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
        pos: g.p.root.position.clone().add(new T.Vector3(0, g.p.gltf ? 1.48 : 1.55, 0)),
      }));

      if (bubbleTimer > 0) {
        bubbleTimer -= dt;
        const head = w.p.root.position.clone().add(new T.Vector3(0, 2.05, 0));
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
