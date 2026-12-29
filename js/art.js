/* Loads the design system's art and pre-draws all of it once, before play.
   During a run the game only copies these finished pictures, which is what keeps it at 60fps. */
(function () {
  'use strict';
  const IA = window.InkAbyss;
  // One set of colours for each zone, read from css/tokens.css
  const roots = {}, root = zone => roots[zone] || (roots[zone] = (() => { const e = document.createElement('i'); e.hidden = true; e.dataset.theme = zone; document.body.append(e); return getComputedStyle(e); })());
  const MAX_SCALE = 2.5;   // canvas pixels per game pixel; more costs memory and barely shows
  const EXTRA = 130;       // spare art above and below the 640 tall play area, for taller phones

  // The design system's drawings name colours as var(--x). A picture can't see the page's
  // variables, so put the real token values in.
  const colour = (n, zone) => root(zone || 'reef').getPropertyValue('--' + n).trim();
  const paint = (s, zone) => s.replace(/var\(--([\w-]+)\)/g, (_, n) => colour(n, zone));

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }

  async function loadImage(src) {
    const im = new Image(); im.src = src;
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Could not load ' + src)); });
    if (im.decode) await im.decode().catch(() => {});
    return im;
  }

  /* Draw SVG once into a canvas. box = [x, y, width, height] in game pixels. */
  async function bake(svg, box, scale, zone) {
    const [x, y, w, h] = box, pw = Math.round(w * scale), ph = Math.round(h * scale);
    const doc = '<svg xmlns="http://www.w3.org/2000/svg" width="' + pw + '" height="' + ph + '" viewBox="' + box.join(' ') + '" preserveAspectRatio="none">' + paint(svg, zone) + '</svg>';
    const url = URL.createObjectURL(new Blob([doc], { type: 'image/svg+xml' }));
    try {
      const im = await loadImage(url), c = canvas(pw, ph);
      c.getContext('2d').drawImage(im, 0, 0, pw, ph);
      return { c, x, y, w, h };
    } finally { URL.revokeObjectURL(url); }
  }

  /* The backdrop arrives as one drawing. Split it into still water, far and near, and make
     far and near wide enough to loop. Only the ridges are mirrored, so nothing swims backwards. */
  function layers(zone) {
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + IA.backdrop(zone) + '</svg>', 'image/svg+xml');
    const kids = [...doc.documentElement.firstElementChild.children];
    const has = (el, n) => el.getAttribute('fill') === 'var(--' + n + ')' || el.getAttribute('stroke') === 'var(--' + n + ')';
    const f = kids.findIndex(k => has(k, 'far')), n = kids.findIndex(k => has(k, 'near'));
    const str = a => a.map(k => k.outerHTML).join('');
    const loop = part => {
      const ridge = part[0].outerHTML, items = str(part.slice(1));
      return '<clipPath id="half"><rect x="0" y="-200" width="360.5" height="1200"/></clipPath>' +
        '<g clip-path="url(#half)">' + ridge + '</g><g transform="translate(720 0) scale(-1 1)"><g clip-path="url(#half)">' + ridge + '</g></g>' +
        [-360, 0, 360, 720].map(dx => '<g transform="translate(' + dx + ' 0)">' + items + '</g>').join('');
    };
    // The Twilight Drop's far layer is a shipwreck and two jellyfish: one wreck to a loop, jellyfish in both halves
    const far = zone === 'twilight' ? str(kids.slice(f, n)) + '<g transform="translate(360 0)">' + str(kids.slice(f + 1, n)) + '</g>' : loop(kids.slice(f, n));
    return { water: str(kids.slice(0, f)), far, near: loop(kids.slice(n)) };
  }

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

  async function depthMeter(best, scale) {
    // One empty line, one full line and the eye marker; the game reveals the full line as it goes.
    const cut = d => { const s = IA.depthMeter({ depth: d, best }), a = s.indexOf('>') + 1, b = s.lastIndexOf('<g transform='); return [s.slice(a, b), s.slice(b, s.lastIndexOf('</svg>'))]; };
    const [empty] = cut(0), [full, eye] = cut(1e7), box = [0, 0, 34, 330];
    const marker = eye.replace(/translate\(16 [\d.]+\)/, 'translate(16 14)');
    const [e, f, m] = await Promise.all([bake(empty, box, scale), bake(full, box, scale), bake(marker, [0, 0, 34, 30], scale)]);
    return { empty: e, full: f, eye: m };
  }

  /* Level 2's pillars: the reef's rock in the design system's deeper rock colours, wearing the other
     corals the design system draws (branches and fans from the reef floor, tubes from the Midnight Abyss) */
  function darkCoral(svg, kind) {
    const O = 'var(--outline)', floor = IA.backdrop('reef');
    const piece = at => { const i = floor.indexOf('<g transform="translate(' + at); return floor.slice(floor.indexOf('>', i) + 1, floor.indexOf('</g>', i)); };
    const shapes = { branch: [piece('334 632'), 'var(--accent)', 8, .5], fan: [piece('52 622'), 'var(--accent)', 4.6, .5] };
    const grow = (name, x, y, c, size) => {        // an ink outline behind, then the coral itself
      const [art, was, w, k] = shapes[name], z = k * (size || 1), own = art.split('var(--near)').join(c);
      const line = own.split(was).join(O).replace('stroke-width="' + w + '"', 'stroke-width="' + (w + 5 / z) + '"');
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + z + ')">' + line + own.split(was).join(c) + '</g>';
    };
    const tubes = (x, y, a, b) => [[-7, 0, 8, a], [8, 10, 6, b], [6, -10, 5, a]].map(([dx, dy, r, c]) =>
      '<circle cx="' + (x + dx) + '" cy="' + (y + dy) + '" r="' + r + '" fill="' + c + '" stroke="' + O + '" stroke-width="2.4"/><circle cx="' + (x + dx) + '" cy="' + (y + dy) + '" r="' + r * .36 + '" fill="' + O + '"/>').join('');
    const A = 'var(--accent)', B = 'var(--accent-2)';
    const dress = [
      y => grow('branch', -15, y + 2, B) + tubes(15, y + 42, A, A),
      y => grow('fan', -14, y - 8, A) + grow('branch', 17, y + 58, B, .8),
      y => tubes(-15, y - 8, B, A) + grow('fan', 14, y + 46, B, .9)
    ][kind];
    return svg.replace(/<g stroke-linecap="round"><path d="M-22 ([\d.]+)v-22.*?<\/g><circle[^>]*\/><path[^>]*\/>/g, (_, y) => dress(+y))
      .replace(/var\(--(rock[\w-]*)\)/g, (_, n) => colour(n, 'midnight'));
  }

  /* Everything that changes colour from one zone to the next */
  async function zoneArt(zone, S) {
    const L = layers(zone), Z = {}, LEN = 640 + EXTRA, AWAY = 9000;
    const farTop = zone === 'twilight' ? 150 : 195;
    Z.water = await bake(L.water, [0, 0, 360, 640], S, zone);
    Z.far = await bake(L.far, [0, farTop, 720, 640 - farTop], S, zone);
    Z.near = await bake(L.near + '<rect x="0" y="636" width="720" height="200" fill="var(--near)"/>', [0, 405, 720, 235 + EXTRA], S, zone);
    Z.sink = await bake(IA.vfx('sink'), [-110, -140, 230, 110], S * .5, zone);
    Z.speed = await bake(IA.vfx('speed'), [-92, -72, 180, 162], S * .5, zone);
    // Six puffs to a row, so the picture stays inside every phone's size limit
    Z.puff = await bake(Array.from({ length: PUFF_N }, (_, i) => '<g transform="translate(' + (i % 6) * PUFF_BOX[2] + ' ' + Math.floor(i / 6) * PUFF_BOX[3] + ')">' + IA.puff(Math.min(.98, i / (PUFF_N - 1)), { dir: 27, line: 3.2 }) + '</g>').join(''),
      [PUFF_BOX[0], PUFF_BOX[1], PUFF_BOX[2] * 6, PUFF_BOX[3] * 3], S * .72, zone);
    // Three variants. Each pillar is drawn at full length once and slid to fit any gap.
    // A pillar is drawn by asking for a gate whose other half is far out of view.
    Z.gates = [];
    const gate = (x, y, gap, kind) => zone === 'twilight' ? darkCoral(IA.gate('reef', x, y, gap), kind) : IA.gate(zone, x, y, gap);
    for (const [kind, x] of [40, 171, 302].entries()) Z.gates.push({
      top: await bake(gate(x, (LEN + AWAY) / 2, AWAY - LEN, kind).split('</g><g transform="translate(' + x + ' ' + AWAY)[0] + '</g>', [x - 44, 0, 88, LEN + 4], S, zone),
      bottom: await bake(gate(x, (-EXTRA - AWAY) / 2, AWAY - EXTRA, kind), [x - 44, -EXTRA - 4, 88, LEN + 4], S, zone),
      w: 88, h: LEN + 4
    });
    return Z;
  }

  /* The new-level banner as a picture, so the squid can swim in front of it */
  async function bannerArt(zone, S, level) {
    const box = document.createElement('div'); box.innerHTML = IA.zoneBanner(zone);
    const small = 'LEVEL ' + (level - 1) + ' COMPLETE!', big = 'LEVEL ' + level;
    const p = await bake(box.querySelector('.ia-paper').outerHTML, [0, 0, 272, 92], S, zone), g = p.c.getContext('2d');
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
    const S = Math.min(MAX_SCALE, scale), A = { scale: S, zones: [], clips: {} };
    A.sweat = await bake(IA.vfx('sweat'), [-86, -130, 215, 70], S * .5);
    A.stars = await bake(IA.vfx('stars'), [-96, -106, 200, 62], S * .5);
    A.bubble = await bake(IA.bubble(0, 0, 7), [-9, -9, 18, 18], S);
    A.burst = await bake(Array.from({ length: BURST_N }, (_, i) => '<g transform="translate(' + i * BURST_BOX[2] + ' 0)">' + IA.vfx('burst', i / (BURST_N - 1)) + '</g>').join(''),
      [BURST_BOX[0], BURST_BOX[1], BURST_BOX[2] * BURST_N, BURST_BOX[3]], S * .5);
    A.meters = []; for (const l of window.LEVELS) A.meters.push(await depthMeter(0, S));
    A.figures = figures(S);
    for (const l of window.LEVELS) { const Z = await zoneArt(l.zone, S); Z.banner = await bannerArt(l.zone, S, A.zones.length + 1); A.zones.push(Z); }
    // One sheet at a time, to keep the peak memory low on phones
    for (const name in CLIPS) A.clips[name] = await sheet(name, name === 'idle' || name === 'victory' ? 1 : Math.min(1, S / 3));
    return A;
  }

  window.ART = { load, bake, canvas, colour, depthMeter, PUFF_N, PUFF_BOX, BURST_N, BURST_BOX, MAX_SCALE, EXTRA };
})();
