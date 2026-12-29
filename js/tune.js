/* The on-screen TUNE panel. Starting values come from settings.js, one set for each level; changes
   are remembered on this phone only, until RESET. */
(function () {
  'use strict';
  const KEY = 'ink-burst-tune', S = window.SLIDERS, keys = Object.keys(S), L = window.LEVELS, shared = Object.keys(window.SQUID);
  // Hidden from visitors: the panel shows only when the address ends in #tune
  const on = location.hash === '#tune';
  addEventListener('hashchange', () => location.reload());
  const pick = l => Object.fromEntries(keys.map(k => [k, k in l ? l[k] : window.SQUID[k]])), file = L.map(pick), live = L.map(pick);
  if (on) try { // ignore remembered values for any level whose row in settings.js has been changed
    const m = JSON.parse(localStorage.getItem(KEY));
    if (m) m.file.forEach((f, i) => { if (file[i] && JSON.stringify(f) === JSON.stringify(file[i])) keys.forEach(k => { if (Number.isFinite(m.live[i][k])) live[i][k] = Math.min(S[k].max, Math.max(S[k].min, m.live[i][k])); }); });
  } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ file, live })); } catch (e) {} };

  let el = null, level = 0;
  function show(l) {
    if (l !== undefined) level = l; if (!el) return;
    el.querySelector('#tune-name').textContent = 'TUNE LEVEL ' + (level + 1);
    el.querySelector('#tune-level span').textContent = 'LEVEL ' + ((level + 1) % L.length + 1);
    keys.forEach(k => { const i = el.querySelector('#t-' + k); i.value = live[level][k]; i.nextElementSibling.value = live[level][k]; });
  }
  function build(panel, onChange, onDone, onLevel) {
    el = panel; const btn = window.InkAbyss.button;
    el.innerHTML = '<div class="head label"><span id="tune-name"></span><span id="fps"></span></div>' +
      keys.map(k => '<div class="r label"><label for="t-' + k + '">' + S[k].label + '</label><input id="t-' + k + '" type="range" min="' + S[k].min + '" max="' + S[k].max + '" step="' + S[k].step + '"><output for="t-' + k + '"></output></div>').join('') +
      '<div class="btns">' + ['RESET', 'COPY', 'LEVEL 2', 'DONE'].map(t => btn(t, { kind: 'slate' })).join('') + '</div>';
    keys.forEach(k => el.querySelector('#t-' + k).addEventListener('input', e => { (shared.includes(k) ? live : [live[level]]).forEach(v => { v[k] = +e.target.value; }); e.target.nextElementSibling.value = live[level][k]; save(); onChange(); }));
    const [reset, copy, jump, done] = el.querySelectorAll('.btns button'); jump.id = 'tune-level';
    reset.onclick = () => { live.forEach((v, i) => Object.assign(v, file[i])); save(); show(); onChange(); };
    copy.onclick = async () => {
      const say = (v, i) => 'Level ' + (i + 1) + ': ' + keys.map(k => S[k].label.toLowerCase() + ' ' + v[k]).join(', ');   // this level, and any others that were changed
      const text = window.BRAND.NAME + ' settings. ' + live.map((v, i) => i === level || JSON.stringify(v) !== JSON.stringify(file[i]) ? say(v, i) : '').filter(Boolean).join('. ');
      let ok = true; try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
      copy.firstChild.textContent = ok ? 'COPIED' : 'NO COPY';
      setTimeout(() => { copy.firstChild.textContent = 'COPY'; }, 1200);
    };
    jump.onclick = () => onLevel((level + 1) % L.length);
    done.onclick = onDone;
    show();
  }
  window.TUNE = { on, live, build, show };
})();
