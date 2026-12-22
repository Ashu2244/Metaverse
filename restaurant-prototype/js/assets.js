/* =============================================================================
 * assets.js — Photoreal textures, HDRI lighting and GLB models
 * -----------------------------------------------------------------------------
 * CC0 sources:
 *   Poly Haven  — marble, wood, leather, velvet, potted plant, dining chair, HDRI
 *   tevy.dev    — restaurant chair, dining table, plants, rigged people
 * Phone builds load the lighter character LODs. If a file fails, the scene
 * keeps the previous procedural fallback.
 * ========================================================================== */
(function () {
  const T = THREE;
  const A = (KG.assets = { ready: false, maps: {}, models: {}, characters: {}, hdri: null });
  const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;

  function texLoader() {
    return new T.TextureLoader();
  }

  function loadTex(url, { color = true, repeat = [1, 1] } = {}) {
    return new Promise((resolve) => {
      texLoader().load(
        url,
        (t) => {
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.repeat.set(repeat[0], repeat[1]);
          t.anisotropy = mobile ? 4 : 8;
          if (color) t.colorSpace = T.SRGBColorSpace;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  function loadGltf(loader, url) {
    return new Promise((resolve) => {
      loader.load(url, resolve, undefined, () => resolve(null));
    });
  }

  function prepModel(gltf, { lift = 0 } = {}) {
    if (!gltf) return null;
    const root = gltf.scene || gltf.scenes[0];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = [].concat(o.material);
      mats.forEach((m) => {
        if (m.map) m.map.colorSpace = T.SRGBColorSpace;
        if (m.transparent && m.opacity < 1) m.depthWrite = false;
      });
    });
    if (lift) root.position.y += lift;
    return root;
  }

  A.load = async function (onProgress) {
    const steps = [];
    const mark = (label) => {
      steps.push(label);
      onProgress && onProgress(Math.min(0.92, steps.length / 18), label);
    };

    mark('Warm restaurant light…');
    A.hdri = await new Promise((resolve) => {
      new T.RGBELoader().load('assets/hdri/warm_restaurant_1k.hdr', resolve, undefined, () => resolve(null));
    });

    const maps = [
      ['marbleDiff', 'assets/textures/marble_01/marble_01_diff_1k.jpg', true, [3.2, 10]],
      ['marbleNor', 'assets/textures/marble_01/marble_01_nor_1k.jpg', false, [3.2, 10]],
      ['marbleRough', 'assets/textures/marble_01/marble_01_rough_1k.jpg', false, [3.2, 10]],
      ['woodDiff', 'assets/textures/wood_table_001/wood_table_001_diff_1k.jpg', true, [1.4, 1.1]],
      ['woodNor', 'assets/textures/wood_table_001/wood_table_001_nor_1k.jpg', false, [1.4, 1.1]],
      ['woodRough', 'assets/textures/wood_table_001/wood_table_001_rough_1k.jpg', false, [1.4, 1.1]],
      ['darkDiff', 'assets/textures/dark_wood/dark_wood_diff_1k.jpg', true, [1.2, 1.2]],
      ['darkNor', 'assets/textures/dark_wood/dark_wood_nor_1k.jpg', false, [1.2, 1.2]],
      ['darkRough', 'assets/textures/dark_wood/dark_wood_rough_1k.jpg', false, [1.2, 1.2]],
      ['velvetDiff', 'assets/textures/velour_velvet/velour_velvet_diff_1k.jpg', true, [2.2, 2.2]],
      ['velvetNor', 'assets/textures/velour_velvet/velour_velvet_nor_1k.jpg', false, [2.2, 2.2]],
      ['velvetRough', 'assets/textures/velour_velvet/velour_velvet_rough_1k.jpg', false, [2.2, 2.2]],
      ['leatherDiff', 'assets/textures/brown_leather/brown_leather_diff_1k.jpg', true, [2.4, 2.4]],
      ['leatherNor', 'assets/textures/brown_leather/brown_leather_nor_1k.jpg', false, [2.4, 2.4]],
      ['leatherRough', 'assets/textures/brown_leather/brown_leather_rough_1k.jpg', false, [2.4, 2.4]],
      ['plantAlpha', 'assets/models/potted_plant_02/textures/potted_plant_02_leaves_alpha_1k.png', false, [1, 1]],
    ];
    for (const [key, url, color, repeat] of maps) {
      mark('Loading surfaces…');
      A.maps[key] = await loadTex(url, { color, repeat });
    }
    if (A.maps.plantAlpha) {
      A.maps.plantAlpha.wrapS = A.maps.plantAlpha.wrapT = T.ClampToEdgeWrapping;
      A.maps.plantAlpha.colorSpace = T.NoColorSpace;
    }

    const basic = new T.GLTFLoader();
    mark('Bringing in the plants…');
    const plant = await loadGltf(basic, 'assets/models/potted_plant_02/potted_plant_02_1k.gltf');
    A.models.plant = prepModel(plant, { lift: 0.1 });
    if (A.models.plant && A.maps.plantAlpha) {
      A.models.plant.traverse((o) => {
        if (!o.isMesh || !/leaf/i.test(o.name)) return;
        const m = o.material;
        m.alphaMap = A.maps.plantAlpha;
        m.transparent = false;
        m.alphaTest = 0.35;
        m.side = T.DoubleSide;
        m.needsUpdate = true;
      });
    }

    mark('Setting the chairs…');
    const chair = await loadGltf(basic, 'assets/models/dining_chair_02/dining_chair_02_1k.gltf');
    A.models.leatherChair = prepModel(chair);

    A.ready = true;
    onProgress && onProgress(0.94, 'Placing the furniture…');
  };

  A.loadCompressed = async function (renderer, onProgress) {
    if (!T.MeshoptDecoder || !T.KTX2Loader) return;
    if (T.MeshoptDecoder.ready) await T.MeshoptDecoder.ready;
    const ktx2 = new T.KTX2Loader().setTranscoderPath('assets/basis/').detectSupport(renderer);
    const loader = new T.GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(T.MeshoptDecoder);

    const lod = mobile ? 'lod1' : 'lod0';
    const people = {
      walker: mobile ? 'assets/models/people/casual-walker-lod1.glb' : 'assets/models/people/casual-walker.glb',
      hiker: mobile ? 'assets/models/people/hiker.glb' : 'assets/models/people/hiker-lod0.glb',
      dog: mobile ? 'assets/models/people/dog-walker.glb' : 'assets/models/people/dog-walker-lod0.glb',
    };

    onProgress && onProgress(0.96, 'Welcoming the staff…');
    for (const [key, url] of Object.entries(people)) {
      const gltf = await loadGltf(loader, url);
      if (!gltf) continue;
      gltf.scene.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });
      A.characters[key] = gltf;
    }

    onProgress && onProgress(0.98, 'Finishing the tables…');
    const chair = await loadGltf(loader, 'assets/models/furniture/restaurant-chair.glb');
    A.models.velvetChair = prepModel(chair);

    ktx2.dispose();
  };

  A.clone = function (key) {
    const src = A.models[key];
    return src ? src.clone(true) : null;
  };
})();
