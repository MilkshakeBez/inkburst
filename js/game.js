/* The game: input, movement, gates, collision, score, and drawing each frame. */
(async function () {
  'use strict';
  const $ = id => document.getElementById(id), IA = window.InkAbyss, ART = window.ART, F = window.FIXED, LEVELS = window.LEVELS, live = window.TUNE.live;
  const stage = $('stage'), world = $('world'), P = window.Painter(world);
  let lv = 0, V = live[0];                               // the level being played, and its settings
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const W = 360, H = 640, SX = 124, SIZE = .5;          // play area, squid's place and size
  const MENU = { x: 172, y: 362, size: .84 };           // moved and enlarged on a sideways phone
  const HIT = { r: 18, ax: 2, ay: -5, bx: 10, by: -28 }; // capsule 36 wide, 60 long, along the body
  const LIP = 39, BODY = 35, FLOOR = 622;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- fit the screen ----------
     The play area is the same on every screen, so the game is equally hard everywhere.
     A computer gets a margin of reef around it, and the TUNE panel docked beside it.
     A phone on its side fills the whole screen: the same rules and sizes, but you see further. */
  const SIDE = 344, fingers = matchMedia('(pointer: coarse)').matches;
  let docked = false, sideways = false,
    VW = W, left = 0, right = W, HK = 1,      // width of the view, and its edges in game pixels
    S = 2, cap = ART.MAX_SCALE, oy = 0, VH = H, hud = 28, inset = 0;
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    sideways = vh < 560 && vw > vh * 1.2;
    const framed = (vh - 48) * W / H;
    docked = vh >= 560 && (vw - framed) / 2 >= SIDE;
    const tall = docked || sideways ? H : clamp(vh / (vw / W), H, H + ART.EXTRA * 2);
    const w = sideways ? vw : docked ? framed : Math.min(vw, vh * W / tall), k = sideways ? vh / H : w / W;    // CSS pixels per game pixel
    document.body.classList.toggle('docked', docked); document.body.classList.toggle('sideways', sideways);
    VH = tall; oy = (VH - H) / 2;
    VW = w / k; HK = sideways ? 1.6 : 1;
    left = sideways ? SX - VW * .22 : 0; right = left + VW;   // the squid sits about a fifth of the way across
    Object.assign(MENU, sideways ? { x: left + VW / 2 - 12, y: 385, size: 1.5 } : { x: 172, y: 362, size: .84 });
    hud = sideways ? 6 : Math.max(oy ? 20 : 28, $('safe').offsetHeight / k + 12);
    Object.assign(stage.style, { width: w + 'px', height: VH * k + 'px', left: (vw - w) / 2 + 'px', top: (vh - VH * k) / 2 + 'px' });
    const ui = $('ui'), uk = sideways ? vh / 360 : k;       // menus are drawn larger on a sideways phone
    ui.style.width = w / uk + 'px'; ui.style.height = VH * k / uk + 'px'; ui.style.transform = 'scale(' + uk + ')';
    ui.style.setProperty('--oy', oy + 'px'); ui.style.setProperty('--hud', (sideways ? 12 : hud) + 'px');
    const notch = getComputedStyle($('safe')); ui.style.setProperty('--notch', Math.max(parseFloat(notch.paddingLeft) || 0, parseFloat(notch.paddingRight) || 0) / uk + 'px');
    inset = (parseFloat(notch.paddingLeft) || 0) / k;
    const cw = Math.round(VW * Math.min(cap, k * (devicePixelRatio || 1)));
    S = cw / VW; world.width = cw; world.height = Math.round(VH * S);
    drawSea(vw, vh, w, k); placeTune((vw + w) / 2 + 24);
    const beside = (vw + w) / 2 + 24 + 'px';
    $('keys').hidden = !docked; $('keys').style.right = beside;
  }
  /* The water beside the play area: the same finished art, painted once per window size. Two canvases
     take turns, one for this level and one for the next, so that a new level fades in. */
  let view = null;
  function drawSea(vw, vh, w, k) {
    const sea = $('sea'); sea.hidden = !A || vw - w < 2; view = sea.hidden ? null : { vw, vh, w, k };
    for (const c of sea.children) c.level = -1;
    if (view) { paintSea(lv).then(() => showSea(lv, true)); if (levels[lv + 1]) paintSea(lv + 1); }
  }
  async function paintSea(n) {
    if (!view || !LEVELS[n]) return;
    const { vw, vh, w, k } = view, c = $('sea').children[n % 2], mine = view; if (c.level === n) return; c.level = n;
    const back = await ART.openPicture(n, 'back'), land = await ART.openPicture(n, 'land');
    if (view === mine && c.level === n) {
      const sharp = Math.min(2, devicePixelRatio || 1), edge = (vw - w) / 2, top = (vh - VH * k) / 2 + oy * k, g = c.getContext('2d'), { water, far, near } = ART.MAP;
      if (n !== lv) { c.style.transition = 'none'; c.style.opacity = 0; }
      c.width = vw * sharp; c.height = vh * sharp; g.scale(sharp, sharp);
      for (let i = -Math.ceil(edge / w); i * w + edge < vw; i++) {     // mirror every other tile so the bands meet
        g.save(); g.translate(Math.round(edge + i * w) + (i % 2 ? w : 0), top); g.scale(i % 2 ? -1 : 1, 1);
        g.drawImage(back, 0, 0, w + 1, H * k); g.drawImage(back, 0, 0, water.sw, 1, 0, -top, w + 1, top + 1); g.restore();
      }
      for (const p of [far, near]) for (let x = edge - Math.ceil(edge / (w * 2)) * w * 2; x < vw; x += w * 2) g.drawImage(land, p.sx, p.sy, p.sw, p.sh, x, top + p.y * k, w * 2 + 1, p.h * k);
      g.fillStyle = ART.colour('scrim'); g.fillRect(0, 0, vw, vh);
    }
    if (back.close) { back.close(); land.close(); }
  }
  async function showSea(n, now) {
    if (!view) return;
    const cs = $('sea').children, c = cs[n % 2]; if (c.level !== n) await paintSea(n); if (n !== lv) return;
    c.style.zIndex = 1; cs[1 - n % 2].style.zIndex = 0; c.style.transition = now ? 'none' : ''; c.style.opacity = 1;
  }
  let wasDocked = false;
  function placeTune(x) {
    const t = $('tune');
    if (docked) { if (t.parentNode !== document.body) document.body.append(t); t.style.left = x + 'px'; t.hidden = !A || !window.TUNE.on; }
    else if (wasDocked) { $('ui').append(t); t.style.left = ''; t.hidden = true; }
    wasDocked = docked;
  }
  const hideTune = () => { if (!docked) $('tune').hidden = true; };
  let A = null;
  layout();
  // Make the art sharp enough for this window made full size
  try { A = await ART.load(Math.max(S, 1.5, Math.min(screen.height, screen.width * H / W) / H * (devicePixelRatio || 1))); }
  catch (e) { $('loading').textContent = 'COULD NOT LOAD. CLOSE THE PAGE AND OPEN IT AGAIN.'; throw e; }

  /* ---------- state ---------- */
  // Hand every picture to the painter. With a graphics chip, the originals can then be let go to save memory
  const tex = p => { p.t = P.texture(p.c); p.sx = p.sy = 0; p.sw = p.t.w; p.sh = p.t.h; return p; };
  [A.sweat, A.stars, A.bubble, A.burst, ...Object.values(A.figures), ...Object.values(A.clips), ...Object.values(A.meter)].forEach(tex);
  if (P.kind === 'webgl') for (const n in A.clips) if (n !== 'victory') A.clips[n].c.width = A.clips[n].c.height = 0;

  /* ---------- the levels' art ----------
     Only the levels in use are kept unpacked: this one and the next. The next is made ready during play. */
  const levels = {}, coming = {}; let wanted = [0];
  const rest = () => new Promise(ok => state === 'run' ? requestAnimationFrame(() => requestAnimationFrame(ok)) : ok());
  async function unpackLevel(n) {
    const L = {}, on = (t, m) => ({ ...m, t });
    for (const k of ['back', 'land', 'bits', 'puff']) L[k] = await P.slowTexture(await ART.openPicture(n, k), rest);
    const { water, far, near, sink, speed, gates } = ART.MAP;
    L.water = on(L.back, water); L.far = on(L.land, far); L.near = on(L.land, near); L.sink = on(L.bits, sink); L.speed = on(L.bits, speed);
    L.gates = gates.map(g => ({ ...g, top: on(L.bits, g.top), bottom: on(L.bits, g.bottom) }));
    await rest(); if (n) L.banner = tex(await ART.bannerArt(n + 1, A.scale));
    return L;
  }
  const drop = n => { const L = levels[n]; delete levels[n]; for (const k of ['back', 'land', 'bits', 'puff']) P.free(L[k]); if (L.banner) P.free(L.banner.t); };
  async function want(...list) {
    wanted = list = list.filter(n => LEVELS[n]);
    const tidy = () => { for (const n of Object.keys(levels)) if (!wanted.includes(+n) && +n !== lv) drop(n); };
    tidy();
    for (const n of list) if (!levels[n]) {
      await (coming[n] || (coming[n] = unpackLevel(n).then(L => { levels[n] = L; }).finally(() => { delete coming[n]; })));
      tidy();
    }
  }
  const art = n => levels[n] || levels[lv] || levels[0];

  /* The tracker on the left: 0 at the top, 5 at its last dot. The whole tracker is one level, so it
     fills as the level is completed and starts again in the next. The last level runs on past the bottom. */
  const starts = LEVELS.map((_, l) => LEVELS.slice(0, l).reduce((m, q) => m + q.metres, 0));   // the depth each level begins at
  const along = (m, l) => 5 * clamp((m - starts[l]) / LEVELS[l].metres, 0, 1);

  let state = 'menu';           // menu, run, hold (waiting for a tap), hit, over
  let bannerT = 9999;           // milliseconds since the new-level banner appeared
  let from = 0, fade = 0;       // the level a run starts in (TUNE can start in any), and how far the new level has faded in
  let levelAge = 0, planned = false;   // milliseconds of play in this level, and whether the next one's art was sent for
  let y, vy, dist, score, taps, sinceStart, sinceTap, hitT, lastDepth, bump, scroll = 0, grace = 0;
  let gates = [], puffs = [], bubbles = [], anim = { clip: 'idle', t: 0 };
  // Saved under the game's old name, so records made before the rename still count
  let best = 0; try { best = +localStorage.getItem('ink-abyss-best') || 0; } catch (e) {}
  const depth = () => Math.floor(dist * F.metresPerPixel);

  function reset() { y = 330; vy = 0; dist = score = taps = 0; sinceStart = 9; sinceTap = 9; bump = 9; grace = 0; bannerT = 9999; gates = []; puffs = []; bubbles = []; }
  reset();
  function setLevel(l, now) {
    lv = l; V = live[l]; levelAge = 0; planned = false; if (now) fade = l;
    window.TUNE.show(l); showSea(l, now);
  }
  const play = (clip, t) => { anim = { clip, t: t || 0 }; };

  /* ---------- gates ---------- */
  // The settings are read live, so a slider moves the gates ahead of the squid at once.
  const mid = (c, gap) => { const a = gap / 2 + 50, b = H - gap / 2 - 70; return a < b ? clamp(c, a, b) : (a + b) / 2; };
  const levelEnd = l => l + 1 < LEVELS.length ? starts[l + 1] / F.metresPerPixel : Infinity;     // in game pixels travelled
  function addGate(like) {                                       // like: a gate to move, keeping its own luck
    const p = gates[gates.length - 1], g = like || { up: Math.random() < .5, luck: Math.random(), art: Math.floor(Math.random() * 3), passed: false, shocked: false };
    g.level = p ? p.level : lv; g.x = p ? p.x + live[g.level].spacing : like ? g.x : W + 60;
    // The last gates of a level stop short of its end. The next level starts after a stretch of clear water.
    if (p && dist + g.x - SX > levelEnd(g.level) - 60) { g.x = SX - dist + levelEnd(g.level) + F.restBetweenLevels; g.level++; }
    const s = live[g.level], least = LEVELS[g.level].least, step = (p ? s.heights : 60) * (least + (1 - least) * g.luck), last = p ? p.c : 320;
    let c = last + (g.up ? -step : step); g.gap = s.gap;
    if (least && mid(c, g.gap) !== c) { const other = last + (g.up ? step : -step); if (Math.abs(mid(other, g.gap) - last) > Math.abs(mid(c, g.gap) - last)) c = other; }
    g.c = mid(c, g.gap); gates.push(g);
  }
  const fill = () => { while (gates.length && gates[gates.length - 1].x < right + 60) addGate(); };
  function retune() {
    const ahead = gates.filter(g => g.x > SX + 80); gates = gates.filter(g => g.x <= SX + 80);
    for (const g of ahead) { addGate(g); g.x = Math.max(g.x, SX + 81); }
    fill();
  }
  function nextLevel() {
    setLevel(lv + 1); banner();
  }
  const banner = () => { bannerT = 0; };

  /* ---------- collision: the capsule against the rock and its lips ---------- */
  function clearance(l, t, r, b) {          // distance from the capsule to a box; below 0 is a hit
    const d = k => { const px = SX + lerp(HIT.ax, HIT.bx, k), py = y + lerp(HIT.ay, HIT.by, k); return Math.hypot(Math.max(l - px, 0, px - r), Math.max(t - py, 0, py - b)); };
    let a = 0, z = 1; for (let i = 0; i < 14; i++) { const p = a + (z - a) / 3, q = z - (z - a) / 3; if (d(p) < d(q)) z = q; else a = p; }
    return d((a + z) / 2) - HIT.r;
  }
  function gateClearance(g) {
    const t = g.c - g.gap / 2, b = g.c + g.gap / 2;
    return Math.min(clearance(g.x - LIP, t - 17, g.x + LIP, t), clearance(g.x - LIP, b, g.x + LIP, b + 17),
      clearance(g.x - BODY, -999, g.x + BODY, t - 17), clearance(g.x - BODY, b + 17, g.x + BODY, 2000));
  }

  /* ---------- input: speed changes here, in the touch itself, not on the next frame ---------- */
  function jet() {
    vy = -V.tapStrength;
    play('tap'); taps++;
    if (puffs.length > 2) puffs.shift();
    puffs.push({ t: -50, size: sinceTap < .2 ? .8 : 1 });
    for (let i = 0; i < 3; i++) bubbles.push({ x: SX - 20 + Math.random() * 24, y: y + 26 + Math.random() * 16, r: 3 + Math.random() * 4, t: -Math.random() * 120 });
    sinceTap = 0;
  }
  let waiting = false;
  function startRun(fromMenu, then) {
    if (!levels[from]) {      // after a deep run, the first level may still be unpacking
      if (!waiting) { waiting = true; want(from).catch(() => {}).then(() => { waiting = false; if (levels[from]) startRun(fromMenu, then); }); }
      return;
    }
    reset(); setLevel(from, true); if (from) { dist = (starts[from] + 1.01) / F.metresPerPixel; banner(); }
    y = fromMenu ? MENU.y : 330; sinceStart = fromMenu ? 0 : 9; state = 'run';
    $('end').hidden = true; $('hudbtn').hidden = false; $('hint').hidden = true;
    if (fromMenu) { $('start').classList.add('lift'); setTimeout(() => { $('start').hidden = true; }, 190); }
    addGate(); fill(); jet(); if (then) then();
  }
  function touch() {
    if (!$('paused').hidden || !$('share').hidden) return;
    if (state === 'run') jet();
    else if (state === 'menu') startRun(true);
    else if (state === 'hold') { hideTune(); $('hint').hidden = true; state = 'run'; grace = 1; jet(); }
    else if (state === 'over') { if (!docked && !$('tune').hidden) closeTune(); else endT = Math.max(endT, 1600); }
  }
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest || e.target.closest('button,#tune,#paused,#share')) return;
    if (e.pointerType === 'mouse' && e.button) return;
    touch();
  });
  world.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('share').hidden) { if (e.code === 'Escape') $('share').querySelector('.row').lastElementChild.click(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); return $('paused').hidden ? pause() : resume(); }
    if (e.target.closest('button,input') || !/^(Space|ArrowUp|Enter)$/.test(e.code)) return;
    e.preventDefault();
    if (!$('paused').hidden) return resume();
    // Wait a moment after a crash, so a key meant for the last jet does not skip the card
    if (state === 'over') { if (performance.now() - overAt > 1000) { hideTune(); startRun(false); } }
    else if (e.code !== 'Enter' || state === 'menu') touch();
  });
  // After a mouse click, give the keyboard back to the game
  addEventListener('pointerup', () => setTimeout(() => { const f = document.activeElement; if (f && f.closest('button,input') && !f.matches(':focus-visible:not(input)')) f.blur(); }));
  addEventListener('blur', () => { if (docked) hold(); });
  function hold() { if (state === 'run') { state = 'hold'; $('hint').hidden = false; } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(); });

  /* ---------- screens, built from the design system's own components ---------- */
  const part = (html, sel) => { const d = document.createElement('div'); d.innerHTML = html; return d.querySelector(sel); };
  function showMenu() {
    from = 0; if (!levels[0]) return want(0).then(showMenu, () => {});
    reset(); setLevel(0, true); want(0, 1).catch(() => {}); state = 'menu'; play('idle');
    $('end').hidden = $('hudbtn').hidden = $('hint').hidden = $('paused').hidden = true; hideTune();
    const el = $('start'); el.hidden = false; el.classList.remove('lift');
    el.replaceChildren(...part(IA.screenStart({ best }), '.ia-ui').children);
    el.querySelector('.ia-start-top').innerHTML = window.BRAND.logo(286);
    if (!best) el.querySelector('.label').remove();
    el.querySelector('button').onclick = () => { if (state === 'menu') startRun(true); };
  }
  $('hint').innerHTML = part(IA.screenStart(), '.ia-tap').innerHTML;
  $('hudbtn').innerHTML = '<button type="button" id="tunebtn" class="ia-btn ia-btn--slate label"><span>TUNE</span></button>' + IA.pauseButton();
  $('tunebtn').onclick = openTune; $('tunebtn').hidden = !window.TUNE.on;
  function pause() { if (state !== 'run' && state !== 'hold') return; hold(); hideTune(); $('hint').hidden = true; $('paused').hidden = false; }
  function resume() { $('paused').hidden = true; $('hint').hidden = false; }
  $('hudbtn').lastElementChild.onclick = pause;
  $('keys').innerHTML = (fingers ? [['TAP ANYWHERE', 'JET']] : [['SPACE OR CLICK', 'JET'], ['P', 'PAUSE'], ['ENTER', 'RETRY']]).map(([a, b]) => '<div class="ia-ink ia-ink--sm label">' + a + '</div><div class="ia-ink ia-ink--sm depth">' + b + '</div>').join('');
  $('paused').innerHTML = '<div class="scrim"></div><div class="in"><div class="ia-ink title">PAUSED</div>' + IA.button('RESUME', { width: 248 }) + IA.button('MAIN MENU', { kind: 'slate', width: 248 }) + '</div>';
  { const [a, b] = $('paused').querySelectorAll('button'); a.onclick = resume; b.onclick = showMenu; }

  function openTune() {
    if (state !== 'run' && state !== 'hold' && state !== 'over') return;
    hold(); $('fps').textContent = fps ? fps + ' FPS' : ''; $('hint').hidden = true; $('tune').hidden = false;
  }
  function closeTune() { hideTune(); if (state === 'hold') $('hint').hidden = false; }
  window.TUNE.build($('tune'), retune, closeTune, l => {      // the panel's LEVEL button: start a run there and wait
    from = l; $('start').hidden = $('paused').hidden = true; state = 'hold'; startRun(false, () => { hold(); if (!docked) $('hint').hidden = true; });
  });

  /* ---------- game over ---------- */
  let endT = 0, end = null, overAt = 0;
  function die() {
    state = 'hit'; hitT = 0; play('impact'); lastDepth = depth();
  }
  function showEnd() {
    state = 'over'; endT = 400; overAt = performance.now();
    // A run that TUNE started in level 2 never counts as a record
    const isBest = !from && lastDepth > best, record = isBest && best > 0;
    if (isBest) { best = lastDepth; try { localStorage.setItem('ink-abyss-best', best); } catch (e) {} }
    want(lv, from).catch(() => {});
    const job = window.SHARE.prepare({ level: lv, depth: lastDepth, bursts: taps, score, best, isBest });
    const el = $('end'), card = part(IA.screenEnd({ zone: 'reef', depth: lastDepth, score, puffs: taps, rank: '', record }).replace('JET PUFFS', 'TOTAL INKS'), '.ia-end');
    el.innerHTML = '<div class="scrim"></div><div class="screen"></div>';
    el.lastElementChild.append(card);
    const box = card.querySelector('.ia-end-b'), [retry, menu] = box.children, row = document.createElement('div');
    row.className = 'row'; box.append(row); row.innerHTML = IA.button('SHARE', { kind: 'slate' }) + IA.button('PICTURE', { kind: 'slate' }); menu.style.width = ''; menu.firstChild.textContent = 'MENU'; row.append(menu);
    const [send, photo] = row.children; send.onclick = () => window.SHARE.share(job, send); photo.onclick = () => window.SHARE.sharePicture(job, $('share')).catch(() => {});
    if (window.TUNE.on) { row.insertAdjacentHTML('beforeend', IA.button('TUNE', { kind: 'slate' })); row.lastElementChild.classList.add('tunes'); row.lastElementChild.onclick = openTune; }
    retry.onclick = () => { hideTune(); startRun(false); }; menu.onclick = showMenu;
    const st = card.querySelectorAll('.ia-stat .button');
    end = { record, sq: card.querySelector('.ia-end-sq'), nums: [[card.querySelector('.stat-hero'), lastDepth, 'm'], [st[0], score, ''], [st[1], taps, '']], done: false, win: null };
    count(calm.matches ? 1 : 0);
    el.hidden = false; $('hudbtn').hidden = true;
  }
  function count(t) { end.nums.forEach(([n, v, u], i) => { const k = clamp(t * 1.4 - i * .2, 0, 1); n.textContent = Math.round(v * k) + u; }); }
  function tickEnd(ms) {
    endT += ms;
    if (!end.done) {
      count(calm.matches ? 1 : clamp((endT - 900) / 600, 0, 1));
      if (endT >= 1600) {
        end.done = true;
        if (end.record) {
          document.querySelector('#end .ia-stamp').classList.add('land');
          const c = A.clips.victory, v = ART.canvas(c.fw, c.fh);
          end.sq.replaceChildren(v); end.sq.classList.add('victory'); end.win = { g: v.getContext('2d'), t: calm.matches ? 350 : 0, f: -1 };
        }
      }
    }
    if (end.win) {
      const c = A.clips.victory, w = end.win; if (!calm.matches) w.t += ms;
      const f = Math.floor(w.t * c.fps / 1000) % c.n;
      if (f !== w.f) { w.f = f; w.g.clearRect(0, 0, c.fw, c.fh); w.g.drawImage(c.c, (f % 8) * c.fw, Math.floor(f / 8) * c.fh, c.fw, c.fh, 0, 0, c.fw, c.fh); }
    }
  }

  /* ---------- one step of play ---------- */
  function step(dt) {
    const v0 = vy; vy = Math.min(vy + V.gravity * dt, F.fastestFall); y += (v0 + vy) / 2 * dt;
    if (y < 44 - oy) { y = 44 - oy; vy = Math.max(vy, 0); }     // the surface stops the squid, it does no harm
    const dx = V.speed * dt; dist += dx; scroll += dx;
    for (const g of gates) g.x -= dx;
    for (const p of puffs) if (p.t >= 0) p.x -= dx;
    for (const b of bubbles) b.x -= dx;
    fill();
    if (gates[0].x < left - 60) gates.shift();
    if (dist >= levelEnd(lv) && levels[lv + 1]) nextLevel();
    grace = Math.max(0, grace - dt);   // one safe second after a pause, shown by a blink
    for (const g of gates) {
      if (g.x > SX + 90 || g.x < SX - 90) continue;
      const d = gateClearance(g);
      if (d < 0 && !grace) return die();
      if (d >= 0 && d <= F.closeCall && Math.abs(g.x - SX) < LIP + 10 && !g.shocked) { g.shocked = true; if (anim.clip !== 'tap' || anim.t > 217) play('panic'); }
      if (!g.passed && g.x + LIP < SX) { g.passed = true; score++; bump = 0; }
    }
    if (y + HIT.ay + HIT.r > FLOOR) { y = FLOOR - HIT.ay - HIT.r; die(); }
  }
  function animate(ms) {
    anim.t += ms;
    if (state === 'run') {
      if (anim.clip === 'tap' && vy > 120) play('fall');
      else if (anim.clip === 'panic' && anim.t > 440) play('fall', 220);
      sinceTap += ms / 1000; sinceStart += ms / 1000; bump += ms / 1000;
      for (const p of puffs) { const was = p.t; p.t += ms; if (was < 0 && p.t >= 0) { p.x = SX - 28; p.y = y + 44; } }
      puffs = puffs.filter(p => p.t < 560);
      bannerT += ms;
      levelAge += ms;           // send for the next level once the last one has scrolled out of sight
      if (!planned && levelAge > 4500) { planned = true; want(lv, lv + 1).then(() => paintSea(lv + 1)).catch(() => { planned = false; levelAge = 0; }); }
      if (fade < lv) fade = Math.min(lv, fade + ms / 1100);
      for (const b of bubbles) b.t += ms;
      bubbles = bubbles.filter(b => b.t < 900);
    }
  }

  /* ---------- drawing: only copies of pictures made at load ---------- */
  // Whole pixels where the painter needs them, so looping art shows no seam; otherwise true positions, which glide better
  const snap = v => P.smooth ? v : Math.round(v * S) / S;
  function pic(p, x, y, k, alpha) { k = k || 1; P.draw(p.t, p.sx, p.sy, p.sw, p.sh, x + p.x * k, y + p.y * k, p.w * k, p.h * k, alpha); }
  function strip(p, speed, alpha) { let o = -snap((scroll * speed) % 720); while (o > left) o -= 720; for (; o < right; o += 720) if (o + 720 > left) P.draw(p.t, p.sx, p.sy, p.sw, p.sh, o, p.y, 720, p.h, alpha); }
  function sea(Z, alpha) {
    if (oy) for (const [row, y] of [[0, -oy], [Z.water.t.h - 1, H]]) P.draw(Z.water.t, 0, row, Z.water.t.w, 1, 0, y, W, oy, alpha);   // taller phones: carry the top and bottom rows of water on
    for (let i = Math.floor(left / W); i * W < right; i++) P.draw(Z.water.t, 0, 0, Z.water.t.w, Z.water.t.h, i * W, 0, W, H, alpha, i % 2 !== 0);
    strip(Z.far, .2, alpha); strip(Z.near, .6, alpha);
  }
  function squid(x, y, size, alpha) {
    const c = A.clips[anim.clip]; let f = Math.floor(anim.t * c.fps / 1000 + 1e-6);
    if (anim.clip === 'idle') f = calm.matches ? 0 : f % c.n;
    else if (anim.clip === 'fall' && f >= c.n) f = 7 + (f - 7) % (c.n - 7);   // keep the arms swaying
    f = Math.min(f, c.n - 1);
    const put = (dx, dy, glow) => P.draw(c.t, (f % 8) * c.fw, Math.floor(f / 8) * c.fh, c.fw, c.fh, x + c.ox * size + dx, y + c.oy * size + dy, c.w * size, c.h * size, alpha, false, glow);
    // In dark water the squid wears the design system's glowing rim: its own shape in light blue, peeking out all round
    const rim = Math.min(lv - 1, 2) * .9; if (rim > 0 && !(alpha < 1)) for (let i = 0; i < 8; i++) put(Math.cos(i * Math.PI / 4) * rim, Math.sin(i * Math.PI / 4) * rim, true);
    put(0, 0);
  }
  // A number, centred on x with its feet at y: all the outlines first, then all the fills
  function number(f, text, x, y, k) {
    let w = 0; for (const t of text) w += f.adv[t];
    const cw = f.t.w / f.chars.length, ch = f.t.h / 2;
    for (let row = 0; row < 2; row++) { let at = x - w * k / 2; for (const t of text) { P.draw(f.t, f.chars.indexOf(t) * cw, row * ch, cw, ch, at + (f.adv[t] - f.cw) * k / 2, y - f.base * k, f.cw * k, f.ch * k); at += f.adv[t] * k; } }
  }

  function draw() {
    let sx = 0, sy = 0;
    if (state === 'hit' && hitT < 120 && !calm.matches) { const k = 6 * (1 - hitT / 120); sx = (Math.random() * 2 - 1) * k; sy = (Math.random() * 2 - 1) * k; }
    const ox = Math.round(-left * S), top = Math.round(oy * S), Z = art(lv);
    P.begin(); P.view(S, ox, top);
    const under = Math.floor(fade); sea(art(under)); if (fade > under) sea(art(under + 1), fade - under);
    if (sx || sy) P.view(S, ox + sx * S, top + sy * S);

    const B = ART.PUFF_BOX, pt = Z.puff, pw = pt.w / 6, ph = pt.h / 3;
    for (const p of puffs) if (p.t >= 0) {
      const f = Math.min(ART.PUFF_N - 1, Math.floor(p.t / 560 * ART.PUFF_N)), k = .72 * p.size;
      P.draw(pt, (f % 6) * pw, Math.floor(f / 6) * ph, pw, ph, p.x + B[0] * k, p.y + B[1] * k, B[2] * k, B[3] * k);
    }
    for (const g of gates) if (g.x < right + 44) {
      const a = art(g.level).gates[g.art], { top: u, bottom: d } = a;
      P.draw(u.t, u.sx, u.sy, u.sw, u.sh, g.x - 44, g.c - g.gap / 2 - a.h + 4, a.w, a.h);
      P.draw(d.t, d.sx, d.sy, d.sw, d.sh, g.x - 44, g.c + g.gap / 2 - 4, a.w, a.h);
    }
    if (Z.banner && bannerT < 2800 && state !== 'over') {     // drops in, stays long enough to read, and fades
      const k = calm.matches ? 1 : 1 - Math.pow(1 - clamp(bannerT / 280, 0, 1), 3), size = sideways ? 1.5 : 1;
      pic(Z.banner, left + VW / 2, lerp(-160, sideways ? 190 : hud - oy + 104, k), size, clamp((2800 - bannerT) / 320, 0, 1));
    }
    if (state === 'menu') {
      const m = MENU.size / .84;
      for (const [bx, by, bk] of [[90, -62, 1], [104, -86, .57], [-76, -110, .71]]) pic(A.bubble, MENU.x + bx * m, MENU.y + by * m, bk * m);
      squid(MENU.x, MENU.y, MENU.size);
    } else {
      const k = clamp(sinceStart / .22, 0, 1), e = 1 - Math.pow(1 - k, 3), x = lerp(MENU.x, SX, e), size = lerp(MENU.size, SIZE, e), there = !(state === 'over' && endT > 620);
      if (anim.clip === 'fall' && vy > 380) pic(Z.sink, x, y, SIZE);
      if (anim.clip === 'tap' && anim.t > 50 && anim.t < 217) pic(Z.speed, x, y, SIZE);
      if (there) squid(x, y, size, state === 'run' && Math.floor(grace * 8) % 2 ? .45 : 1);
      for (const b of bubbles) if (b.t >= 0) { const q = b.t / 900; pic(A.bubble, b.x, b.y - 40 * q, b.r / 7 * (q > .85 ? (1 - q) / .15 : 1)); }
      if (anim.clip === 'panic' && anim.t > 67 && anim.t < 320) pic(A.sweat, x, y, SIZE);
      if (anim.clip === 'impact') {
        const R = ART.BURST_BOX, t = A.burst.t, bw = t.w / ART.BURST_N;
        if (anim.t < 333) P.draw(t, bw * Math.min(ART.BURST_N - 1, Math.floor(Math.max(0, anim.t - 33) / 300 * ART.BURST_N)), 0, bw, t.h, x + R[0] * SIZE, y + R[1] * SIZE, R[2] * SIZE, R[3] * SIZE);
        if (anim.t > 117 && there) pic(A.stars, x, y, SIZE);
      }
      if (state !== 'over') drawHud();
    }
    P.end();
  }
  function drawHud() {
    P.view(S * HK, 0, 0);
    const mid = VW / HK / 2, k = bump < .16 ? 1 + .18 * Math.sin(bump / .16 * Math.PI) : 1;
    number(A.figures.score, String(score), mid, hud + 50, k);
    number(A.figures.depth, depth() + 'm', mid, hud + 80, 1);
    P.view(S, 0, 0);
    const m = A.meter, mx = 8 + inset, top = oy + 156, h = 14 + along(dist * F.metresPerPixel, lv) * 60, f = m.full.t;
    pic(m.empty, mx, top);
    P.draw(f, 0, 0, f.w, h / 330 * f.h, mx, top, 34, h);
    if (best > starts[lv]) pic(m.best, mx, top + 4 + along(best, lv) * 60);
    pic(m.eye, mx, top + h - 14);
  }

  /* ---------- the loop ---------- */
  let last = 0, fps = 0, seen = 0, time = 0, slow = 0, first = 0;
  const CAPS = [ART.MAX_SCALE, 2, 1.5]; let sharp = 0;
  function measure(ms) {  // speed over the last 120 frames of play; if the phone struggles, draw fewer pixels
    if (ms > 200) return;
    seen++; time += ms; if (ms > 21) slow++;
    if (seen < 120) return;
    fps = Math.round(120000 / time); if (docked) $('fps').textContent = fps + ' FPS';
    if (slow > 30 && sharp >= 0) {
      if (!first) first = slow;
      if (sharp < CAPS.length - 1) sharp++;
      else if (slow > first * .9) sharp = -1;      // fewer pixels did not help (Low Power Mode holds iPhones to 30), so be sharp again
      const c = CAPS[Math.max(sharp, 0)]; if (c !== cap) { cap = c; layout(); }
    }
    seen = time = slow = 0;
  }
  /* Phones report frame times unevenly even when the screen itself is steady, and moving by those
     uneven times looks jagged. Move by whole screen refreshes instead, and slowly pay back any difference. */
  const recent = new Float32Array(31).fill(16.7), sorted = new Float32Array(31); let at = 0, owed = 0;
  function steady(real) {
    if (real > 100) { owed = 0; return 50; }
    recent[at++ % 31] = real; sorted.set(recent); sorted.sort();
    const beat = clamp(sorted[15], 4, 40), even = Math.max(1, Math.round(real / beat)) * beat;
    owed += real - even; const pay = clamp(owed * .1, -beat * .1, beat * .1); owed -= pay;
    return Math.min(even + pay, 50);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const real = last ? Math.max(now - last, 0) : 16.7; last = now;
    const ms = steady(real);
    if (state === 'run') {
      measure(real);
      const n = Math.ceil(ms / 1000 * 120 - .01); for (let i = 0; i < n && state === 'run'; i++) step(ms / 1000 / n);
    }
    if (state === 'hit') { hitT += ms; if (hitT >= 400) showEnd(); }
    if (state === 'over') tickEnd(ms);
    if (state !== 'hold') animate(ms);
    draw();
  }
  function resized() { const was = docked + '' + sideways; layout(); if (gates.length) fill(); if (was !== docked + '' + sideways) hold(); }   // turning the phone never costs a run
  addEventListener('resize', resized);
  addEventListener('orientationchange', () => setTimeout(resized, 350));   // iPhones report the new size late
  try { levels[0] = await unpackLevel(0); } catch (e) { $('loading').textContent = 'COULD NOT LOAD. CLOSE THE PAGE AND OPEN IT AGAIN.'; throw e; }
  $('loading').remove(); layout();
  showMenu();
  requestAnimationFrame(frame);
  (async () => { for (let n = 2; n < LEVELS.length; n++) await ART.fetchLevel(n); })().catch(() => {});   // the rest of the dive downloads quietly

  // For automated checks only
  window.INK = { get now() { return { state, y, vy, score, depth: depth(), taps, fps, lv, from, cap, painter: P.kind, ready: Object.keys(levels).join(), gates: gates.map(g => ({ x: g.x, c: g.c, gap: g.gap, level: g.level })) }; }, touch };
})();
