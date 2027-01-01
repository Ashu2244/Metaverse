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

  // Room dimensions (metres) — long narrow hall, entrance at z = -D/2.
  // KD is the open kitchen behind the back wall (z = D/2 … D/2+KD).
  const W = 9, D = 22, H = 3.4, KD = 7.2;
  const HALL = D + KD;          // floor length including the kitchen
  const Z_BACK = D / 2 + KD;    // kitchen's far wall
  const Z_FRONT = -D / 2;
  const TABLE_H = 0.76;
  const TABLE_W = 1.15, TABLE_D = 0.8;

  let renderer, scene, camera, controls, clock, raycaster, pointer, cb;
  const tables = [];
  const pickables = [];
  const particles = [];
  const obstacles = []; // { x, z, hx, hz } rectangles for walk-mode collision
  const spinners = [];  // wall-fan blades
  const outgoing = [];  // dishes currently shrinking away
  const coins = [];
  const updaters = [];
  let kgWallDecor = null;
  let kgBuddhaStatue = null;
  let kgBackMurals = null;
  let cafeBackMurals = null;
  let kgCounterGrass = null;
  let counterSignMesh = null;
  let archLabelMesh = null;
  let hovered = null;
  let seated = null;
  let mode = 'orbit';
  let tween = null;
  let sheetOpen = false;
  let preSeatPose = null;
  let visit = null;       // pose saved when jumping to the kitchen
  let focusPose = null;   // pose saved when leaning in to talk to a diner
  let walkDistance = 0;
  let frame = 0;
  let softDot;

  const walk = { yaw: 0, pitch: 0, keys: {}, joy: { x: 0, y: 0 }, vel: new T.Vector3() };

  const OVERVIEW = { pos: new T.Vector3(0.3, 2.25, 9.8), target: new T.Vector3(0, 0.62, 1.8), fov: 52 };

  // ---------------------------------------------------------------------------
  // Initialisation
  // ---------------------------------------------------------------------------
  S.init = async function (container, callbacks) {
    cb = callbacks || {};
    clock = new T.Clock();
    raycaster = new T.Raycaster();
    pointer = new T.Vector2();
    softDot = KG.textures.softDot();

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // refreshed a few times per second in loop()
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.outputColorSpace = T.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Character files download beside the room build. main.js swaps them in when they arrive
    // so the curtain does not wait on them. Textures and plants stay fully in the background.
    if (KG.assets && KG.assets.loadCompressed) {
      KG.assets.pendingPeople = KG.assets.loadCompressed(renderer).catch((err) => {
        console.warn('Compressed models skipped.', err);
      });
    }

    scene = new T.Scene();
    scene.background = new T.Color(0x14110d);
    scene.fog = new T.Fog(0x14110d, 24, 48);

    const pmrem = new T.PMREMGenerator(renderer);
    if (KG.assets && KG.assets.hdri) {
      KG.assets.hdri.mapping = T.EquirectangularReflectionMapping;
      scene.environment = pmrem.fromEquirectangular(KG.assets.hdri).texture;
      scene.environmentIntensity = isMobile ? 0.72 : 0.9;
    } else {
      scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.3;
    }
    pmrem.dispose();

    camera = new T.PerspectiveCamera(OVERVIEW.fov, container.clientWidth / container.clientHeight, 0.03, 70);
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
    if (KG.kitchen) KG.kitchen.build({ scene, obstacles, isMobile, softDot });
    buildCoins();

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
  const richMats = [];
  function applyRich(mat, maps, extra) {
    const A = KG.assets && KG.assets.maps;
    if (!A || !A[maps.diff] || !mat) return;
    mat.map = A[maps.diff];
    if (A[maps.nor]) mat.normalMap = A[maps.nor];
    if (A[maps.rough]) mat.roughnessMap = A[maps.rough];
    if (extra.roughness != null) mat.roughness = extra.roughness;
    if (extra.metalness != null) mat.metalness = extra.metalness;
    if (extra.color != null) mat.color = new T.Color(extra.color);
    mat.needsUpdate = true;
  }
  function pbr(maps, fallback, extra = {}) {
    const mat = fallback();
    richMats.push({ mat, maps, extra });
    applyRich(mat, maps, extra);
    return mat;
  }

  function materials() {
    const Tx = KG.textures;
    M.walnut = pbr(
      { diff: 'woodDiff', nor: 'woodNor', rough: 'woodRough' },
      () => std(0xffffff, 0.42, 0, { map: Tx.walnut() }),
      { roughness: 0.58 }
    );
    M.darkWood = pbr(
      { diff: 'darkDiff', nor: 'darkNor', rough: 'darkRough' },
      () => std(0x3a2418, 0.6),
      { roughness: 0.62, color: 0x8a6a52 }
    );
    M.crate = std(0xffffff, 0.85, 0, { map: Tx.crateWood() });
    M.blackMetal = std(0x1c1c1e, 0.32, 0.9);
    M.brass = std(0xc79a4b, 0.28, 1);
    M.chrome = std(0xeeeeee, 0.08, 1, { envMapIntensity: 1.45 });
    const txMat = new T.MeshPhysicalMaterial({ color: 0xfaf7f2, roughness: 0.34, metalness: 0.02, clearcoat: 0.22, clearcoatRoughness: 0.35, envMapIntensity: 0.32, side: T.DoubleSide });
    M.ceramic = txMat;
    M.blackPlate = new T.MeshPhysicalMaterial({ color: 0x18181c, roughness: 0.32, metalness: 0.04, clearcoat: 0.28, clearcoatRoughness: 0.32, envMapIntensity: 0.38, side: T.DoubleSide });
    M.leaf = std(0x2f6b34, 0.55, 0, { side: T.DoubleSide });
    M.leafDark = std(0x1f4f26, 0.55, 0, { side: T.DoubleSide });
    M.velvet = pbr(
      { diff: 'velvetDiff', nor: 'velvetNor', rough: 'velvetRough' },
      () => std(0xffffff, 0.95, 0, { map: Tx.velvet() }),
      { roughness: 0.92, color: 0x2a1d17 }
    );
    M.leather = pbr(
      { diff: 'leatherDiff', nor: 'leatherNor', rough: 'leatherRough' },
      () => std(0xffffff, 0.42, 0, { map: Tx.leather() }),
      { roughness: 0.56, color: 0x2a1d17 }
    );
    M.marble = pbr(
      { diff: 'marbleDiff', nor: 'marbleNor', rough: 'marbleRough' },
      () => std(0xffffff, 0.56, 0, { map: Tx.marble() }),
      { roughness: 0.58, metalness: 0.02 }
    );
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
    M.glassClear = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.06, clearcoat: 0.7 });
  }

  // ---------------------------------------------------------------------------
  // Room shell
  // ---------------------------------------------------------------------------
  function buildRoom() {
    const floor = new T.Mesh(new T.PlaneGeometry(W, HALL), M.marble);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = KD / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // artificial-grass ceiling
    const ceiling = new T.Mesh(new T.PlaneGeometry(W, HALL), M.grassCeil);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, KD / 2);
    scene.add(ceiling);

    kgWallDecor = new T.Group();
    kgWallDecor.name = 'kg-wall-decor';
    scene.add(kgWallDecor);

    // Right wall: clean grass wall (no conflicting stone strips clipping through murals!)
    scene.add(plane(HALL, H, M.grassWall, W / 2, H / 2, KD / 2, -Math.PI / 2));
    [-3.6, 2.6, 7.4].forEach((z) => wallFan(W / 2 - 0.15, 2.75, z, -Math.PI / 2));

    // Left wall: clean wall plane (no conflicting moss patches clipping through wood panels!)
    scene.add(plane(HALL, H, M.greyBoards, -W / 2, H / 2, KD / 2, Math.PI / 2));
    wallFan(-W / 2 + 0.15, 2.75, -4.6, Math.PI / 2);

    // skirting
    scene.add(box(0.03, 0.1, HALL, M.darkWood, W / 2 - 0.015, 0.05, KD / 2, { cast: false }));
    scene.add(box(0.03, 0.1, HALL, M.darkWood, -W / 2 + 0.015, 0.05, KD / 2, { cast: false }));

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
      [HALL, [W / 2 - e, 0, KD / 2], -h, [W / 2 - s / 2, KD / 2], h, h],
      [HALL, [-W / 2 + e, 0, KD / 2], h, [-W / 2 + s / 2, KD / 2], -h, -h],
      [W, [0, 0, Z_FRONT + e], 0, [0, Z_FRONT + s / 2], P, 0],
      [W, [0, 0, Z_BACK - e], P, [0, Z_BACK - s / 2], 0, P],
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
    kgBuddhaStatue = b;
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
    // angled grass panel on the customer-facing side (Kitchen Garden only)
    kgCounterGrass = new T.Mesh(new T.PlaneGeometry(1.0, 0.68), M.grassPanel);
    kgCounterGrass.position.set(-0.331, 0.36, 0.38);
    kgCounterGrass.rotation.y = -Math.PI / 2;
    g.add(kgCounterGrass);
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

    // Back-lit sign above the counter (dynamically updated per cafe)
    counterSignMesh = new T.Mesh(
      new T.PlaneGeometry(2.6, 0.56),
      new T.MeshBasicMaterial({ map: KG.textures.litSign(KG.config.restaurantName, 'RESTAURANT'), toneMapped: false })
    );
    counterSignMesh.position.set(W / 2 - 0.04, 2.75, cz);
    counterSignMesh.rotation.y = -Math.PI / 2;
    scene.add(counterSignMesh);
    const signGlow = new T.PointLight(0xfff0a0, 1.2, 4, 2);
    signGlow.position.set(W / 2 - 0.8, 2.6, cz);
    scene.add(signGlow);
  }

  // ---------------------------------------------------------------------------
  // Back wall: the restaurant's Buddha & elephant relief murals (real photos)
  // ---------------------------------------------------------------------------
  function buildBackWall() {
    const z = D / 2;
    // Side walls of the partition; the centre is an open arch into the kitchen.
    const side = (W - 2.5) / 2;
    scene.add(plane(side, H, M.greyBoards, -(1.25 + side / 2), H / 2, z, Math.PI));
    scene.add(plane(side, H, M.greyBoards, 1.25 + side / 2, H / 2, z, Math.PI));
    scene.add(box(2.5, H - 2.55, 0.12, M.greyBoards, 0, 2.55 + (H - 2.55) / 2, z, { cast: false }));
    // glass cheeks so the kitchen is visible from the hall, with a walk-through arch
    const glass = new T.MeshStandardMaterial({ color: 0xdfeaf2, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0.1 });
    [-1, 1].forEach((s) => {
      const pane = new T.Mesh(new T.PlaneGeometry(1.15, 2.15), glass);
      pane.position.set(s * 1.85, 1.2, z);
      scene.add(pane);
      scene.add(box(0.06, 2.2, 0.08, M.darkWood, s * 1.25, 1.15, z, { cast: false }));
    });
    scene.add(box(2.7, 0.1, 0.1, M.darkWood, 0, 2.55, z, { cast: false }));
    obstacles.push({ x: -2.9, z, hx: 1.7, hz: 0.16 }, { x: 2.9, z, hx: 1.7, hz: 0.16 });
    archLabelMesh = new T.Mesh(
      new T.PlaneGeometry(1.85, 0.30),
      new T.MeshBasicMaterial({ map: KG.textures.litSign('OPEN KITCHEN', ''), transparent: true, toneMapped: false })
    );
    archLabelMesh.position.set(0, 2.85, z - 0.08);
    archLabelMesh.rotation.y = Math.PI;
    scene.add(archLabelMesh);

    kgBackMurals = new T.Group();
    kgBackMurals.name = 'kg-back-murals';
    scene.add(kgBackMurals);

    cafeBackMurals = new T.Group();
    cafeBackMurals.name = 'cafe-back-murals';
    scene.add(cafeBackMurals);

    const murals = [
      ['assets/photos/wall-elephants.png', -3.2, 590 / 327, ['#6b5a45', '#a89a85', '#4a3c2e', '#c9b48f']],
      ['assets/photos/wall-buddha.png', 3.2, 626 / 336, ['#7a6248', '#b89c78', '#5a4632', '#d8c4a0']],
    ];
    murals.forEach(([url, x, aspect, palette], i) => {
      const h = 1.45, w = Math.min(1.7, h * aspect);
      const map = canUsePhotos ? KG.textures.photo(url) : KG.textures.art(90 + i, palette);
      const m = plane(w, h, std(0xffffff, 0.85, 0, { map }), x, 1.75, z - 0.03, Math.PI);
      kgBackMurals.add(m);
      kgBackMurals.add(box(w + 0.12, h + 0.12, 0.04, M.darkWood, x, 1.75, z - 0.01, { cast: false }));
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
    const real = KG.assets && KG.assets.clone('plant');
    if (real) {
      real.scale.setScalar(1.55 * scale);
      real.rotation.y = (x + z) * 0.7;
      g.add(real);
    } else {
      g.add(cyl(0.24, 0.18, 0.5, std(0x2b2b2b, 0.6), 0, 0.25, 0));
      const leaves = leafCluster(22, 1.1, 0.3);
      leaves.userData.plantSlot = { scale, kind: 'pot' };
      g.add(leaves);
    }
    g.add(contactShadow(0.95, 0.95, 0.5));
    g.position.set(x, 0, z);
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
      // Lush indoor foliage always visible on every planter box across all 6 cafes
      const c = leafCluster(12, 0.56, 0.18, 0.9);
      c.position.y = 0.94;
      c.position.x = -w / 2 + (i + 0.5) * (w / n);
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

  /** Real chair models when they loaded; otherwise the original benches. */
  function seating(style) {
    const key = style === 'velvet' ? 'velvetChair' : 'leatherChair';
    const proto = KG.assets && KG.assets.models[key];
    if (!proto) return bench(style);
    const g = new T.Group();
    [-0.27, 0.27].forEach((x, i) => {
      const chair = proto.clone(true);
      chair.position.set(x, 0, 0);
      chair.rotation.y = style === 'leather' ? Math.PI : 0;
      if (style === 'leather') {
        chair.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone();
          o.material.color = new T.Color(0x3a322c);
        });
      }
      chair.rotation.y += (i ? 0.04 : -0.04);
      g.add(chair);
    });
    return g;
  }

  function plate() {
    // Solid flat-bottomed rim profile raised slightly so placemats never poke through
    const pts = [[0, 0.002], [0.095, 0.002], [0.112, 0.005], [0.138, 0.014], [0.142, 0.016]].map(([x, y]) => new T.Vector2(x, y));
    const m = new T.Mesh(new T.LatheGeometry(pts, 48), M.ceramic);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function tissueBox(x, topY, z) {
    const g = new T.Group();
    const holder = std(0xc4a574, 0.55);
    const tissue = std(0xf7f3ea, 0.85);
    g.add(box(0.11, 0.045, 0.07, holder, 0, 0.022, 0));
    g.add(box(0.092, 0.008, 0.052, std(0x8a6840, 0.6), 0, 0.046, 0, { cast: false }));
    g.add(box(0.07, 0.028, 0.004, tissue, 0, 0.058, 0.006, { cast: false }));
    g.add(box(0.062, 0.022, 0.003, tissue, 0.004, 0.056, -0.004, { cast: false }));
    g.position.set(x, topY, z);
    g.rotation.y = 0.18;
    return g;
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
      const near = seating(style);
      near.position.z = 0.72;
      g.add(near);
      const far = seating(style);
      far.position.z = -0.72;
      far.rotation.y = Math.PI;
      g.add(far);

      // place settings — ornate brown/gold placemats + plates (raised cleanly above placemat!)
      const topY = TABLE_H + 0.001;
      const pmMat = std(0x6b4728, 0.72);
      const pmRim = std(0xc89a48, 0.52, 0.25);
      [0.2, -0.2].forEach((pz) => {
        g.add(box(0.42, 0.0025, 0.28, pmMat, 0, topY + 0.0012, pz, { cast: false }));
        g.add(box(0.44, 0.0015, 0.30, pmRim, 0, topY + 0.0007, pz, { cast: false }));
      });
      const guestPlate = plate();
      guestPlate.position.set(0, topY + 0.0045, 0.2);
      g.add(guestPlate);
      const otherPlate = plate();
      otherPlate.position.set(0, topY + 0.0045, -0.2);
      g.add(otherPlate);
      [0.2, -0.2].forEach((pz) => {
        g.add(box(0.012, 0.004, 0.17, M.chrome, -0.2, topY + 0.002, pz, { cast: false }));
        g.add(box(0.014, 0.004, 0.19, M.chrome, 0.2, topY + 0.002, pz, { cast: false }));
      });
      // upside-down glasses clustered at the corner (as in the photos)
      [[-0.44, -0.27], [-0.37, -0.29], [-0.44, -0.2], [-0.37, -0.22]].forEach(([gx, gz]) =>
        g.add(cyl(0.026, 0.032, 0.09, M.glassClear, gx, topY + 0.045, gz, 16))
      );
      g.add(tissueBox(-0.42, topY, 0.02));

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

      // dish slot cleanly inside the raised guest plate
      const slot = new T.Group();
      slot.position.set(0, topY + 0.008, 0.2);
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
    scene.add(new T.HemisphereLight(0xffe6c8, 0x2a2118, 0.42));

    // One room-wide shadow caster (soft daylight from the entrance side).
    // A single shadow map keeps this fast on phones.
    const sun = new T.DirectionalLight(0xffe2c0, 1.05);
    sun.position.set(-2.4, 8.5, -10);
    sun.target.position.set(0, 0.4, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 20, bottom: -14, near: 1, far: 42 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    scene.add(sun, sun.target);

    // Daylight spilling in through the glass entrance (softened to avoid floor glare dot)
    const door = new T.SpotLight(0xfff1dc, 10, 16, 0.95, 1.0, 1.5);
    door.position.set(0.2, 2.6, -D / 2 + 0.3);
    door.target.position.set(0, 0, -4);
    scene.add(door, door.target);
    S._doorLight = door;

    // Warm bounce from the back of the hall so the kitchen arch stays readable.
    const bounce = new T.PointLight(0xffc48a, isMobile ? 0.7 : 1.05, 12, 1.8);
    bounce.position.set(0, 2.4, 6.5);
    scene.add(bounce);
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
      if (moved < 10 && performance.now() - downAt.t < 2000) handleClick(e, container);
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

  let hoverAt = 0;
  function updateHover(e, container) {
    if (tween || !seatingOn()) return;
    const now = performance.now();
    if (now - hoverAt < 40) return;
    hoverAt = now;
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
    if (visit) { visit = null; cb.onKitchen && cb.onKitchen(false); }
    focusPose = null;
    setHover(null);
    seated = t;
    const plateWorld = t.slot.getWorldPosition(new T.Vector3());
    // Seated on the near bench: plate low in frame, the hall and waiter visible ahead.
    const eye = new T.Vector3(t.center.x, 1.38, t.center.z + 0.92);
    const target = plateWorld.clone().add(new T.Vector3(0, 0.12, -0.32));
    cb.onSeatStart && cb.onSeatStart(id);
    tweenCamera(eye, target, isMobile ? 62 : 54, 1.7, () => {
      controls.enabled = true;
      applySeatedLimits();
      cb.onSeated && cb.onSeated(id);
      if (sheetOpen) frameSeatedForSheet();
    });
  };

  /** Bottom-sheet height covering the seated plate on phones; 0 on desktop side panels. */
  function coveringSheetHeight() {
    if (innerWidth > 720) return 0;
    let sheetH = 0;
    const menu = document.getElementById('menu-panel');
    if (menu && !menu.hidden) sheetH = Math.max(sheetH, menu.getBoundingClientRect().height);
    const chat = document.getElementById('chat-panel');
    if (chat && chat.classList.contains('open')) sheetH = Math.max(sheetH, chat.getBoundingClientRect().height);
    return sheetH;
  }

  function seatedPlateScreenY() {
    if (!seated || !seated.slot) return null;
    camera.updateMatrixWorld(true);
    const p = seated.slot.getWorldPosition(new T.Vector3());
    p.y += 0.03;
    const s = S.project(p, true);
    return s ? s.y : null;
  }

  function clearSheetFrame() {
    if (camera) {
      camera.clearViewOffset();
      if (renderer) camera.aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      camera.updateProjectionMatrix();
    }
    const stage = renderer && renderer.domElement.parentElement;
    if (stage) stage.style.transform = '';
  }

  /** Slide the 3D stage up so the seated plate stays visible above a bottom sheet. */
  function frameSeatedForSheet() {
    if (!camera || !renderer) return;
    const canvas = renderer.domElement;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const stage = canvas.parentElement;
    clearSheetFrame();
    if (!seated || !sheetOpen || w < 2 || h < 2) return;
    const sheetH = coveringSheetHeight();
    if (sheetH < 8) return;
    const y = seatedPlateScreenY();
    if (y == null) return;
    const targetY = Math.max(92, (h - sheetH) * 0.48);
    const shift = Math.round(Math.max(0, Math.min(sheetH - 12, y - targetY)));
    if (stage && shift > 0) stage.style.transform = 'translateY(' + (-shift) + 'px)';
  }

  S.setSheetOpen = function (on) {
    sheetOpen = !!on;
    if (tween) return;
    frameSeatedForSheet();
    // Menu height animates (open / collapse); remeasure after the sheet settles.
    if (sheetOpen) {
      requestAnimationFrame(frameSeatedForSheet);
      setTimeout(frameSeatedForSheet, 420);
    }
  };

  S.standUp = function () {
    if (!seated || tween) return;
    const pose = preSeatPose || { pos: OVERVIEW.pos, target: OVERVIEW.target, fov: OVERVIEW.fov, mode: 'orbit' };
    if (seated.dish) seated.dish.userData.spin = false;
    inspecting = false;
    seated = null;
    clearSheetFrame();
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
    if (m === 'look') m = 'orbit';
    if (seated || tween || m === mode) return mode;
    visit = null;
    focusPose = null;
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
    visit = null;
    focusPose = null;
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

  function savePose() {
    return { pos: camera.position.clone(), target: currentTarget(), fov: camera.fov, mode };
  }

  function restorePose(pose, done) {
    tweenCamera(pose.pos.clone(), pose.target.clone(), pose.fov, 1.45, () => {
      mode = pose.mode;
      if (mode === 'walk') {
        syncWalkFromCamera();
        controls.enabled = false;
      } else {
        controls.enabled = true;
        applyOverviewLimits();
      }
      done && done();
    });
  }

  /** Glide into the open kitchen. Stands the guest up first if they are seated. */
  S.visitKitchen = function () {
    if (tween) {
      const prev = tween.done;
      tween.done = () => { prev && prev(); S.visitKitchen(); };
      return;
    }
    const go = () => {
      if (!visit) visit = savePose();
      focusPose = null;
      mode = 'orbit';
      const eye = isMobile ? new T.Vector3(0.02, 1.76, D / 2 + 0.92) : new T.Vector3(0.04, 1.6, D / 2 + 1.02);
      tweenCamera(eye, new T.Vector3(0, 1.16, D / 2 + 5.15), isMobile ? 76 : 66, 1.7, () => {
        controls.enabled = true;
        applyOverviewLimits();
        controls.maxDistance = 6;
        cb.onKitchen && cb.onKitchen(true);
      });
    };
    if (seated) {
      const pose = preSeatPose;
      seated = null;
      cb.onStood && cb.onStood();
      tweenCamera((pose || OVERVIEW).pos.clone(), (pose || OVERVIEW).target.clone(), (pose || OVERVIEW).fov, 0.9, go);
    } else go();
  };

  S.backToDining = function () {
    if (!visit) return;
    if (tween) {
      const prev = tween.done;
      tween.done = () => { prev && prev(); S.backToDining(); };
      return;
    }
    const pose = visit;
    visit = null;
    restorePose(pose, () => cb.onKitchen && cb.onKitchen(false));
  };

  S.inKitchen = () => !!visit;

  /** Lean the camera toward a seated diner, then restore on releaseFocus(). */
  S.focusGuest = function (x, z) {
    if (tween || seated) return;
    if (!focusPose) focusPose = savePose();
    // Stand in the aisle and look across at the guest, so booths and planters stay out of the shot.
    const side = x < 0 ? 1 : -1;
    const eye = new T.Vector3(x + side * (isMobile ? 2.05 : 1.7), 1.62, z + 0.2);
    // Aim a little low on phones so the guest stays in the strip above the chat sheet.
    tweenCamera(eye, new T.Vector3(x, isMobile ? 1.02 : 1.22, z), isMobile ? 58 : 48, 1.1, () => {
      controls.enabled = true;
      controls.enablePan = false;
      controls.minDistance = 0.8;
      controls.maxDistance = 3.2;
    });
  };

  S.releaseFocus = function () {
    if (!focusPose) return;
    if (tween) {
      const prev = tween.done;
      tween.done = () => { prev && prev(); S.releaseFocus(); };
      return;
    }
    const pose = focusPose;
    focusPose = null;
    restorePose(pose);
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
    p.z = Math.max(Z_FRONT + 0.5, Math.min(Z_BACK - 0.55, p.z));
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
    p.z = Math.max(Z_FRONT + 0.3, Math.min(Z_BACK - 0.4, p.z));
    p.y = Math.max(0.6, Math.min(H - 0.2, p.y));
    const tg = controls.target;
    tg.x = Math.max(-3.5, Math.min(3.5, tg.x));
    tg.z = Math.max(-9.5, Math.min(Z_BACK - 1.2, tg.z));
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
  S.isMobile = () => isMobile;
  S.softDot = () => softDot;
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
    const topY = TABLE_H + 0.004;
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
        t.dish.position.y = (1 - x) * 0.035;
        if (pop.t >= 1) delete t.dish.userData.pop;
      }
      if (t.dish.userData.pop == null) t.dish.position.y = 0;
      if (t === seated && t.dish.userData.spin) t.dish.rotation.y += dt * 0.9;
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
    const activeDish = seated && seated.dish && seated.dishId;
    const steamy = activeDish && seated.steam && ['paneer-tikka', 'hakka-noodles', 'kg-biryani'].includes(seated.dishId);
    if (activeDish && seated.steam && Math.random() < dt * (steamy ? 18 : 7)) {
      const base = seated.slot.getWorldPosition(new T.Vector3());
      const sp = new T.Sprite(new T.SpriteMaterial({ map: softDot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      // Keep steam tightly over the active front food plate so it stops when empty
      sp.position.copy(base).add(new T.Vector3((Math.random() - 0.5) * 0.06, 0.032, (Math.random() - 0.5) * 0.05));
      sp.scale.setScalar(steamy ? 0.042 : 0.032);
      sp.userData = { v: new T.Vector3((Math.random() - 0.5) * 0.012, steamy ? 0.068 : 0.05, 0), life: steamy ? 1.4 : 1.2, age: 0, kind: 'steam' };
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

  let inspecting = false;
  let seatedView = null;

  S.toggleInspect = function () {
    if (!seated || !seated.dish || tween) return inspecting;
    inspecting = !inspecting;
    const plate = seated.slot.getWorldPosition(new T.Vector3());
    if (inspecting) {
      seatedView = { pos: camera.position.clone(), target: currentTarget(), fov: camera.fov };
      seated.dish.userData.spin = true;
      tweenCamera(plate.clone().add(new T.Vector3(0.28, 0.34, 0.36)), plate.clone().add(new T.Vector3(0, 0.05, 0)), 34, 0.65, () => {
        controls.enabled = true;
        controls.minDistance = 0.18;
        controls.maxDistance = 0.7;
      });
    } else {
      seated.dish.userData.spin = false;
      const back = seatedView;
      tweenCamera(back.pos, back.target, back.fov, 0.65, () => {
        controls.enabled = true;
        applySeatedLimits();
      });
    }
    return inspecting;
  };

  S.currentDishId = () => (seated && seated.dishId) || null;

  /**
   * Build crisp procedural architectural textures + signature 3D props per cafe.
   * Restores Kitchen Garden's lush green grass walls intact when selected.
   */
  const cafeTexCache = new Map();
  let cafePropsGroup = null;
  let origMaterials = null;

  function captureOrigMaterials() {
    if (origMaterials) return;
    origMaterials = {
      wallMap: M.grassWall.map,
      wallRough: M.grassWall.roughness,
      ceilMap: M.grassCeil.map,
      ceilEmissive: M.grassCeil.emissiveIntensity,
      ceilEmissiveMap: M.grassCeil.emissiveMap,
      boardMap: M.greyBoards.map,
      floorMap: M.marble.map,
      floorRough: M.marble.roughness,
      velvetMap: M.velvet.map,
      velvetColor: M.velvet.color.getHex(),
      leatherMap: M.leather.map,
      leatherColor: M.leather.color.getHex(),
      walnutMap: M.walnut.map,
      walnutColor: M.walnut.color.getHex(),
      darkWoodMap: M.darkWood.map,
      darkWoodColor: M.darkWood.color.getHex(),
      crateMap: M.crate.map,
      crateColor: M.crate.color.getHex(),
    };
  }

  function makeArchTex(key, draw, repeat = [3, 2]) {
    if (cafeTexCache.has(key)) return cafeTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    draw(c.getContext('2d'), 512, 512);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    cafeTexCache.set(key, t);
    return t;
  }

  function limePlasterTex(hexBase, speckA, speckB) {
    return makeArchTex('plaster_' + hexBase, (ctx, w, h) => {
      ctx.fillStyle = hexBase;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 ? speckA : speckB;
        ctx.globalAlpha = 0.08 + (i % 5) * 0.02;
        ctx.beginPath();
        ctx.arc((i * 97) % w, (i * 151) % h, 18 + (i % 45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }, [4, 1.5]);
  }

  function brickWallTex(key, mortar, colors) {
    return makeArchTex(key, (ctx, w, h) => {
      ctx.fillStyle = mortar;
      ctx.fillRect(0, 0, w, h);
      const bw = 64, bh = 30, gap = 4;
      for (let r = 0; r * bh < h + bh; r++) {
        const ox = (r % 2) * (bw / 2);
        for (let c = -1; c * bw < w + bw; c++) {
          ctx.fillStyle = colors[(r * 7 + c * 3 + 99) % colors.length];
          ctx.fillRect(c * bw + ox + gap / 2, r * bh + gap / 2, bw - gap, bh - gap);
        }
      }
    }, [5, 1.8]);
  }

  function timberFloorTex(key, tones) {
    return makeArchTex(key, (ctx, w, h) => {
      const ph = 64;
      for (let r = 0; r < h / ph; r++) {
        ctx.fillStyle = tones[r % tones.length];
        ctx.fillRect(0, r * ph, w, ph);
        ctx.fillStyle = 'rgba(20,12,6,0.35)';
        ctx.fillRect(0, r * ph, w, 2);
        ctx.fillRect(((r * 197) % w), r * ph, 2, ph);
      }
    }, [4, 8]);
  }

  function graniteWallTex(key, base, flecks) {
    return makeArchTex(key, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = flecks[i % flecks.length];
        ctx.fillRect((i * 73) % w, (i * 139) % h, 2 + (i % 4), 2 + (i % 3));
      }
      // Subtle brass horizontal inlay bands
      ctx.fillStyle = 'rgba(180, 130, 45, 0.35)';
      ctx.fillRect(0, 170, w, 5);
      ctx.fillRect(0, 340, w, 5);
    }, [4, 1.2]);
  }

  function disposeGroup(grp) {
    if (!grp) return;
    grp.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        [].concat(o.material).forEach((m) => m.dispose());
      }
    });
    grp.removeFromParent();
  }

  function makeQuotePillar(line1, line2, accent) {
    const tex = makeArchTex('qp_' + line1, (ctx, w, h) => {
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f5f2ea';
      ctx.font = 'bold 46px Poppins, Arial, sans-serif';
      ctx.fillText(line1, w / 2, h * 0.24);
      ctx.fillStyle = accent;
      ctx.font = 'italic bold 84px Georgia, serif';
      ctx.fillText(line2, w / 2, h * 0.50);
      ctx.fillStyle = '#e5e0d5';
      ctx.font = 'bold 40px Poppins, Arial, sans-serif';
      ctx.fillText(line1 === 'Sorry we have no' ? 'talk to each other' : 'enjoy every bite', w / 2, h * 0.75);
    }, [1, 1]);
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  }

  function buildCafeProps(cafeId) {
    const g = new T.Group();
    g.name = 'cafe-props-' + cafeId;
    const add = (m) => { g.add(m); return m; };

    if (cafeId === 'kitchen-garden') {
      // Matched 1:1 to real Kitchen Garden (Dera Bassi / Mohali) Zomato ambience photos!
      const warmWood = std(0x8e5c32, 0.65);
      const autumnMat = std(0xc96424, 0.9);
      const acMat = std(0xf2f0ec, 0.45);
      const frameWood = std(0x6b4526, 0.62);
      const lanternGlow = new T.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb84d, emissiveIntensity: 1.05, roughness: 0.4 });

      // 1) Textured orange/autumn foliage ceiling strips (matched to real KG photos)
      const leafTex = makeArchTex('kg_autumn_leaves', (ctx, w, h) => {
        ctx.fillStyle = '#5e2c14';
        ctx.fillRect(0, 0, w, h);
        const cols = ['#c96424', '#d97b2e', '#a9481a', '#e3963c', '#7a3516'];
        for (let i = 0; i < 650; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.ellipse((i * 83) % w, (i * 127) % h, 9 + (i % 8), 5 + (i % 5), (i % 7) * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }, [3, 1]);
      const autumnLeafMat = new T.MeshStandardMaterial({ map: leafTex, roughness: 0.92, metalness: 0 });
      [-5.6, 0.4, 6.2].forEach((cz) => {
        add(box(4.8, 0.14, 0.78, autumnLeafMat, 0, H - 0.08, cz, { cast: false }));
      });

      // 2) Warm stepped horizontal wood plank panels on left grass wall (real wood-grain texture!)
      [-5.4, 1.4, 6.8].forEach((wz) => {
        add(box(0.06, 0.55, 3.6, M.walnut, -W / 2 + 0.04, 1.55, wz, { cast: false }));
        add(box(0.06, 0.36, 2.5, M.walnut, -W / 2 + 0.04, 2.02, wz + 0.4, { cast: false }));
      });

      // 3) Black vertical quote pillars ("no WiFi", "Life begins AFTER coffee")
      add(box(0.08, 2.35, 0.58, makeQuotePillar('Sorry we have no', 'WiFi', '#ff8c24'), -W / 2 + 0.05, 1.65, -2.5, { cast: false }));
      add(box(0.08, 2.35, 0.58, makeQuotePillar('Life begins AFTER', 'Coffee', '#f6c65b'), W / 2 - 0.05, 1.65, 0.6, { cast: false }));

      // 4) Full-height dramatic sepia Buddha & Elephant relief murals along the RIGHT wall!
      const elMap = canUsePhotos ? KG.textures.photo('assets/photos/wall-elephants.png') : null;
      const buMap = canUsePhotos ? KG.textures.photo('assets/photos/wall-buddha.png') : null;
      if (elMap) add(plane(5.2, 2.65, std(0xffffff, 0.85, 0, { map: elMap }), W / 2 - 0.04, 1.65, -2.4, -Math.PI / 2));
      if (buMap) add(plane(5.8, 2.65, std(0xffffff, 0.85, 0, { map: buMap }), W / 2 - 0.04, 1.65, 3.8, -Math.PI / 2));

      // 5) White split AC units mounted high above the booths (like in real photos)
      [-4.2, 2.0].forEach((az) => {
        add(box(0.24, 0.28, 0.96, acMat, -W / 2 + 0.14, 2.95, az, { cast: false }));
        add(box(0.24, 0.28, 0.96, acMat, W / 2 - 0.14, 2.95, az + 0.8, { cast: false }));
      });

      // 6) Warm square wooden cube pendant lanterns down the center aisle
      [-5.2, -2.2, 0.8, 3.8, 6.8].forEach((lz) => {
        [-1.35, 1.35].forEach((lx) => {
          const ly = 2.65;
          add(cyl(0.008, 0.008, H - ly, M.blackMetal, lx, ly + (H - ly) / 2, lz, 6));
          add(box(0.24, 0.26, 0.24, frameWood, lx, ly - 0.12, lz, { cast: false }));
          add(box(0.18, 0.20, 0.25, lanternGlow, lx, ly - 0.12, lz, { cast: false }));
          add(box(0.25, 0.20, 0.18, lanternGlow, lx, ly - 0.12, lz, { cast: false }));
        });
      });

      return g;
    }

    if (cafeId === 'araku-coffee') {
      // 1:1 photo-matched ARAKU Coffee · 12th Main Indiranagar interior!
      const whiteMat = std(0xf7f5f0, 0.72, 0.02);
      const oak = std(0xc99c68, 0.56);
      const brass = std(0xd8b15a, 0.3, 0.85);
      const ledMat = new T.MeshBasicMaterial({ color: 0xffebc2 });

      // 1) Monolithic white Modbar espresso island (with warm under-base LED glow strip)
      add(box(0.82, 0.96, 3.6, whiteMat, -3.72, 0.48, -1.0, { cast: true }));
      add(box(0.88, 0.035, 3.68, std(0xece9e2, 0.48), -3.72, 0.975, -1.0, { cast: true }));
      add(box(0.03, 0.05, 3.55, ledMat, -3.3, 0.04, -1.0, { cast: false })); // warm LED edge strip
      // Chrome Modbar gooseneck taps + grinder silhouette
      [-2.0, -1.1, -0.2].forEach((tz) => {
        add(cyl(0.024, 0.024, 0.3, M.chrome, -3.62, 1.14, tz, 10));
        add(cyl(0.045, 0.045, 0.05, brass, -3.62, 1.31, tz, 10));
      });
      add(box(0.18, 0.32, 0.18, std(0x22201e, 0.45, 0.3), -3.64, 1.15, -2.55, { cast: true })); // grinder base
      add(cyl(0.08, 0.055, 0.14, std(0x3a2a1e, 0.3, 0.1, { transparent: true, opacity: 0.75 }), -3.64, 1.38, -2.55, 10)); // bean hopper

      // 2) Signature blue-gradient woven pendant lamps above the Modbar island
      const bluePendTex = (() => {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        const grd = ctx.createLinearGradient(0, 0, 0, 128);
        grd.addColorStop(0, '#e8dcc0');
        grd.addColorStop(0.45, '#d5c9a8');
        grd.addColorStop(0.7, '#2d7fb8');
        grd.addColorStop(1, '#124e82');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        for (let y = 8; y < 128; y += 10) {
          for (let x = 0; x < 128; x += 12) {
            ctx.beginPath(); ctx.arc(x + ((y / 10) % 2) * 6, y, 4, 0, Math.PI * 2); ctx.stroke();
          }
        }
        const tex = new T.CanvasTexture(c);
        tex.colorSpace = T.SRGBColorSpace;
        return tex;
      })();
      const blueShadeMat = new T.MeshStandardMaterial({ map: bluePendTex, roughness: 0.78, side: T.DoubleSide });
      const bulbMat = new T.MeshBasicMaterial({ color: 0xfff7e2 });
      [-2.3, -1.4, -0.5, 0.4].forEach((pz) => {
        add(cyl(0.008, 0.008, 1.05, std(0x2a2a2c, 0.4), -3.55, H - 0.55, pz, 6));
        const shade = new T.Mesh(new T.CylinderGeometry(0.24, 0.27, 0.22, 20, 1, true), blueShadeMat);
        shade.position.set(-3.55, H - 1.12, pz);
        add(shade);
        add(cyl(0.09, 0.09, 0.08, bulbMat, -3.55, H - 1.24, pz, 12));
      });

      // 3) Minimalist white saucer pendant lamps down the dining aisle
      [-3.8, -0.8, 2.2, 5.2].forEach((pz) => {
        add(cyl(0.007, 0.007, 0.85, std(0x3a3a3c, 0.4), 3.45, H - 0.45, pz, 6));
        add(cyl(0.09, 0.26, 0.08, whiteMat, 3.45, H - 0.9, pz, 16));
        add(cyl(0.075, 0.075, 0.09, bulbMat, 3.45, H - 0.97, pz, 12));
      });

      // 4) Iconic white floating staircase + golden-brass vertical balustrade along back-right wall
      for (let s = 0; s < 9; s++) {
        const sy = 0.26 + s * 0.26;
        const sz = 4.6 - s * 0.34;
        add(box(0.85, 0.14, 0.34, whiteMat, 3.92, sy, sz, { cast: false }));
        add(cyl(0.012, 0.012, 1.15, brass, 3.55, sy + 0.62, sz, 6));
        add(cyl(0.012, 0.012, 1.15, brass, 3.55, sy + 0.62, sz + 0.16, 6));
      }
      // Top brass handrail running diagonally
      const rail = box(0.035, 0.035, 3.25, brass, 3.55, 2.38, 3.25, { cast: false });
      rail.rotation.x = 0.64;

      // 5) Framed real ARAKU Coffee gallery photos (left & right walls)
      const pTex = new T.TextureLoader();
      const arakuFrames = [
        { img: 'assets/photos/araku/araku-modbar.webp?v=5.6.5', x: -W / 2 + 0.06, z: 2.3, ry: Math.PI / 2, w: 1.55, h: 1.9 },
        { img: 'assets/photos/araku/araku-communal.webp?v=5.6.5', x: W / 2 - 0.06, z: -2.6, ry: -Math.PI / 2, w: 1.95, h: 1.45 },
        { img: 'assets/photos/araku/araku-seating.webp?v=5.6.5', x: W / 2 - 0.06, z: 0.4, ry: -Math.PI / 2, w: 1.85, h: 1.35 },
      ];
      arakuFrames.forEach((f) => {
        const frame = new T.Mesh(new T.BoxGeometry(f.w + 0.08, f.h + 0.08, 0.03), oak);
        frame.position.set(f.x, 1.85, f.z); frame.rotation.y = f.ry;
        add(frame);
        const tex = pTex.load(f.img); tex.colorSpace = T.SRGBColorSpace;
        const art = new T.Mesh(new T.PlaneGeometry(f.w, f.h), new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
        art.position.set(f.x + (f.ry > 0 ? 0.02 : -0.02), 1.85, f.z); art.rotation.y = f.ry;
        add(art);
      });

      // 6) Hero central curved pill-shaped matte white coffee-bush planters (leaving generous walk lanes on both sides!)
      const leafDark = std(0x285430, 0.72, 0, { side: T.DoubleSide });
      const leafBright = std(0x3f7a44, 0.68, 0, { side: T.DoubleSide });
      const soilMat = std(0x3b2c20, 0.94);
      [1.8, -2.2].forEach((pz) => {
        // Curved pill base (central rectangle + two rounded cylindrical end-caps)
        add(box(0.68, 0.42, 0.82, whiteMat, 0, 0.21, pz, { cast: true }));
        add(cyl(0.34, 0.33, 0.42, whiteMat, 0, 0.21, pz - 0.41, 20));
        add(cyl(0.34, 0.33, 0.42, whiteMat, 0, 0.21, pz + 0.41, 20));
        // Dark soil bed slightly recessed
        add(box(0.58, 0.04, 0.78, soilMat, 0, 0.41, pz, { cast: false }));
        add(cyl(0.29, 0.29, 0.04, soilMat, 0, 0.41, pz - 0.39, 16));
        add(cyl(0.29, 0.29, 0.04, soilMat, 0, 0.41, pz + 0.39, 16));
        // Grounded soft contact shadow under central planter
        const psh = contactShadow(1.1, 1.9, 0.32);
        psh.position.set(0, 0.006, pz);
        add(psh);
        // Layered lush coffee-bush & understory foliage
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2;
          const oz = Math.cos(ang) * 0.42;
          const ox = Math.sin(ang) * 0.19;
          const h = 0.62 + (i % 3) * 0.16;
          const bush = new T.Mesh(new T.SphereGeometry(0.15 + (i % 2) * 0.04, 8, 6), i % 2 ? leafDark : leafBright);
          bush.scale.set(1.05, 1.15, 0.95);
          bush.position.set(ox, h, pz + oz);
          add(bush);
        }
      });

      // 7) Suspended brass sensory bar shelf displaying colorful Moka pots & coffee tins near the left Modbar
      add(box(0.26, 0.025, 2.7, brass, -4.15, 1.92, -1.0, { cast: false }));
      [-2.2, 0.2].forEach((sz) => add(cyl(0.008, 0.008, H - 1.92, brass, -4.15, 1.92 + (H - 1.92) / 2, sz, 6)));
      [0xc83e31, 0x2b6ba0, 0xd8a846, 0x2f6e52, 0xf2e8d5].forEach((col, i) => {
        add(cyl(0.055, 0.068, 0.16, std(col, 0.38, 0.35), -4.12, 2.02, -2.0 + i * 0.48, 10));
        add(cyl(0.04, 0.048, 0.09, std(col, 0.38, 0.35), -4.12, 2.14, -2.0 + i * 0.48, 10));
      });
    } else if (cafeId === 'rameshwaram-cafe') {
      // Bright brass South Indian filter-coffee urns & Dosa tawa counter accent
      const brass = std(0xd99b26, 0.24, 0.88);
      const granite = std(0xe6dfd2, 0.35);
      add(box(0.72, 0.92, 2.8, granite, 3.92, 0.46, -1.4, { cast: true }));
      add(box(0.8, 0.05, 2.9, brass, 3.9, 0.945, -1.4, { cast: false }));
      // Traditional brass filter-coffee dabara & tall steel/brass urns
      [-2.1, -1.4, -0.7].forEach((uz) => {
        add(cyl(0.11, 0.13, 0.32, brass, 3.85, 1.13, uz, 16));
        add(cyl(0.06, 0.06, 0.05, brass, 3.85, 1.31, uz, 12));
      });
      // Brass decorative ceiling trim strips
      [-4.5, 0, 4.5].forEach((bz) => {
        add(box(W - 0.4, 0.06, 0.08, brass, 0, H - 0.08, bz, { cast: false }));
      });
    } else if (cafeId === 'tandoori-taal') {
      // Warm copper kadhai display + vintage Punjabi framed wall panels + brass accents
      const copper = std(0xc86d3b, 0.28, 0.85);
      const wood = std(0x4a2f1d, 0.72);
      [-4.2, -1.4, 1.8, 4.8].forEach((fz, i) => {
        add(box(0.06, 1.1, 0.85, wood, -W / 2 + 0.05, 1.9, fz, { cast: false }));
        const artTex = makeArchTex('tt_art_' + i, (ctx, w, h) => {
          ctx.fillStyle = i % 2 ? '#8f2d1e' : '#264438';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#f2c15c';
          ctx.lineWidth = 10;
          ctx.strokeRect(24, 24, w - 48, h - 48);
          for (let r = 180; r > 20; r -= 34) {
            ctx.beginPath();
            ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
            ctx.strokeStyle = r % 68 === 0 ? '#f6c65b' : '#f4e6d0';
            ctx.lineWidth = 5;
            ctx.stroke();
          }
        }, [1, 1]);
        add(box(0.02, 0.92, 0.68, new T.MeshStandardMaterial({ map: artTex, roughness: 0.68 }), -W / 2 + 0.08, 1.9, fz, { cast: false }));
      });
      // Copper handi showcase along side ledge
      add(box(0.5, 0.85, 2.0, wood, -3.98, 0.425, 2.0, { cast: true }));
      [1.4, 2.0, 2.6].forEach((hz) => {
        add(cyl(0.14, 0.12, 0.18, copper, -3.96, 0.94, hz, 14));
      });
    } else if (cafeId === 'the-fatty-bao') {
      // Glowing red & warm-amber hanging izakaya paper lanterns down the center hall!
      const redLantern = new T.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xe11d48, emissiveIntensity: 0.75, roughness: 0.6 });
      const amberLantern = new T.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.6 });
      [-5.2, -2.6, 0, 2.6, 5.2].forEach((lz, i) => {
        [-1.35, 1.35].forEach((lx, j) => {
          const ly = 2.62 + (i % 2) * 0.12;
          add(cyl(0.008, 0.008, H - ly, M.blackMetal, lx, ly + (H - ly) / 2, lz, 6));
          const lamp = new T.Mesh(new T.SphereGeometry(0.17, 16, 12), (i + j) % 2 ? redLantern : amberLantern);
          lamp.scale.set(1, 1.25, 1);
          lamp.position.set(lx, ly - 0.12, lz);
          add(lamp);
          add(cyl(0.08, 0.08, 0.03, M.blackMetal, lx, ly + 0.09, lz, 10));
          add(cyl(0.08, 0.08, 0.03, M.blackMetal, lx, ly - 0.33, lz, 10));
        });
      });
    } else if (cafeId === 'toit-brewpub') {
      // Tall brushed-steel craft brewing tanks with copper pipes + Taproom Bar with brass taps!
      const tankMat = std(0xc8cdd4, 0.24, 0.9);
      const copper = std(0xc46b3b, 0.26, 0.88);
      const darkWood = std(0x3a2518, 0.62);
      // 3 towering steel fermenters along back-left wall
      [-5.5, -3.9, -2.3].forEach((tz) => {
        add(cyl(0.46, 0.46, 2.25, tankMat, -3.92, 1.35, tz, 20));
        const dome = new T.Mesh(new T.SphereGeometry(0.46, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), tankMat);
        dome.position.set(-3.92, 2.475, tz);
        add(dome);
        const cone = new T.Mesh(new T.ConeGeometry(0.46, 0.35, 18), tankMat);
        cone.rotation.x = Math.PI;
        cone.position.set(-3.92, 0.22, tz);
        add(cone);
        // Copper horizontal manifold pipe
        add(cyl(0.04, 0.04, 0.6, copper, -3.65, 2.05, tz, 10));
      });
      // Main copper pipe connecting tanks
      const pipe = cyl(0.045, 0.045, 3.8, copper, -3.42, 2.05, -3.9, 10);
      pipe.rotation.x = Math.PI / 2;
      add(pipe);
      // Long wooden Taproom Bar with brass beer taps on right wall
      add(box(0.75, 1.02, 3.6, darkWood, 3.92, 0.51, -1.5, { cast: true }));
      add(box(0.86, 0.05, 3.7, M.walnut, 3.88, 1.045, -1.5, { cast: false }));
      [-2.3, -1.9, -1.5, -1.1, -0.7].forEach((bz) => {
        add(cyl(0.025, 0.032, 0.28, M.brass, 3.85, 1.21, bz, 8));
      });
    }
    return g;
  }

  S.applyCafeTheme = function (theme, cafeId) {
    if (!theme || !scene) return;
    captureOrigMaterials();
    const id = cafeId || KG.activeCafeId || 'kitchen-garden';

    // Reset previous cafe props cleanly (dispose geometries & materials)
    if (cafePropsGroup) {
      disposeGroup(cafePropsGroup);
      cafePropsGroup = null;
    }

    if (theme.bg) {
      scene.background = new T.Color(theme.bg);
      if (scene.fog) scene.fog.color.set(theme.bg);
    }

    // Show Kitchen Garden's wall decor, Buddha statue, counter grass & murals ONLY in Kitchen Garden!
    const isKG = id === 'kitchen-garden';
    if (kgWallDecor) kgWallDecor.visible = isKG;
    if (kgBuddhaStatue) kgBuddhaStatue.visible = isKG;
    if (kgCounterGrass) kgCounterGrass.visible = isKG;
    if (kgBackMurals) kgBackMurals.visible = isKG;

    // Update counter backlit sign & back arch label to active cafe branding
    const cafeObj = KG.cafeById && KG.cafeById[id];
    const ARCH_LABELS = {
      'araku-coffee': 'ESPRESSO & BREW BAR',
      'rameshwaram-cafe': 'DOSA & TIFFIN COUNTER',
      'tandoori-taal': 'TANDOOR & KADHAI',
      'the-fatty-bao': 'RAMEN & BAO BAR',
      'toit-brewpub': 'BREWHOUSE & OVEN',
      'kitchen-garden': 'OPEN KITCHEN',
    };
    const SIGN_SUBS = {
      'araku-coffee': '12TH MAIN · BENGALURU',
      'rameshwaram-cafe': 'SOUTH INDIAN',
      'tandoori-taal': 'NORTH INDIAN',
      'the-fatty-bao': 'ASIAN BISTRO',
      'toit-brewpub': 'CRAFT BREWPUB',
      'kitchen-garden': 'RESTAURANT',
    };
    if (counterSignMesh && cafeObj) {
      const prevMap = counterSignMesh.material.map;
      counterSignMesh.material.map = KG.textures.litSign(cafeObj.shortName || cafeObj.name, SIGN_SUBS[id] || 'INDIRANAGAR');
      counterSignMesh.material.needsUpdate = true;
      if (prevMap && prevMap.dispose) prevMap.dispose();
    }
    if (archLabelMesh) {
      const prevMap = archLabelMesh.material.map;
      archLabelMesh.material.map = KG.textures.litSign(ARCH_LABELS[id] || 'OPEN KITCHEN', '');
      archLabelMesh.material.needsUpdate = true;
      if (prevMap && prevMap.dispose) prevMap.dispose();
    }

    // Swap back-wall framed photos to real dish/specialty photos of the active cafe
    if (cafeBackMurals) {
      while (cafeBackMurals.children.length) {
        const ch = cafeBackMurals.children.pop();
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material) {
          if (ch.material.map && ch.material.map.dispose) ch.material.map.dispose();
          ch.material.dispose();
        }
      }
      if (!isKG && cafeObj && cafeObj.dishes && cafeObj.dishes.length >= 2) {
        const z = D / 2;
        [cafeObj.dishes[0], cafeObj.dishes[1]].forEach((dish, i) => {
          const x = i === 0 ? -3.2 : 3.2;
          const map = KG.textures.photo(dish.image + '?v=5.6.5');
          const m = plane(1.75, 1.32, std(0xffffff, 0.72, 0, { map }), x, 1.78, z - 0.03, Math.PI);
          cafeBackMurals.add(m);
          cafeBackMurals.add(box(1.88, 1.44, 0.04, M.darkWood, x, 1.78, z - 0.01, { cast: false }));
        });
      }
    }

    if (id === 'kitchen-garden') {
      // Real Kitchen Garden look: BOTH walls lush green grass + grass ceiling + dark espresso tufted leather booths + glossy black plates!
      M.grassWall.map = origMaterials.wallMap;
      M.grassWall.color.setHex(0xffffff);
      M.grassWall.roughness = origMaterials.wallRough;
      M.grassCeil.map = origMaterials.ceilMap;
      M.grassCeil.emissiveMap = origMaterials.ceilEmissiveMap;
      M.grassCeil.emissiveIntensity = origMaterials.ceilEmissive;
      M.grassCeil.color.setHex(0xffffff);
      M.greyBoards.map = origMaterials.wallMap;
      M.greyBoards.color.setHex(0xffffff);
      M.marble.map = origMaterials.floorMap;
      M.marble.color.setHex(0xf6f1e4);
      M.marble.roughness = origMaterials.floorRough;
      // Force EVERY booth cushion (including right-side velvet benches & any loaded GLB chairs) to dark espresso leather
      M.velvet.map = origMaterials.leatherMap;
      M.velvet.color.setHex(0x2a1d17);
      M.leather.map = origMaterials.leatherMap;
      M.leather.color.setHex(0x2a1d17);
      M.walnut.map = origMaterials.walnutMap; M.walnut.color.setHex(origMaterials.walnutColor);
      M.darkWood.map = origMaterials.darkWoodMap; M.darkWood.color.setHex(origMaterials.darkWoodColor);
      M.crate.map = origMaterials.crateMap; M.crate.color.setHex(origMaterials.crateColor);
      if (M.blackPlate) M.ceramic.color.setHex(0x1e1e22); // Glossy black plates!
      tables.forEach((tb) => {
        if (tb.top && tb.top.material) {
          tb.top.material.map = origMaterials.walnutMap;
          tb.top.material.color.setHex(origMaterials.walnutColor);
          tb.top.material.roughness = 0.58;
          tb.top.material.needsUpdate = true;
        }
        if (tb.style !== 'velvet') return;
        tb.group.traverse((o) => {
          if (!o.isMesh || !o.material || o.userData.menuTent) return;
          if (o.material === M.velvet || (o.material.color && o.material.color.r > 0.35 && o.material.color.g < 0.28 && o.material.color.b < 0.32)) {
            o.material.map = origMaterials.leatherMap;
            o.material.color.setHex(0x2a1d17);
            o.material.roughness = 0.62;
            o.material.needsUpdate = true;
          }
        });
      });
    } else if (id === 'araku-coffee') {
      // A-to-Z photo-matched ARAKU Coffee · 12th Main Indiranagar:
      // All-white minimalist gallery walls, seamless pale terrazzo floor, cream cushions, pale oak frames, white marble tabletops & fluted-white planters!
      const wall = limePlasterTex('#f7f5f0', '#ffffff', '#e8e4dc');
      // Seamless pale terrazzo floor (no tile seams, zero center glare!)
      const floor = makeArchTex('terrazzo_araku_v3', (ctx, w, h) => {
        ctx.fillStyle = '#eeece6';
        ctx.fillRect(0, 0, w, h);
        const flecks = ['#dad6cd', '#e2dfd7', '#f7f5f0', '#ccc7bd'];
        for (let i = 0; i < 900; i++) {
          ctx.fillStyle = flecks[i % flecks.length];
          const fx = (i * 197) % w;
          const fy = (i * 313) % h;
          ctx.fillRect(fx, fy, 2 + (i % 3), 2 + (i % 2));
        }
      }, [4, 10]);
      M.grassWall.map = wall; M.grassWall.color.setHex(0xffffff); M.grassWall.roughness = 0.88;
      M.grassCeil.map = null; M.grassCeil.emissiveMap = null; M.grassCeil.emissiveIntensity = 0; M.grassCeil.color.setHex(0xfbfaf7);
      M.greyBoards.map = wall; M.greyBoards.color.setHex(0xf8f6f2);
      M.marble.map = floor; M.marble.color.setHex(0xffffff); M.marble.roughness = 0.74; M.marble.envMapIntensity = 0.14;
      // Strip dark leather/wood maps so cream upholstery, pale oak & white marble match the real photos!
      M.velvet.map = null; M.velvet.color.setHex(0xf3eee5); M.velvet.roughness = 0.86;
      M.leather.map = null; M.leather.color.setHex(0xede6da); M.leather.roughness = 0.84;
      M.darkWood.map = null; M.darkWood.color.setHex(0xd4b48c); M.darkWood.roughness = 0.66;
      M.walnut.map = null; M.walnut.color.setHex(0xf6f4ee); M.walnut.roughness = 0.42;
      M.crate.map = null; M.crate.color.setHex(0xf4f1ea); M.crate.roughness = 0.78;
      M.ceramic.color.setHex(0xfaf8f3);
      tables.forEach((tb) => {
        if (tb.top && tb.top.material) {
          tb.top.material.map = null;
          tb.top.material.color.setHex(0xf7f5f0);
          tb.top.material.roughness = 0.38;
          tb.top.material.needsUpdate = true;
        }
      });
    } else if (id === 'rameshwaram-cafe') {
      const wall = graniteWallTex('granite_rc', '#efe8dc', ['#d9d0c0', '#c7baa6', '#f7f3eb']);
      const floor = graniteWallTex('floor_rc', '#d8c9b0', ['#cbbba0', '#e3d6c0', '#bfad90']);
      M.grassWall.map = wall; M.grassWall.color.setHex(0xffffff); M.grassWall.roughness = 0.45;
      M.grassCeil.map = null; M.grassCeil.emissiveMap = null; M.grassCeil.emissiveIntensity = 0; M.grassCeil.color.setHex(0xf7f2e8);
      M.greyBoards.map = wall; M.greyBoards.color.setHex(0xf5efe6);
      M.marble.map = floor; M.marble.color.setHex(0xffffff); M.marble.roughness = 0.25;
      M.velvet.color.setHex(0xd97706);
      M.leather.color.setHex(0x7c2d12);
    } else if (id === 'tandoori-taal') {
      const wall = brickWallTex('brick_tt', '#5d4a3a', ['#9b4e34', '#86422c', '#a95a3d', '#753926']);
      const floor = timberFloorTex('floor_tt', ['#a0764a', '#926940', '#ab8154', '#855c35']);
      M.grassWall.map = wall; M.grassWall.color.setHex(0xffffff); M.grassWall.roughness = 0.88;
      M.grassCeil.map = null; M.grassCeil.emissiveMap = null; M.grassCeil.emissiveIntensity = 0; M.grassCeil.color.setHex(0x3a261a);
      M.greyBoards.map = wall; M.greyBoards.color.setHex(0xffffff);
      M.marble.map = floor; M.marble.color.setHex(0xffffff); M.marble.roughness = 0.58;
      M.velvet.color.setHex(0xb45309);
      M.leather.color.setHex(0x1e3a2f);
    } else if (id === 'the-fatty-bao') {
      const wall = limePlasterTex('#26262b', '#1b1b20', '#38323a');
      const floor = timberFloorTex('floor_fb', ['#3a3335', '#2f292c', '#453c3e', '#2a2426']);
      M.grassWall.map = wall; M.grassWall.color.setHex(0xffffff); M.grassWall.roughness = 0.78;
      M.grassCeil.map = null; M.grassCeil.emissiveMap = null; M.grassCeil.emissiveIntensity = 0; M.grassCeil.color.setHex(0x181619);
      M.greyBoards.map = wall; M.greyBoards.color.setHex(0x2e2a30);
      M.marble.map = floor; M.marble.color.setHex(0xffffff); M.marble.roughness = 0.42;
      M.velvet.color.setHex(0xe11d48);
      M.leather.color.setHex(0x222026);
    } else if (id === 'toit-brewpub') {
      const wall = brickWallTex('brick_toit', '#42362e', ['#8a3b2a', '#733022', '#9b4632', '#64291d']);
      const floor = timberFloorTex('floor_toit', ['#5c4028', '#4e3520', '#694a30', '#452e1b']);
      M.grassWall.map = wall; M.grassWall.color.setHex(0xffffff); M.grassWall.roughness = 0.88;
      M.grassCeil.map = null; M.grassCeil.emissiveMap = null; M.grassCeil.emissiveIntensity = 0; M.grassCeil.color.setHex(0x261d17);
      M.greyBoards.map = wall; M.greyBoards.color.setHex(0xffffff);
      M.marble.map = floor; M.marble.color.setHex(0xffffff); M.marble.roughness = 0.55;
      M.velvet.color.setHex(0xf59e0b);
      M.leather.color.setHex(0x292524);
    }

    // Apply data-driven cafe lighting & floor polish from js/cafes.js
    const cafeCfg = KG.cafeById && KG.cafeById[id];
    const lit = cafeCfg && cafeCfg.lighting;
    if (lit) {
      if (lit.floorRoughness != null) M.marble.roughness = lit.floorRoughness;
      if (lit.floorEnvIntensity != null) M.marble.envMapIntensity = lit.floorEnvIntensity;
      if (lit.exposure != null && renderer) renderer.toneMappingExposure = lit.exposure;
      if (lit.doorIntensity != null && S._doorLight) S._doorLight.intensity = lit.doorIntensity;
    }

    [M.grassWall, M.grassCeil, M.greyBoards, M.marble, M.velvet, M.leather, M.walnut, M.darkWood, M.crate, M.ceramic].forEach((m) => {
      if (m) m.needsUpdate = true;
    });

    if (id === 'kitchen-garden') {
      // Build Kitchen Garden's real photo-matched props (quote pillars, sepia murals, cube lanterns, autumn strips, ACs)
      cafePropsGroup = buildCafeProps('kitchen-garden');
      scene.add(cafePropsGroup);
    } else {
      if (id !== 'araku-coffee') {
        M.velvet.map = origMaterials.velvetMap;
        M.leather.map = origMaterials.leatherMap;
        M.walnut.map = origMaterials.walnutMap; M.walnut.color.setHex(origMaterials.walnutColor);
        M.darkWood.map = origMaterials.darkWoodMap; M.darkWood.color.setHex(origMaterials.darkWoodColor);
        M.crate.map = origMaterials.crateMap; M.crate.color.setHex(origMaterials.crateColor);
        M.ceramic.color.setHex(0xfaf7f2);
        tables.forEach((tb) => {
          if (tb.top && tb.top.material) {
            tb.top.material.map = origMaterials.walnutMap;
            tb.top.material.color.setHex(origMaterials.walnutColor);
            tb.top.material.roughness = 0.58;
            tb.top.material.needsUpdate = true;
          }
        });
      }
      cafePropsGroup = buildCafeProps(id);
      scene.add(cafePropsGroup);
    }

    if (renderer) renderer.shadowMap.needsUpdate = true;
  };

  /** Swap canvas materials and placeholder plants once the background files arrive. */
  S.upgradeFromAssets = function () {
    richMats.forEach(({ mat, maps, extra }) => applyRich(mat, maps, extra));
    if (KG.assets && KG.assets.hdri && scene && renderer) {
      const pmrem = new T.PMREMGenerator(renderer);
      KG.assets.hdri.mapping = T.EquirectangularReflectionMapping;
      const next = pmrem.fromEquirectangular(KG.assets.hdri).texture;
      if (scene.environment && scene.environment.dispose) scene.environment.dispose();
      scene.environment = next;
      scene.environmentIntensity = isMobile ? 0.72 : 0.9;
      pmrem.dispose();
    }
    if (KG.assets && KG.assets.models && KG.assets.models.plant) {
      const pending = [];
      scene.traverse((o) => {
        if (o.userData && o.userData.plantSlot && !o.userData.plantSlot.done) pending.push(o);
      });
      pending.forEach((o) => {
        const slot = o.userData.plantSlot;
        const real = KG.assets.clone('plant');
        if (!real || !o.parent) return;
        real.scale.setScalar(slot.kind === 'pot' ? 1.55 * (slot.scale || 1) : 1.05);
        real.position.copy(o.position);
        real.rotation.copy(o.rotation);
        if (slot.kind === 'box') {
          real.traverse((n) => {
            if (n.isMesh && /pot|dirt/i.test(n.name)) n.visible = false;
          });
          real.position.y = 0.58;
        }
        real.userData.plantSlot = { done: true };
        o.parent.add(real);
        o.parent.remove(o);
      });
    }
    // Refresh base texture snapshot & re-apply active cafe theme so Poly Haven async load never overwrites ARAKU/other cafes!
    origMaterials = null;
    const activeCafe = KG.getActiveCafe && KG.getActiveCafe();
    if (activeCafe && activeCafe.theme) {
      S.applyCafeTheme(activeCafe.theme, activeCafe.id);
    }
    if (renderer) renderer.shadowMap.needsUpdate = true;
  };

  function buildCoins() {
    const spots = [
      { id: 'booth', x: -3.55, y: 0.16, z: -3.0 },
      { id: 'entrance', x: -2.35, y: 0.2, z: -10.15 },
      { id: 'kitchen', x: 1.85, y: 0.18, z: 13.15 },
    ];
    const found = (KG.engage && KG.engage.foundCoins && KG.engage.foundCoins()) || [];
    const gold = new T.MeshStandardMaterial({ color: 0xf6c65b, metalness: 1, roughness: 0.22, emissive: 0xf6c65b, emissiveIntensity: 0.45 });
    spots.forEach((spot) => {
      if (found.includes(spot.id)) return;
      const g = new T.Group();
      g.position.set(spot.x, spot.y, spot.z);
      g.add(new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.025, 24), gold));
      const glow = new T.Mesh(
        new T.SphereGeometry(0.16, 12, 10),
        new T.MeshBasicMaterial({ color: 0xf6c65b, transparent: true, opacity: 0.28, depthWrite: false })
      );
      g.add(glow);
      g.userData.coinId = spot.id;
      g.userData.baseY = spot.y;
      g.userData.spin = Math.random() * 6;
      coins.push(g);
      S.add(g, () => {
        if (KG.ui && KG.ui.foundCoin) KG.ui.foundCoin(spot.id, g);
      });
    });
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
    coins.forEach((g) => {
      if (!g.parent) return;
      g.userData.spin += dt * 1.8;
      g.rotation.y = g.userData.spin;
      g.position.y = g.userData.baseY + Math.sin(g.userData.spin * 1.5) * 0.035;
    });

    // Shadows only need refreshing a few times a second (people & dishes move slowly)
    if (++frame % 12 === 0) renderer.shadowMap.needsUpdate = true;

    renderer.render(scene, camera);
    cb.onFrame && cb.onFrame();
  }

  function onResize(container) {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
    if (seated && sheetOpen && !tween) frameSeatedForSheet();
  }
})();
