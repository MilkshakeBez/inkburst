/* Makes the pictures in levels/ from the design system's own drawings. The game never runs this: it
   is only needed after changing a level's look below. Needs Node and Playwright: node tools/bake-levels.js
   Each level is one of the design's five backdrops, one kind of pillar and a set of colours. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

/* The design system's zone colours (tokens.json) */
const KEYS = ['water-1', 'water-2', 'water-3', 'water-4', 'far', 'near', 'light', 'rock', 'rock-light', 'rock-shade', 'lip', 'accent', 'accent-2', 'puff', 'puff-shade', 'puff-line', 'speed-line'];
const set = s => Object.fromEntries(s.split(' ').map((c, i) => [KEYS[i], '#' + c]));
const Z = {
  reef: set('8ce6df 54cdd3 2fafc3 1f8fae 3fb6c4 1a7391 b8f2e6 6f8f96 a9c4b4 476879 ffe9b8 f2845c b777c9 fff6dc e6d3a9 6d5a4a 1c6f8c'),
  twilight: set('2f93a6 21748d 185a74 114561 1b647f 0d3850 3f9fb0 8a6147 b48559 5c3c33 f0c98a 5fb394 8f86d6 dfeeea a9c9cb 345a6b c4e8ec'),
  midnight: set('1b4766 143850 0f2a40 0b1e30 17405a 081826 23577a 46607a 6d8ba3 2b3e54 c9b4ff a67bea 5fd0dc 1c1a38 110f26 8f8bd0 8fc3d4'),
  rift: set('2a2350 43264f 5e294b 7d3143 3a2150 23142f ff9a4d 5b5068 8c7d96 382c46 ffb347 ff6b2c ffd15c 241733 150c20 a97fb8 8fc3d4'),
  trench: set('0c2734 091f2b 071823 05111a 0d2c3a 030b12 1d5560 2d6874 66b9bd 17404c a8fbef 6fe6dd d8d0b8 17223a 0b1322 6fb0bd 8fc3d4')
};
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const blend = (a, b, t) => Object.fromEntries(KEYS.map(k => [k, mix(a[k], b[k], t)]));
const WATER = ['water-1', 'water-2', 'water-3', 'water-4', 'far', 'near', 'light'];
const darker = (z, t) => ({ ...z, ...Object.fromEntries(WATER.map(k => [k, mix(z[k], '#000000', t)])) });
const rockOf = z => ({ rock: z.rock, 'rock-light': z['rock-light'], 'rock-shade': z['rock-shade'] });
const inkOf = z => ({ puff: z.puff, 'puff-shade': z['puff-shade'], 'puff-line': z['puff-line'], 'speed-line': z['speed-line'] });

const LEVELS = [
  { art: 'reef', pillar: 'reef', c: Z.reef },
  { art: 'twilight', pillar: 'coral', c: { ...Z.twilight, ...rockOf(Z.midnight) } },
  { art: 'reef', pillar: 'coral', c: { ...blend(Z.twilight, Z.midnight, .5), ...rockOf(Z.midnight), lip: '#f0c98a', accent: '#f2845c', 'accent-2': '#5fd0dc', ...inkOf(Z.twilight) } },
  { art: 'midnight', pillar: 'midnight', c: Z.midnight },
  { art: 'twilight', pillar: 'coral', c: { ...blend(Z.midnight, Z.trench, .45), ...rockOf(Z.midnight), lip: '#c9b4ff', accent: '#b777c9', 'accent-2': '#7deaf2', ...inkOf(Z.midnight) } },
  { art: 'trench', pillar: 'coral', c: { ...Z.trench, ...inkOf(Z.trench) } },
  { art: 'midnight', pillar: 'coral', c: { ...darker(Z.trench, .3), rock: '#2e3a5c', 'rock-light': '#5a6a96', 'rock-shade': '#1a2340', lip: '#c9b4ff', accent: '#a67bea', 'accent-2': '#6fe6dd' } },
  { art: 'trench', pillar: 'coral', c: { ...darker(blend(Z.trench, Z.rift, .5), .38), ...rockOf(Z.rift), lip: '#ffb347', accent: '#ff6b2c', 'accent-2': '#c98ad6', ...inkOf(Z.rift) } },
  { art: 'rift', pillar: 'rift', c: { ...darker(Z.rift, .3), light: Z.rift.light } },
  // The Earth's core: near-black rock above, glowing hotter the deeper it goes
  { art: 'rift', pillar: 'rift', c: { ...Z.rift, 'water-1': '#1c070c', 'water-2': '#3d0d10', 'water-3': '#701a0e', 'water-4': '#b23a0c', far: '#4a1010', near: '#170508', light: '#ffd15c',
    rock: '#40262a', 'rock-light': '#6e3d35', 'rock-shade': '#241418', lip: '#ffd15c', accent: '#ff6b2c', 'accent-2': '#ffe27a', puff: '#2a1418', 'puff-shade': '#170a0d', 'puff-line': '#ff9a4d', 'speed-line': '#ffcf8a' } }
];

