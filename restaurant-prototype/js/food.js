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
  const mat = (color, roughness = 0.55, extra = {}) =>
    new T.MeshPhysicalMaterial({
      color,
      roughness,
      metalness: 0,
      clearcoat: roughness < 0.48 ? 0.45 : 0.14,
      clearcoatRoughness: Math.min(0.45, roughness * 0.65),
      envMapIntensity: 1.15,
      ...extra,
    });

  /** Tiny fresh coriander/mint leaf garnish helper. */
  function garnishLeaves(count, radius, y, color = 0x2e8b32) {
    return sprinkle(new T.SphereGeometry(1, 6, 4), mat(color, 0.42), count, (d, i) => {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + rand(-0.3, 0.3);
      const r = rand(0.01, radius);
      d.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      d.rotation.set(rand(-0.25, 0.25), rand(0, Math.PI * 2), rand(-0.2, 0.2));
      d.scale.set(0.0085, 0.0012, 0.0045);
    });
  }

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
    im.castShadow = false;
    return im;
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  /** Shallow serving bowl (lathe profile), origin at its base. */
  function bowl(color = 0xf7f3ec, scale = 1) {
    const pts = [[0, 0], [0.07, 0], [0.09, 0.008], [0.115, 0.03], [0.128, 0.044], [0.132, 0.046]].map(
      ([x, y]) => new T.Vector2(x * scale, y * scale)
    );
    const m = new T.MeshPhysicalMaterial({
      color, roughness: 0.1, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06,
      envMapIntensity: 1.35, side: T.DoubleSide,
    });
    return mesh(new T.LatheGeometry(pts, 48), m);
  }

  /** Small steel/ceramic katori with a coloured filling. */
  function katori(x, z, fill, r = 0.026) {
    const g = new T.Group();
    g.add(mesh(new T.CylinderGeometry(r, r * 0.78, r * 0.7, 24, 1, true), mat(0xd8d2c8, 0.16, { metalness: 0.92, envMapIntensity: 1.4, side: T.DoubleSide }), { y: r * 0.35 }));
    g.add(mesh(new T.CylinderGeometry(r * 0.92, r * 0.92, 0.002, 24), mat(fill, 0.3), { y: r * 0.55 }));
    g.position.set(x, 0, z);
    return g;
  }

  // ---- 🍜 Hakka Noodles -------------------------------------------------------
  function noodles() {
    const g = new T.Group();
    g.add(bowl());
    g.add(mesh(new T.CylinderGeometry(0.1, 0.075, 0.014, 40), mat(0x8a5a2a, 0.35), { y: 0.01 }));
    // soy-tinted noodles as swirling tubes forming a nest
    const noodle = mat(0xd9a75e, 0.42);
    for (let n = 0; n < 26; n++) {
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
      const tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts3), 60, 0.0028, 5, false);
      const m = mesh(tube, noodle);
      m.scale.y = 0.95;
      g.add(m);
    }
    // julienned vegetables: carrot, capsicum, cabbage
    [[0xe8741f, 26], [0x2f8a33, 22], [0xe6efc4, 22]].forEach(([color, count]) =>
      g.add(
        sprinkle(new T.BoxGeometry(1, 1, 1), mat(color, 0.45), count, (d) => {
          const a = rand(0, 6.28), r = rand(0, 0.075);
          d.position.set(Math.cos(a) * r, 0.07 - r * 0.42, Math.sin(a) * r);
          d.rotation.set(rand(-0.4, 0.4), rand(0, 3), rand(-0.4, 0.4));
          d.scale.set(0.034, 0.003, 0.004);
        })
      )
    );
    // spring onion rings & sesame
    g.add(
      sprinkle(new T.CylinderGeometry(1, 1, 1, 8), mat(0x5fae3a, 0.5), 30, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.06);
        d.position.set(Math.cos(a) * r, 0.074 - r * 0.42, Math.sin(a) * r);
        d.scale.set(0.004, 0.002, 0.004);
      })
    );
    g.add(
      sprinkle(new T.SphereGeometry(1, 5, 4), mat(0xf3e6c4, 0.6), 40, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.07);
        d.position.set(Math.cos(a) * r, 0.074 - r * 0.42, Math.sin(a) * r);
        d.scale.set(0.0018, 0.001, 0.0012);
      })
    );
    return g;
  }

  // ---- 🧆 Kitchen Garden Special Pakoda --------------------------------------
  function pakoda() {
    const g = new T.Group();
    const golden = [0xc9832e, 0xb8701f, 0xd6963f, 0xa9621a];
    // heap of 12 craggy fritters
    for (let i = 0; i < 12; i++) {
      const layer = i < 7 ? 0 : i < 11 ? 1 : 2;
      const a = (i / (layer === 0 ? 7 : 4)) * Math.PI * 2 + layer;
      const r = layer === 0 ? 0.06 : layer === 1 ? 0.03 : 0;
      const geo = wobble(new T.IcosahedronGeometry(0.026, 2), 0.009);
      g.add(
        mesh(geo, mat(golden[i % 4], 0.78), {
          x: Math.cos(a) * r - 0.015, y: 0.02 + layer * 0.026, z: Math.sin(a) * r, ry: rand(0, 3), s: [1.25, 0.8, 1],
        })
      );
    }
    // fried green chilli and onion rings on the side
    g.add(mesh(new T.CapsuleGeometry(0.006, 0.07, 4, 8), mat(0x3f7f22, 0.35), { x: 0.085, y: 0.007, z: -0.03, rz: Math.PI / 2, ry: 0.6 }));
    for (let i = 0; i < 3; i++) {
      g.add(mesh(new T.TorusGeometry(0.02 - i * 0.004, 0.0028, 6, 20), mat(0xd9a0c4, 0.45), { x: 0.07, y: 0.004, z: 0.06, rx: Math.PI / 2 }));
    }
    g.add(katori(-0.072, 0.052, 0x4f9a3a));
    g.add(garnishLeaves(8, 0.055, 0.058, 0x3a9234));
    return g;
  }

  // ---- 🍛 Kitchen Garden Special Biryani -------------------------------------
  function biryani() {
    const g = new T.Group();
    // copper handi
    const pts = [[0, 0], [0.07, 0], [0.095, 0.03], [0.1, 0.06], [0.088, 0.085], [0.092, 0.092]].map(([x, y]) => new T.Vector2(x, y));
    g.add(mesh(new T.LatheGeometry(pts, 40), mat(0xb5652f, 0.32, { metalness: 0.85, side: T.DoubleSide })));
    g.add(mesh(new T.TorusGeometry(0.091, 0.005, 8, 40), mat(0xd08a4c, 0.3, { metalness: 0.9 }), { y: 0.092, rx: Math.PI / 2 }));
    // mounded rice, mostly white with saffron-orange patches
    g.add(mesh(wobble(new T.SphereGeometry(0.088, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0.004), mat(0xf4ead2, 0.75), { y: 0.075, s: [1, 0.42, 1] }));
    [[0xf2a23a, 48], [0xfdf8ea, 64]].forEach(([color, count]) =>
      g.add(
        sprinkle(new T.CapsuleGeometry(1, 3, 2, 4), mat(color, 0.6), count, (d) => {
          const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 0.082;
          d.position.set(Math.cos(a) * r, 0.077 + Math.sqrt(Math.max(0, 1 - (r / 0.088) ** 2)) * 0.037, Math.sin(a) * r);
          d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
          d.scale.setScalar(0.0016);
        })
      )
    );
    // chicken pieces, fried onions, mint
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + 0.4;
      g.add(mesh(wobble(new T.SphereGeometry(0.018, 12, 8), 0.004), mat(0x9a4a1e, 0.6), { x: Math.cos(a) * 0.04, y: 0.1, z: Math.sin(a) * 0.04, s: [1.3, 0.8, 1] }));
    }
    g.add(
      sprinkle(new T.TorusGeometry(1, 0.35, 4, 8, Math.PI), mat(0x6b3410, 0.7), 24, (d) => {
        const a = rand(0, 6.28), r = rand(0, 0.05);
        d.position.set(Math.cos(a) * r, 0.111 - r * 0.2, Math.sin(a) * r);
        d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        d.scale.setScalar(0.007);
      })
    );
    g.add(
      sprinkle(new T.SphereGeometry(1, 6, 4), mat(0x2f8a2a, 0.5), 8, (d, i) => {
        d.position.set(rand(-0.03, 0.03), 0.114, rand(-0.03, 0.03));
        d.rotation.y = i;
        d.scale.set(0.009, 0.0012, 0.005);
      })
    );
    // saffron glaze + raita on the side
    g.add(garnishLeaves(10, 0.058, 0.116, 0x2f8e32));
    g.add(katori(0.058, 0.05, 0xf6f2e6, 0.026));
    return g;
  }

  // ---- 🍮 Kala Jamun ----------------------------------------------------------
  function kalaJamun() {
    const g = new T.Group();
    g.add(bowl(0xf7f3ec, 0.62));
    g.add(mesh(new T.CylinderGeometry(0.068, 0.05, 0.014, 32), mat(0xc9822e, 0.05, { transparent: true, opacity: 0.85 }), { y: 0.012 }));
    const jamun = mat(0x2a120a, 0.35, { emissive: 0x120400, emissiveIntensity: 0.3 });
    [[-0.022, 0.006], [0.024, -0.008]].forEach(([x, z]) => {
      g.add(mesh(wobble(new T.SphereGeometry(0.024, 24, 16), 0.0015), jamun, { x, y: 0.028, z, s: [1.08, 0.92, 1] }));
    });
    // pistachio slivers
    g.add(
      sprinkle(new T.BoxGeometry(1, 1, 1), mat(0x9cc45a, 0.5), 10, (d) => {
        d.position.set(rand(-0.04, 0.04), 0.05, rand(-0.025, 0.02));
        d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        d.scale.set(0.006, 0.0015, 0.0025);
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
    const charred = mat(0xb85a28, 0.48, { clearcoat: 0.28 });
    const paneer = mat(0xf3ddb0, 0.42, { clearcoat: 0.22 });
    const capsicum = mat(0x2f8a33, 0.32, { clearcoat: 0.35 });
    const redOnion = mat(0x9c3b66, 0.38, { clearcoat: 0.2 });
    const grill = mat(0x3a1608, 0.7);
    [-0.03, 0.035].forEach((z, k) => {
      const skewer = new T.Group();
      skewer.add(mesh(new T.CylinderGeometry(0.0018, 0.0018, 0.25, 6), mat(0xc9a36a, 0.8), { rz: Math.PI / 2 }));
      for (let i = 0; i < 5; i++) {
        const x = -0.085 + i * 0.042;
        if (i % 2 === 0) {
          const cube = mesh(wobble(new T.BoxGeometry(0.03, 0.024, 0.03, 3, 3, 3), 0.003), i === 2 ? paneer : charred, {
            x, ry: rand(-0.3, 0.3), rx: rand(-0.2, 0.2),
          });
          skewer.add(cube);
          skewer.add(mesh(new T.BoxGeometry(0.028, 0.003, 0.005), grill, { x, y: 0.0125, z: rand(-0.008, 0.008) }));
          skewer.add(mesh(new T.BoxGeometry(0.005, 0.003, 0.026), grill, { x: x + 0.006, y: 0.0125 }));
        } else {
          skewer.add(mesh(wobble(new T.BoxGeometry(0.01, 0.026, 0.026, 2, 2, 2), 0.002), i === 1 ? capsicum : redOnion, { x, rx: rand(-0.4, 0.4) }));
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
    g.add(garnishLeaves(9, 0.065, 0.032, 0x338f34));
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
          color: 0xffffff, roughness: 0.06, transparent: true, opacity: 0.28,
          side: T.DoubleSide, clearcoat: 0.8,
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

  const BUILDERS = {
    'paneer-tikka': paneerTikka,
    'kg-pakoda': pakoda,
    'hakka-noodles': noodles,
    'kg-biryani': biryani,
    'cold-coffee': coldCoffee,
    'kala-jamun': kalaJamun,
  };

  function fitFoodModel(root) {
    const box = new T.Box3().setFromObject(root);
    const size = box.getSize(new T.Vector3());
    const max = Math.max(size.x, size.y, size.z) || 1;
    const s = 0.22 / max;
    root.scale.setScalar(s);
    root.position.y -= box.min.y * s;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = [].concat(o.material);
      mats.forEach((m) => {
        if (m && 'envMapIntensity' in m) m.envMapIntensity = Math.max(m.envMapIntensity || 1, 1.15);
      });
    });
  }

  // ---- 2.5D Photo-Textured Domed Food Mound ---------------------------------
  const texLoader = new T.TextureLoader();
  const photoCache = new Map();

  function getDishTexture(url, onLoad, onError) {
    if (photoCache.has(url)) {
      const cached = photoCache.get(url);
      if (cached) onLoad(cached);
      else onError && onError();
      return;
    }
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = lowEnd ? 4 : 8;
        tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
        photoCache.set(url, tex);
        onLoad(tex);
      },
      undefined,
      () => {
        photoCache.set(url, null);
        onError && onError();
      }
    );
  }

  /**
   * Builds a softly domed circular food mound with planar top-down UVs so a real
   * dish photograph maps distortion-free while having real 3D height & volume.
   */
  function createDomeGeometry(radius = 0.114, height = 0.044, rings = 20, segs = 48) {
    const positions = [];
    const uvs = [];
    const indices = [];

    // Centre vertex
    positions.push(0, height, 0);
    uvs.push(0.5, 0.5);

    for (let r = 1; r <= rings; r++) {
      const t = r / rings; // 0..1
      const rad = radius * t;
      // Smooth rounded dome with soft edge tuck onto the plate
      const y = r === rings ? 0 : height * Math.pow(Math.max(0, 1 - t * t), 0.65);
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;
        positions.push(x, y, z);
        uvs.push(0.5 + (x / (radius * 2)) * 0.94, 0.5 - (z / (radius * 2)) * 0.94);
      }
    }

    // Centre fan
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      indices.push(0, 1 + next, 1 + s);
    }

    // Outer rings
    for (let r = 1; r < rings; r++) {
      const rowA = 1 + (r - 1) * segs;
      const rowB = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const next = (s + 1) % segs;
        indices.push(rowA + s, rowA + next, rowB + next);
        indices.push(rowA + s, rowB + next, rowB + s);
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const DOME_GEO_PLATE = createDomeGeometry(0.114, 0.044, 18, 48);
  const DOME_GEO_TALL = createDomeGeometry(0.098, 0.056, 18, 48);

  function createPhotoDish(dish, url, fallbackBuilder) {
    const g = new T.Group();
    const isTall = dish.id === 'cold-coffee' || dish.id === 'plain-cold-coffee' || dish.category === 'Beverages';
    const radius = isTall ? 0.098 : 0.114;

    // Soft matte base disc under the mound so side edges look grounded on the plate
    const base = new T.Mesh(
      new T.CylinderGeometry(radius * 0.99, radius * 1.02, 0.009, 40),
      new T.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.82, metalness: 0.02 })
    );
    base.position.y = 0.0045;
    base.receiveShadow = true;
    base.castShadow = true;

    // Subtle brushed ceramic inner platter rim for real 3D depth from side angles
    const rim = new T.Mesh(
      new T.TorusGeometry(radius * 0.985, 0.0045, 8, 44),
      new T.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.72, metalness: 0.05 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.0095;

    const domeMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.15,
    });
    const dome = new T.Mesh((isTall ? DOME_GEO_TALL : DOME_GEO_PLATE).clone(), domeMat);
    dome.position.y = 0.007;
    dome.castShadow = true;
    dome.receiveShadow = true;

    g.add(base, rim, dome);

    // Subtle fresh garnish leaves around the outer edge for savoury hot dishes
    if (dish.hot && dish.category !== 'Sweets' && dish.category !== 'Beverages') {
      g.add(garnishLeaves(5, radius * 0.88, 0.018, 0x2f8f34));
    }

    getDishTexture(
      url,
      (tex) => {
        domeMat.map = tex;
        domeMat.needsUpdate = true;
      },
      () => {
        if (!fallbackBuilder) return;
        g.clear();
        g.add(fallbackBuilder());
      }
    );

    return g;
  }

  F.create = function (id) {
    const dish = KG.menuById[id];
    const build = BUILDERS[id];
    const imgUrl = dish && (dish.image || dish.imageUrl);
    const g = new T.Group();
    g.name = 'dish:' + id;

    // Tier 2: 2.5D photo-textured dome (or Tier 3: procedural fallback if no image)
    const initial = imgUrl ? createPhotoDish(dish, imgUrl, build) : build ? build() : new T.Group();
    g.add(initial);

    // Tier 1 (highest priority): GLB model hot-swap when glbUrl is configured
    if (dish && dish.glbUrl && T.GLTFLoader) {
      const loader = new T.GLTFLoader();
      loader.load(
        dish.glbUrl,
        (gltf) => {
          const model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!model) return;
          fitFoodModel(model);
          g.remove(initial);
          g.add(model);
        },
        undefined,
        () => { /* keep photo mound or procedural plate */ }
      );
    }
    return g;
  };
})();
