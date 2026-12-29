/* The SHARE button: paints one picture of the run from the design system's own parts, then hands it
   to the phone's share sheet. Where there is no share sheet, it shows the picture to save. */
(function () {
  'use strict';
  const IA = window.InkAbyss, ART = window.ART, W = 360, H = 480, SCALE = 3;
  const link = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const words = r => (r.isBest ? 'New personal best!\n' : '') + 'Depth reached: ' + r.depth + 'm\nTotal inks: ' + r.bursts + '\n\u{1F991} Beat my score - ' + link();

  async function picture(r) {
    const c = ART.canvas(W * SCALE, H * SCALE), g = c.getContext('2d'); g.scale(SCALE, SCALE);
    const put = async (svg, x, y, w, h, zone) => g.drawImage((await ART.bake(svg, [0, 0, w, h], SCALE, zone)).c, x, y, w, h);
    const text = (s, x, y, size, fill, align, line) => {
      g.font = size + 'px "Abyss Caps"'; g.textAlign = align || 'left'; g.lineJoin = 'round';
      if (line) { g.lineWidth = line; g.strokeStyle = ART.colour('outline'); g.strokeText(s, x, y + 1.5); g.strokeText(s, x, y); }
      g.fillStyle = ART.colour(fill); g.fillText(s, x, y);
    };
    await put('<g transform="translate(0 -160)">' + IA.backdrop(r.zone) + '</g>', 0, 0, W, H, r.zone);
    await put(window.BRAND.logo(180).replace('width="180"', 'width="180" height="108"'), 90, 12, 180, 108);
    text(r.isBest ? 'NEW PERSONAL BEST!' : 'PERSONAL BEST ' + r.best + 'm', W / 2, 150, r.isBest ? 30 : 24, r.isBest ? 'gold' : 'foam', 'center', 7);

    const box = document.createElement('div');
    box.innerHTML = IA.summaryCard({ depth: 0, score: 0, puffs: 0 });
    const top = 268; let sq;
    await put(box.querySelector('.ia-paper').outerHTML, 30, top, 300, 188);
    await put(box.querySelector('.ia-plank').outerHTML, 16, top - 18, 328, 34);
    if (r.isBest) sq = IA.squid(IA.sample('victory', 350), { size: 116, line: 4.4, rim: 4 });
    else sq = IA.squid('defeat', { size: 118, box: [-150, -100, 300, 190], line: 3.8, rim: 4 });
    const w = +sq.match(/ width="([\d.]+)"/)[1], h = +sq.match(/ height="([\d.]+)"/)[1];
    await put(sq, (W - w) / 2, top + (r.isBest ? 7 : 2) - h, w, h);

    text('DEPTH REACHED', 54, top + 42, 14, 'paper-ink'); text(r.depth + 'm', 54, top + 88, 44, 'outline');
    g.strokeStyle = ART.colour('paper-shade'); g.lineWidth = 3; g.beginPath(); g.moveTo(54, top + 104); g.lineTo(306, top + 104); g.stroke();
    text('TOTAL INKS', 54, top + 132, 14, 'paper-ink'); text(String(r.bursts), 306, top + 134, 20, 'outline', 'right');
    text('SCORE', 54, top + 160, 14, 'paper-ink'); text(String(r.score), 306, top + 162, 20, 'outline', 'right');
    // The challenge line: the phone's own squid emoji, then the words, centred together
    const dare = 'BEAT MY SCORE - ' + link().replace(/^https?:\/\/|\/$/g, '').toUpperCase(); let size = 13;
    const wide = () => { g.font = size + 'px "Abyss Caps"'; return g.measureText(dare).width; };
    while (size > 8 && wide() > 316) size -= .5;
    const x = (W - wide() - 20) / 2;
    text(dare, x + 20, 472, size, 'foam', 'left', 4);
    g.font = '15px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText('\u{1F991}', x - 2, 473);
    return new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], 'ink-burst-' + r.depth + 'm.png', { type: 'image/png' })) : no(new Error('No picture')), 'image/png'));
  }

  /* Phones insist that sharing starts inside the tap itself, so the picture is made beforehand. */
  function prepare(r) { const job = { r, file: null }; job.ready = picture(r).then(f => job.file = f); job.ready.catch(() => {}); return job; }

  async function share(job, panel) {
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && job.file && navigator.canShare && navigator.canShare({ files: [job.file] })) {
      try { await navigator.share({ files: [job.file], text: words(job.r) }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    await job.ready; show(job, panel);
  }
  function show(job, panel) {
    const url = URL.createObjectURL(job.file), btn = IA.button;
    panel.innerHTML = '<div class="scrim"></div><div class="in"><img alt="' + words(job.r).replace(/"/g, '') + '"><div class="btns">' + btn('SAVE IMAGE', { width: 248 }) + '<div class="row">' + btn('COPY TEXT', { kind: 'slate' }) + btn('CLOSE', { kind: 'slate' }) + '</div></div></div>';
    panel.querySelector('img').src = url; panel.hidden = false;
    const [save, copy, close] = panel.querySelectorAll('button');
    save.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = job.file.name; a.click(); };
    copy.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(words(job.r)); } catch (e) { ok = false; } copy.firstChild.textContent = ok ? 'COPIED' : 'NO COPY'; };
    close.onclick = () => { panel.hidden = true; panel.replaceChildren(); URL.revokeObjectURL(url); };
  }
  window.SHARE = { prepare, share };
})();