/* Runs in the page, beside the design system */
async function make({ level, kind }) {
  const IA = window.InkAbyss, ART = window.ART, { SCALE: S, EXTRA, PUFF_N, PUFF_BOX, MAP } = ART, C = level.c;
  const bake = async (svg, box, scale) => (await ART.bake(svg.replace(/var\(--([\w-]+)\)/g, (m, n) => C[n] || m), box, scale)).c;

  /* Split a backdrop into still water, far and near, and make far and near loop without a seam. The
     first few shapes (count) run edge to edge, so they are mirrored; the rest are repeated. */
  function layers(zone) {
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + IA.backdrop(zone) + '</svg>', 'image/svg+xml');
    const kids = [...doc.documentElement.firstElementChild.children];
    const has = (el, n) => el.getAttribute('fill') === 'var(--' + n + ')' || el.getAttribute('stroke') === 'var(--' + n + ')';
    const f = kids.findIndex(k => has(k, 'far')), n = kids.findIndex(k => has(k, 'near')), str = a => a.map(k => k.outerHTML).join('');
    const loop = (part, count) => {
      const edge = str(part.slice(0, count)), items = str(part.slice(count));
      return '<clipPath id="half"><rect x="0" y="-200" width="360.5" height="1200"/></clipPath>' +
        '<g clip-path="url(#half)">' + edge + '</g><g transform="translate(720 0) scale(-1 1)"><g clip-path="url(#half)">' + edge + '</g></g>' +
        [-360, 0, 360, 720].map(dx => '<g transform="translate(' + dx + ' 0)">' + items + '</g>').join('');
    };
    const volcano = zone === 'rift';
    // The wreck appears once to a loop, its jellyfish in both halves
    const far = zone === 'twilight' ? str(kids.slice(f, n)) + '<g transform="translate(360 0)">' + str(kids.slice(f + 1, n)) + '</g>' : loop(kids.slice(f, n), volcano ? 7 : 1);
    return { water: str(kids.slice(0, f)), far, near: loop(kids.slice(n), volcano ? 2 : 1) };
  }

  /* The reef's rock pillar wearing the other corals the design system draws: branches and fans from
     the reef floor, tubes from the Midnight Abyss. kind picks which ones. */
  function coral(svg, kind) {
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
    return svg.replace(/<g stroke-linecap="round"><path d="M-22 ([\d.]+)v-22.*?<\/g><circle[^>]*\/><path[^>]*\/>/g, (_, y) => dress(+y));
  }

  const L = layers(level.art), sheet = (w, h) => { const c = ART.canvas(w, h); return [c, c.getContext('2d')]; };
  const back = await bake(L.water, [0, 0, 360, 640], S);
  const [land, g] = sheet(MAP.land.w, MAP.land.h);
  g.drawImage(await bake(L.far, [0, 0, 720, 640], S), 0, MAP.far.sy);
  g.drawImage(await bake(L.near + '<rect x="0" y="636" width="720" height="200" fill="var(--near)"/>', [0, 405, 720, 364], S), 0, MAP.near.sy);

  // Three pillars. Each is drawn at full length once and slid to fit any gap: ask for a gate whose
  // other half is far out of view.
  const [bits, b] = sheet(MAP.bits.w, MAP.bits.h), LEN = 640 + EXTRA, AWAY = 9000;
  const gate = (x, y, gap, k) => level.pillar === 'coral' ? coral(IA.gate('reef', x, y, gap), k) : IA.gate(level.pillar, x, y, gap);
  for (const [k, x] of [40, 171, 302].entries()) {
    b.drawImage(await bake(gate(x, (LEN + AWAY) / 2, AWAY - LEN, k).split('</g><g transform="translate(' + x + ' ' + AWAY)[0] + '</g>', [x - 44, 0, 88, LEN + 4], S), MAP.gates[k].top.sx, 0);
    b.drawImage(await bake(gate(x, (-EXTRA - AWAY) / 2, AWAY - EXTRA, k), [x - 44, -EXTRA - 4, 88, LEN + 4], S), MAP.gates[k].bottom.sx, 0);
  }
  for (const n of ['sink', 'speed']) { const m = MAP[n]; b.drawImage(await bake(IA.vfx(n), [m.x, m.y, m.w, m.h], m.sw / m.w), m.sx, m.sy); }
  // Six puffs to a row, so the picture stays inside every phone's size limit
  const puff = await bake(Array.from({ length: PUFF_N }, (_, i) => '<g transform="translate(' + (i % 6) * PUFF_BOX[2] + ' ' + Math.floor(i / 6) * PUFF_BOX[3] + ')">' + IA.puff(Math.min(.98, i / (PUFF_N - 1)), { dir: 27, line: 3.2 }) + '</g>').join(''),
    [PUFF_BOX[0], PUFF_BOX[1], PUFF_BOX[2] * 6, PUFF_BOX[3] * 3], 1.8);
  return { back: back.toDataURL('image/webp', .9), land: land.toDataURL('image/webp', .9), bits: bits.toDataURL('image/webp', .92), puff: puff.toDataURL('image/webp', .9) };
}

(async () => {
  const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', ttf: 'font/ttf', webp: 'image/webp', png: 'image/png' };
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURI(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(d); })).listen(0);
  await new Promise(ok => server.on('listening', ok));
  const browser = await chromium.launch(), only = process.argv.slice(2).map(Number); let total = 0;
  await Promise.all([0, 1, 2].map(async lane => {
    const page = await browser.newPage(); page.on('pageerror', e => console.log('ERROR', e.message));
    await page.goto('http://localhost:' + server.address().port + '/tools/bake.html');
    for (let i = lane; i < LEVELS.length; i += 3) {
      if (only.length && !only.includes(i + 1)) continue;
      const out = await page.evaluate(make, { level: LEVELS[i] });
      for (const k in out) { const d = Buffer.from(out[k].split(',')[1], 'base64'); total += d.length; fs.writeFileSync(path.join(root, 'levels', i + 1 + '-' + k + '.webp'), d); }
    }
  }));
  console.log('levels written,', Math.round(total / 1024), 'KB'); await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
