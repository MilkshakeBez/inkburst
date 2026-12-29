/* Loads the design system's art and pre-draws all of it once, before play.
   During a run the game only copies these finished pictures, which is what keeps it at 60fps. */
(function () {
  'use strict';
  const IA = window.InkAbyss;
  const root = getComputedStyle(document.documentElement);
  const MAX_SCALE = 2.5;   // canvas pixels per game pixel; more costs memory and barely shows
  const EXTRA = 130;       // spare art above and below the 640 tall play area, for taller phones

  // The design system's drawings name colours as var(--x). A picture can't see the page's
  // variables, so put the real token values in.
  const colour = n => root.getPropertyValue('--' + n).trim();
  const paint = s => s.replace(/var\(--([\w-]+)\)/g, (_, n) => colour(n));

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }

  async function loadImage(src) {
    const im = new Image(); im.src = src;
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Could not load ' + src)); });
    if (im.decode) await im.decode().catch(() => {});
    return im;
  }

  /* Draw SVG once into a canvas. box = [x, y, width, height] in game pixels. */
  async function bake(svg, box, scale) {
    const [x, y, w, h] = box, pw = Math.round(w * scale), ph = Math.round(h * scale);
    const doc = '<svg xmlns="http://www.w3.org/2000/svg" width="' + pw + '" height="' + ph + '" viewBox="' + box.join(' ') + '" preserveAspectRatio="none">' + paint(svg) + '</svg>';
    const url = URL.createObjectURL(new Blob([doc], { type: 'image/svg+xml' }));
    try {
      const im = await loadImage(url), c = canvas(pw, ph);
      c.getContext('2d').drawImage(im, 0, 0, pw, ph);
      return { c, x, y, w, h };
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- the levels' pictures ----------
     levels/ holds four finished pictures for each level, made by tools/bake-levels.js from the design
     system's drawings. MAP says where each part sits: s* in picture pixels, the rest in game pixels. */
  const SCALE = 2.5, PILLAR = 640 + EXTRA + 4, STEP = 224;
  const post = i => ({ sx: i * STEP, sy: 0, sw: 88 * SCALE, sh: PILLAR * SCALE });
  const MAP = {
    land: { w: 1800, h: 2518 }, bits: { w: 6 * STEP + 292, h: PILLAR * SCALE },
    water: { sx: 0, sy: 0, sw: 900, sh: 1600, x: 0, y: 0, w: 360, h: 640 },
    far: { sx: 0, sy: 0, sw: 1800, sh: 1600, x: 0, y: 0, w: 720, h: 640 },
    near: { sx: 0, sy: 1608, sw: 1800, sh: 910, x: 0, y: 405, w: 720, h: 364 },
    gates: [0, 1, 2].map(i => ({ top: post(i * 2), bottom: post(i * 2 + 1), w: 88, h: PILLAR })),
    sink: { sx: 6 * STEP + 4, sy: 0, sw: 276, sh: 132, x: -110, y: -140, w: 230, h: 110 },
    speed: { sx: 6 * STEP + 4, sy: 144, sw: 220, sh: 198, x: -92, y: -72, w: 180, h: 162 }
  };
  const PICTURES = ['back', 'land', 'bits', 'puff'], version = (document.currentScript.src.split('?')[1] || ''), files = {};
  // The files themselves are small, so all of them are kept; only the levels in use are unpacked
  const fetchLevel = n => files[n] || (files[n] = Promise.all(PICTURES.map(async k => {
    const r = await fetch('levels/' + (n + 1) + '-' + k + '.webp?' + version); if (!r.ok) throw new Error('Could not load level ' + (n + 1)); return r.blob();
  })).catch(e => { delete files[n]; throw e; }));
  async function unpack(blob) {        // createImageBitmap unpacks away from the game, so play does not stutter
    if (window.createImageBitmap) try { return await createImageBitmap(blob); } catch (e) {}
    const url = URL.createObjectURL(blob); try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
  }
  const openPicture = async (n, k) => unpack((await fetchLevel(n))[PICTURES.indexOf(k)]);

  /* Sprite sheets: cell layout from the design system's frames.json. trim is the part of the
     cell that is ever drawn on, so empty space is not kept in memory. */
  const CELL = [465, 480], PIVOT = [225, 247.5], COLS = 8, PPU = 1.5;
  const CLIPS = {
    idle:    { n: 48, fps: 30, trim: [101, 22, 249, 404] },
    tap:     { n: 43, fps: 60, trim: [67, 55, 348, 386] },
    fall:    { n: 25, fps: 30, trim: [48, 45, 340, 389] },
    panic:   { n: 27, fps: 60, trim: [58, 12, 330, 374] },
    impact:  { n: 56, fps: 60, trim: [29, 55, 397, 386], use: 40 }, // the last frames play after the freeze
    victory: { n: 27, fps: 30, trim: [66, 24, 320, 392] }
  };
  async function sheet(name, k) {
    const m = CLIPS[name], im = await loadImage('sprites/' + name + '.png'), [tx, ty, tw, th] = m.trim, n = m.use || m.n;
    const fw = Math.round(tw * k), fh = Math.round(th * k), c = canvas(fw * COLS, fh * Math.ceil(n / COLS)), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) {
      const col = i % COLS, row = Math.floor(i / COLS);
      g.drawImage(im, col * CELL[0] + tx, row * CELL[1] + ty, tw, th, col * fw, row * fh, fw, fh);
    }
    return { c, fw, fh, n, fps: m.fps, ox: (tx - PIVOT[0]) / PPU, oy: (ty - PIVOT[1]) / PPU, w: tw / PPU, h: th / PPU };
  }

  const PUFF_N = 18, PUFF_BOX = [-140, -14, 200, 200], BURST_N = 8, BURST_BOX = [-150, -60, 300, 170];

  async function depthMeter(scale) {
    // One empty line, one full line, the eye marker and the gold best marker; the game reveals the full line as it goes.
    const cut = (d, best) => { const s = IA.depthMeter({ depth: d, best }), a = s.indexOf('>') + 1, b = s.lastIndexOf('<g transform='); return [s.slice(a, b), s.slice(b, s.lastIndexOf('</svg>'))]; };
    const [empty] = cut(0), [full, eye] = cut(1e7), gold = cut(0, 100)[0].match(/<path d="M17 [^>]*>/)[0].replace(/M17 [\d.]+/, 'M17 10'), box = [0, 0, 34, 330];
    const [e, f, m, b] = await Promise.all([bake(empty, box, scale), bake(full, box, scale), bake(eye.replace(/translate\(16 [\d.]+\)/, 'translate(16 14)'), [0, 0, 34, 30], scale), bake(gold, [0, 0, 34, 20], scale)]);
    return { empty: e, full: f, eye: m, best: b };
  }

  /* The new-level banner as a picture, so the squid can swim in front of it */
  async function bannerArt(level, S) {
    const box = document.createElement('div'); box.innerHTML = IA.zoneBanner('reef');
    const small = 'LEVEL ' + (level - 1) + ' COMPLETE!', big = 'LEVEL ' + level;
    const p = await bake(box.querySelector('.ia-paper').outerHTML, [0, 0, 272, 92], S), g = p.c.getContext('2d');
    g.scale(S, S); g.textAlign = 'center';
    g.font = '14px "Abyss Caps"'; g.fillStyle = colour('paper-ink'); g.fillText(small, 136, 34);
    g.font = '30px "Abyss Caps"'; g.fillStyle = colour('outline'); g.fillText(big, 136, 67);
    p.x = -136; return p;
  }

  /* HUD numbers as a sheet: a row of outlines and a row of fills for each size. A whole number is
     drawn outlines first, so one figure's outline never covers the next figure. */
  function figures(S) {
    const sizes = { score: [64, 7], depth: [24, 5] }, chars = '0123456789m', out = {};
    for (const k in sizes) {
      const [size, stroke] = sizes[k], cw = Math.ceil(size * 1.3), ch = Math.ceil(size * 1.25), c = canvas(cw * chars.length * S, ch * 2 * S), g = c.getContext('2d');
      g.scale(S, S); g.font = size + 'px "Abyss Caps"'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = stroke;
      g.strokeStyle = colour('outline'); g.fillStyle = colour('foam');
      const adv = {};
      [...chars].forEach((t, i) => { adv[t] = g.measureText(t).width; g.strokeText(t, (i + .5) * cw, size); g.fillText(t, (i + .5) * cw, ch + size); });
      out[k] = { c, chars, adv, cw, ch, base: size };
    }
    return out;
  }

  async function load(scale) {
    await document.fonts.load('64px "Abyss Caps"', '0m');
    const S = Math.min(MAX_SCALE, scale), A = { scale: S, clips: {} };
    A.sweat = await bake(IA.vfx('sweat'), [-86, -130, 215, 70], S * .5);
    A.stars = await bake(IA.vfx('stars'), [-96, -106, 200, 62], S * .5);
    A.bubble = await bake(IA.bubble(0, 0, 7), [-9, -9, 18, 18], S);
    A.burst = await bake(Array.from({ length: BURST_N }, (_, i) => '<g transform="translate(' + i * BURST_BOX[2] + ' 0)">' + IA.vfx('burst', i / (BURST_N - 1)) + '</g>').join(''),
      [BURST_BOX[0], BURST_BOX[1], BURST_BOX[2] * BURST_N, BURST_BOX[3]], S * .5);
    A.meter = await depthMeter(S);
    A.figures = figures(S);
    // One sheet at a time, to keep the peak memory low on phones
    for (const name in CLIPS) A.clips[name] = await sheet(name, name === 'idle' || name === 'victory' ? 1 : Math.min(1, S / 3));
    return A;
  }

  window.ART = { load, bake, canvas, colour, bannerArt, fetchLevel, openPicture, MAP, SCALE, PUFF_N, PUFF_BOX, BURST_N, BURST_BOX, MAX_SCALE, EXTRA };
})();
