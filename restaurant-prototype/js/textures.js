/* =============================================================================
 * textures.js — Procedural canvas textures
 * -----------------------------------------------------------------------------
 * All surfaces are painted at runtime on <canvas> so the prototype needs zero
 * image downloads. Each helper returns a THREE.CanvasTexture ready to use.
 * ========================================================================== */
(function () {
  const T = THREE;
  const Tex = (KG.textures = {});

  /** Deterministic pseudo-random generator so textures look identical on reload. */
  function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  }

  function toTexture(canvas, { repeat = [1, 1], color = true } = {}) {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  /** Fine speckle noise, used to break up flat colours. */
  function speckle(ctx, w, h, count, alpha, rand) {
    for (let i = 0; i < count; i++) {
      const v = rand() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rand()})`;
      ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
    }
  }

  /** Draws wavy wood-grain lines inside a rectangle. */
  function grain(ctx, x, y, w, h, rand, dark = 'rgba(40,20,8,', lines = 14) {
    for (let i = 0; i < lines; i++) {
      const gy = y + rand() * h;
      const amp = 1 + rand() * 3;
      const freq = 0.01 + rand() * 0.03;
      const phase = rand() * 10;
      ctx.strokeStyle = dark + (0.08 + rand() * 0.18) + ')';
      ctx.lineWidth = 0.6 + rand() * 1.6;
      ctx.beginPath();
      for (let gx = x; gx <= x + w; gx += 6) {
        const yy = gy + Math.sin(gx * freq + phase) * amp + Math.sin(gx * freq * 3.1) * amp * 0.3;
        gx === x ? ctx.moveTo(gx, yy) : ctx.lineTo(gx, yy);
      }
      ctx.stroke();
    }
    // a knot now and then
    if (rand() > 0.92) {
      const kx = x + rand() * w;
      const ky = y + h / 2;
      const g = ctx.createRadialGradient(kx, ky, 1, kx, ky, h * 0.35);
      g.addColorStop(0, 'rgba(50,25,10,0.55)');
      g.addColorStop(1, 'rgba(50,25,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(kx, ky, h * 0.6, h * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Herringbone-free classic plank floor (oak). */
  Tex.woodFloor = function () {
    const [c, ctx] = makeCanvas(1024, 1024);
    const rand = rng(7);
    const rows = 8;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 300;
      while (x < 1024) {
        const len = 260 + rand() * 280;
        const tone = 120 + rand() * 40;
        ctx.fillStyle = `rgb(${tone + 30},${tone - 10},${tone - 55})`;
        ctx.fillRect(x, r * rh, len, rh);
        grain(ctx, x, r * rh, len, rh, rand, 'rgba(60,30,10,', 18);
        // plank seams
        ctx.fillStyle = 'rgba(25,12,5,0.85)';
        ctx.fillRect(x, r * rh, 2, rh);
        x += len;
      }
      ctx.fillStyle = 'rgba(25,12,5,0.9)';
      ctx.fillRect(0, r * rh, 1024, 2);
    }
    speckle(ctx, 1024, 1024, 9000, 0.08, rand);
    return toTexture(c, { repeat: [7, 5] });
  };

  /** Darker walnut for table tops and counter fronts. */
  Tex.walnut = function () {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = rng(21);
    ctx.fillStyle = '#4a2c1c';
    ctx.fillRect(0, 0, 512, 512);
    grain(ctx, 0, 0, 512, 512, rand, 'rgba(25,10,4,', 45);
    grain(ctx, 0, 0, 512, 512, rand, 'rgba(140,90,55,', 18);
    speckle(ctx, 512, 512, 3000, 0.06, rand);
    return toTexture(c);
  };

  /** Exposed red brick for the feature wall. */
  Tex.brick = function () {
    const [c, ctx] = makeCanvas(1024, 1024);
    const rand = rng(3);
    ctx.fillStyle = '#6f675e'; // mortar
    ctx.fillRect(0, 0, 1024, 1024);
    const bw = 128, bh = 52, m = 6;
    for (let row = 0; row * bh < 1024; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col * bw < 1024 + bw; col++) {
        const x = col * bw + off + m / 2;
        const y = row * bh + m / 2;
        const r = 120 + rand() * 50, g = 55 + rand() * 25, b = 40 + rand() * 20;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, bw - m, bh - m);
        // soot / variation gradient on each brick
        const grd = ctx.createLinearGradient(x, y, x + bw, y + bh);
        grd.addColorStop(0, `rgba(0,0,0,${rand() * 0.25})`);
        grd.addColorStop(1, `rgba(255,220,180,${rand() * 0.12})`);
        ctx.fillStyle = grd;
        ctx.fillRect(x, y, bw - m, bh - m);
      }
    }
    speckle(ctx, 1024, 1024, 26000, 0.18, rand);
    return toTexture(c, { repeat: [3, 1.2] });
  };

  /** Warm limewash plaster for side walls. */
  Tex.plaster = function () {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = rng(11);
    ctx.fillStyle = '#d9c2a3';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = rand() * 512, y = rand() * 512, r = 20 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const light = rand() > 0.5;
      g.addColorStop(0, light ? 'rgba(255,245,225,0.10)' : 'rgba(120,90,60,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(ctx, 512, 512, 6000, 0.07, rand);
    return toTexture(c, { repeat: [4, 2] });
  };

  /** Subtle woven fabric for chair cushions. */
  Tex.fabric = function (hex) {
    const [c, ctx] = makeCanvas(128, 128);
    const rand = rng(5);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 2) {
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      ctx.fillRect(i, 0, 1, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, i, 128, 1);
    }
    speckle(ctx, 128, 128, 800, 0.1, rand);
    return toTexture(c, { repeat: [2, 2] });
  };

  /** Dusk city skyline seen through the windows (emissive). */
  Tex.windowView = function () {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = rng(42);
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#1b2346');
    sky.addColorStop(0.55, '#6a4a7a');
    sky.addColorStop(0.8, '#e08a5a');
    sky.addColorStop(1, '#f3b06b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);
    // distant buildings
    for (let i = 0; i < 26; i++) {
      const w = 20 + rand() * 50, h = 80 + rand() * 230, x = rand() * 512;
      ctx.fillStyle = `rgba(${20 + rand() * 20},${18 + rand() * 15},${35 + rand() * 20},0.95)`;
      ctx.fillRect(x, 512 - h, w, h);
      for (let wy = 512 - h + 8; wy < 505; wy += 12) {
        for (let wx = x + 4; wx < x + w - 4; wx += 9) {
          if (rand() > 0.6) {
            ctx.fillStyle = `rgba(255,${190 + rand() * 50},${110 + rand() * 60},${0.5 + rand() * 0.5})`;
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }
    // bokeh street lights
    for (let i = 0; i < 40; i++) {
      const x = rand() * 512, y = 420 + rand() * 90, r = 4 + rand() * 12;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,210,140,0.9)');
      g.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Text sign rendered to texture (used for the neon logo). */
  Tex.neonSign = function (text, sub) {
    const [c, ctx] = makeCanvas(1024, 256);
    ctx.clearRect(0, 0, 1024, 256);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#7dffb0';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#d9ffe8';
    ctx.font = 'italic 700 112px "Playfair Display", Georgia, serif';
    ctx.fillText(text, 512, 110);
    ctx.shadowColor = '#ffc46b';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffe2b0';
    ctx.font = '600 34px "Poppins", Arial, sans-serif';
    ctx.fillText(sub, 512, 205);
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Chalkboard with today's specials. */
  Tex.chalkboard = function (lines) {
    const [c, ctx] = makeCanvas(512, 640);
    const rand = rng(9);
    ctx.fillStyle = '#1f2a24';
    ctx.fillRect(0, 0, 512, 640);
    speckle(ctx, 512, 640, 5000, 0.12, rand);
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, 512, 640);
    ctx.fillStyle = '#f4f0e6';
    ctx.textAlign = 'center';
    ctx.font = 'italic 700 54px "Playfair Display", Georgia, serif';
    ctx.fillText("Today's Menu", 256, 90);
    ctx.font = '500 30px "Poppins", Arial, sans-serif';
    lines.forEach((l, i) => {
      ctx.textAlign = 'left';
      ctx.fillText(l[0], 44, 170 + i * 78);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd28a';
      ctx.fillText(l[1], 470, 170 + i * 78);
      ctx.fillStyle = '#f4f0e6';
    });
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Small folded table menu card ("tent card"). */
  Tex.menuCard = function () {
    const [c, ctx] = makeCanvas(256, 320);
    const g = ctx.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, '#24513a');
    g.addColorStop(1, '#173726');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#e8c27a';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 228, 292);
    ctx.fillStyle = '#f7e7c4';
    ctx.textAlign = 'center';
    ctx.font = 'italic 700 58px "Playfair Display", Georgia, serif';
    ctx.fillText('Menu', 128, 150);
    ctx.font = '600 20px "Poppins", Arial, sans-serif';
    ctx.fillStyle = '#e8c27a';
    ctx.fillText('TAP TO OPEN', 128, 210);
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Abstract framed artwork for the walls. */
  Tex.art = function (seed, palette) {
    const [c, ctx] = makeCanvas(256, 320);
    const rand = rng(seed);
    ctx.fillStyle = palette[0];
    ctx.fillRect(0, 0, 256, 320);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = palette[1 + (i % (palette.length - 1))];
      ctx.globalAlpha = 0.65 + rand() * 0.35;
      ctx.beginPath();
      if (rand() > 0.5) ctx.arc(rand() * 256, rand() * 320, 20 + rand() * 80, 0, Math.PI * 2);
      else ctx.ellipse(rand() * 256, rand() * 320, 30 + rand() * 90, 10 + rand() * 40, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return toTexture(c);
  };

  // ---------------------------------------------------------------------------
  // Kitchen Garden look (matched to the restaurant's photos)
  // ---------------------------------------------------------------------------

  /** Large white/grey marble floor tiles with veins and grout lines. */
  Tex.marble = function () {
    const [c, ctx] = makeCanvas(1024, 1024);
    const rand = rng(17);
    const tile = 512; // 2×2 tiles per texture repeat
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const x0 = tx * tile, y0 = ty * tile;
        const base = 222 + rand() * 18;
        ctx.fillStyle = `rgb(${base},${base - 2},${base - 6})`;
        ctx.fillRect(x0, y0, tile, tile);
        // cloudy patches
        for (let i = 0; i < 30; i++) {
          const x = x0 + rand() * tile, y = y0 + rand() * tile, r = 30 + rand() * 120;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(150,150,145,${0.05 + rand() * 0.07})`);
          g.addColorStop(1, 'rgba(150,150,145,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        // veins
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, tile, tile);
        ctx.clip();
        for (let v = 0; v < 4; v++) {
          ctx.strokeStyle = `rgba(95,95,92,${0.18 + rand() * 0.3})`;
          ctx.lineWidth = 0.6 + rand() * 1.8;
          ctx.beginPath();
          let x = x0 + rand() * tile, y = y0;
          ctx.moveTo(x, y);
          while (y < y0 + tile) {
            x += (rand() - 0.5) * 40;
            y += 10 + rand() * 30;
            ctx.lineTo(x, y);
            if (rand() > 0.85) { // branch
              ctx.moveTo(x, y);
              ctx.lineTo(x + (rand() - 0.5) * 120, y + rand() * 80);
              ctx.moveTo(x, y);
            }
          }
          ctx.stroke();
        }
        ctx.restore();
        // grout
        ctx.fillStyle = 'rgba(120,118,112,0.9)';
        ctx.fillRect(x0, y0, tile, 3);
        ctx.fillRect(x0, y0, 3, tile);
      }
    }
    speckle(ctx, 1024, 1024, 5000, 0.05, rand);
    return toTexture(c, { repeat: [4.5, 11] });
  };

  /** Artificial-grass wall / ceiling covering. `tint` shifts the hue (e.g. orange panels). */
  Tex.grass = function (tint = [70, 120, 40], seed = 23, repeat = [6, 2]) {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = rng(seed);
    ctx.fillStyle = `rgb(${tint[0] * 0.35},${tint[1] * 0.35},${tint[2] * 0.35})`;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      const x = rand() * 512, y = rand() * 512;
      const len = 3 + rand() * 7;
      const a = rand() * Math.PI * 2;
      const k = 0.55 + rand() * 0.75;
      ctx.strokeStyle = `rgb(${Math.min(255, tint[0] * k)},${Math.min(255, tint[1] * k)},${Math.min(255, tint[2] * k)})`;
      ctx.lineWidth = 0.8 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    return toTexture(c, { repeat });
  };

  /** Grey-washed vertical wooden boards (left wall in the photos). */
  Tex.greyBoards = function () {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = rng(31);
    const bw = 64;
    for (let x = 0; x < 512; x += bw) {
      const tone = 120 + rand() * 25;
      ctx.fillStyle = `rgb(${tone},${tone - 4},${tone - 10})`;
      ctx.fillRect(x, 0, bw, 512);
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(Math.PI / 2);
      grain(ctx, 0, -bw, 512, bw, rand, 'rgba(60,55,50,', 8);
      ctx.restore();
      ctx.fillStyle = 'rgba(40,36,32,0.8)';
      ctx.fillRect(x, 0, 3, 512);
    }
    // horizontal board joints
    for (let y = 128; y < 512; y += 128) {
      ctx.fillStyle = 'rgba(40,36,32,0.6)';
      ctx.fillRect(0, y, 512, 2);
    }
    return toTexture(c, { repeat: [3, 1] });
  };

  /** Light grey textured horizontal wall panels (right wall). */
  Tex.stonePanel = function () {
    const [c, ctx] = makeCanvas(512, 128);
    const rand = rng(41);
    ctx.fillStyle = '#b9b9b6';
    ctx.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '90,90,90'},${0.08 + rand() * 0.12})`;
      ctx.lineWidth = 1 + rand() * 3;
      ctx.beginPath();
      const y = rand() * 128;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + (rand() - 0.5) * 30, 340, y + (rand() - 0.5) * 30, 512, y + (rand() - 0.5) * 20);
      ctx.stroke();
    }
    speckle(ctx, 512, 128, 3000, 0.12, rand);
    return toTexture(c, { repeat: [2, 1] });
  };

  /** Black tufted leather (booth seats). */
  Tex.leather = function () {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = rng(51);
    ctx.fillStyle = '#17171a';
    ctx.fillRect(0, 0, 256, 256);
    const s = 64;
    for (let y = -s; y < 256 + s; y += s / 2) {
      for (let x = ((y / (s / 2)) % 2) * (s / 2) - s; x < 256 + s; x += s) {
        const g = ctx.createRadialGradient(x, y, 2, x, y, s * 0.6);
        g.addColorStop(0, 'rgba(0,0,0,0.6)');
        g.addColorStop(0.15, 'rgba(70,70,75,0.35)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - s, y - s, s * 2, s * 2);
        ctx.fillStyle = '#050505';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    speckle(ctx, 256, 256, 1500, 0.08, rand);
    return toTexture(c, { repeat: [2, 2] });
  };

  /** Deep red velvet upholstery. */
  Tex.velvet = function () {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = rng(61);
    ctx.fillStyle = '#8e1a2c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) {
      const x = rand() * 256, y = rand() * 256, r = 30 + rand() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(200,60,80,0.1)' : 'rgba(40,0,10,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(ctx, 256, 256, 4000, 0.08, rand);
    return toTexture(c);
  };

  /** Rough reclaimed-wood planter box planks. */
  Tex.crateWood = function () {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = rng(71);
    for (let y = 0; y < 256; y += 64) {
      const tone = 110 + rand() * 40;
      ctx.fillStyle = `rgb(${tone + 25},${tone - 10},${tone - 50})`;
      ctx.fillRect(0, y, 256, 64);
      grain(ctx, 0, y, 256, 64, rand, 'rgba(40,20,8,', 10);
      ctx.fillStyle = 'rgba(30,15,5,0.85)';
      ctx.fillRect(0, y, 256, 3);
    }
    return toTexture(c);
  };

  /** Back-lit yellow sign like the restaurant's front facade. */
  Tex.litSign = function (text, sub) {
    const [c, ctx] = makeCanvas(1024, 220);
    ctx.fillStyle = '#121212';
    ctx.fillRect(0, 0, 1024, 220);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fff27a';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#fff6a8';
    ctx.font = '700 104px "Comic Sans MS", "Segoe Print", "Poppins", sans-serif';
    ctx.fillText(text.toUpperCase(), 512, 100);
    ctx.shadowBlur = 10;
    ctx.font = '600 28px "Poppins", Arial, sans-serif';
    ctx.fillText(sub, 860, 182);
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Small payment / delivery stickers for the counter front. */
  Tex.sticker = function (label, bg, fg) {
    const [c, ctx] = makeCanvas(256, 160);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 46px "Poppins", Arial, sans-serif';
    ctx.fillText(label, 128, 80);
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /** Over-exposed daytime street seen through the glass entrance. */
  Tex.daylightStreet = function () {
    const [c, ctx] = makeCanvas(512, 320);
    const rand = rng(81);
    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#eef4f8');
    sky.addColorStop(0.55, '#fbf8f0');
    sky.addColorStop(1, '#d9d6cf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 320);
    // hazy trees across the road
    for (let i = 0; i < 18; i++) {
      const x = rand() * 512, y = 130 + rand() * 40, r = 30 + rand() * 40;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(150,175,140,0.55)');
      g.addColorStop(1, 'rgba(150,175,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // building facades opposite
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(${200 + rand() * 30},${195 + rand() * 30},${185 + rand() * 30},0.7)`;
      const x = i * 90 + rand() * 20, h = 60 + rand() * 50;
      ctx.fillRect(x, 200 - h, 70, h);
    }
    // road + parked car silhouettes
    ctx.fillStyle = 'rgba(170,168,160,0.8)';
    ctx.fillRect(0, 215, 512, 105);
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 170 + rand() * 30;
      ctx.fillStyle = `rgba(${120 + rand() * 60},${120 + rand() * 50},${130 + rand() * 50},0.55)`;
      ctx.beginPath();
      ctx.roundRect(x, 220, 110, 34, 10);
      ctx.roundRect(x + 20, 202, 66, 24, 8);
      ctx.fill();
    }
    const t = toTexture(c);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  };

  /**
   * Real photo texture (wall murals). Needs a local server — browsers block
   * WebGL from reading images when index.html is opened via file://.
   */
  Tex.photo = function (url, onError) {
    const t = new T.TextureLoader().load(url, undefined, undefined, onError);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  /** Soft radial sprite used for steam & sparkles. */
  Tex.softDot = function () {
    const [c, ctx] = makeCanvas(64, 64);
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  };

  /** White soft-edged ellipse (tint with material colour): light pools & contact shadows. */
  let radialTex;
  Tex.radial = function () {
    if (radialTex) return radialTex;
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    radialTex = new T.CanvasTexture(c);
    return radialTex;
  };

  /** White → transparent vertical fade (opaque at the bottom edge) for corner occlusion. */
  let fadeTex;
  Tex.fade = function () {
    if (fadeTex) return fadeTex;
    const [c, ctx] = makeCanvas(4, 128);
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    fadeTex = new T.CanvasTexture(c);
    return fadeTex;
  };
})();
