/* =============================================================================
 * scene.js — Three.js restaurant: room, furniture, lighting, camera & picking
 * -----------------------------------------------------------------------------
 * Public API (KG.scene):
 *   init(container, callbacks)   build everything and start the render loop
 *   sitAt(tableId)               glide the camera into the seated view
 *   standUp()                    return to the overview
 *   showDish(dishId)             spawn / swap a 3D dish on the seated plate
 *   setMode('orbit' | 'walk')    switch camera control style
 *   menuAnchorScreenPos()        screen coords for the floating "Open Menu" CTA
 * ========================================================================== */
(function () {
  const T = THREE;
  const S = (KG.scene = {});
  const isMobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;

  // Room dimensions (metres)
  const W = 20, D = 14, H = 4.6;
  const TABLE_H = 0.76;

  let renderer, scene, camera, controls, clock, raycaster, pointer, cb;
  const tables = [];
  const pickables = [];
  const steamParticles = [];
  const flames = [];
  let hovered = null;
  let seated = null;           // table object when seated
  let mode = 'orbit';          // 'orbit' | 'walk'
  let tween = null;
  let preSeatPose = null;      // camera pose to return to after standing up
  const outgoing = []; // dishes currently shrinking away
  let softDot;

  // Walk-mode state
  const walk = { yaw: 0, pitch: 0, keys: {}, joy: { x: 0, y: 0 }, vel: new T.Vector3() };

  const OVERVIEW = { pos: new T.Vector3(0, 3.9, 6.6), target: new T.Vector3(0, 0.6, -0.8), fov: 55 };

  // ---------------------------------------------------------------------------
  // Initialisation
  // ---------------------------------------------------------------------------
  S.init = function (container, callbacks) {
    cb = callbacks || {};
    clock = new T.Clock();
    raycaster = new T.Raycaster();
    pointer = new T.Vector2();
    softDot = KG.textures.softDot();

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = T.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    scene = new T.Scene();
    scene.background = new T.Color(0x140e0a);
    scene.fog = new T.Fog(0x140e0a, 16, 34);

    // Image-based lighting gives metals / glass / ceramics believable reflections.
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.22;

    camera = new T.PerspectiveCamera(OVERVIEW.fov, container.clientWidth / container.clientHeight, 0.03, 60);
    camera.position.copy(OVERVIEW.pos);

    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.target.copy(OVERVIEW.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    applyOverviewLimits();

    buildRoom();
    buildBar();
    buildDecor();
    buildTables();
    buildLights();

    bindInput(container);
    window.addEventListener('resize', () => onResize(container));
    renderer.setAnimationLoop(loop);
  };

  function applyOverviewLimits() {
    controls.enablePan = true;
    controls.minDistance = 2.5;
    controls.maxDistance = 9;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.rotateSpeed = 0.6;
    controls.autoRotate = false;
  }

  function applySeatedLimits() {
    controls.enablePan = false;
    controls.minDistance = 0.32;
    controls.maxDistance = 1.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = 1.32; // never dip below the table top
    controls.rotateSpeed = 0.5;
  }

  // ---------------------------------------------------------------------------
  // Geometry helpers
  // ---------------------------------------------------------------------------
  function box(w, h, d, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }

  function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 24) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  // Shared materials
  const M = {};
  function materials() {
    if (M.ready) return M;
    M.walnut = std(0xffffff, 0.45, 0, { map: KG.textures.walnut() });
    M.oak = std(0xc8945a, 0.55);
    M.oakDouble = std(0xc8945a, 0.55, 0, { side: T.DoubleSide });
    M.blackMetal = std(0x1c1c1e, 0.35, 0.85);
    M.brass = std(0xc79a4b, 0.28, 1);
    M.ceramic = new T.MeshPhysicalMaterial({ color: 0xfaf7f2, roughness: 0.16, clearcoat: 0.8, side: T.DoubleSide });
    M.green = std(0x1f4a35, 0.65);
    M.marble = new T.MeshPhysicalMaterial({ color: 0xeeeae4, roughness: 0.22, clearcoat: 0.5 });
    M.leaf = std(0x2f6b34, 0.55, 0, { side: T.DoubleSide });
    M.terracotta = std(0xb5643c, 0.85);
    M.ready = true;
    return M;
  }

  // ---------------------------------------------------------------------------
  // Room shell: floor, walls, ceiling, windows
  // ---------------------------------------------------------------------------
  function buildRoom() {
    materials();
    const floor = new T.Mesh(new T.PlaneGeometry(W, D), std(0xffffff, 0.55, 0, { map: KG.textures.woodFloor() }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Ceiling + exposed wooden beams
    const ceiling = new T.Mesh(new T.PlaneGeometry(W, D), std(0x2a1f18, 0.9));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    scene.add(ceiling);
    for (let x = -8; x <= 8; x += 4) scene.add(box(0.25, 0.3, D, std(0x4a3020, 0.8), x, H - 0.15, 0, { cast: false }));

    const brick = std(0xffffff, 0.92, 0, { map: KG.textures.brick() });
    const plaster = std(0xffffff, 0.95, 0, { map: KG.textures.plaster() });

    // Back wall (brick feature wall)
    const back = new T.Mesh(new T.PlaneGeometry(W, H), brick);
    back.position.set(0, H / 2, -D / 2);
    back.receiveShadow = true;
    scene.add(back);
    // Front wall
    const front = new T.Mesh(new T.PlaneGeometry(W, H), plaster);
    front.position.set(0, H / 2, D / 2);
    front.rotation.y = Math.PI;
    scene.add(front);
    // Right wall
    const right = new T.Mesh(new T.PlaneGeometry(D, H), plaster);
    right.position.set(W / 2, H / 2, 0);
    right.rotation.y = -Math.PI / 2;
    right.receiveShadow = true;
    scene.add(right);
    // Left wall with large windows
    const left = new T.Mesh(new T.PlaneGeometry(D, H), plaster);
    left.position.set(-W / 2, H / 2, 0);
    left.rotation.y = Math.PI / 2;
    left.receiveShadow = true;
    scene.add(left);

    // Green wainscoting on side + front walls (brand colour)
    scene.add(box(0.06, 1.1, D, M.green, W / 2 - 0.03, 0.55, 0, { cast: false }));
    scene.add(box(0.06, 1.1, D, M.green, -W / 2 + 0.03, 0.55, 0, { cast: false }));
    scene.add(box(W, 1.1, 0.06, M.green, 0, 0.55, D / 2 - 0.03, { cast: false }));
    [W / 2 - 0.07, -W / 2 + 0.07].forEach((x) => scene.add(box(0.04, 0.05, D, M.brass, x, 1.12, 0, { cast: false })));

    // Windows: dusk city view + dark mullions
    const view = new T.MeshBasicMaterial({ map: KG.textures.windowView(), toneMapped: false });
    view.color.setScalar(0.85);
    [-4.2, 0, 4.2].forEach((z) => {
      const glass = new T.Mesh(new T.PlaneGeometry(3.2, 2.4), view);
      glass.position.set(-W / 2 + 0.02, 2.5, z);
      glass.rotation.y = Math.PI / 2;
      scene.add(glass);
      const frame = std(0x16110d, 0.5, 0.4);
      scene.add(box(0.12, 0.1, 3.4, frame, -W / 2 + 0.06, 3.75, z, { cast: false }));
      scene.add(box(0.18, 0.1, 3.5, frame, -W / 2 + 0.08, 1.25, z, { cast: false }));
      [-1.65, 0, 1.65].forEach((dz) => scene.add(box(0.12, 2.5, 0.08, frame, -W / 2 + 0.06, 2.5, z + dz, { cast: false })));
      scene.add(box(0.12, 0.06, 3.3, frame, -W / 2 + 0.06, 2.9, z, { cast: false }));
    });
  }

  // ---------------------------------------------------------------------------
  // Coffee bar / counter on the back wall
  // ---------------------------------------------------------------------------
  function buildBar() {
    const bar = new T.Group();
    const z = -D / 2 + 1.25;
    bar.add(box(8, 1.05, 0.7, M.walnut, 0, 0.525, z));
    bar.add(box(8.2, 0.06, 0.85, M.marble, 0, 1.08, z));
    bar.add(box(8, 0.08, 0.04, M.brass, 0, 0.2, z + 0.36, { cast: false }));
    // vertical fluted panels on the counter front
    for (let x = -3.85; x <= 3.86; x += 0.22) bar.add(box(0.12, 0.9, 0.03, M.oak, x, 0.55, z + 0.36, { cast: false }));

    // Espresso machine
    const chrome = std(0xdddddd, 0.15, 1);
    bar.add(box(0.8, 0.45, 0.45, chrome, -2.2, 1.34, z - 0.05));
    bar.add(box(0.82, 0.06, 0.47, std(0xb0302a, 0.4, 0.3), -2.2, 1.59, z - 0.05));
    [-2.4, -2.0].forEach((x) => bar.add(cyl(0.03, 0.03, 0.12, M.blackMetal, x, 1.15, z + 0.12, 12)));
    // Cake display dome
    bar.add(cyl(0.3, 0.3, 0.03, M.oak, 1.6, 1.13, z));
    const dome = new T.Mesh(
      new T.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.05 })
    );
    dome.position.set(1.6, 1.145, z);
    bar.add(dome);
    bar.add(cyl(0.16, 0.16, 0.1, std(0x5a2c18, 0.8), 1.6, 1.2, z));
    // Cups stack
    for (let i = 0; i < 4; i++) bar.add(cyl(0.045, 0.035, 0.08, M.ceramic, 2.8 + (i % 2) * 0.1, 1.15 + Math.floor(i / 2) * 0.08, z));

    // Back shelves with bottles & jars
    const shelfZ = -D / 2 + 0.2;
    [1.7, 2.3].forEach((y) => {
      bar.add(box(6, 0.05, 0.35, M.oak, 0, y, shelfZ));
      for (let x = -2.8; x <= 2.8; x += 0.28) {
        const hue = [0x2f5a3a, 0x7a3b1d, 0xc9a65a, 0x3a2a4a, 0x8a1f1f][Math.floor(Math.abs(Math.sin(x * 7 + y)) * 5)];
        const glass = new T.MeshPhysicalMaterial({ color: hue, roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 });
        const h = 0.22 + Math.abs(Math.sin(x * 3)) * 0.12;
        bar.add(cyl(0.045, 0.05, h, glass, x, y + h / 2 + 0.025, shelfZ, 12));
        bar.add(cyl(0.015, 0.02, 0.07, glass, x, y + h + 0.06, shelfZ, 8));
      }
    });

    // Chalkboard menu
    const board = new T.Mesh(
      new T.PlaneGeometry(1.4, 1.75),
      std(0xffffff, 0.9, 0, {
        map: KG.textures.chalkboard(KG.menu.map((d) => [d.short, KG.formatINR(d.price)])),
      })
    );
    board.position.set(4.6, 2.2, -D / 2 + 0.03);
    bar.add(board);

    // Neon sign with brand name
    const neonTex = KG.textures.neonSign(KG.config.restaurantName, KG.config.tagline.toUpperCase());
    const neon = new T.Mesh(
      new T.PlaneGeometry(4.2, 1.05),
      new T.MeshBasicMaterial({ map: neonTex, transparent: true, toneMapped: false })
    );
    neon.position.set(0, 3.35, -D / 2 + 0.05);
    bar.add(neon);
    const neonGlow = new T.PointLight(0x6dffb0, 1.6, 5, 2);
    neonGlow.position.set(0, 3.3, -D / 2 + 0.8);
    bar.add(neonGlow);

    // Bar stools
    for (let i = 0; i < 5; i++) {
      const x = -3 + i * 1.5;
      const stool = new T.Group();
      stool.add(cyl(0.2, 0.2, 0.06, std(0x2a5a40, 0.7), 0, 0.75, 0));
      stool.add(cyl(0.025, 0.03, 0.72, M.blackMetal, 0, 0.37, 0, 10));
      stool.add(cyl(0.2, 0.22, 0.03, M.blackMetal, 0, 0.015, 0));
      const ring = new T.Mesh(new T.TorusGeometry(0.16, 0.012, 8, 24), M.brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.3;
      stool.add(ring);
      stool.position.set(x, 0, z + 0.85);
      bar.add(stool);
    }
    scene.add(bar);
  }

  // ---------------------------------------------------------------------------
  // Plants, wall art, sconces
  // ---------------------------------------------------------------------------
  function plant(x, z, scale = 1) {
    const g = new T.Group();
    g.add(cyl(0.28, 0.2, 0.55, M.terracotta, 0, 0.275, 0));
    g.add(cyl(0.26, 0.26, 0.03, std(0x3a2617, 1), 0, 0.54, 0));
    const leafGeo = new T.SphereGeometry(0.18, 10, 6);
    for (let i = 0; i < 26; i++) {
      const leaf = new T.Mesh(leafGeo, M.leaf);
      const a = i * 2.39, r = 0.08 + (i % 5) * 0.05, h = 0.7 + (i / 26) * 1.0;
      leaf.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      leaf.scale.set(0.5, 0.12, 1.3);
      leaf.rotation.set(0.4 + (i % 3) * 0.3, a, 0.3);
      leaf.castShadow = true;
      g.add(leaf);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    scene.add(g);
  }

  function buildDecor() {
    plant(-9.2, -6.2, 1.1);
    plant(9.2, -6.2, 1.2);
    plant(9.2, 6.2, 1);
    plant(-9.2, 6.2, 1);
    plant(-5.2, -6.3, 0.8);

    // Framed art on the right wall
    const palettes = [
      ['#f1e4cf', '#2e6b4a', '#d98c4a', '#22313f'],
      ['#22313f', '#f4b860', '#c0563b', '#e9dcc5'],
      ['#e9dcc5', '#8a3b2b', '#2e6b4a', '#f4b860'],
    ];
    [-3.5, 0, 3.5].forEach((z, i) => {
      const frame = box(0.05, 1.35, 1.05, std(0x1a1410, 0.4, 0.3), W / 2 - 0.05, 2.35, z, { cast: false });
      scene.add(frame);
      const art = new T.Mesh(new T.PlaneGeometry(0.9, 1.2), std(0xffffff, 0.8, 0, { map: KG.textures.art(i + 3, palettes[i]) }));
      art.position.set(W / 2 - 0.08, 2.35, z);
      art.rotation.y = -Math.PI / 2;
      scene.add(art);
    });

    // Wall sconces (warm wash on side walls)
    [[-W / 2 + 0.15, -1.9], [-W / 2 + 0.15, 1.9], [W / 2 - 0.15, -1.75], [W / 2 - 0.15, 1.75]].forEach(([x, z]) => {
      const s = new T.Mesh(
        new T.SphereGeometry(0.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        std(0xffe2b0, 0.4, 0, { emissive: 0xffb15e, emissiveIntensity: 2.2 })
      );
      s.position.set(x, 2.4, z);
      s.rotation.x = Math.PI;
      scene.add(s);
      if (!isMobile) {
        const l = new T.PointLight(0xffa860, 1.8, 4.5, 2);
        l.position.set(x + Math.sign(-x) * 0.3, 2.3, z);
        scene.add(l);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Tables, chairs, place settings, pendant lights
  // ---------------------------------------------------------------------------
  function chair(cushionMat) {
    const g = new T.Group();
    g.add(box(0.44, 0.04, 0.42, M.oak, 0, 0.45, 0));
    g.add(box(0.42, 0.05, 0.4, cushionMat, 0, 0.495, 0));
    [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([x, z]) => g.add(cyl(0.018, 0.015, 0.45, M.oak, x, 0.225, z, 8)));
    // back rest (sits on +z side; chair faces -z)
    [-0.19, 0.19].forEach((x) => g.add(cyl(0.018, 0.018, 0.48, M.oak, x, 0.7, 0.19, 8)));
    const back = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.16, 20, 1, true, -0.65, 1.3), M.oakDouble);
    back.position.set(0, 0.86, -0.12);
    back.castShadow = true;
    g.add(back);
    return g;
  }

  function plate() {
    const pts = [[0, 0], [0.1, 0], [0.112, 0.004], [0.138, 0.013], [0.142, 0.015]].map(([x, y]) => new T.Vector2(x, y));
    const m = new T.Mesh(new T.LatheGeometry(pts, 48), M.ceramic);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function buildTables() {
    const cushions = [KG.textures.fabric('#2e5e45'), KG.textures.fabric('#b8743a'), KG.textures.fabric('#7a2f2f')].map(
      (map) => std(0xffffff, 0.9, 0, { map })
    );
    const menuTex = KG.textures.menuCard();
    const ringGeo = new T.RingGeometry(0.98, 1.08, 64);
    const layout = [
      [-5, -2.4], [0, -2.4], [5, -2.4],
      [-5, 2.1], [0, 2.1], [5, 2.1],
    ];

    layout.forEach(([x, z], i) => {
      const id = i + 1;
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.userData.tableId = id;

      // Round walnut table
      const top = cyl(0.62, 0.62, 0.045, M.walnut.clone(), 0, TABLE_H - 0.022, 0, 48);
      g.add(top);
      g.add(cyl(0.05, 0.06, TABLE_H - 0.05, M.blackMetal, 0, (TABLE_H - 0.05) / 2, 0, 16));
      g.add(cyl(0.3, 0.32, 0.035, M.blackMetal, 0, 0.018, 0, 32));

      // Chairs: guest seat on +z (facing the table) and one opposite; middle tables get 4
      const cm = cushions[i % 3];
      const seats = [[0, 0.82, 0], [0, -0.82, Math.PI]];
      if (i === 1 || i === 4) seats.push([0.82, 0, Math.PI / 2], [-0.82, 0, -Math.PI / 2]);
      seats.forEach(([cx, cz, ry]) => {
        const c = chair(cm);
        c.position.set(cx, 0, cz);
        c.rotation.y = ry;
        g.add(c);
      });

      // Place settings
      const topY = TABLE_H + 0.001;
      const guestPlate = plate();
      guestPlate.position.set(0, topY, 0.3);
      g.add(guestPlate);
      const otherPlate = plate();
      otherPlate.position.set(0, topY, -0.3);
      g.add(otherPlate);
      [0.3, -0.3].forEach((pz) => {
        g.add(box(0.012, 0.004, 0.17, M.brass, -0.18, topY + 0.002, pz, { cast: false })); // fork
        g.add(box(0.014, 0.004, 0.19, M.brass, 0.18, topY + 0.002, pz, { cast: false })); // knife
      });
      // water glass
      const glassMat = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.05 });
      g.add(cyl(0.035, 0.03, 0.11, glassMat, 0.24, topY + 0.055, 0.12, 20));
      // bud vase with flower & tea-light
      g.add(cyl(0.02, 0.03, 0.1, std(0x3a6b5a, 0.1, 0, { transparent: true, opacity: 0.8 }), -0.12, topY + 0.05, -0.02, 16));
      g.add(cyl(0.002, 0.002, 0.14, M.leaf, -0.12, topY + 0.15, -0.02, 4));
      const bloom = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), std(0xf4b860, 0.6));
      bloom.position.set(-0.12, topY + 0.22, -0.02);
      g.add(bloom);
      g.add(cyl(0.025, 0.025, 0.03, std(0xffffff, 0.3), 0.08, topY + 0.015, -0.06, 16));
      const flame = new T.Mesh(new T.SphereGeometry(0.008, 8, 8), new T.MeshBasicMaterial({ color: 0xffc070 }));
      flame.scale.y = 1.8;
      flame.position.set(0.08, topY + 0.045, -0.06);
      flames.push(flame);
      g.add(flame);

      // Folded "tent" menu card — clickable
      const tent = new T.Group();
      const cardMat = new T.MeshStandardMaterial({ map: menuTex, roughness: 0.7 });
      const geo = new T.PlaneGeometry(0.1, 0.125);
      const sideA = new T.Mesh(geo, cardMat);
      sideA.position.set(0, 0.06, 0.02);
      sideA.rotation.x = -0.3;
      const sideB = new T.Mesh(geo, cardMat);
      sideB.position.set(0, 0.06, -0.02);
      sideB.rotation.set(0.3, Math.PI, 0);
      [sideA, sideB].forEach((s) => { s.castShadow = true; tent.add(s); });
      tent.position.set(0.22, topY, -0.08);
      tent.rotation.y = -0.4;
      tent.userData.menuTent = id;
      g.add(tent);

      // Dish slot sits on the guest plate
      const slot = new T.Group();
      slot.position.set(0, topY + 0.012, 0.3);
      g.add(slot);

      // Pulsing floor highlight ring
      const ring = new T.Mesh(
        ringGeo,
        new T.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      g.add(ring);

      // Pendant lamp
      const lampY = 2.35;
      g.add(cyl(0.006, 0.006, H - lampY, M.blackMetal, 0, lampY + (H - lampY) / 2, 0, 6));
      const shadePts = [[0.02, 0.18], [0.05, 0.16], [0.12, 0.08], [0.2, 0.0], [0.205, -0.005]].map(([a, b]) => new T.Vector2(a, b));
      const shade = new T.Mesh(new T.LatheGeometry(shadePts, 32), new T.MeshStandardMaterial({ color: 0x1f3a2c, roughness: 0.4, metalness: 0.6, side: T.DoubleSide }));
      shade.position.y = lampY - 0.1;
      g.add(shade);
      const bulb = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffb466, emissiveIntensity: 4 }));
      bulb.position.y = lampY - 0.11;
      g.add(bulb);

      const spot = new T.SpotLight(0xffb46b, 13, 7, 0.95, 0.85, 1.8);
      spot.position.set(0, lampY - 0.12, 0);
      spot.target.position.set(0, 0, 0);
      g.add(spot.target);
      spot.castShadow = !isMobile || i < 2;
      spot.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
      spot.shadow.bias = -0.0004;
      spot.shadow.normalBias = 0.02;
      spot.shadow.radius = 4;
      spot.shadow.camera.near = 0.2;
      spot.shadow.camera.far = 4;
      g.add(spot);

      scene.add(g);
      g.traverse((o) => { if (o.isMesh) o.userData.tableId = id; });
      tent.traverse((o) => { o.userData.menuTent = id; });
      pickables.push(g);

      tables.push({
        id,
        group: g,
        top,
        ring,
        slot,
        tent,
        seats: seats.length,
        center: new T.Vector3(x, TABLE_H, z),
        dish: null,
        dishId: null,
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Global lighting
  // ---------------------------------------------------------------------------
  function buildLights() {
    scene.add(new T.HemisphereLight(0xffe0c0, 0x2a1c12, 0.75));

    // Soft dusk light through the windows
    const dir = new T.DirectionalLight(0xffc89a, 0.6);
    dir.position.set(-12, 6, 2);
    dir.target.position.set(0, 0, 0);
    scene.add(dir, dir.target);

    // Warm bar under-lighting
    [-2.5, 2.5].forEach((x) => {
      const p = new T.PointLight(0xffa860, 2.5, 5, 2);
      p.position.set(x, 1.9, -D / 2 + 1.6);
      scene.add(p);
    });
  }

  // ---------------------------------------------------------------------------
  // Input: hover / click picking, walk controls
  // ---------------------------------------------------------------------------
  function bindInput(container) {
    const el = renderer.domElement;
    let downAt = null;

    el.addEventListener('pointerdown', (e) => {
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (mode === 'walk' && !seated) {
        walk.dragging = true;
        walk.lastX = e.clientX;
        walk.lastY = e.clientY;
        el.setPointerCapture(e.pointerId);
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (walk.dragging) {
        walk.yaw -= (e.clientX - walk.lastX) * 0.004;
        walk.pitch -= (e.clientY - walk.lastY) * 0.004;
        walk.pitch = Math.max(-1.1, Math.min(1.1, walk.pitch));
        walk.lastX = e.clientX;
        walk.lastY = e.clientY;
      }
      if (e.pointerType === 'mouse') updateHover(e, container);
    });

    el.addEventListener('pointerup', (e) => {
      walk.dragging = false;
      if (!downAt) return;
      const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
      if (moved < 7 && performance.now() - downAt.t < 600) handleClick(e, container);
      downAt = null;
    });

    el.addEventListener('pointerleave', () => setHover(null));

    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      walk.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => (walk.keys[e.code] = false));
  }

  function pick(e, container) {
    const r = container.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, true)[0];
    return hit ? hit.object : null;
  }

  /** Walks up the parent chain looking for a custom click handler. */
  function findPickHandler(obj) {
    for (let o = obj; o; o = o.parent) if (o.userData.onPick) return o.userData.onPick;
    return null;
  }

  function updateHover(e, container) {
    if (tween) return;
    const obj = pick(e, container);
    const custom = obj && findPickHandler(obj);
    const t = obj && !custom ? tables.find((tb) => tb.id === obj.userData.tableId) : null;
    const overTent = obj && seated && obj.userData.menuTent === seated.id;
    renderer.domElement.style.cursor = (t && t !== seated) || overTent || custom ? 'pointer' : '';
    setHover(t && t !== seated ? t : null, e.clientX, e.clientY);
  }

  function setHover(t, x, y) {
    if (hovered && hovered !== t) hovered.top.material.emissive.setHex(0x000000);
    hovered = t;
    if (t && !t.occupied) t.top.material.emissive.setHex(0x3a2008);
    cb.onHoverTable && cb.onHoverTable(t ? { id: t.id, seats: t.seats, occupied: t.occupied, x, y } : null);
  }

  function handleClick(e, container) {
    if (tween) return;
    const obj = pick(e, container);
    if (!obj) return;
    const custom = findPickHandler(obj);
    if (custom) return custom();
    if (seated && obj.userData.menuTent === seated.id) {
      cb.onMenuTent && cb.onMenuTent();
      return;
    }
    const id = obj.userData.tableId;
    const t = tables.find((tb) => tb.id === id);
    if (t && t.occupied) return cb.onOccupied && cb.onOccupied(id);
    if (id && (!seated || seated.id !== id)) S.sitAt(id);
  }

  // ---------------------------------------------------------------------------
  // Camera tweening, seating, modes
  // ---------------------------------------------------------------------------
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function currentTarget() {
    if (mode === 'walk' && !seated) {
      const dir = new T.Vector3();
      camera.getWorldDirection(dir);
      return camera.position.clone().add(dir.multiplyScalar(2));
    }
    return controls.target.clone();
  }

  function tweenCamera(toPos, toTarget, toFov, duration, done) {
    controls.enabled = false;
    tween = {
      fromPos: camera.position.clone(),
      fromTarget: currentTarget(),
      fromFov: camera.fov,
      toPos, toTarget, toFov,
      t: 0,
      duration,
      done,
    };
  }

  function stepTween(dt) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / tween.duration);
    const k = ease(tween.t);
    // Lift the path into a gentle arc so we never clip through furniture.
    const arc = Math.sin(k * Math.PI) * 0.6;
    camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
    camera.position.y += arc;
    const tgt = new T.Vector3().lerpVectors(tween.fromTarget, tween.toTarget, k);
    camera.fov = tween.fromFov + (tween.toFov - tween.fromFov) * k;
    camera.updateProjectionMatrix();
    camera.lookAt(tgt);
    if (tween.t >= 1) {
      const done = tween.done;
      controls.target.copy(tween.toTarget);
      tween = null;
      done && done();
    }
  }

  S.sitAt = function (id) {
    const t = tables.find((tb) => tb.id === id);
    if (!t) return;
    if (!seated) {
      preSeatPose = { pos: camera.position.clone(), target: currentTarget(), fov: camera.fov, mode };
    }
    setHover(null);
    seated = t;
    const plateWorld = t.slot.getWorldPosition(new T.Vector3());
    // Fairly level gaze: the plate sits low in frame, the waiter across the table stays visible.
    const eye = new T.Vector3(t.center.x, 1.3, t.center.z + 1.12);
    const target = plateWorld.clone().add(new T.Vector3(0, 0.16, -0.42));
    cb.onSeatStart && cb.onSeatStart(id);
    tweenCamera(eye, target, isMobile ? 62 : 54, 1.7, () => {
      controls.enabled = true;
      applySeatedLimits();
      cb.onSeated && cb.onSeated(id);
    });
  };

  S.standUp = function () {
    if (!seated || tween) return;
    const pose = preSeatPose || { pos: OVERVIEW.pos, target: OVERVIEW.target, fov: OVERVIEW.fov, mode: 'orbit' };
    seated = null;
    tweenCamera(pose.pos.clone(), pose.target.clone(), pose.fov, 1.4, () => {
      mode = pose.mode;
      if (mode === 'walk') {
        syncWalkFromCamera();
        controls.enabled = false;
      } else {
        controls.enabled = true;
        applyOverviewLimits();
      }
      cb.onStood && cb.onStood();
    });
  };

  S.setMode = function (m) {
    if (seated || tween || m === mode) return mode;
    mode = m;
    if (m === 'walk') {
      const start = new T.Vector3(0, 1.6, 5.4);
      tweenCamera(start, new T.Vector3(0, 1.35, 0), 65, 1.2, () => {
        controls.enabled = false;
        syncWalkFromCamera();
      });
    } else {
      tweenCamera(OVERVIEW.pos.clone(), OVERVIEW.target.clone(), OVERVIEW.fov, 1.2, () => {
        controls.enabled = true;
        applyOverviewLimits();
      });
    }
    return mode;
  };

  S.getMode = () => mode;
  S.getSeated = () => (seated ? seated.id : null);
  S.setJoystick = (x, y) => { walk.joy.x = x; walk.joy.y = y; };

  /** Closest free table to the camera — used when a dish is previewed before sitting. */
  S.nearestTableId = function () {
    let best = null, bd = Infinity;
    tables.forEach((t) => {
      const d = t.center.distanceTo(camera.position);
      if (!t.occupied && d < bd) { bd = d; best = t; }
    });
    return (best || tables[0]).id;
  };

  // ---------------------------------------------------------------------------
  // Extension API used by people.js and game.js
  // ---------------------------------------------------------------------------
  const updaters = [];
  let walkDistance = 0;

  /** Adds an object to the world; pass onPick to make it clickable. */
  S.add = function (obj, onPick) {
    scene.add(obj);
    if (onPick) {
      obj.userData.onPick = onPick;
      pickables.push(obj);
    }
    return obj;
  };

  S.remove = function (obj) {
    obj.removeFromParent();
    const i = pickables.indexOf(obj);
    if (i >= 0) pickables.splice(i, 1);
  };

  /** Registers fn(dt, time) to run every frame. */
  S.onUpdate = (fn) => updaters.push(fn);
  S.getCamera = () => camera;
  S.getWalkDistance = () => walkDistance;
  S.getTables = () => tables.map((t) => ({ id: t.id, center: t.center.clone(), occupied: !!t.occupied, seats: t.seats }));

  /** Projects a world position to screen pixels (null when behind the camera). */
  S.project = function (v, allowOffscreen = false) {
    const p = v.clone().project(camera);
    if (p.z > 1) return null;
    if (!allowOffscreen && (Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2)) return null;
    if (allowOffscreen && (Math.abs(p.x) > 2.5 || Math.abs(p.y) > 2.5)) return null;
    const c = renderer.domElement;
    return { x: ((p.x + 1) / 2) * c.clientWidth, y: ((1 - p.y) / 2) * c.clientHeight };
  };

  /** Marks a table as taken by other guests and serves dishes on its plates. */
  S.setOccupied = function (id, { front, back } = {}) {
    const t = tables.find((tb) => tb.id === id);
    if (!t) return;
    t.occupied = true;
    const topY = TABLE_H + 0.013;
    [[front, 0.3], [back, -0.3]].forEach(([dish, z]) => {
      if (!dish) return;
      const d = KG.food.create(dish);
      d.position.set(0, topY, z);
      d.rotation.y = Math.random() * Math.PI * 2;
      t.group.add(d);
    });
  };

  function syncWalkFromCamera() {
    const dir = new T.Vector3();
    camera.getWorldDirection(dir);
    walk.yaw = Math.atan2(-dir.x, -dir.z);
    walk.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  }

  function stepWalk(dt) {
    if (mode !== 'walk' || seated || tween) return;
    const k = walk.keys;
    let fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - walk.joy.y;
    let side = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + walk.joy.x;
    const speed = k.ShiftLeft || k.ShiftRight ? 3.4 : 1.8;
    const forward = new T.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
    const right = new T.Vector3(-forward.z, 0, forward.x);
    const want = forward.multiplyScalar(fwd).add(right.multiplyScalar(side));
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(speed);
    walk.vel.lerp(want, Math.min(1, dt * 8));
    camera.position.addScaledVector(walk.vel, dt);
    walkDistance += walk.vel.length() * dt;

    // Simple collision: room bounds, bar counter and table discs
    const p = camera.position;
    p.x = Math.max(-W / 2 + 0.5, Math.min(W / 2 - 0.5, p.x));
    p.z = Math.max(-D / 2 + 2.3, Math.min(D / 2 - 0.5, p.z));
    tables.forEach((t) => {
      const dx = p.x - t.center.x, dz = p.z - t.center.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.15 && dist > 0.0001) {
        p.x = t.center.x + (dx / dist) * 1.15;
        p.z = t.center.z + (dz / dist) * 1.15;
      }
    });
    // subtle head-bob
    const moving = walk.vel.length();
    p.y = 1.6 + Math.sin(performance.now() * 0.009) * 0.018 * Math.min(1, moving / 1.8);

    camera.rotation.order = 'YXZ';
    camera.rotation.set(walk.pitch, walk.yaw, 0);
  }

  function clampOrbit() {
    if (mode !== 'orbit' || seated || tween) return;
    const p = camera.position;
    p.x = Math.max(-W / 2 + 0.4, Math.min(W / 2 - 0.4, p.x));
    p.z = Math.max(-D / 2 + 0.4, Math.min(D / 2 - 0.4, p.z));
    p.y = Math.max(0.6, Math.min(H - 0.3, p.y));
    const tg = controls.target;
    tg.x = Math.max(-7, Math.min(7, tg.x));
    tg.z = Math.max(-5, Math.min(5, tg.z));
    tg.y = Math.max(0.3, Math.min(2, tg.y));
  }

  // ---------------------------------------------------------------------------
  // Dish spawning / swapping on the seated plate
  // ---------------------------------------------------------------------------
  S.showDish = function (dishId) {
    const t = seated;
    if (!t) return false;
    if (t.dishId === dishId && t.dish) {
      popIn(t.dish); // re-trigger the pop for feedback
      return true;
    }
    const old = t.dish;
    const fresh = KG.food.create(dishId);
    fresh.scale.setScalar(0.001);
    t.slot.add(fresh);
    t.dish = fresh;
    t.dishId = dishId;
    if (old) outgoing.push({ obj: old, t: 0 });
    popIn(fresh);
    sparkle(t);
    // re-aim the camera at the new dish (tall drinks need a higher target)
    const tall = dishId === 'cold-coffee';
    controls.target.copy(t.slot.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, tall ? 0.14 : 0.07, -0.18)));
    return true;
  };

  function popIn(obj) {
    obj.userData.pop = { t: 0 };
  }

  function stepDishes(dt) {
    tables.forEach((t) => {
      if (!t.dish) return;
      const pop = t.dish.userData.pop;
      if (pop) {
        pop.t = Math.min(1, pop.t + dt / 0.7);
        const x = pop.t;
        const c1 = 1.70158, c3 = c1 + 1; // easeOutBack
        const s = 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
        t.dish.scale.setScalar(Math.max(0.001, s));
        t.dish.position.y = (1 - x) * 0.12;
        if (pop.t >= 1) delete t.dish.userData.pop;
      }
      // slow turntable spin so the dish can be inspected hands-free
      if (t === seated) t.dish.rotation.y += dt * 0.35;
    });
    for (let i = outgoing.length - 1; i >= 0; i--) {
      const o = outgoing[i];
      o.t += dt / 0.3;
      o.obj.scale.setScalar(Math.max(0.001, 1 - o.t));
      o.obj.position.y = o.t * 0.08;
      if (o.t >= 1) {
        o.obj.removeFromParent();
        disposeTree(o.obj);
        outgoing.splice(i, 1);
      }
    }
  }

  function disposeTree(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
    });
  }

  /** Golden sparkle burst + steam for hot dishes. */
  function sparkle(t) {
    const base = t.slot.getWorldPosition(new T.Vector3());
    const hot = KG.menuById[t.dishId] && KG.menuById[t.dishId].hot;
    for (let i = 0; i < 18; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: 0xffd38a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      sp.position.copy(base).add(new T.Vector3(0, 0.05, 0));
      sp.scale.setScalar(0.03);
      const a = Math.random() * Math.PI * 2;
      sp.userData = { v: new T.Vector3(Math.cos(a) * 0.35, 0.3 + Math.random() * 0.4, Math.sin(a) * 0.35), life: 0.8, age: 0, kind: 'spark' };
      scene.add(sp);
      steamParticles.push(sp);
    }
    t.steam = hot ? 1 : 0;
  }

  function stepParticles(dt) {
    // continuous steam for the seated hot dish
    if (seated && seated.steam && Math.random() < dt * 14) {
      const base = seated.slot.getWorldPosition(new T.Vector3());
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      sp.position.copy(base).add(new T.Vector3((Math.random() - 0.5) * 0.12, 0.05, (Math.random() - 0.5) * 0.12));
      sp.scale.setScalar(0.04);
      sp.userData = { v: new T.Vector3((Math.random() - 0.5) * 0.02, 0.09, 0), life: 2.2, age: 0, kind: 'steam' };
      scene.add(sp);
      steamParticles.push(sp);
    }
    for (let i = steamParticles.length - 1; i >= 0; i--) {
      const p = steamParticles[i];
      const u = p.userData;
      u.age += dt;
      const k = u.age / u.life;
      p.position.addScaledVector(u.v, dt);
      if (u.kind === 'spark') {
        u.v.y -= dt * 0.9;
        p.material.opacity = 1 - k;
      } else {
        p.scale.setScalar(0.04 + k * 0.1);
        p.material.opacity = Math.sin(k * Math.PI) * 0.22;
        p.position.x += Math.sin(u.age * 3 + i) * 0.0008;
      }
      if (k >= 1) {
        scene.remove(p);
        p.material.dispose();
        steamParticles.splice(i, 1);
      }
    }
  }

  /** Screen-space position of the seated table's menu card, for the HTML CTA. */
  S.menuAnchorScreenPos = function () {
    if (!seated || tween) return null;
    const v = seated.tent.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.2, 0));
    v.project(camera);
    if (v.z > 1) return null;
    const c = renderer.domElement;
    return { x: ((v.x + 1) / 2) * c.clientWidth, y: ((1 - v.y) / 2) * c.clientHeight };
  };

  // ---------------------------------------------------------------------------
  // Render loop
  // ---------------------------------------------------------------------------
  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    stepTween(dt);
    stepWalk(dt);
    if (controls.enabled) controls.update();
    clampOrbit();
    stepDishes(dt);
    stepParticles(dt);

    // pulsing highlight rings (hidden at the table you're sitting at)
    tables.forEach((t, i) => {
      const isHover = t === hovered;
      t.ring.visible = t !== seated && !t.occupied;
      const pulse = 0.22 + Math.sin(time * 2.4 + i) * 0.12;
      t.ring.material.opacity = isHover ? 0.85 : pulse;
      const s = isHover ? 1.06 : 1;
      t.ring.scale.lerp(new T.Vector3(s, s, s), 0.2);
    });

    // candle flicker
    flames.forEach((f, i) => (f.scale.y = 1.6 + Math.sin(time * 18 + i * 7) * 0.25 + Math.random() * 0.15));
    updaters.forEach((fn) => fn(dt, time));

    renderer.render(scene, camera);
    cb.onFrame && cb.onFrame();
  }

  function onResize(container) {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
})();
