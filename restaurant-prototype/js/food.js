/* =============================================================================
 * food.js — Stylized procedural 3D food models
 * -----------------------------------------------------------------------------
 * KG.food.create(id) returns a THREE.Group sized in metres, with its origin at
 * the plate surface (y = 0). Swap these builders for real GLTF models later:
 *   new GLTFLoader().load('models/pizza.glb', g => slot.add(g.scene))
 * ========================================================================== */
(function () {
  const T = THREE;
  const F = (KG.food = {});
  const lowEnd = matchMedia('(pointer:coarse)').matches;

  // ---- tiny helpers ---------------------------------------------------------
  const mat = (color, roughness = 0.6, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  function mesh(geo, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null } = {}) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (s) Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** Randomly displaces vertices for an organic, hand-made look. */
  function wobble(geo, amount) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = Math.sin(i * 12.9898) * 43758.5453;
      const r = (k - Math.floor(k) - 0.5) * amount;
      p.setXYZ(i, p.getX(i) + r, p.getY(i) + r * 0.6, p.getZ(i) - r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /** Scatter many tiny pieces efficiently with an InstancedMesh. */
  function sprinkle(geo, material, count, placer) {
    const im = new T.InstancedMesh(geo, material, count);
    const d = new T.Object3D();
    for (let i = 0; i < count; i++) {
      placer(d, i);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    }
    im.castShadow = true;
    return im;
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  // ---- 🍕 Margherita Pizza ---------------------------------------------------
  function pizza() {
    const g = new T.Group();
    g.add(mesh(new T.CylinderGeometry(0.125, 0.122, 0.012, 48), mat(0xe2b277, 0.85), { y: 0.006 }));
    // puffy, charred crust
    const crust = wobble(new T.TorusGeometry(0.118, 0.014, 14, 64), 0.004);
    g.add(mesh(crust, mat(0xc98b45, 0.8), { y: 0.013, rx: Math.PI / 2 }));
    g.add(
      sprinkle(new T.SphereGeometry(1, 6, 6), mat(0x3a2210, 0.9), 26, (d, i) => {
        const a = (i / 26) * Math.PI * 2 + rand(-0.1, 0.1);
        d.position.set(Math.cos(a) * 0.118, 0.024, Math.sin(a) * 0.118);
        d.scale.set(0.006, 0.002, 0.004);
        d.rotation.y = -a;
      })
    );
    // tomato sauce
    g.add(mesh(new T.CylinderGeometry(0.106, 0.106, 0.004, 48), mat(0xb3301c, 0.45), { y: 0.0135 }));
    // melted mozzarella blobs
    const cheese = mat(0xfff0c8, 0.35, { emissive: 0x332200, emissiveIntensity: 0.15 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand(0, 0.5);
      const r = i === 0 ? 0 : rand(0.045, 0.08);
      const b = wobble(new T.SphereGeometry(rand(0.022, 0.03), 16, 10), 0.003);
      g.add(mesh(b, cheese, { x: Math.cos(a) * r, y: 0.016, z: Math.sin(a) * r, s: [1, 0.16, 1] }));
    }
    // basil leaves
    const basil = mat(0x2d7a2f, 0.5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      g.add(
        mesh(new T.SphereGeometry(0.016, 12, 8), basil, {
          x: Math.cos(a) * 0.055, y: 0.0215, z: Math.sin(a) * 0.055, ry: rand(0, 3), s: [1.2, 0.12, 0.6],
        })
      );
    }
    // olive-oil drizzle sheen dots
    g.add(
      sprinkle(new T.SphereGeometry(1, 6, 4), mat(0xd8b23a, 0.1), 30, (d) => {
        const a = rand(0, Math.PI * 2), r = rand(0, 0.095);
        d.position.set(Math.cos(a) * r, 0.0165, Math.sin(a) * r);
        d.scale.set(0.003, 0.0008, 0.003);
      })
    );
    return g;
  }

  // ---- 🍝 Pasta Alfredo -------------------------------------------------------
  function pasta() {
    const g = new T.Group();
    // shallow pasta bowl (lathe profile)
    const pts = [[0, 0], [0.07, 0], [0.09, 0.008], [0.115, 0.03], [0.128, 0.044], [0.132, 0.046]].map(
      ([x, y]) => new T.Vector2(x, y)
    );
    const bowlMat = new T.MeshPhysicalMaterial({ color: 0xf7f3ec, roughness: 0.18, clearcoat: 0.6, side: T.DoubleSide });
    g.add(mesh(new T.LatheGeometry(pts, 48), bowlMat));
    // sauce pool
    g.add(mesh(new T.CylinderGeometry(0.1, 0.075, 0.018, 40), mat(0xf1e0b0, 0.3), { y: 0.012 }));
    // fettuccine ribbons as swirling tubes forming a nest
    const noodle = mat(0xf1d38a, 0.42);
    for (let n = 0; n < 22; n++) {
      const pts3 = [];
      const turns = rand(1.2, 2.2);
      const r0 = rand(0.015, 0.075);
      const phase = rand(0, Math.PI * 2);
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = phase + t * Math.PI * 2 * turns;
        const r = r0 * (0.6 + 0.4 * Math.sin(t * Math.PI));
        const h = 0.022 + (1 - r / 0.09) * 0.04 + Math.sin(t * 9 + n) * 0.004;
        pts3.push(new T.Vector3(Math.cos(a) * r, h, Math.sin(a) * r));
      }
      const tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts3), 60, 0.0035, 5, false);
      const m = mesh(tube, noodle);
      m.scale.y = 0.95;
      g.add(m);
    }
    // creamy topping, parmesan, parsley & pepper
    g.add(mesh(wobble(new T.SphereGeometry(0.03, 16, 10), 0.004), mat(0xfaedc8, 0.3), { y: 0.06, s: [1, 0.35, 1] }));
    g.add(
      sprinkle(new T.BoxGeometry(1, 1, 1), mat(0xfff4d2, 0.6), 18, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.05);
        d.position.set(Math.cos(a) * r, 0.064 - r * 0.3, Math.sin(a) * r);
        d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        d.scale.set(0.012, 0.001, 0.006);
      })
    );
    g.add(
      sprinkle(new T.BoxGeometry(1, 1, 1), mat(0x2f8a2a, 0.5), 60, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.085);
        d.position.set(Math.cos(a) * r, 0.068 - r * 0.45, Math.sin(a) * r);
        d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        d.scale.setScalar(0.003);
      })
    );
    g.add(
      sprinkle(new T.SphereGeometry(1, 5, 4), mat(0x1a1410, 0.8), 50, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.08);
        d.position.set(Math.cos(a) * r, 0.068 - r * 0.45, Math.sin(a) * r);
        d.scale.setScalar(0.0014);
      })
    );
    return g;
  }

  // ---- 🍢 Paneer Tikka --------------------------------------------------------
  function paneerTikka() {
    const g = new T.Group();
    // onion ring bed
    const onion = mat(0xc77aa6, 0.5);
    for (let i = 0; i < 7; i++) {
      g.add(
        mesh(new T.TorusGeometry(rand(0.018, 0.03), 0.003, 6, 24), onion, {
          x: rand(-0.09, -0.04), y: 0.004, z: rand(-0.06, 0.06), rx: Math.PI / 2,
        })
      );
    }
    // two skewers of paneer, capsicum and onion
    const charred = mat(0xd9782f, 0.75);
    const paneer = mat(0xf2c27a, 0.7);
    const capsicum = mat(0x2f8a33, 0.4);
    const redOnion = mat(0x9c3b66, 0.45);
    [-0.03, 0.035].forEach((z, k) => {
      const skewer = new T.Group();
      skewer.add(mesh(new T.CylinderGeometry(0.0018, 0.0018, 0.25, 6), mat(0xc9a36a, 0.8), { rz: Math.PI / 2 }));
      for (let i = 0; i < 5; i++) {
        const x = -0.085 + i * 0.042;
        if (i % 2 === 0) {
          const cube = mesh(wobble(new T.BoxGeometry(0.028, 0.026, 0.028, 2, 2, 2), 0.002), i === 2 ? paneer : charred, {
            x, ry: rand(-0.3, 0.3), rx: rand(-0.2, 0.2),
          });
          skewer.add(cube);
          // char marks
          skewer.add(mesh(new T.BoxGeometry(0.029, 0.004, 0.006), mat(0x3a1a08, 0.9), { x, y: 0.0135, z: rand(-0.008, 0.008) }));
        } else {
          skewer.add(mesh(new T.BoxGeometry(0.008, 0.026, 0.024), i === 1 ? capsicum : redOnion, { x, rx: rand(-0.4, 0.4) }));
        }
      }
      skewer.position.set(0.015, 0.016, z);
      skewer.rotation.y = k ? 0.12 : -0.08;
      g.add(skewer);
    });
    // lemon wedge
    const lemon = new T.SphereGeometry(0.02, 16, 10, 0, Math.PI);
    g.add(mesh(lemon, mat(0xf2d64b, 0.4, { side: T.DoubleSide }), { x: 0.085, y: 0.008, z: -0.075, rx: -Math.PI / 2, s: [1, 1, 0.6] }));
    // mint chutney katori
    const bowl = mesh(new T.CylinderGeometry(0.026, 0.02, 0.018, 24, 1, true), mat(0xd8d2c8, 0.3, { side: T.DoubleSide }), {
      x: -0.07, y: 0.009, z: 0.075,
    });
    g.add(bowl);
    g.add(mesh(new T.CylinderGeometry(0.024, 0.024, 0.002, 24), mat(0x4f9a3a, 0.3), { x: -0.07, y: 0.014, z: 0.075 }));
    return g;
  }

  // ---- 🧋 Cold Coffee ---------------------------------------------------------
  function coldCoffee() {
    const g = new T.Group();
    // cork coaster
    g.add(mesh(new T.CylinderGeometry(0.055, 0.055, 0.004, 32), mat(0xa0784c, 0.95), { y: 0.002 }));
    const H = 0.16;
    // tall glass
    const glassPts = [[0.001, 0], [0.034, 0], [0.036, 0.01], [0.046, H], [0.044, H]].map(([x, y]) => new T.Vector2(x, y));
    const glassMat = lowEnd
      ? new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, side: T.DoubleSide })
      : new T.MeshPhysicalMaterial({
          color: 0xffffff, transmission: 1, thickness: 0.004, roughness: 0.04, ior: 1.5,
          transparent: true, side: T.DoubleSide, specularIntensity: 1,
        });
    const glass = mesh(new T.LatheGeometry(glassPts, 48), glassMat, { y: 0.004 });
    glass.castShadow = false;
    // coffee: two-tone liquid (coffee + milky foam layer)
    g.add(mesh(new T.CylinderGeometry(0.041, 0.034, 0.12, 40), mat(0x7a4a2c, 0.25), { y: 0.07 }));
    g.add(mesh(new T.CylinderGeometry(0.0425, 0.041, 0.02, 40), mat(0xc79a6a, 0.5), { y: 0.14 }));
    // chocolate streaks inside glass
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pts = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10;
        pts.push(new T.Vector3(Math.cos(a + t * 0.8) * (0.035 + t * 0.007), 0.02 + t * 0.12, Math.sin(a + t * 0.8) * (0.035 + t * 0.007)));
      }
      g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, 0.002, 4), mat(0x3b1d0e, 0.2)));
    }
    // whipped cream swirl
    const cream = mat(0xfffaf0, 0.55);
    [[0.034, 0.155], [0.027, 0.17], [0.019, 0.183]].forEach(([r, y]) =>
      g.add(mesh(new T.TorusGeometry(r, 0.012, 12, 32), cream, { y, rx: Math.PI / 2 }))
    );
    g.add(mesh(new T.ConeGeometry(0.014, 0.03, 16), cream, { y: 0.2 }));
    // chocolate drizzle spiral over cream
    const drizzle = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = t * Math.PI * 6;
      drizzle.push(new T.Vector3(Math.cos(a) * (0.036 - t * 0.024), 0.165 + t * 0.03, Math.sin(a) * (0.036 - t * 0.024)));
    }
    g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(drizzle), 120, 0.0022, 5), mat(0x3b1d0e, 0.15)));
    // ice cubes peeking out
    const ice = new T.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.55, roughness: 0.05 });
    g.add(mesh(new T.BoxGeometry(0.022, 0.022, 0.022), ice, { x: 0.018, y: 0.15, z: 0.012, ry: 0.5, rx: 0.3 }));
    g.add(mesh(new T.BoxGeometry(0.02, 0.02, 0.02), ice, { x: -0.02, y: 0.148, z: -0.01, ry: 1.1 }));
    // brand-green paper straw
    g.add(mesh(new T.CylinderGeometry(0.0045, 0.0045, 0.24, 12), mat(0x2e7d4f, 0.5), { x: 0.014, y: 0.17, z: -0.006, rz: -0.22, rx: 0.08 }));
    g.add(glass);
    return g;
  }

  // ---- 🍫 Chocolate Lava Cake -------------------------------------------------
  function lavaCake() {
    const g = new T.Group();
    // chocolate sauce zig-zag on the plate
    const zig = [];
    for (let i = 0; i <= 8; i++) zig.push(new T.Vector3(-0.1 + i * 0.025, 0.002, (i % 2 ? 1 : -1) * 0.03 + 0.07));
    g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(zig), 60, 0.0025, 5), mat(0x2b1208, 0.15), { s: [1, 0.4, 1] }));
    // cake body with domed top
    const cakeMat = mat(0x3a1d12, 0.85);
    const cake = new T.Group();
    cake.add(mesh(wobble(new T.CylinderGeometry(0.044, 0.05, 0.05, 40, 3), 0.0015), cakeMat, { y: 0.025 }));
    cake.add(mesh(wobble(new T.SphereGeometry(0.044, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0.0015), cakeMat, { y: 0.05, s: [1, 0.3, 1] }));
    // powdered sugar dusting
    cake.add(
      sprinkle(new T.SphereGeometry(1, 4, 3), mat(0xffffff, 0.9), 120, (d) => {
        const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 0.04;
        d.position.set(Math.cos(a) * r, 0.063 - (r / 0.04) ** 2 * 0.012, Math.sin(a) * r);
        d.scale.setScalar(0.0012);
      })
    );
    // molten lava oozing out of the front
    const lava = mat(0x4a1a0a, 0.12, { emissive: 0x1a0500, emissiveIntensity: 0.4 });
    cake.add(mesh(wobble(new T.SphereGeometry(0.02, 20, 14), 0.002), lava, { x: 0, y: 0.022, z: 0.045, s: [1.2, 0.8, 0.8] }));
    cake.add(mesh(wobble(new T.SphereGeometry(0.035, 24, 12), 0.003), lava, { x: 0.004, y: 0.003, z: 0.065, s: [1.1, 0.12, 0.9] }));
    cake.position.set(-0.025, 0, -0.01);
    g.add(cake);
    // vanilla ice cream scoop
    g.add(mesh(wobble(new T.SphereGeometry(0.026, 24, 16), 0.003), mat(0xfff1d2, 0.55), { x: 0.07, y: 0.022, z: -0.02 }));
    g.add(mesh(new T.SphereGeometry(0.004, 8, 6), mat(0x2a1a10, 0.8), { x: 0.074, y: 0.046, z: -0.018 }));
    // fresh strawberry
    const berryPts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      berryPts.push(new T.Vector2(Math.sin(t * Math.PI) * 0.016 * (0.4 + t * 0.7), t * 0.034));
    }
    const berry = mesh(new T.LatheGeometry(berryPts, 20), mat(0xd01f35, 0.3), { x: 0.06, y: 0.018, z: 0.05, rz: 1.25, ry: 0.4 });
    g.add(berry);
    g.add(mesh(new T.ConeGeometry(0.012, 0.006, 6), mat(0x2f7a2c, 0.6), { x: 0.03, y: 0.022, z: 0.046, rz: 1.25, ry: 0.4 }));
    // mint leaf on top
    g.add(mesh(new T.SphereGeometry(0.012, 10, 6), mat(0x3f9a3a, 0.45), { x: -0.02, y: 0.068, z: -0.012, rz: 0.4, s: [1.2, 0.15, 0.6] }));
    return g;
  }

  const BUILDERS = {
    margherita: pizza,
    alfredo: pasta,
    'paneer-tikka': paneerTikka,
    'cold-coffee': coldCoffee,
    'lava-cake': lavaCake,
  };

  F.create = function (id) {
    const build = BUILDERS[id];
    const g = build ? build() : new T.Group();
    g.name = 'dish:' + id;
    return g;
  };
})();
