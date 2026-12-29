/* The game: input, movement, gates, collision, score, and drawing each frame. */
(async function () {
  'use strict';
  const $ = id => document.getElementById(id), IA = window.InkAbyss, ART = window.ART, V = window.TUNE.live, F = window.FIXED;
  const stage = $('stage'), world = $('world'), ctx = world.getContext('2d', { alpha: false });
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
    VW = W, left = 0, right = W, HK = 1, water = null,      // width of the view, and its edges in game pixels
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
    drawSea(vw, vh, w, k); placeTune((vw + w) / 2 + 24); wideWater();
    const beside = (vw + w) / 2 + 24 + 'px';
    $('keys').hidden = !docked; $('keys').style.right = beside;
  }
  /* Still water for the wide view, joined once from mirrored copies of the finished art */
  function wideWater() {
    water = null; if (!sideways || !A) return;
    water = ART.canvas(world.width, world.height); const g = water.getContext('2d'); g.scale(S, S); g.translate(-left, 0);
    for (let i = Math.floor(left / W); i * W < right; i++) { g.save(); g.translate((i + (i % 2 ? 1 : 0)) * W, 0); g.scale(i % 2 ? -1 : 1, 1); g.drawImage(A.water.c, 0, 0, W + 1, H); g.restore(); }
  }
  /* The water beside the play area: the same finished art, painted once per window size */
  function drawSea(vw, vh, w, k) {
    const sea = $('sea'); sea.hidden = !A || vw - w < 2; if (sea.hidden) return;
    const sharp = Math.min(2, devicePixelRatio || 1); sea.width = vw * sharp; sea.height = vh * sharp;
    const g = sea.getContext('2d'); g.scale(sharp, sharp);
    const edge = (vw - w) / 2, top = (vh - VH * k) / 2 + oy * k;
    g.fillStyle = ART.colour('light'); g.fillRect(0, 0, vw, vh);
    for (let i = -Math.ceil(edge / w); i * w + edge < vw; i++) {     // mirror every other tile so the bands meet
      g.save(); g.translate(Math.round(edge + i * w) + (i % 2 ? w : 0), top); g.scale(i % 2 ? -1 : 1, 1);
      g.drawImage(A.water.c, 0, 0, w + 1, H * k); g.restore();
    }
    for (const p of [A.far, A.near]) for (let x = edge - Math.ceil(edge / (w * 2)) * w * 2; x < vw; x += w * 2) g.drawImage(p.c, x, top + p.y * k, w * 2 + 1, p.h * k);
    g.fillStyle = ART.colour('scrim'); g.fillRect(0, 0, vw, vh);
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
  let state = 'menu';           // menu, run, hold (waiting for a tap), hit, over
  let y, vy, dist, score, taps, sinceStart, sinceTap, hitT, lastDepth, bump, scroll = 0, grace = 0;
  let gates = [], puffs = [], bubbles = [], anim = { clip: 'idle', t: 0 };
  // Saved under the game's old name, so records made before the rename still count
  let best = 0; try { best = +localStorage.getItem('ink-abyss-best') || 0; } catch (e) {}
  const depth = () => Math.floor(dist * F.metresPerPixel);

  function reset() { y = 330; vy = 0; dist = score = taps = 0; sinceStart = 9; sinceTap = 9; bump = 9; grace = 0; gates = []; puffs = []; bubbles = []; }
  reset();
  const play = (clip, t) => { anim = { clip, t: t || 0 }; };

  /* ---------- gates ---------- */
  // Gap size and spacing are read live, so a slider moves the gates ahead of the squid at once.
  const mid = (c, gap) => { const a = gap / 2 + 50, b = H - gap / 2 - 70; return a < b ? clamp(c, a, b) : (a + b) / 2; };
  function addGate() {
    const p = gates[gates.length - 1], last = p ? p.c : 320, c = mid(last + (Math.random() * 2 - 1) * (p ? F.gapShift : 60), V.gapSize);
    gates.push({ x: p ? p.x + V.gateSpacing : W + 60, c, gap: V.gapSize, art: Math.floor(Math.random() * A.gates.length), spare: 99, passed: false, shocked: false });
  }
  const fill = () => { while (gates.length && gates[gates.length - 1].x < right + 60) addGate(); };
  function retune() {
    let prev = null;
    for (const g of gates) {
      const ahead = g.x > SX + 80;
      if (ahead) { g.gap = V.gapSize; if (prev) g.x = Math.max(prev.x + V.gateSpacing, SX + 81); }
      prev = g;
    }
    fill();
  }

  /* ---------- collision: the capsule against the rock and its lips ---------- */
  function clearance(l, t, r, b) {          // distance from the capsule to a box; below 0 is a hit
    const d = k => { const px = SX + lerp(HIT.ax, HIT.bx, k), py = y + lerp(HIT.ay, HIT.by, k); return Math.hypot(Math.max(l - px, 0, px - r), Math.max(t - py, 0, py - b)); };
    let a = 0, z = 1; for (let i = 0; i < 14; i++) { const p = a + (z - a) / 3, q = z - (z - a) / 3; if (d(p) < d(q)) z = q; else a = p; }
    return d((a + z) / 2) - HIT.r;
  }
  function gateClearance(g) {
    const c = mid(g.c, g.gap), t = c - g.gap / 2, b = c + g.gap / 2;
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
  function startRun(fromMenu) {
    reset(); y = fromMenu ? MENU.y : 330; sinceStart = fromMenu ? 0 : 9; state = 'run';
    $('end').hidden = true; $('hudbtn').hidden = false; $('hint').hidden = true;
    if (fromMenu) { $('start').classList.add('lift'); setTimeout(() => { $('start').hidden = true; }, 190); }
    addGate(); fill(); jet();
  }
  function touch() {
    if (!$('paused').hidden) return;
    if (state === 'run') jet();
    else if (state === 'menu') startRun(true);
    else if (state === 'hold') { hideTune(); $('hint').hidden = true; state = 'run'; grace = 1; jet(); }
    else if (state === 'over') { if (!docked && !$('tune').hidden) closeTune(); else endT = Math.max(endT, 1600); }
  }
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest || e.target.closest('button,#tune,#paused')) return;
    if (e.pointerType === 'mouse' && e.button) return;
    touch();
  });
  world.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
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
    reset(); state = 'menu'; play('idle');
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
  window.TUNE.build($('tune'), retune, closeTune);

  /* ---------- game over ---------- */
  let endT = 0, end = null, overAt = 0;
  function die() {
    state = 'hit'; hitT = 0; play('impact'); lastDepth = depth();
  }
  function showEnd() {
    state = 'over'; endT = 400; overAt = performance.now();
    const record = best > 0 && lastDepth > best;
    if (lastDepth > best) { best = lastDepth; try { localStorage.setItem('ink-abyss-best', best); } catch (e) {} ART.depthMeter(best, A.scale).then(m => { A.meter = m; }); }
    const el = $('end'), card = part(IA.screenEnd({ zone: 'reef', depth: lastDepth, score, puffs: taps, rank: '', record }), '.ia-end');
    el.innerHTML = '<div class="scrim"></div><div class="screen"></div>';
    el.lastElementChild.append(card);
    const box = card.querySelector('.ia-end-b'), [retry, menu] = box.children, row = document.createElement('div');
    row.className = 'row'; menu.style.width = '164px'; menu.style.padding = 0; box.append(row); row.append(menu);
    if (window.TUNE.on) { row.insertAdjacentHTML('beforeend', IA.button('TUNE', { kind: 'slate', width: 72 })); row.lastElementChild.style.padding = 0; row.lastElementChild.onclick = openTune; }
    else menu.style.width = '248px';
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
    const dx = V.scrollSpeed * dt; dist += dx; scroll += dx;
    for (const g of gates) g.x -= dx;
    for (const p of puffs) if (p.t >= 0) p.x -= dx;
    for (const b of bubbles) b.x -= dx;
    fill();
    if (gates[0].x < left - 60) gates.shift();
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
      for (const b of bubbles) b.t += ms;
      bubbles = bubbles.filter(b => b.t < 900);
    }
  }

  /* ---------- drawing: only copies of pictures made at load ---------- */
  const snap = v => Math.round(v * S) / S;                   // whole pixels, so looping art shows no seam
  function pic(p, x, y, k) { k = k || 1; ctx.drawImage(p.c, x + p.x * k, y + p.y * k, p.w * k, p.h * k); }
  function strip(p, speed) { let o = -snap((scroll * speed) % 720); while (o > left) o -= 720; for (; o < right; o += 720) if (o + 720 > left) ctx.drawImage(p.c, o, p.y, 720, p.h); }
  function squid(x, y, size) {
    const c = A.clips[anim.clip]; let f = Math.floor(anim.t * c.fps / 1000 + 1e-6);
    if (anim.clip === 'idle') f = calm.matches ? 0 : f % c.n;
    else if (anim.clip === 'fall' && f >= c.n) f = 7 + (f - 7) % (c.n - 7);   // keep the arms swaying
    f = Math.min(f, c.n - 1);
    ctx.drawImage(c.c, (f % 8) * c.fw, Math.floor(f / 8) * c.fh, c.fw, c.fh, x + c.ox * size, y + c.oy * size, c.w * size, c.h * size);
  }
  // HUD numbers are redrawn only when they change
  function label(size, stroke, w, h) {
    const c = ART.canvas(w * A.scale, h * A.scale), g = c.getContext('2d'); let old = null;
    return text => {
      if (text !== old) {
        old = text; g.setTransform(A.scale, 0, 0, A.scale, 0, 0); g.clearRect(0, 0, w, h);
        g.font = size + 'px "Abyss Caps"'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = stroke;
        g.strokeStyle = ART.colour('outline'); g.fillStyle = ART.colour('foam');
        g.strokeText(text, w / 2, h - 10); g.fillText(text, w / 2, h - 10);
      }
      return c;
    };
  }
  const scoreText = label(64, 7, 200, 72), depthText = label(24, 5, 140, 36);
  const zones = Object.values(IA.ZONES);
  function depthPos(m) { // same scale as the design system's DepthMeter: an equal length for each zone
    for (let i = 0; i < 4; i++) if (m <= zones[i].to) return i + Math.max(0, (m - zones[i].from) / (zones[i].to - zones[i].from));
    return 4 + (1 - Math.exp(-(m - 1801) / 900));
  }

  function draw() {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    if (oy) { ctx.fillStyle = light; ctx.fillRect(0, 0, W, oy + 1); }
    let sx = 0, sy = 0;
    if (state === 'hit' && hitT < 120 && !calm.matches) { const k = 6 * (1 - hitT / 120); sx = (Math.random() * 2 - 1) * k; sy = (Math.random() * 2 - 1) * k; }
    const ox = Math.round(-left * S);
    if (water) ctx.drawImage(water, 0, 0, VW, H);
    ctx.setTransform(S, 0, 0, S, ox, Math.round(oy * S));
    if (!water) pic(A.water, 0, 0);
    strip(A.far, .2); strip(A.near, .6);
    if (sx || sy) ctx.setTransform(S, 0, 0, S, ox + sx * S, Math.round(oy * S) + sy * S);

    const B = ART.PUFF_BOX, pc = A.puff.c, pw = pc.width / 6, ph = pc.height / 3;
    for (const p of puffs) if (p.t >= 0) {
      const f = Math.min(ART.PUFF_N - 1, Math.floor(p.t / 560 * ART.PUFF_N)), k = .72 * p.size;
      ctx.drawImage(pc, (f % 6) * pw, Math.floor(f / 6) * ph, pw, ph, p.x + B[0] * k, p.y + B[1] * k, B[2] * k, B[3] * k);
    }
    for (const g of gates) if (g.x < right + 44) {
      const a = A.gates[g.art], c = mid(g.c, g.gap);
      ctx.drawImage(a.top, g.x - 44, c - g.gap / 2 - a.h + 4, a.w, a.h);
      ctx.drawImage(a.bottom, g.x - 44, c + g.gap / 2 - 4, a.w, a.h);
    }
    if (state === 'menu') {
      const m = MENU.size / .84;
      for (const [bx, by, bk] of [[90, -62, 1], [104, -86, .57], [-76, -110, .71]]) pic(A.bubble, MENU.x + bx * m, MENU.y + by * m, bk * m);
      squid(MENU.x, MENU.y, MENU.size);
    } else {
      const k = clamp(sinceStart / .22, 0, 1), e = 1 - Math.pow(1 - k, 3), x = lerp(MENU.x, SX, e), size = lerp(MENU.size, SIZE, e);
      if (anim.clip === 'fall' && vy > 380) pic(A.sink, x, y, SIZE);
      if (anim.clip === 'tap' && anim.t > 50 && anim.t < 217) pic(A.speed, x, y, SIZE);
      if (!(state === 'over' && endT > 620)) { ctx.globalAlpha = state === 'run' && Math.floor(grace * 8) % 2 ? .45 : 1; squid(x, y, size); ctx.globalAlpha = 1; }
      for (const b of bubbles) if (b.t >= 0) { const q = b.t / 900; pic(A.bubble, b.x, b.y - 40 * q, b.r / 7 * (q > .85 ? (1 - q) / .15 : 1)); }
      if (anim.clip === 'panic' && anim.t > 67 && anim.t < 320) pic(A.sweat, x, y, SIZE);
      if (anim.clip === 'impact') {
        const R = ART.BURST_BOX, bw = A.burst.c.width / ART.BURST_N;
        if (anim.t < 333) ctx.drawImage(A.burst.c, bw * Math.min(ART.BURST_N - 1, Math.floor(Math.max(0, anim.t - 33) / 300 * ART.BURST_N)), 0, bw, A.burst.c.height, x + R[0] * SIZE, y + R[1] * SIZE, R[2] * SIZE, R[3] * SIZE);
        if (anim.t > 117 && !(state === 'over' && endT > 620)) pic(A.stars, x, y, SIZE);
      }
      if (state !== 'over') drawHud();
    }
  }
  const light = ART.colour('light');
  function drawHud() {
    ctx.setTransform(S * HK, 0, 0, S * HK, 0, 0);
    const mid = VW / HK / 2;
    const s = scoreText(String(score)), d = depthText(depth() + 'm');
    const k = bump < .16 ? 1 + .18 * Math.sin(bump / .16 * Math.PI) : 1;
    ctx.drawImage(s, mid - 100 * k, hud + 24 - 36 * k, 200 * k, 72 * k);
    ctx.drawImage(d, mid - 70, hud + 54, 140, 36);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    const m = A.meter, mx = 8 + inset, top = oy + 156, h = 14 + depthPos(depth()) * 60;
    pic(m.empty, mx, top);
    ctx.drawImage(m.full.c, 0, 0, m.full.c.width, h / 330 * m.full.c.height, mx, top, 34, h);
    pic(m.eye, mx, top + h - 14);
  }

  /* ---------- the loop ---------- */
  let last = 0, fps = 0, seen = 0, time = 0, slow = 0;
  function measure(ms) {  // speed over the last 120 frames of play; if the phone struggles, draw fewer pixels
    if (ms > 200) return;
    seen++; time += ms; if (ms > 21) slow++;
    if (seen === 120) {
      fps = Math.round(120000 / time); if (docked) $('fps').textContent = fps + ' FPS';
      if (slow > 40 && cap > 2) { cap = 2; layout(); }
      seen = time = slow = 0;
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const real = last ? now - last : 16; last = now;
    const ms = Math.min(Math.max(real, 0), 50);
    if (state === 'run') {
      measure(real);
      for (let left = ms / 1000; left > 1e-5 && state === 'run';) { const d = Math.min(left, 1 / 120); step(d); left -= d; }
    }
    if (state === 'hit') { hitT += ms; if (hitT >= 400) showEnd(); }
    if (state === 'over') tickEnd(ms);
    if (state !== 'hold') animate(ms);
    draw();
  }
  function resized() { const was = docked + '' + sideways; layout(); if (gates.length) fill(); if (was !== docked + '' + sideways) hold(); }   // turning the phone never costs a run
  addEventListener('resize', resized);
  addEventListener('orientationchange', () => setTimeout(resized, 350));   // iPhones report the new size late
  $('loading').remove(); layout();
  showMenu();
  if (best) ART.depthMeter(best, A.scale).then(m => { A.meter = m; });
  requestAnimationFrame(frame);

  // For automated checks only
  window.INK = { get now() { return { state, y, vy, score, depth: depth(), taps, fps, gates: gates.map(g => ({ x: g.x, c: mid(g.c, g.gap), gap: g.gap })) }; }, touch };
})();
