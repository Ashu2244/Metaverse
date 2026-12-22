/* =============================================================================
 * kitchen.js — Walkable open kitchen with three animated chefs
 * -----------------------------------------------------------------------------
 * Built behind the dining hall's back wall. Each station is lightweight
 * procedural geometry: a curry kadhai, a clay tandoor and a Chinese wok.
 * Steam / ember particles are capped, and cooking sounds fade in when the
 * camera is nearby (only while ambient sound is on).
 *
 * KG.kitchen.build(ctx)   ctx: { scene, obstacles, isMobile, softDot }
 * Chefs are clickable; KG.kitchen.onChef(id) is set by ui.js.
 * ========================================================================== */
(function () {
  const T = THREE;
  const K = (KG.kitchen = {});
  const chefs = [];
  const stations = [];
  const bits = []; // pooled steam / ember sprites
  let scene, softDot, mobile;

  const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  function mesh(geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  K.build = function (ctx) {
    scene = ctx.scene;
    softDot = ctx.softDot;
    mobile = ctx.isMobile;
    const z0 = 11; // dining hall back wall

    // kitchen floor strip (slightly cooler tile) and a steel back counter
    const tile = new T.Mesh(new T.PlaneGeometry(9, 7.1), std(0xd8d2c6, 0.45));
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0, 0.004, z0 + 3.55);
    tile.receiveShadow = true;
    scene.add(tile);

    const backWall = new T.Mesh(new T.PlaneGeometry(9, 3.4), std(0xcfc6b8, 0.72));
    backWall.position.set(0, 1.7, z0 + 7.18);
    backWall.rotation.y = Math.PI;
    backWall.receiveShadow = true;
    scene.add(backWall);

    const steel = std(0xc5c8cc, 0.28, 0.85);
    const counter = mesh(new T.BoxGeometry(8.2, 0.9, 0.7), steel, 0, 0.45, z0 + 6.15);
    scene.add(counter);
    ctx.obstacles.push({ x: 0, z: z0 + 6.15, hx: 4.2, hz: 0.45 });

    // a few wall shelves and stacked pots so the kitchen reads as a working pass
    const shelf = std(0x8d9094, 0.4, 0.55);
    [-3.3, 3.3].forEach((x) => {
      scene.add(mesh(new T.BoxGeometry(1.5, 0.05, 0.28), shelf, x, 2.05, z0 + 6.85));
      scene.add(mesh(new T.BoxGeometry(1.5, 0.05, 0.28), shelf, x, 2.45, z0 + 6.85));
      scene.add(mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 12), std(0xd8d2c4, 0.5), x - 0.3, 2.14, z0 + 6.85));
      scene.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.16, 12), std(0x3a3a3e, 0.35, 0.7), x + 0.28, 2.18, z0 + 6.85));
    });

    // warm kitchen fill, no extra shadow casters
    const fill = new T.PointLight(0xffe2b8, mobile ? 1.1 : 1.6, 9, 1.6);
    fill.position.set(0, 2.8, z0 + 3.4);
    scene.add(fill);

    stations.push(curryStation(-1.25, z0 + 5.3));
    stations.push(tandoorStation(0, z0 + 5.15));
    stations.push(wokStation(1.25, z0 + 5.3));
    ctx.obstacles.push(
      { x: -1.25, z: z0 + 5.3, hx: 0.38, hz: 0.38 },
      { x: 0, z: z0 + 5.15, hx: 0.48, hz: 0.48 },
      { x: 1.25, z: z0 + 5.3, hx: 0.38, hz: 0.38 }
    );

    const looks = [
      { skin: 0xb97a55, shirt: 0xf4f1ea, pants: 0x2a2a2e, hair: 0x1a100c, apron: 0xc45c26 },
      { skin: 0xc48a62, shirt: 0xf7f4ee, pants: 0x1f2428, hair: 0x0e0a08, apron: 0x8a2f2f, mustache: true },
      { skin: 0xa86d48, shirt: 0xf4f1ea, pants: 0x243044, hair: 0x1c120c, apron: 0x2f5d8a },
    ];
    const spots = [
      { x: -1.25, z: z0 + 4.15, face: 0 },
      { x: 0.58, z: z0 + 4.05, face: -0.35 },
      { x: 1.25, z: z0 + 4.15, face: 0.12 },
    ];
    const kinds = ['walker', 'dog', 'hiker'];
    stations.forEach((st, i) => {
      const chef = KG.people.makeChef(looks[i], kinds[i]);
      chef.root.position.set(spots[i].x, 0, spots[i].z);
      chef.root.rotation.y = spots[i].face; // face the station behind them
      const hat = new T.Group();
      hat.add(mesh(new T.CylinderGeometry(0.11, 0.12, 0.16, 12), std(0xf7f4ee, 0.7), 0, 0.16, 0));
      hat.add(mesh(new T.CylinderGeometry(0.14, 0.14, 0.03, 12), std(0xf7f4ee, 0.7), 0, 0.07, 0));
      if (chef.gltf && chef.bones && chef.bones.head) {
        hat.position.set(0, 0.1, 0.01);
        hat.scale.setScalar(0.92);
        chef.bones.head.add(hat);
        if (chef.bones.chest) {
          const apron = mesh(new T.BoxGeometry(0.28, 0.42, 0.03), std(looks[i].apron, 0.82), 0, -0.08, 0.11);
          chef.bones.chest.add(apron);
        }
      } else {
        chef.neck.add(hat);
      }
      chef.root.userData.chefId = st.id;
      KG.scene.add(chef.root, () => K.onChef && K.onChef(st.id));
      chefs.push({ chef, station: st, phase: i * 1.7 });
      ctx.obstacles.push({ x: spots[i].x, z: spots[i].z, hx: 0.32, hz: 0.32 });
    });

    const cap = mobile ? 18 : 30;
    for (let i = 0; i < cap; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      scene.add(sp);
      bits.push({ sp, life: 0, age: 0, vx: 0, vy: 0, vz: 0 });
    }

    KG.scene.onUpdate(update);
  };

  function curryStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const burner = mesh(new T.CylinderGeometry(0.16, 0.18, 0.06, 16), std(0x222226, 0.4, 0.6), 0, 0.93, 0);
    const flame = mesh(new T.CylinderGeometry(0.07, 0.1, 0.05, 12), new T.MeshBasicMaterial({ color: 0x4aa3ff }), 0, 0.98, 0);
    flame.castShadow = false;
    const kadhai = mesh(new T.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x3a3a3e, 0.35, 0.8), 0, 1.02, 0);
    kadhai.rotation.x = Math.PI;
    const gravy = mesh(new T.CylinderGeometry(0.15, 0.15, 0.03, 16), std(0xc45a22, 0.35), 0, 1.08, 0);
    const ladle = mesh(new T.CylinderGeometry(0.012, 0.012, 0.32, 6), std(0xd0d0d0, 0.3, 0.9), 0.08, 1.22, 0);
    ladle.rotation.z = 0.5;
    g.add(burner, flame, kadhai, gravy, ladle);
    g.add(mesh(new T.BoxGeometry(0.7, 0.08, 0.45), std(0xb8bcc0, 0.35, 0.7), 0, 2.15, 0.05));
    scene.add(g);
    const glow = new T.PointLight(0x6eb6ff, 0.7, 2.2, 2);
    glow.position.set(x, 1.15, z);
    scene.add(glow);
    return {
      id: 'curry', name: 'Ramesh', role: 'Curry station',
      line: 'Kadhai paneer is simmering — fresh batch in about 12 minutes!',
      x, y: 1.15, z, flame, glow, tool: ladle, kind: 'curry',
    };
  }

  function tandoorStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const clay = std(0xb56a3a, 0.85);
    const body = mesh(new T.CylinderGeometry(0.38, 0.46, 1.05, 18), clay, 0, 0.55, 0);
    const mouth = mesh(new T.CylinderGeometry(0.22, 0.28, 0.08, 16), std(0x2a1208, 0.9), 0, 1.08, 0);
    const ember = mesh(new T.CircleGeometry(0.2, 16), new T.MeshBasicMaterial({ color: 0xff6a22 }), 0, 1.05, 0);
    ember.rotation.x = -Math.PI / 2;
    ember.castShadow = false;
    g.add(body, mouth, ember);
    // skewers resting on the rim
    for (let i = 0; i < 3; i++) {
      const sk = mesh(new T.CylinderGeometry(0.008, 0.008, 0.55, 5), std(0xc9a36a, 0.7), -0.08 + i * 0.08, 1.28, 0.05);
      sk.rotation.z = 0.15;
      g.add(sk);
      g.add(mesh(new T.BoxGeometry(0.05, 0.05, 0.05), std(0xe0a15a, 0.6), -0.08 + i * 0.08, 1.12, 0.05));
    }
    scene.add(g);
    const glow = new T.PointLight(0xff7a32, 1.4, 3.2, 1.8);
    glow.position.set(x, 1.3, z);
    scene.add(glow);
    return {
      id: 'tandoor', name: 'Iqbal', role: 'Tandoor station',
      line: 'Fresh Paneer Tikka just going into the tandoor!',
      x, y: 1.2, z, flame: ember, glow, kind: 'tandoor',
    };
  }

  function wokStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const burner = mesh(new T.CylinderGeometry(0.18, 0.2, 0.07, 16), std(0x1c1c20, 0.4, 0.7), 0, 0.94, 0);
    const flame = mesh(new T.ConeGeometry(0.12, 0.22, 10), new T.MeshBasicMaterial({ color: 0xffb040 }), 0, 1.1, 0);
    flame.castShadow = false;
    const wok = new T.Group();
    wok.add(mesh(new T.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x2c2c30, 0.3, 0.85), 0, 0, 0));
    wok.children[0].rotation.x = Math.PI;
    wok.position.set(0, 1.16, 0);
    g.add(burner, flame, wok);
    g.add(mesh(new T.BoxGeometry(0.75, 0.08, 0.45), std(0xb8bcc0, 0.35, 0.7), 0, 2.15, 0.05));
    scene.add(g);
    const glow = new T.PointLight(0xff9a3a, 1.1, 2.6, 1.8);
    glow.position.set(x, 1.25, z);
    scene.add(glow);
    return {
      id: 'wok', name: 'Mei', role: 'Wok station',
      line: 'Hakka Noodles on the wok — high flame, two minutes!',
      x, y: 1.25, z, flame, glow, tool: wok, kind: 'wok',
    };
  }

  function spawn(st, ember) {
    const b = bits.find((p) => p.life <= 0);
    if (!b) return;
    b.life = ember ? 0.7 : 1.6;
    b.age = 0;
    b.sp.visible = true;
    b.sp.position.set(st.x + (Math.random() - 0.5) * 0.18, st.y, st.z + (Math.random() - 0.5) * 0.12);
    b.sp.scale.setScalar(ember ? 0.05 : 0.08);
    b.sp.material.color.setHex(ember ? 0xff8a3a : 0xffffff);
    b.sp.material.blending = ember ? T.AdditiveBlending : T.NormalBlending;
    b.vx = (Math.random() - 0.5) * 0.05;
    b.vy = ember ? 0.25 : 0.18;
    b.vz = (Math.random() - 0.5) * 0.04;
  }

  function update(dt, time) {
    const cam = KG.scene.getCamera().position;
    let near = 0;
    stations.forEach((st) => {
      const flick = 0.75 + Math.sin(time * (st.kind === 'wok' ? 18 : 9) + st.x) * 0.25;
      if (st.glow) st.glow.intensity = (st.kind === 'tandoor' ? 1.3 : 0.8) * flick;
      if (st.flame && st.flame.material.color) {
        st.flame.scale.setScalar(0.9 + flick * 0.15);
      }
      if (st.kind === 'wok' && st.tool) {
        st.tool.position.y = 1.16 + Math.abs(Math.sin(time * 7)) * 0.06;
        st.tool.rotation.z = Math.sin(time * 7) * 0.25;
      }
      if (st.kind === 'curry' && st.tool) st.tool.rotation.y = time * 2.2;
      const d = Math.hypot(cam.x - st.x, cam.z - st.z);
      near = Math.max(near, Math.max(0, 1 - d / 4.5));
      if (Math.random() < dt * (mobile ? 4 : 7)) spawn(st, st.kind === 'tandoor' && Math.random() < 0.45);
    });
    KG.audio && KG.audio.kitchen && KG.audio.kitchen(near);

    bits.forEach((b) => {
      if (b.life <= 0) return;
      b.age += dt;
      b.sp.position.x += b.vx * dt;
      b.sp.position.y += b.vy * dt;
      b.sp.position.z += b.vz * dt;
      const k = b.age / b.life;
    b.sp.material.opacity = (1 - k) * 0.7;
    b.sp.scale.setScalar(0.1 + k * 0.18);
      if (k >= 1) { b.life = 0; b.sp.visible = false; }
    });

    chefs.forEach((c) => {
      const { chef, station } = c;
      if (chef.gltf) {
        chef.mixer && chef.mixer.update(dt);
        const elbow = chef.bones && chef.bones.forearm_R;
        if (elbow) {
          const cook = station.kind === 'wok' ? Math.sin(time * 7) * 0.18 : Math.sin(time * 2.4 + c.phase) * 0.08;
          elbow.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.35 + cook));
        }
        if (chef.bones && chef.bones.neck) chef.bones.neck.rotation.y += Math.sin(time * 0.6 + c.phase) * 0.12;
        return;
      }
      const arm = chef.arms[1];
      if (station.kind === 'curry') {
        arm.shoulder.rotation.x = -0.9 + Math.sin(time * 3.2 + c.phase) * 0.25;
        arm.elbow.rotation.x = -0.8;
      } else if (station.kind === 'tandoor') {
        arm.shoulder.rotation.x = -1.1 + Math.sin(time * 1.6) * 0.15;
        arm.shoulder.rotation.z = 0.4;
        arm.elbow.rotation.x = -0.4;
      } else {
        arm.shoulder.rotation.x = -0.7 + Math.sin(time * 7) * 0.35;
        arm.elbow.rotation.x = -0.5 + Math.sin(time * 7) * 0.2;
        chef.arms[0].shoulder.rotation.x = -0.6 + Math.cos(time * 7) * 0.2;
      }
      chef.neck.rotation.y = Math.sin(time * 0.6 + c.phase) * 0.2;
      chef.body.position.y = Math.sin(time * 1.4 + c.phase) * 0.008;
    });
  }

  K.station = (id) => stations.find((s) => s.id === id);
  K.chefWorld = function (id) {
    const c = chefs.find((ch) => ch.station.id === id);
    if (!c) return null;
    return c.chef.root.position.clone().add(new T.Vector3(0, 1.9, 0));
  };
})();
