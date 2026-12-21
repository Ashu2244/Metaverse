/* =============================================================================
 * scene.js — Kitchen Garden restaurant in Three.js
 * -----------------------------------------------------------------------------
 * The layout and materials are matched to real photos of Kitchen Garden:
 * a long hall with a bright glass entrance, white marble tiles, artificial-
 * grass walls & ceiling, grey board / panel walls, square dark-wood tables with
 * red velvet seats (right) and black leather booths (left) separated by
 * wooden planter boxes, a grass-panelled counter, a Buddha statue at the
 * entrance and the Buddha / elephant relief murals.
 *
 * Public API (KG.scene):
 *   init(container, callbacks)   build everything and start the render loop
 *   sitAt(tableId) / standUp()   seated camera
 *   showDish(dishId)             spawn / swap a 3D dish on the seated plate
 *   setMode('orbit' | 'walk')    camera control style
 *   menuAnchorScreenPos()        screen coords for the floating "Open Menu" CTA
 *   add / remove / onUpdate / project / getTables / setOccupied  (extensions)
 * ========================================================================== */
(function () {
  const T = THREE;
  const S = (KG.scene = {});
  const isMobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  const canUsePhotos = location.protocol !== 'file:';

  // Room dimensions (metres) — long narrow hall, entrance at z = -D/2
  const W = 9, D = 22, H = 3.4;
  const TABLE_H = 0.76;
  const TABLE_W = 1.15, TABLE_D = 0.8;

  let renderer, scene, camera, controls, clock, raycaster, pointer, cb;
  const tables = [];
  const pickables = [];
  const particles = [];
  const obstacles = []; // { x, z, hx, hz } rectangles for walk-mode collision
  const spinners = [];  // wall-fan blades
  const outgoing = [];  // dishes currently shrinking away
  const updaters = [];
  let hovered = null;
  let seated = null;
  let mode = 'orbit';
  let tween = null;
  let preSeatPose = null;
  let walkDistance = 0;
  let frame = 0;
  let softDot;

  const walk = { yaw: 0, pitch: 0, keys: {}, joy: { x: 0, y: 0 }, vel: new T.Vector3() };

  const OVERVIEW = { pos: new T.Vector3(0.3, 2.75, 9.8), target: new T.Vector3(0, 0.9, 1.8), fov: 55 };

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
    renderer.shadowMap.autoUpdate = false; // refreshed a few times per second in loop()
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = T.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    scene = new T.Scene();
    scene.background = new T.Color(0x1a1d17);
    scene.fog = new T.Fog(0x1a1d17, 20, 40);

    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.3;

    camera = new T.PerspectiveCamera(OVERVIEW.fov, container.clientWidth / container.clientHeight, 0.03, 60);
    camera.position.copy(OVERVIEW.pos);

    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.target.copy(OVERVIEW.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    applyOverviewLimits();

    materials();
    buildRoom();
    buildEntrance();
    buildCounter();
    buildBackWall();
    buildTables();
    buildLights();

    bindInput(container);
    window.addEventListener('resize', () => onResize(container));
    renderer.shadowMap.needsUpdate = true;
    renderer.setAnimationLoop(loop);
  };

  function applyOverviewLimits() {
    controls.enablePan = true;
    controls.minDistance = 2;
    controls.maxDistance = 10;
    controls.minPolarAngle = 0.4;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.rotateSpeed = 0.6;
  }

  function applySeatedLimits() {
    controls.enablePan = false;
    controls.minDistance = 0.32;
    controls.maxDistance = 1.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = 1.4;
    controls.rotateSpeed = 0.5;
  }

  // ---------------------------------------------------------------------------
  // Geometry & material helpers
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

  function plane(w, h, material, x, y, z, ry = 0) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    return m;
  }

  const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const M = {};
  function materials() {
    const Tx = KG.textures;
    M.walnut = std(0xffffff, 0.42, 0, { map: Tx.walnut() });
    M.darkWood = std(0x3a2418, 0.6);
    M.crate = std(0xffffff, 0.85, 0, { map: Tx.crateWood() });
    M.blackMetal = std(0x1c1c1e, 0.35, 0.85);
    M.brass = std(0xc79a4b, 0.28, 1);
    M.chrome = std(0xdddddd, 0.15, 1);
    M.ceramic = new T.MeshPhysicalMaterial({ color: 0xfaf7f2, roughness: 0.16, clearcoat: 0.8, side: T.DoubleSide });
    M.leaf = std(0x2f6b34, 0.55, 0, { side: T.DoubleSide });
    M.leafDark = std(0x1f4f26, 0.55, 0, { side: T.DoubleSide });
    M.velvet = std(0xffffff, 0.95, 0, { map: Tx.velvet() });
    M.leather = std(0xffffff, 0.42, 0, { map: Tx.leather() });
    M.grassWall = std(0xffffff, 1, 0, { map: Tx.grass([70, 125, 40], 23, [5, 1.4]) });
    // The ceiling faces down, so the hemisphere light barely reaches it; a little
    // self-illumination from its own texture keeps the grass reading as green.
    const ceilTex = Tx.grass([70, 118, 42], 29, [3, 7]);
    M.grassCeil = std(0xffffff, 1, 0, { map: ceilTex, emissive: 0xffffff, emissiveMap: ceilTex, emissiveIntensity: 0.09 });
    M.grassOrange = std(0xffffff, 1, 0, { map: Tx.grass([200, 110, 50], 37, [2, 0.5]) });
    M.grassPanel = std(0xffffff, 1, 0, { map: Tx.grass([80, 135, 45], 43, [2, 0.5]) });
    M.greyBoards = std(0xffffff, 0.85, 0, { map: Tx.greyBoards() });
    M.stone = std(0xffffff, 0.8, 0, { map: Tx.stonePanel() });
    M.gold = std(0xd4a640, 0.3, 1);
    M.glassClear = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05 });
  }

  // ---------------------------------------------------------------------------
  // Room shell
  // ---------------------------------------------------------------------------
  function buildRoom() {
    const floor = new T.Mesh(new T.PlaneGeometry(W, D), std(0xffffff, 0.18, 0, { map: KG.textures.marble() }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // artificial-grass ceiling
    const ceiling = new T.Mesh(new T.PlaneGeometry(W, D), M.grassCeil);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    scene.add(ceiling);

    // Right wall: grass with stepped grey textured panels and wall fans
    scene.add(plane(D, H, M.grassWall, W / 2, H / 2, 0, -Math.PI / 2));
    [[-7.5, 1.75, 5], [-1.5, 2.05, 4.5], [4.2, 1.75, 5]].forEach(([z, y, len]) => {
      scene.add(box(0.05, 0.38, len, M.stone, W / 2 - 0.03, y, z, { cast: false }));
      scene.add(box(0.05, 0.38, len * 0.7, M.stone, W / 2 - 0.03, y + 0.45, z + len * 0.1, { cast: false }));
    });
    [-3.6, 2.6, 7.4].forEach((z) => wallFan(W / 2 - 0.15, 2.75, z, -Math.PI / 2));

    // Left wall: grey wooden boards with vertical-garden panels (green / orange / green)
    scene.add(plane(D, H, M.greyBoards, -W / 2, H / 2, 0, Math.PI / 2));
    [-8.4, -0.9, 6.2].forEach((z) => {
      const x = -W / 2 + 0.06;
      scene.add(box(0.1, 0.65, 1.8, M.grassPanel, x, 2.75, z, { cast: false }));
      scene.add(box(0.1, 0.5, 1.8, M.grassOrange, x, 2.18, z, { cast: false }));
      scene.add(box(0.1, 0.65, 1.8, M.grassPanel, x, 1.6, z, { cast: false }));
    });
    wallFan(-W / 2 + 0.15, 2.75, -4.6, Math.PI / 2);

    // skirting
    scene.add(box(0.03, 0.1, D, M.darkWood, W / 2 - 0.015, 0.05, 0, { cast: false }));
    scene.add(box(0.03, 0.1, D, M.darkWood, -W / 2 + 0.015, 0.05, 0, { cast: false }));

    buildCornerOcclusion();
  }

  // ---------------------------------------------------------------------------
  // Fake ambient occlusion: soft darkening where surfaces meet. Plain textured
  // planes cost almost nothing, unlike a screen-space AO pass, so phones stay fast.
  // ---------------------------------------------------------------------------
  const occlusionMats = {};
  function occlusionMat(kind, opacity) {
    const key = kind + opacity;
    if (!occlusionMats[key]) {
      occlusionMats[key] = new T.MeshBasicMaterial({
        color: 0x000000, map: kind === 'fade' ? KG.textures.fade() : KG.textures.radial(),
        transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      });
    }
    return occlusionMats[key];
  }

  /** Soft blob on the floor under furniture (local to its parent group). */
  function contactShadow(w, d, opacity) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), occlusionMat('radial', opacity));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.003;
    m.renderOrder = 1;
    return m;
  }

  function buildCornerOcclusion() {
    const s = 0.75; // strip width
    const strip = (len, opacity, pos, rot) => {
      const m = new T.Mesh(new T.PlaneGeometry(len, s), occlusionMat('fade', opacity));
      m.position.set(...pos);
      m.rotation.set(...rot);
      m.renderOrder = 1;
      scene.add(m);
    };
    const e = 0.006, P = Math.PI, h = P / 2;
    // [length, wall position/rotation, floor & ceiling edge position, in-plane spin for floor / ceiling]
    [
      [D, [W / 2 - e, 0, 0], -h, [W / 2 - s / 2, 0], h, h],
      [D, [-W / 2 + e, 0, 0], h, [-W / 2 + s / 2, 0], -h, -h],
      [W, [0, 0, -D / 2 + e], 0, [0, -D / 2 + s / 2], P, 0],
      [W, [0, 0, D / 2 - e], P, [0, D / 2 - s / 2], 0, P],
    ].forEach(([len, [wx, , wz], ry, [fx, fz], floorSpin, ceilSpin]) => {
      strip(len, 0.5, [wx, s / 2, wz], [0, ry, 0]);             // wall, at the floor
      strip(len, 0.55, [wx, H - s / 2, wz], [0, ry, P]);        // wall, at the ceiling
      strip(len, 0.4, [fx, 0.002, fz], [-h, 0, floorSpin]);     // floor, along the wall
      strip(len, 0.55, [fx, H - 0.002, fz], [h, 0, ceilSpin]);  // ceiling, along the wall
    });
  }

  /** Wall-mounted fan with spinning blades (as seen in the photos). */
  function wallFan(x, y, z, ry) {
    const g = new T.Group();
    g.add(box(0.12, 0.2, 0.08, M.blackMetal, 0, -0.1, -0.06));
    const housing = new T.Mesh(new T.TorusGeometry(0.22, 0.012, 8, 32), M.blackMetal);
    g.add(housing);
    const grill = new T.Mesh(new T.CircleGeometry(0.22, 24), new T.MeshStandardMaterial({ color: 0x111111, transparent: true, opacity: 0.25, side: T.DoubleSide }));
    grill.position.z = 0.03;
    g.add(grill);
    const blades = new T.Group();
    for (let i = 0; i < 3; i++) {
      const b = new T.Mesh(new T.SphereGeometry(0.1, 10, 6), M.blackMetal);
      b.scale.set(0.45, 1, 0.12);
      b.position.y = 0.1;
      const holder = new T.Group();
      holder.rotation.z = (i / 3) * Math.PI * 2;
      holder.add(b);
      blades.add(holder);
    }
    blades.add(cyl(0.035, 0.035, 0.05, M.blackMetal, 0, 0, 0, 12));
    blades.children[3].rotation.x = Math.PI / 2;
    g.add(blades);
    spinners.push(blades);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.rotation.x = 0.25;
    scene.add(g);
  }

  // ---------------------------------------------------------------------------
  // Entrance: bright glass frontage, Buddha statue, plants
  // ---------------------------------------------------------------------------
  function buildEntrance() {
    const z = -D / 2;
    // wall around the opening
    scene.add(plane(W, H, M.grassWall, 0, H / 2, z, 0));
    // bright daylight through the glass (slightly over-exposed like the photos)
    const glow = new T.MeshBasicMaterial({ map: KG.textures.daylightStreet(), color: 0xfff4e0, toneMapped: false });
    glow.color.multiplyScalar(1.25);
    scene.add(plane(4.6, 2.7, glow, 0.2, 1.35, z + 0.02, 0));
    // orange-brown door frame
    const frame = std(0x9a5a2a, 0.55);
    scene.add(box(4.9, 0.18, 0.15, frame, 0.2, 2.78, z + 0.08, { cast: false }));
    [-2.25, 2.65].forEach((x) => scene.add(box(0.16, 2.8, 0.15, frame, x, 1.4, z + 0.08, { cast: false })));
    scene.add(box(0.06, 2.7, 0.06, M.blackMetal, 0.2, 1.35, z + 0.06, { cast: false }));

    // Buddha statue on a pedestal (left of the entrance)
    const b = new T.Group();
    b.add(box(0.6, 0.7, 0.5, std(0x6b4a30, 0.7), 0, 0.35, 0));
    const lotus = new T.Mesh(new T.CylinderGeometry(0.28, 0.22, 0.1, 16), M.gold);
    lotus.position.y = 0.75;
    b.add(lotus);
    const legs = new T.Mesh(new T.SphereGeometry(0.26, 20, 12), M.gold);
    legs.scale.set(1, 0.38, 0.75);
    legs.position.y = 0.86;
    b.add(legs);
    const torso = new T.Mesh(new T.CapsuleGeometry(0.15, 0.22, 6, 14), M.gold);
    torso.position.y = 1.1;
    torso.scale.z = 0.75;
    b.add(torso);
    b.add(cyl(0.06, 0.07, 0.08, M.gold, 0, 1.33, 0, 12));
    const head = new T.Mesh(new T.SphereGeometry(0.1, 18, 14), M.gold);
    head.position.y = 1.44;
    b.add(head);
    const crown = new T.Mesh(new T.ConeGeometry(0.06, 0.16, 12), M.gold);
    crown.position.y = 1.58;
    b.add(crown);
    b.traverse((o) => (o.castShadow = true));
    b.position.set(-3.5, 0, z + 0.9);
    b.rotation.y = 0.4;
    scene.add(b);
    obstacles.push({ x: -3.5, z: z + 0.9, hx: 0.45, hz: 0.4 });

    plantPot(-2.6, z + 0.7, 1.1);
    plantPot(3.6, z + 0.7, 1.0);
  }

  // ---------------------------------------------------------------------------
  // Counter (dark wood with a grass panel, payment & delivery stickers)
  // ---------------------------------------------------------------------------
  function buildCounter() {
    const g = new T.Group();
    const cx = 3.45, cz = -8.3;
    g.add(box(0.65, 1.02, 1.9, M.walnut, 0, 0.51, 0));
    g.add(box(0.8, 0.05, 2.0, M.walnut, -0.05, 1.045, 0));
    // angled grass panel on the customer-facing side
    const grass = new T.Mesh(new T.PlaneGeometry(1.0, 0.68), M.grassPanel);
    grass.position.set(-0.331, 0.36, 0.38);
    grass.rotation.y = -Math.PI / 2;
    g.add(grass);
    // stickers: GPay / Swiggy / QR
    const Tx = KG.textures;
    [['G Pay', '#ffffff', '#3c4043', -0.15], ['SWIGGY', '#fc8019', '#ffffff', 0.35], ['Scan & Pay', '#1d6b3a', '#ffffff', -0.62]].forEach(([label, bg, fg, z]) => {
      const s = new T.Mesh(new T.PlaneGeometry(0.34, 0.2), new T.MeshStandardMaterial({ map: Tx.sticker(label, bg, fg), roughness: 0.5 }));
      s.position.set(-0.331, 0.86, z);
      s.rotation.y = -Math.PI / 2;
      g.add(s);
    });
    // counter-top items: QR stand, glasses, bottle, register screen
    g.add(box(0.03, 0.16, 0.12, std(0xffffff, 0.5), -0.25, 1.15, -0.6));
    for (let i = 0; i < 3; i++) g.add(cyl(0.03, 0.025, 0.1, M.glassClear, -0.2 + i * 0.07, 1.12, 0.5, 14));
    g.add(cyl(0.035, 0.035, 0.22, std(0xdfe8ee, 0.1, 0, { transparent: true, opacity: 0.6 }), 0.05, 1.18, 0.7, 14));
    g.add(box(0.05, 0.3, 0.42, M.blackMetal, 0.15, 1.25, -0.1));
    g.add(contactShadow(1.2, 2.5, 0.5));
    g.position.set(cx, 0, cz);
    scene.add(g);
    obstacles.push({ x: cx, z: cz, hx: 0.45, hz: 1.05 });

    // Back-lit sign above the counter, styled like the restaurant facade
    const sign = new T.Mesh(
      new T.PlaneGeometry(2.6, 0.56),
      new T.MeshBasicMaterial({ map: KG.textures.litSign(KG.config.restaurantName, 'RESTAURANT'), toneMapped: false })
    );
    sign.position.set(W / 2 - 0.04, 2.75, cz);
    sign.rotation.y = -Math.PI / 2;
    scene.add(sign);
    const signGlow = new T.PointLight(0xfff0a0, 1.2, 4, 2);
    signGlow.position.set(W / 2 - 0.8, 2.6, cz);
    scene.add(signGlow);
  }

  // ---------------------------------------------------------------------------
  // Back wall: the restaurant's Buddha & elephant relief murals (real photos)
  // ---------------------------------------------------------------------------
  function buildBackWall() {
    const z = D / 2;
    scene.add(plane(W, H, M.greyBoards, 0, H / 2, z, Math.PI));
    const murals = [
      ['assets/photos/wall-elephants.png', -2.05, 590 / 327, ['#6b5a45', '#a89a85', '#4a3c2e', '#c9b48f']],
      ['assets/photos/wall-buddha.png', 2.05, 626 / 336, ['#7a6248', '#b89c78', '#5a4632', '#d8c4a0']],
    ];
    murals.forEach(([url, x, aspect, palette], i) => {
      const h = 2.05, w = Math.min(3.9, h * aspect);
      const map = canUsePhotos ? KG.textures.photo(url) : KG.textures.art(90 + i, palette);
      const m = plane(w, h, std(0xffffff, 0.85, 0, { map }), x, 1.75, z - 0.03, Math.PI);
      scene.add(m);
      scene.add(box(w + 0.12, h + 0.12, 0.04, M.darkWood, x, 1.75, z - 0.01, { cast: false }));
      // warm picture lights
      const lamp = new T.SpotLight(0xffd29a, 6, 4, 0.7, 0.8, 1.5);
      lamp.position.set(x, 3.2, z - 0.9);
      lamp.target.position.set(x, 1.6, z);
      scene.add(lamp, lamp.target);
    });
    plantPot(-4.0, z - 0.5, 1.0);
    plantPot(4.0, z - 0.5, 1.0);
  }

  // ---------------------------------------------------------------------------
  // Plants
  // ---------------------------------------------------------------------------
  /** Broad-leaf indoor plant (rubber plant / peace lily look). */
  function leafCluster(count, height, spread, scale = 1) {
    const g = new T.Group();
    const geo = new T.SphereGeometry(0.11, 10, 6);
    for (let i = 0; i < count; i++) {
      const leaf = new T.Mesh(geo, i % 3 ? M.leaf : M.leafDark);
      const a = i * 2.39, r = spread * (0.3 + (i % 4) * 0.22), h = height * (0.35 + (i / count) * 0.65);
      leaf.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      leaf.scale.set(0.55 * scale, 0.1 * scale, 1.5 * scale);
      leaf.rotation.set(0.5 + (i % 3) * 0.25, a, 0.35);
      leaf.castShadow = true;
      g.add(leaf);
      if (i % 2 === 0) {
        const stem = cyl(0.006, 0.008, h, M.leafDark, Math.cos(a) * r * 0.5, h / 2, Math.sin(a) * r * 0.5, 4);
        stem.castShadow = false;
        g.add(stem);
      }
    }
    return g;
  }

  function plantPot(x, z, scale = 1) {
    const g = new T.Group();
    g.add(cyl(0.24, 0.18, 0.5, std(0x2b2b2b, 0.6), 0, 0.25, 0));
    g.add(leafCluster(22, 1.1, 0.3));
    g.add(contactShadow(0.95, 0.95, 0.5));
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    scene.add(g);
    obstacles.push({ x, z, hx: 0.3 * scale, hz: 0.3 * scale });
  }

  /** Reclaimed-wood planter box with plants (sits between booths). */
  function planterBox(x, z, w, d) {
    const g = new T.Group();
    g.add(box(w, 0.95, d, M.crate, 0, 0.475, 0));
    g.add(contactShadow(w + 0.45, d + 0.45, 0.45));
    g.add(box(w - 0.06, 0.02, d - 0.06, std(0x2a1c12, 1), 0, 0.95, 0, { cast: false }));
    const n = Math.max(1, Math.round(w / 0.55));
    for (let i = 0; i < n; i++) {
      const c = leafCluster(12, 0.6, 0.16, 0.8);
      c.position.set(-w / 2 + (i + 0.5) * (w / n), 0.95, 0);
      g.add(c);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }

  // ---------------------------------------------------------------------------
  // Tables & seating
  // ---------------------------------------------------------------------------
  /** Bench seat facing -z (back on +z). style: 'velvet' | 'leather' */
  function bench(style) {
    const g = new T.Group();
    const up = style === 'velvet' ? M.velvet : M.leather;
    const w = 1.1;
    g.add(box(w, 0.4, 0.46, M.darkWood, 0, 0.2, 0));                     // base
    g.add(box(w - 0.02, 0.08, 0.46, up, 0, 0.44, 0));                    // seat cushion
    g.add(box(w, 1.12, 0.1, style === 'velvet' ? M.darkWood : up, 0, 0.56, 0.24)); // back frame
    if (style === 'velvet') {
      // two individual high-back seats in red velvet, like the photos
      [-0.27, 0.27].forEach((x) => g.add(box(0.5, 0.66, 0.06, up, x, 0.82, 0.18)));
    } else {
      g.add(box(w - 0.04, 0.6, 0.06, up, 0, 0.82, 0.18));
    }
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
    const menuTex = KG.textures.menuCard();
    const lampHaloMat = new T.SpriteMaterial({ map: softDot, color: 0xffc46a, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending });
    const lightPoolMat = new T.MeshBasicMaterial({
      map: KG.textures.radial(), color: 0xffbe64, transparent: true, opacity: 0.32,
      depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const ringGeo = new T.RingGeometry(1.12, 1.2, 64);
    const rows = [-5.6, -3.0, -0.4, 2.2, 4.8];
    const layout = [
      ...rows.map((z) => ({ x: 2.75, z, style: 'velvet' })),
      ...rows.map((z) => ({ x: -2.75, z, style: 'leather' })),
    ];

    // planter boxes between back-to-back benches, plus at the row ends
    [2.75, -2.75].forEach((x) => {
      for (let i = 0; i < rows.length - 1; i++) planterBox(x, (rows[i] + rows[i + 1]) / 2, 1.1, 0.42);
      planterBox(x, rows[rows.length - 1] + 1.35, 1.1, 0.4);
      planterBox(x, rows[0] - 1.35, 1.1, 0.4);
    });

    layout.forEach(({ x, z, style }, i) => {
      const id = i + 1;
      const g = new T.Group();
      g.position.set(x, 0, z);

      // square dark-wood table on a box pedestal
      const top = box(TABLE_W, 0.05, TABLE_D, M.walnut.clone(), 0, TABLE_H - 0.025, 0);
      g.add(top);
      g.add(box(0.42, TABLE_H - 0.05, 0.42, M.darkWood, 0, (TABLE_H - 0.05) / 2, 0));

      // guest bench on +z (faces -z towards the entrance), second bench opposite
      const near = bench(style);
      near.position.z = 0.72;
      g.add(near);
      const far = bench(style);
      far.position.z = -0.72;
      far.rotation.y = Math.PI;
      g.add(far);

      // place settings
      const topY = TABLE_H + 0.001;
      const guestPlate = plate();
      guestPlate.position.set(0, topY, 0.2);
      g.add(guestPlate);
      const otherPlate = plate();
      otherPlate.position.set(0, topY, -0.2);
      g.add(otherPlate);
      [0.2, -0.2].forEach((pz) => {
        g.add(box(0.012, 0.004, 0.17, M.chrome, -0.2, topY + 0.002, pz, { cast: false }));
        g.add(box(0.014, 0.004, 0.19, M.chrome, 0.2, topY + 0.002, pz, { cast: false }));
      });
      // upside-down glasses clustered at the corner (as in the photos)
      [[-0.44, -0.27], [-0.37, -0.29], [-0.44, -0.2], [-0.37, -0.22]].forEach(([gx, gz]) =>
        g.add(cyl(0.026, 0.032, 0.09, M.glassClear, gx, topY + 0.045, gz, 16))
      );
      // tissue holder
      g.add(box(0.1, 0.06, 0.06, std(0xd8d0c0, 0.6), -0.42, topY + 0.03, 0.02));

      // folded "tent" menu card — clickable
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
      tent.position.set(0.42, topY, -0.06);
      tent.rotation.y = -0.4;
      g.add(tent);

      // dish slot on the guest plate
      const slot = new T.Group();
      slot.position.set(0, topY + 0.012, 0.2);
      g.add(slot);

      // pulsing floor highlight (stretched along z to wrap the benches)
      const ring = new T.Mesh(
        ringGeo,
        new T.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      g.add(ring);

      // small black cylinder pendant above the table
      const lampY = 2.5;
      g.add(cyl(0.006, 0.006, H - lampY, M.blackMetal, 0, lampY + (H - lampY) / 2, 0, 6));
      const shade = cyl(0.06, 0.06, 0.18, std(0x141414, 0.4, 0.6), 0, lampY, 0, 20);
      shade.castShadow = false;
      g.add(shade);
      const bulb = new T.Mesh(new T.CircleGeometry(0.05, 20), new T.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false }));
      bulb.rotation.x = Math.PI / 2;
      bulb.position.y = lampY - 0.091;
      g.add(bulb);
      const halo = new T.Sprite(lampHaloMat);
      halo.position.y = lampY - 0.12;
      halo.scale.setScalar(0.42);
      g.add(halo);
      // Warm pool of light on the table. Phones only get a real spot on every other
      // table; the painted pool keeps them all looking lit.
      if (!isMobile || i % 2 === 0) {
        const spot = new T.SpotLight(0xffb85a, isMobile ? 11 : 9, 4.2, 0.52, 0.85, 1.5);
        spot.position.set(0, lampY - 0.1, 0);
        spot.target.position.set(0, 0, 0);
        g.add(spot, spot.target);
      }
      const pool = new T.Mesh(new T.PlaneGeometry(TABLE_W * 1.15, TABLE_W * 1.15), lightPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = topY + 0.0015;
      pool.scale.y = TABLE_D / TABLE_W;
      g.add(pool);
      g.add(contactShadow(1.75, 2.5, 0.55));

      scene.add(g);
      g.traverse((o) => { if (o.isMesh) o.userData.tableId = id; });
      tent.traverse((o) => { o.userData.menuTent = id; });
      pickables.push(g);
      obstacles.push({ x, z, hx: TABLE_W / 2 + 0.05, hz: 1.0 });

      tables.push({ id, group: g, top, ring, ringScale: 1, slot, tent, style, seats: 4, center: new T.Vector3(x, TABLE_H, z), dish: null, dishId: null, occupied: false });
    });
  }

  // ---------------------------------------------------------------------------
  // Lighting
  // ---------------------------------------------------------------------------
  function buildLights() {
    scene.add(new T.HemisphereLight(0xf4f1e6, 0x3a3428, 0.9));

    // One room-wide shadow caster (soft daylight from the entrance side).
    // A single shadow map keeps this fast on phones.
    const sun = new T.DirectionalLight(0xfff3df, 1.3);
    sun.position.set(-2, 9, -9);
    sun.target.position.set(0, 0, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 13, bottom: -13, near: 1, far: 30 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun, sun.target);

    // Daylight spilling in through the glass entrance
    const door = new T.SpotLight(0xfff1dc, 40, 14, 0.8, 0.9, 1.4);
    door.position.set(0.2, 2.6, -D / 2 + 0.3);
    door.target.position.set(0, 0, -4);
    scene.add(door, door.target);
  }

  // ---------------------------------------------------------------------------
  // Input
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
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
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

  const seatingOn = () => cb.seating !== false;

  function updateHover(e, container) {
    if (tween || !seatingOn()) return;
    const obj = pick(e, container);
    const custom = obj && findPickHandler(obj);
    const t = obj && !custom ? tables.find((tb) => tb.id === obj.userData.tableId) : null;
    const overTent = obj && seated && obj.userData.menuTent === seated.id;
    renderer.domElement.style.cursor =
      t && t !== seated && t.occupied ? 'not-allowed' : (t && t !== seated) || overTent || custom ? 'pointer' : '';
    setHover(t && t !== seated ? t : null, e.clientX, e.clientY);
  }

  function setHover(t, x, y) {
    if (hovered && hovered !== t) hovered.top.material.emissive.setHex(0x000000);
    hovered = t;
    if (t && !t.occupied) t.top.material.emissive.setHex(0x4a2a0a);
    cb.onHoverTable && cb.onHoverTable(t ? { id: t.id, seats: t.seats, occupied: t.occupied, x, y } : null);
  }

  function handleClick(e, container) {
    if (tween) return;
    const obj = pick(e, container);
    if (!obj) return;
    const custom = findPickHandler(obj);
    if (custom) return custom();
    if (!seatingOn()) return;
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
    tween = { fromPos: camera.position.clone(), fromTarget: currentTarget(), fromFov: camera.fov, toPos, toTarget, toFov, t: 0, duration, done };
  }

  function stepTween(dt) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / tween.duration);
    const k = ease(tween.t);
    const arc = Math.sin(k * Math.PI) * 0.35; // gentle lift over the benches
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
    if (!t || t.occupied) return;
    if (!seated) preSeatPose = { pos: camera.position.clone(), target: currentTarget(), fov: camera.fov, mode };
    setHover(null);
    seated = t;
    const plateWorld = t.slot.getWorldPosition(new T.Vector3());
    // Seated on the near bench: plate low in frame, the hall and waiter visible ahead.
    const eye = new T.Vector3(t.center.x, 1.26, t.center.z + 0.86);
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
      // step in through the entrance, looking down the hall
      tweenCamera(new T.Vector3(0.2, 1.6, -9.6), new T.Vector3(0.2, 1.4, -5), 65, 1.4, () => {
        controls.enabled = false;
        syncWalkFromCamera();
      });
    } else {
      tweenCamera(OVERVIEW.pos.clone(), OVERVIEW.target.clone(), OVERVIEW.fov, 1.4, () => {
        controls.enabled = true;
        applyOverviewLimits();
      });
    }
    return mode;
  };

  /** Cinematic dolly from high at the back of the hall down to the overview. */
  S.intro = function () {
    if (seated) return;
    mode = 'orbit';
    camera.position.set(0, 3.25, 10.6);
    camera.fov = 68;
    camera.updateProjectionMatrix();
    controls.target.set(0, 1.4, -2);
    camera.lookAt(controls.target);
    tweenCamera(OVERVIEW.pos.clone(), OVERVIEW.target.clone(), OVERVIEW.fov, 2.4, () => {
      controls.enabled = true;
      applyOverviewLimits();
    });
  };

  /** Stop / restart rendering (e.g. while the homepage covers the 3D view). */
  S.pause = () => renderer.setAnimationLoop(null);
  S.resume = () => {
    clock.getDelta();
    renderer.setAnimationLoop(loop);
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

  function syncWalkFromCamera() {
    const dir = new T.Vector3();
    camera.getWorldDirection(dir);
    walk.yaw = Math.atan2(-dir.x, -dir.z);
    walk.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  }

  function stepWalk(dt) {
    if (mode !== 'walk' || seated || tween) return;
    const k = walk.keys;
    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - walk.joy.y;
    const side = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + walk.joy.x;
    const speed = k.ShiftLeft || k.ShiftRight ? 3.2 : 1.7;
    const forward = new T.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
    const right = new T.Vector3(-forward.z, 0, forward.x);
    const want = forward.multiplyScalar(fwd).add(right.multiplyScalar(side));
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(speed);
    walk.vel.lerp(want, Math.min(1, dt * 8));
    camera.position.addScaledVector(walk.vel, dt);
    walkDistance += walk.vel.length() * dt;

    // collision: room bounds + furniture rectangles
    const p = camera.position;
    const R = 0.25;
    p.x = Math.max(-W / 2 + 0.4, Math.min(W / 2 - 0.4, p.x));
    p.z = Math.max(-D / 2 + 0.5, Math.min(D / 2 - 0.5, p.z));
    obstacles.forEach((o) => {
      const dx = p.x - o.x, dz = p.z - o.z;
      const ox = o.hx + R - Math.abs(dx), oz = o.hz + R - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) p.x += Math.sign(dx || 1) * ox;
        else p.z += Math.sign(dz || 1) * oz;
      }
    });
    const moving = walk.vel.length();
    p.y = 1.6 + Math.sin(performance.now() * 0.009) * 0.018 * Math.min(1, moving / 1.7);

    camera.rotation.order = 'YXZ';
    camera.rotation.set(walk.pitch, walk.yaw, 0);
  }

  function clampOrbit() {
    if (mode !== 'orbit' || seated || tween) return;
    const p = camera.position;
    p.x = Math.max(-W / 2 + 0.3, Math.min(W / 2 - 0.3, p.x));
    p.z = Math.max(-D / 2 + 0.3, Math.min(D / 2 - 0.3, p.z));
    p.y = Math.max(0.6, Math.min(H - 0.2, p.y));
    const tg = controls.target;
    tg.x = Math.max(-3.5, Math.min(3.5, tg.x));
    tg.z = Math.max(-9.5, Math.min(9.5, tg.z));
    tg.y = Math.max(0.3, Math.min(2, tg.y));
  }

  // ---------------------------------------------------------------------------
  // Extension API used by people.js and ui.js
  // ---------------------------------------------------------------------------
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

  S.onUpdate = (fn) => updaters.push(fn);
  S.getCamera = () => camera;
  S.getWalkDistance = () => walkDistance;
  S.getTables = () => tables.map((t) => ({ id: t.id, center: t.center.clone(), occupied: !!t.occupied, seats: t.seats, style: t.style }));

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
    [[front, 0.2], [back, -0.2]].forEach(([dish, z]) => {
      if (!dish) return;
      const d = KG.food.create(dish);
      d.position.set(0, topY, z);
      d.rotation.y = Math.random() * Math.PI * 2;
      t.group.add(d);
    });
    renderer.shadowMap.needsUpdate = true;
  };

  // ---------------------------------------------------------------------------
  // Dish spawning / swapping on the seated plate
  // ---------------------------------------------------------------------------
  S.showDish = function (dishId) {
    const t = seated;
    if (!t) return false;
    if (t.dishId === dishId && t.dish) {
      t.dish.userData.pop = { t: 0 };
      return true;
    }
    if (t.dish) outgoing.push({ obj: t.dish, t: 0 });
    const fresh = KG.food.create(dishId);
    fresh.scale.setScalar(0.001);
    fresh.userData.pop = { t: 0 };
    t.slot.add(fresh);
    t.dish = fresh;
    t.dishId = dishId;
    sparkle(t);
    const tall = dishId === 'cold-coffee';
    controls.target.copy(t.slot.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, tall ? 0.14 : 0.07, -0.18)));
    return true;
  };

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
      if (t === seated) t.dish.rotation.y += dt * 0.35; // turntable
    });
    for (let i = outgoing.length - 1; i >= 0; i--) {
      const o = outgoing[i];
      o.t += dt / 0.3;
      o.obj.scale.setScalar(Math.max(0.001, 1 - o.t));
      o.obj.position.y = o.t * 0.08;
      if (o.t >= 1) {
        o.obj.removeFromParent();
        o.obj.traverse((n) => {
          if (n.geometry) n.geometry.dispose();
          if (n.material) [].concat(n.material).forEach((m) => m.dispose());
        });
        outgoing.splice(i, 1);
      }
    }
  }

  /** Golden sparkle burst + steam for hot dishes. */
  function sparkle(t) {
    const base = t.slot.getWorldPosition(new T.Vector3());
    for (let i = 0; i < 18; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: 0xffd38a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      sp.position.copy(base).add(new T.Vector3(0, 0.05, 0));
      sp.scale.setScalar(0.03);
      const a = Math.random() * Math.PI * 2;
      sp.userData = { v: new T.Vector3(Math.cos(a) * 0.35, 0.3 + Math.random() * 0.4, Math.sin(a) * 0.35), life: 0.8, age: 0, kind: 'spark' };
      scene.add(sp);
      particles.push(sp);
    }
    const dish = KG.menuById[t.dishId];
    t.steam = dish && dish.hot ? 1 : 0;
  }

  function stepParticles(dt) {
    if (seated && seated.steam && Math.random() < dt * 14) {
      const base = seated.slot.getWorldPosition(new T.Vector3());
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      sp.position.copy(base).add(new T.Vector3((Math.random() - 0.5) * 0.12, 0.05, (Math.random() - 0.5) * 0.12));
      sp.scale.setScalar(0.04);
      sp.userData = { v: new T.Vector3((Math.random() - 0.5) * 0.02, 0.09, 0), life: 2.2, age: 0, kind: 'steam' };
      scene.add(sp);
      particles.push(sp);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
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
        particles.splice(i, 1);
      }
    }
  }

  /** Screen-space position of the seated table's menu card, for the HTML CTA. */
  S.menuAnchorScreenPos = function () {
    if (!seated || tween) return null;
    const v = seated.tent.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.2, 0));
    return S.project(v);
  };

  // ---------------------------------------------------------------------------
  // Render loop
  // ---------------------------------------------------------------------------
  function loop() {
    const dt = Math.min(clock.getDelta(), 0.1);
    const time = clock.elapsedTime;

    stepTween(dt);
    stepWalk(dt);
    if (controls.enabled) controls.update();
    clampOrbit();
    stepDishes(dt);
    stepParticles(dt);

    tables.forEach((t, i) => {
      const isHover = t === hovered && !t.occupied;
      t.ring.visible = seatingOn() && t !== seated && !t.occupied;
      const want = isHover ? 0.75 : 0.1 + Math.sin(time * 1.8 + i) * 0.05;
      t.ring.material.opacity += (want - t.ring.material.opacity) * Math.min(1, dt * 10);
      t.ringScale += ((isHover ? 1.05 : 1) - t.ringScale) * Math.min(1, dt * 10);
      t.ring.scale.set(0.62 * t.ringScale, t.ringScale, 1); // stretched oval around table + benches
    });
    spinners.forEach((b) => (b.rotation.z += dt * 14));
    updaters.forEach((fn) => fn(dt, time));

    // Shadows only need refreshing a few times a second (people & dishes move slowly)
    if (++frame % 6 === 0) renderer.shadowMap.needsUpdate = true;

    renderer.render(scene, camera);
    cb.onFrame && cb.onFrame();
  }

  function onResize(container) {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
})();
