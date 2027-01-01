/* =============================================================================
 * kitchen.js — Walkable open kitchen with four animated chefs
 * -----------------------------------------------------------------------------
 * Built behind the dining hall's back wall. Stations stay lightweight
 * procedural geometry: a curry kadhai, a clay tandoor and a Chinese wok.
 * The room is dressed as a working pass — steel, prep, produce and stacked
 * ware — without extra shadow casters on every small prop.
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

  function mesh(geo, mat, x, y, z, cast = true) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  function canvasTex(draw, repeat) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    draw(c.getContext('2d'));
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function tileMap() {
    return canvasTex((ctx) => {
      ctx.fillStyle = '#c9c2b4';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#aea698';
      ctx.lineWidth = 4;
      for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
      }
    }, [7, 5]);
  }

  function subwayMap() {
    return canvasTex((ctx) => {
      ctx.fillStyle = '#b7b1a6';
      ctx.fillRect(0, 0, 256, 256);
      const w = 64, h = 28;
      for (let row = 0; row < 10; row++) {
        const ox = (row % 2) * 32;
        for (let col = -1; col < 6; col++) {
          ctx.fillStyle = row % 3 === 0 ? '#efeae1' : '#d8d2c6';
          ctx.fillRect(col * w + ox + 2, row * h + 2, w - 4, h - 4);
        }
      }
    }, [5, 3]);
  }

  K.build = function (ctx) {
    scene = ctx.scene;
    softDot = ctx.softDot;
    mobile = ctx.isMobile;
    const z0 = 11; // dining hall back wall

    const tile = new T.Mesh(
      new T.PlaneGeometry(9, 7.1),
      new T.MeshStandardMaterial({ map: tileMap(), roughness: 0.42, metalness: 0.04 })
    );
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0, 0.004, z0 + 3.55);
    tile.receiveShadow = true;
    scene.add(tile);

    const backWall = new T.Mesh(
      new T.PlaneGeometry(9.4, 3.5),
      new T.MeshStandardMaterial({ map: subwayMap(), roughness: 0.55 })
    );
    backWall.position.set(0, 1.75, z0 + 7.12);
    backWall.rotation.y = Math.PI;
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Kitchen side walls and ceiling extended slightly to seal corner turf gaps cleanly.
    [-1, 1].forEach((s) => {
      const side = new T.Mesh(
        new T.PlaneGeometry(7.35, 3.5),
        new T.MeshStandardMaterial({ map: subwayMap(), roughness: 0.55 })
      );
      side.position.set(s * 4.46, 1.75, z0 + 3.6);
      side.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      side.receiveShadow = true;
      scene.add(side);
    });
    scene.add(mesh(new T.BoxGeometry(8.92, 0.08, 7.08), new T.MeshBasicMaterial({ color: 0xece6dc }), 0, 3.32, z0 + 3.55, false));
    [-1.7, 1.7].forEach((x) => {
      scene.add(mesh(new T.BoxGeometry(2.1, 0.04, 0.14), std(0xf4f1e8, 0.35, 0, { emissive: 0xfff1cc, emissiveIntensity: 0.55 }), x, 3.24, z0 + 3.4, false));
    });

    const steel = std(0xc5c8cc, 0.28, 0.85);
    const steelDark = std(0x8e9398, 0.34, 0.78);
    const splash = mesh(new T.BoxGeometry(8.4, 1.15, 0.04), steel, 0, 1.55, z0 + 6.52, false);
    scene.add(splash);
    [-1, 1].forEach((s) => {
      scene.add(mesh(new T.BoxGeometry(0.04, 1.15, 6.9), steel, s * 4.46, 0.7, z0 + 3.55, false));
    });

    const counter = mesh(new T.BoxGeometry(8.2, 0.9, 0.7), steel, 0, 0.45, z0 + 6.15);
    scene.add(counter);
    scene.add(mesh(new T.BoxGeometry(8.24, 0.04, 0.74), steelDark, 0, 0.91, z0 + 6.15, false));
    for (let i = 0; i < 8; i++) {
      scene.add(mesh(new T.BoxGeometry(0.92, 0.62, 0.02), steelDark, -3.5 + i * 1.0, 0.42, z0 + 5.79, false));
    }
    ctx.obstacles.push({ x: 0, z: z0 + 6.15, hx: 4.2, hz: 0.45 });

    dressKitchen(z0, ctx, steel, steelDark);
    buildOrderTV(z0, steelDark);

    const fill = new T.PointLight(0xffe2b8, mobile ? 1.15 : 1.7, 9, 1.6);
    fill.position.set(0, 2.8, z0 + 3.4);
    scene.add(fill);
    const hoodLight = new T.PointLight(0xfff1d2, mobile ? 0.7 : 1.05, 6, 1.8);
    hoodLight.position.set(0, 2.55, z0 + 5.4);
    scene.add(hoodLight);

    stations.push(curryStation(-1.25, z0 + 5.3));
    stations.push(tandoorStation(0, z0 + 5.15));
    stations.push(wokStation(1.25, z0 + 5.3));
    stations.push(prepStation(-2.2, z0 + 3.55));
    ctx.obstacles.push(
      { x: -1.25, z: z0 + 5.3, hx: 0.38, hz: 0.38 },
      { x: 0, z: z0 + 5.15, hx: 0.48, hz: 0.48 },
      { x: 1.25, z: z0 + 5.3, hx: 0.38, hz: 0.38 }
    );

    const crew = [
      { look: { skin: 0xb97e57, cheek: 0xac6d4d, shirt: 0xf4f1ea, pants: 0x26282e, hair: 0x1a120d, apron: 0xf0ece2, mustache: true }, station: 0, spot: { x: -1.25, z: z0 + 4.15, face: 0 } },
      { look: { female: true, skin: 0xd4a482, cheek: 0xc48668, shirt: 0xf4f1ea, pants: 0x243044, hair: 0x1e140e, apron: 0xeae5da, longHair: true, bun: true }, station: 2, spot: { x: 1.25, z: z0 + 4.15, face: 0.12 } },
      { look: { skin: 0xa86f4c, cheek: 0x995e3f, shirt: 0xf4f1ea, pants: 0x282420, hair: 0x140e0a, apron: 0xeee9df, beard: true, mustache: true }, station: 1, spot: { x: 0.08, z: z0 + 4.05, face: 0.04 } },
      { look: { skin: 0xc48c64, cheek: 0xb47654, shirt: 0xf4f1ea, pants: 0x243044, hair: 0x1a120c, apron: 0xece6da, shortSleeve: true }, station: 3, spot: { x: -1.32, z: z0 + 3.05, face: -1.25 } },
    ];
    function placeChef(member) {
      const st = stations[member.station];
      const chef = KG.people.makeChef(member.look);
      chef.root.position.set(member.spot.x, 0, member.spot.z);
      chef.root.rotation.y = member.spot.face;
      const hat = new T.Group();
      const toque = std(0xf7f4ee, 0.86);
      hat.add(mesh(new T.CylinderGeometry(0.105, 0.102, 0.075, 16), toque, 0, 0.125, 0, false));
      hat.add(mesh(new T.SphereGeometry(0.115, 16, 10), toque, 0, 0.185, 0, false));
      hat.children[1].scale.set(1.04, 0.68, 1.04);
      chef.head.add(hat);
      chef.root.userData.chefId = st.id;
      return chef;
    }
    crew.forEach((member, i) => {
      const chef = placeChef(member);
      KG.scene.add(chef.root, () => K.onChef && K.onChef(stations[member.station].id));
      chefs.push({ chef, station: stations[member.station], phase: i * 1.7, member });
      ctx.obstacles.push({ x: member.spot.x, z: member.spot.z, hx: 0.32, hz: 0.32 });
    });
    K.upgradeModels = function () {};

    const cap = mobile ? 18 : 30;
    for (let i = 0; i < cap; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      scene.add(sp);
      bits.push({ sp, life: 0, age: 0, vx: 0, vy: 0, vz: 0 });
    }

    KG.scene.onUpdate(update);
  };

  function dressKitchen(z0, ctx, steel, steelDark) {
    const wood = KG.textures && KG.textures.crateWood
      ? new T.MeshStandardMaterial({ map: KG.textures.crateWood(), roughness: 0.78 })
      : std(0x8a5a32, 0.8);
    const board = std(0xc4a574, 0.7);
    const ceramic = std(0xf3efe6, 0.45);
    const iron = std(0x2c2c30, 0.38, 0.72);
    const veg = [0xc4452d, 0xd8a03a, 0x6f9a3a, 0xe8dcc0, 0x7a3f8a];

    function crate(x, z, n) {
      scene.add(mesh(new T.BoxGeometry(0.62, 0.26, 0.44), wood, x, 0.15, z));
      const count = mobile ? 5 : 8;
      for (let i = 0; i < count; i++) {
        const vx = x - 0.2 + (i % 4) * 0.13;
        const vz = z - 0.1 + Math.floor(i / 4) * 0.16;
        scene.add(mesh(new T.SphereGeometry(0.06, 8, 6), std(veg[(i + n) % veg.length], 0.55), vx, 0.33, vz, false));
      }
    }

    function gasCylinder(x, z) {
      scene.add(mesh(new T.CylinderGeometry(0.15, 0.16, 0.52, 14), std(0xc4452d, 0.42, 0.15), x, 0.28, z));
      scene.add(mesh(new T.CylinderGeometry(0.05, 0.05, 0.08, 10), steelDark, x, 0.58, z, false));
    }

    // Prep benches sit in the visit-camera frame, not only against the far walls.
    // Bench body: h=0.88 @ y=0.44; top slab: h=0.04 @ y=0.90 -> EXACT TOP = 0.92
    const PT = 0.92;
    [[-2.55, z0 + 3.55], [2.55, z0 + 3.55]].forEach(([x, z], side) => {
      scene.add(mesh(new T.BoxGeometry(1.15, 0.88, 2.15), steel, x, 0.44, z));
      scene.add(mesh(new T.BoxGeometry(1.2, 0.04, 2.2), steelDark, x, 0.9, z, false));
      ctx.obstacles.push({ x, z, hx: 0.65, hz: 1.12 });
      scene.add(mesh(new T.BoxGeometry(0.5, 0.04, 0.34), board, x, PT + 0.02, z - 0.72, false));
      scene.add(mesh(new T.BoxGeometry(0.22, 0.016, 0.04), std(0x2a2a2e, 0.35, 0.7), x + 0.16, PT + 0.04 + 0.008, z - 0.72, false));
      for (let i = 0; i < 5; i++) {
        scene.add(mesh(new T.CylinderGeometry(0.14, 0.14, 0.022, 14), ceramic, x - 0.22, PT + 0.011 + i * 0.022, z + 0.08, false));
      }
      scene.add(mesh(new T.CylinderGeometry(0.13, 0.11, 0.15, 12), std(0xc45a22, 0.45), x + 0.26, PT + 0.075, z + 0.42, false));
      scene.add(mesh(new T.CylinderGeometry(0.17, 0.15, 0.08, 14), iron, x + 0.16, PT + 0.04, z - 0.22, false));
      scene.add(mesh(new T.SphereGeometry(0.085, 10, 8), std(side ? 0xd8a03a : 0xc4452d, 0.55), x - 0.02, PT + 0.085, z - 0.42, false));
      scene.add(mesh(new T.SphereGeometry(0.078, 10, 8), std(0x3f8a32, 0.55), x + 0.12, PT + 0.078, z - 0.34, false));
      scene.add(mesh(new T.SphereGeometry(0.072, 10, 8), std(0xf0e2b0, 0.55), x - 0.16, PT + 0.072, z - 0.28, false));
      scene.add(mesh(new T.CylinderGeometry(0.07, 0.06, 0.16, 10), std(0xd4b24a, 0.35, 0.4), x - 0.38, PT + 0.08, z + 0.52, false));
      scene.add(mesh(new T.BoxGeometry(0.28, 0.12, 0.18), std(0x6f9a3a, 0.55), x + 0.28, PT + 0.06, z + 0.72, false));
      if (!mobile || side === 0) {
        scene.add(mesh(new T.CylinderGeometry(0.07, 0.07, 0.16, 10), std(0xc9a227, 0.35, 0.4), x + 0.22, PT + 0.08, z + 0.62, false));
      }
    });

    // Wall-side storage cabinets: h=1.55 @ y=0.775; top slab: h=0.04 @ y=1.57 -> EXACT TOP = 1.59
    const ST = 1.59;
    [[-3.85, z0 + 4.55], [3.85, z0 + 4.55]].forEach(([x, z]) => {
      scene.add(mesh(new T.BoxGeometry(0.7, 1.55, 1.7), steelDark, x, 0.775, z));
      scene.add(mesh(new T.BoxGeometry(0.74, 0.04, 1.74), steel, x, 1.57, z, false));
      ctx.obstacles.push({ x, z, hx: 0.42, hz: 0.9 });
      scene.add(mesh(new T.CylinderGeometry(0.12, 0.11, 0.16, 12), iron, x, ST + 0.08, z - 0.35, false));
      scene.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.18, 12), steel, x, ST + 0.09, z + 0.15, false));
      for (let i = 0; i < 4; i++) {
        scene.add(mesh(new T.CylinderGeometry(0.11, 0.11, 0.018, 12), ceramic, x, ST + 0.009 + i * 0.018, z + 0.5, false));
      }
    });

    crate(-2.15, z0 + 2.05, 0);
    crate(-1.45, z0 + 2.05, 2);
    crate(1.55, z0 + 2.15, 1);
    ctx.obstacles.push({ x: -1.8, z: z0 + 2.05, hx: 0.75, hz: 0.32 }, { x: 1.55, z: z0 + 2.15, hx: 0.4, hz: 0.28 });

    scene.add(mesh(new T.BoxGeometry(0.42, 0.55, 0.28), std(0xd9c7a2, 0.9), 2.35, 0.28, z0 + 2.05));
    scene.add(mesh(new T.BoxGeometry(0.38, 0.48, 0.26), std(0xcbb892, 0.9), 2.32, 0.26, z0 + 2.42));
    scene.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.28, 12), std(0xd4b24a, 0.35, 0.45), 2.05, 0.16, z0 + 1.85, false));
    scene.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.28, 12), std(0xb9b3a4, 0.3, 0.7), 2.55, 0.16, z0 + 1.78, false));
    for (let i = 0; i < 4; i++) {
      scene.add(mesh(new T.CylinderGeometry(0.13, 0.11, 0.08, 12), std(0xb8733a, 0.7), 2.85, 0.08 + i * 0.08, z0 + 2.35, false));
    }
    ctx.obstacles.push({ x: 2.45, z: z0 + 2.15, hx: 0.55, hz: 0.5 });

    gasCylinder(-2.15, z0 + 4.85);
    gasCylinder(2.15, z0 + 4.85);
    scene.add(mesh(new T.CylinderGeometry(0.14, 0.13, 0.28, 12), std(0x4a6a88, 0.55), -1.85, 0.16, z0 + 4.55, false));
    scene.add(mesh(new T.CylinderGeometry(0.12, 0.11, 0.22, 12), std(0x8a8f86, 0.5), 1.9, 0.13, z0 + 4.5, false));
    for (let i = 0; i < 5; i++) {
      scene.add(mesh(new T.BoxGeometry(0.42, 0.025, 0.3), steel, -2.85, 0.04 + i * 0.028, z0 + 4.85, false));
    }

    // Back-wall shelves with pots, plates and masala jars (exact tops: 2.0425, 2.4425, 2.8025).
    const shelf = std(0x8d9094, 0.4, 0.55);
    [-3.15, 0, 3.15].forEach((x, s) => {
      scene.add(mesh(new T.BoxGeometry(1.7, 0.045, 0.3), shelf, x, 2.02, z0 + 6.88, false));
      scene.add(mesh(new T.BoxGeometry(1.7, 0.045, 0.3), shelf, x, 2.42, z0 + 6.88, false));
      scene.add(mesh(new T.BoxGeometry(1.7, 0.045, 0.3), shelf, x, 2.78, z0 + 6.88, false));
      scene.add(mesh(new T.CylinderGeometry(0.16, 0.14, 0.16, 12), iron, x - 0.45, 2.1225, z0 + 6.88, false));
      scene.add(mesh(new T.CylinderGeometry(0.12, 0.12, 0.2, 12), steel, x - 0.12, 2.1425, z0 + 6.88, false));
      scene.add(mesh(new T.CylinderGeometry(0.14, 0.12, 0.12, 12), std(0xb8733a, 0.65), x + 0.48, 2.1025, z0 + 6.88, false));
      for (let i = 0; i < (mobile ? 4 : 6); i++) {
        scene.add(mesh(new T.CylinderGeometry(0.12, 0.12, 0.02, 12), ceramic, x + 0.22, 2.0525 + i * 0.02, z0 + 6.88, false));
      }
      const spices = [0xc45a22, 0xd8b24a, 0x7a9a3a, 0xa33b2a, 0xe8dcc8];
      spices.slice(0, mobile ? 4 : 5).forEach((col, i) => {
        scene.add(mesh(new T.CylinderGeometry(0.05, 0.05, 0.14, 8), std(col, 0.4), x - 0.55 + i * 0.14, 2.5125, z0 + 6.88, false));
        scene.add(mesh(new T.CylinderGeometry(0.045, 0.045, 0.12, 8), std(spices[(i + 2) % 5], 0.4), x - 0.5 + i * 0.16, 2.8625, z0 + 6.88, false));
      });
      if (s === 1) {
        scene.add(mesh(new T.BoxGeometry(0.28, 0.08, 0.18), std(0x3a2a1c, 0.6), x + 0.5, 2.0825, z0 + 6.88, false));
      }
    });

    // Side-wall shelves (exact tops: 1.87, 2.30).
    [-1, 1].forEach((s) => {
      scene.add(mesh(new T.BoxGeometry(0.28, 0.04, 1.8), shelf, s * 4.28, 1.85, z0 + 3.4, false));
      scene.add(mesh(new T.BoxGeometry(0.28, 0.04, 1.8), shelf, s * 4.28, 2.28, z0 + 3.4, false));
      for (let i = 0; i < 4; i++) {
        scene.add(mesh(new T.CylinderGeometry(0.09, 0.08, 0.12, 10), i % 2 ? iron : steel, s * 4.22, 1.93, z0 + 2.7 + i * 0.38, false));
        scene.add(mesh(new T.CylinderGeometry(0.045, 0.045, 0.12, 8), std(veg[i], 0.4), s * 4.22, 2.36, z0 + 2.75 + i * 0.36, false));
      }
    });

    // Exhaust hoods over the hot line.
    [-1.25, 1.25].forEach((x) => {
      scene.add(mesh(new T.BoxGeometry(1.2, 0.1, 0.78), steelDark, x, 2.32, z0 + 5.35, false));
      scene.add(mesh(new T.BoxGeometry(1.08, 0.34, 0.1), steel, x, 2.52, z0 + 5.7, false));
      scene.add(mesh(new T.BoxGeometry(0.2, 0.62, 0.2), steelDark, x, 2.95, z0 + 5.72, false));
    });

    // Working clutter on the back counter (top slab: h=0.04 @ y=0.91 -> EXACT TOP = 0.93).
    const BT = 0.93;
    [-3.35, -2.55, 2.55, 3.35].forEach((x, n) => {
      scene.add(mesh(new T.CylinderGeometry(0.15, 0.13, 0.13, 14), n % 2 ? iron : steel, x, BT + 0.065, z0 + 6.15, false));
      scene.add(mesh(new T.CylinderGeometry(0.16, 0.16, 0.02, 14), steelDark, x, BT + 0.14, z0 + 6.15, false));
      for (let i = 0; i < 4; i++) {
        scene.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.018, 12), ceramic, x + (x < 0 ? 0.32 : -0.32), BT + 0.009 + i * 0.018, z0 + 6.02, false));
      }
    });
    scene.add(mesh(new T.BoxGeometry(0.36, 0.025, 0.24), board, -1.95, BT + 0.0125, z0 + 5.95, false));
    scene.add(mesh(new T.BoxGeometry(0.32, 0.025, 0.22), board, 1.95, BT + 0.0125, z0 + 5.95, false));
    scene.add(mesh(new T.CylinderGeometry(0.08, 0.07, 0.09, 10), std(0xc45a22, 0.45), 2.15, BT + 0.045, z0 + 5.95, false));
    scene.add(mesh(new T.CylinderGeometry(0.07, 0.06, 0.1, 10), std(0xd8b24a, 0.4), -2.15, BT + 0.05, z0 + 6.05, false));
    [-0.72, 0.72].forEach((x) => {
      scene.add(mesh(new T.CylinderGeometry(0.12, 0.1, 0.1, 12), iron, x, BT + 0.05, z0 + 6.2, false));
      scene.add(mesh(new T.CylinderGeometry(0.07, 0.06, 0.08, 10), std(0x6f9a3a, 0.5), x + 0.22, BT + 0.04, z0 + 6.05, false));
      scene.add(mesh(new T.SphereGeometry(0.07, 8, 6), std(0xc4452d, 0.55), x - 0.18, BT + 0.07, z0 + 6.05, false));
    });
    scene.add(mesh(new T.BoxGeometry(0.22, 0.16, 0.16), std(0x3f8a32, 0.55), 0, BT + 0.08, z0 + 6.18, false));
    scene.add(mesh(new T.CylinderGeometry(0.06, 0.05, 0.12, 10), std(0xe8dcc0, 0.5), 0.28, BT + 0.06, z0 + 6.12, false));

    // Hanging rails with ladles, pans and a ticket clip.
    [-1.55, 1.55].forEach((railX) => {
      scene.add(mesh(new T.BoxGeometry(1.5, 0.03, 0.03), steelDark, railX, 2.18, z0 + 6.55, false));
      const hang = mobile ? 3 : 4;
      for (let i = 0; i < hang; i++) {
        const x = railX - 0.5 + i * 0.32;
        scene.add(mesh(new T.CylinderGeometry(0.008, 0.008, 0.28, 6), steel, x, 2.02, z0 + 6.55, false));
        scene.add(mesh(new T.SphereGeometry(0.045, 8, 6), steel, x, 1.86, z0 + 6.55, false));
      }
    });
    scene.add(mesh(new T.CylinderGeometry(0.16, 0.16, 0.04, 14), iron, -0.55, 1.92, z0 + 6.55, false));
    scene.add(mesh(new T.CylinderGeometry(0.14, 0.14, 0.04, 14), iron, 0.55, 1.9, z0 + 6.55, false));
    scene.add(mesh(new T.BoxGeometry(0.7, 0.02, 0.02), steelDark, 0, 2.22, z0 + 6.5, false));
    for (let i = 0; i < 4; i++) {
      scene.add(mesh(new T.BoxGeometry(0.1, 0.14, 0.004), std(0xf4efe4, 0.7), -0.24 + i * 0.16, 2.12, z0 + 6.5, false));
    }

    scene.add(mesh(new T.CylinderGeometry(0.07, 0.07, 0.42, 10), std(0xc4452d, 0.45), -3.95, 1.15, z0 + 5.9, false));
    scene.add(mesh(new T.BoxGeometry(0.18, 0.18, 0.04), std(0x1d1d22, 0.4), 3.95, 2.05, z0 + 6.4, false));
    scene.add(mesh(new T.CircleGeometry(0.07, 16), std(0xf4f1ea, 0.4), 3.95, 2.05, z0 + 6.37, false));

    // Pass window ledge facing the hall (h=0.06 @ y=1.08 -> EXACT TOP = 1.11).
    const LT = 1.11;
    scene.add(mesh(new T.BoxGeometry(2.2, 0.06, 0.28), steel, 0, 1.08, z0 + 0.42, false));
    scene.add(mesh(new T.CylinderGeometry(0.12, 0.12, 0.02, 14), ceramic, -0.4, LT + 0.01, z0 + 0.42, false));
    scene.add(mesh(new T.CylinderGeometry(0.12, 0.12, 0.02, 14), ceramic, 0.15, LT + 0.01, z0 + 0.42, false));
    scene.add(mesh(new T.CylinderGeometry(0.05, 0.045, 0.05, 10), std(0xc45a22, 0.4), -0.4, LT + 0.045, z0 + 0.42, false));
    scene.add(mesh(new T.CylinderGeometry(0.05, 0.045, 0.04, 10), std(0xe8d7a8, 0.5), 0.15, LT + 0.04, z0 + 0.42, false));

    // Wooden peel leaned neatly against the tandoor instead of lying loosely on the floor
    const peel = mesh(new T.BoxGeometry(0.14, 0.72, 0.025), wood, 0.52, 0.36, z0 + 5.15, false);
    peel.rotation.z = 0.24;
    peel.rotation.y = -0.35;
    scene.add(peel);
  }

  /** Commercial stainless-steel stove cabinet so burners, kadhai & wok sit flush. */
  function stoveBase(g) {
    const steel = std(0xb8bcc2, 0.3, 0.82);
    const steelDark = std(0x6e737a, 0.38, 0.78);
    // Body: y = 0..0.86; top slab: y = 0.86..0.90 (EXACT TOP = 0.90)
    g.add(mesh(new T.BoxGeometry(0.84, 0.86, 0.66), steel, 0, 0.43, 0));
    g.add(mesh(new T.BoxGeometry(0.88, 0.04, 0.70), steelDark, 0, 0.88, 0, false));
    // Front dial knobs
    [-0.22, 0, 0.22].forEach((kx) => {
      const knob = mesh(new T.CylinderGeometry(0.032, 0.032, 0.04, 10), std(0x1c1c20, 0.4, 0.5), kx, 0.74, -0.34, false);
      knob.rotation.x = Math.PI / 2;
      g.add(knob);
    });
  }

  function curryStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    stoveBase(g);
    const burner = mesh(new T.CylinderGeometry(0.17, 0.19, 0.06, 16), std(0x222226, 0.45, 0.65), 0, 0.93, 0);
    const flame = mesh(new T.CylinderGeometry(0.075, 0.10, 0.045, 12), new T.MeshBasicMaterial({ color: 0x4aa3ff }), 0, 0.965, 0);
    flame.castShadow = false;
    const kadhai = mesh(new T.SphereGeometry(0.19, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x3a3a3e, 0.35, 0.8), 0, 1.14, 0);
    kadhai.rotation.x = Math.PI;
    const gravy = mesh(new T.CylinderGeometry(0.155, 0.145, 0.025, 16), std(0xc45a22, 0.35), 0, 1.07, 0);
    const ladle = mesh(new T.CylinderGeometry(0.011, 0.011, 0.30, 6), std(0xd0d0d0, 0.3, 0.9), 0.07, 1.20, 0);
    ladle.rotation.z = 0.48;
    g.add(burner, flame, kadhai, gravy, ladle);
    g.add(mesh(new T.CylinderGeometry(0.08, 0.07, 0.08, 10), std(0xe8dcc0, 0.5), -0.30, 0.94, 0.14, false));
    g.add(mesh(new T.CylinderGeometry(0.06, 0.05, 0.07, 10), std(0x6f9a3a, 0.5), 0.30, 0.935, 0.14, false));
    scene.add(g);
    const glow = new T.PointLight(0x6eb6ff, 0.7, 2.2, 2);
    glow.position.set(x, 1.12, z);
    scene.add(glow);
    return {
      id: 'curry', name: 'Ramesh', role: 'Curry station',
      line: 'Kadhai paneer is simmering — fresh batch in about 12 minutes!',
      x, y: 1.12, z, flame, glow, tool: ladle, kind: 'curry',
    };
  }

  function tandoorStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const clay = std(0xb56a3a, 0.85);
    const body = mesh(new T.CylinderGeometry(0.38, 0.46, 1.04, 18), clay, 0, 0.52, 0);
    const mouth = mesh(new T.CylinderGeometry(0.22, 0.28, 0.08, 16), std(0x2a1208, 0.9), 0, 1.05, 0);
    const ember = mesh(new T.CircleGeometry(0.2, 16), new T.MeshBasicMaterial({ color: 0xff6a22 }), 0, 1.02, 0);
    ember.rotation.x = -Math.PI / 2;
    ember.castShadow = false;
    g.add(body, mouth, ember);
    for (let i = 0; i < 3; i++) {
      const sk = mesh(new T.CylinderGeometry(0.008, 0.008, 0.55, 5), std(0xc9a36a, 0.7), -0.08 + i * 0.08, 1.24, 0.05);
      sk.rotation.z = 0.15;
      g.add(sk);
      g.add(mesh(new T.BoxGeometry(0.05, 0.05, 0.05), std(0xe0a15a, 0.6), -0.08 + i * 0.08, 1.10, 0.05));
    }
    scene.add(g);
    const glow = new T.PointLight(0xff7a32, 1.4, 3.2, 1.8);
    glow.position.set(x, 1.26, z);
    scene.add(glow);
    return {
      id: 'tandoor', name: 'Iqbal', role: 'Tandoor station',
      line: 'Tandoor garam hai — Paneer Tikka abhi nikal raha hoon.',
      x, y: 1.18, z, flame: ember, glow, kind: 'tandoor',
    };
  }

  function wokStation(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    stoveBase(g);
    const burner = mesh(new T.CylinderGeometry(0.18, 0.2, 0.07, 16), std(0x1c1c20, 0.45, 0.72), 0, 0.935, 0);
    const flame = mesh(new T.ConeGeometry(0.11, 0.18, 10), new T.MeshBasicMaterial({ color: 0xffb040 }), 0, 1.03, 0);
    flame.castShadow = false;
    const wok = new T.Group();
    wok.add(mesh(new T.SphereGeometry(0.21, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x2c2c30, 0.3, 0.85), 0, 0, 0));
    wok.children[0].rotation.x = Math.PI;
    wok.position.set(0, 1.16, 0);
    g.add(burner, flame, wok);
    g.add(mesh(new T.CylinderGeometry(0.07, 0.06, 0.06, 10), std(0xf0e2b8, 0.55), -0.30, 0.93, 0.14, false));
    g.add(mesh(new T.BoxGeometry(0.16, 0.04, 0.1), std(0x6f9a3a, 0.6), 0.30, 0.92, 0.12, false));
    scene.add(g);
    const glow = new T.PointLight(0xff9a3a, 1.1, 2.6, 1.8);
    glow.position.set(x, 1.18, z);
    scene.add(glow);
    return {
      id: 'wok', name: 'Mei', role: 'Wok station',
      line: 'Hakka Noodles on the wok — high flame, two minutes!',
      x, y: 1.2, z, flame, glow, tool: wok, kind: 'wok',
    };
  }

  // ---------------------------------------------------------------------------
  // Live "Upcoming Orders" Kitchen Display System (KDS) TV Screen
  // ---------------------------------------------------------------------------
  let kdsCanvas, kdsCtx, kdsTex, kdsTick = 0;
  let kdsCafe = null;

  K.setCafe = function (cafe) {
    kdsCafe = cafe || null;
    if (kdsCtx) renderKDS();
  };

  function buildOrderTV(z0, steelDark) {
    kdsCanvas = document.createElement('canvas');
    kdsCanvas.width = 640;
    kdsCanvas.height = 360;
    kdsCtx = kdsCanvas.getContext('2d');
    kdsTex = new T.CanvasTexture(kdsCanvas);
    kdsTex.colorSpace = T.SRGBColorSpace;
    kdsTex.anisotropy = 4;

    const tv = new T.Group();
    tv.position.set(0, 2.52, z0 + 6.45);
    tv.rotation.y = Math.PI;

    [-0.52, 0.52].forEach((px) => {
      tv.add(mesh(new T.CylinderGeometry(0.022, 0.022, 0.86, 8), steelDark, px, 0.43, -0.06, false));
    });
    tv.add(mesh(new T.BoxGeometry(1.64, 0.94, 0.06), std(0x141418, 0.35, 0.4), 0, 0, -0.03, false));
    const screen = new T.Mesh(
      new T.PlaneGeometry(1.52, 0.84),
      new T.MeshBasicMaterial({ map: kdsTex, toneMapped: false })
    );
    screen.position.z = 0.005;
    tv.add(screen);
    scene.add(tv);

    renderKDS();
    if (KG.cart && KG.cart.onChange) KG.cart.onChange(renderKDS);
    setInterval(renderKDS, 5000);
  }

  function renderKDS() {
    if (!kdsCtx) return;
    const ctx = kdsCtx;
    const W = 640, H = 360;
    kdsTick++;

    const activeCafe = kdsCafe || (KG.getActiveCafe && KG.getActiveCafe());
    const cafeTitle = activeCafe ? activeCafe.name.toUpperCase() : 'KITCHEN GARDEN';
    const shortTitle = cafeTitle.length > 22 ? cafeTitle.slice(0, 20) + '…' : cafeTitle;

    ctx.fillStyle = '#0f1318';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = '#5ee67d';
    ctx.beginPath(); ctx.arc(28, 28, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbf6ea';
    ctx.font = 'bold 21px Poppins, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${shortTitle} · LIVE KITCHEN`, 48, 29);

    const now = new Date();
    const hh = String(now.getHours() % 12 || 12).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    ctx.fillStyle = '#f6c65b';
    ctx.font = 'bold 20px Poppins, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${hh}:${mm}`, W - 24, 29);

    const rows = [];
    const cartItems = (KG.cart && KG.cart.items && KG.cart.items()) || [];
    if (cartItems.length) {
      const table = KG.ui && KG.ui.isSeated && KG.ui.isSeated();
      const summary = cartItems.slice(0, 2).map((l) => `${l.qty}× ${l.short || l.name}`).join(', ');
      const extra = cartItems.length > 2 ? ` +${cartItems.length - 2}` : '';
      rows.push({
        id: 'YOU',
        loc: table ? `Table ${table}` : '3D Guest',
        items: summary + extra,
        status: 'Preparing',
        color: '#f6c65b',
        highlight: true,
      });
    }

    const cycle = kdsTick % 3;
    const pool = activeCafe && activeCafe.dishes && activeCafe.dishes.length ? activeCafe.dishes : [];
    const dName = (idx, fallback) => (pool[idx % Math.max(1, pool.length)] ? (pool[idx % pool.length].short || pool[idx % pool.length].name) : fallback);
    rows.push(
      { id: '#104', loc: 'Table 4', items: dName(0, 'Paneer Tikka'), status: cycle === 0 ? 'Preparing' : cycle === 1 ? 'On Fire' : 'Ready', color: cycle === 2 ? '#5ee67d' : '#ffae42' },
      { id: '#105', loc: 'Table 2', items: `${dName(1, 'Hakka Noodles')} + ${dName(4, 'Cold Coffee')}`, status: cycle === 2 ? 'Preparing' : 'Queued', color: cycle === 2 ? '#ffae42' : '#8fb7ff' },
      { id: '#106', loc: 'Takeaway', items: dName(2, 'Special Biryani'), status: 'Ready', color: '#5ee67d' },
      { id: '#107', loc: 'Table 7', items: dName(3, 'Dal Makhni'), status: 'Queued', color: '#8fb7ff' }
    );

    const visible = rows.slice(0, 4);
    let y = 76;
    visible.forEach((r) => {
      ctx.fillStyle = r.highlight ? 'rgba(246, 198, 91, 0.16)' : '#171d26';
      ctx.fillRect(20, y, W - 40, 58);
      ctx.fillStyle = r.color;
      ctx.fillRect(20, y, 6, 58);

      ctx.textAlign = 'left';
      ctx.fillStyle = r.highlight ? '#f6c65b' : '#ffffff';
      ctx.font = 'bold 20px Poppins, Arial, sans-serif';
      ctx.fillText(`${r.id} · ${r.loc}`, 40, y + 21);

      ctx.fillStyle = '#c8cfd8';
      ctx.font = '18px Poppins, Arial, sans-serif';
      const txt = r.items.length > 34 ? r.items.slice(0, 32) + '…' : r.items;
      ctx.fillText(txt, 40, y + 43);

      ctx.textAlign = 'right';
      ctx.fillStyle = r.color;
      ctx.font = 'bold 17px Poppins, Arial, sans-serif';
      ctx.fillText(r.status.toUpperCase(), W - 38, y + 30);

      y += 69;
    });

    kdsTex.needsUpdate = true;
  }

  function prepStation(x, z) {
    return {
      id: 'prep', name: 'Farhan', role: 'Prep station',
      line: 'Sabzi aur marinade ready hai — agli batch ke liye taiyaar.',
      x, y: 1.15, z, kind: 'prep',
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
      if (st.flare) st.flare = Math.max(0, st.flare - dt * 0.85);
      const flick = 0.75 + Math.sin(time * (st.kind === 'wok' ? 18 : 9) + st.x) * 0.25;
      const boost = 1 + (st.flare || 0) * (st.kind === 'tandoor' ? 2.4 : 1.8);
      if (st.glow) st.glow.intensity = (st.kind === 'tandoor' ? 1.3 : 0.8) * flick * boost;
      if (st.flame && st.flame.material.color) {
        const flare = st.kind === 'wok' ? 1 + (st.flare || 0) * 1.6 : 1 + (st.flare || 0) * 0.45;
        st.flame.scale.setScalar((0.9 + flick * 0.15) * flare);
      }
      if (st.kind === 'wok' && st.tool) {
        st.tool.position.y = 1.16 + Math.abs(Math.sin(time * 7)) * 0.06;
        st.tool.rotation.z = Math.sin(time * 7) * 0.25;
      }
      if (st.kind === 'curry' && st.tool) st.tool.rotation.y = time * 2.2;
      const d = Math.hypot(cam.x - st.x, cam.z - st.z);
      near = Math.max(near, Math.max(0, 1 - d / 4.5));
      if (st.kind !== 'prep' && Math.random() < dt * (mobile ? 4 : 7)) spawn(st, st.kind === 'tandoor' && Math.random() < 0.45);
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
      KG.people && KG.people.updateBlink && KG.people.updateBlink(chef, dt);
      const arm = chef.arms[1];
      if (station.kind === 'curry') {
        arm.shoulder.rotation.x = -0.88 + Math.sin(time * 3.0 + c.phase) * 0.22;
        arm.elbow.rotation.x = -0.78;
      } else if (station.kind === 'tandoor') {
        arm.shoulder.rotation.x = -1.05 + Math.sin(time * 1.5) * 0.14;
        arm.shoulder.rotation.z = 0.38;
        arm.elbow.rotation.x = -0.42;
      } else if (station.kind === 'prep') {
        arm.shoulder.rotation.x = -0.75 + Math.sin(time * 4.5) * 0.16;
        arm.elbow.rotation.x = -0.65;
        chef.arms[0].shoulder.rotation.x = -0.7;
      } else {
        arm.shoulder.rotation.x = -0.68 + Math.sin(time * 6.5) * 0.3;
        arm.elbow.rotation.x = -0.48 + Math.sin(time * 6.5) * 0.18;
        chef.arms[0].shoulder.rotation.x = -0.58 + Math.cos(time * 6.5) * 0.18;
      }
      chef.neck.rotation.y = Math.sin(time * 0.55 + c.phase) * 0.18;
      chef.body.position.y = Math.sin(time * 1.4 + c.phase) * 0.007;
    });
  }

  K.flare = function (id) {
    const st = stations.find((s) => s.id === id);
    if (st) st.flare = 1;
    const cook = chefs.find((ch) => ch.station.id === id);
    if (cook) cook.burst = 1;
  };
  K.station = (id) => stations.find((s) => s.id === id);
  K.chefWorld = function (id) {
    const c = chefs.find((ch) => ch.station.id === id);
    if (!c) return null;
    return c.chef.root.position.clone().add(new T.Vector3(0, 1.9, 0));
  };
})();
