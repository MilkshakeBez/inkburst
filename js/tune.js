/* The on-screen TUNE panel. Starting values come from settings.js; changes are
   remembered on this phone only, until RESET. */
(function () {
  'use strict';
  const KEY = 'ink-abyss-tune' /* the old name, kept so saved settings still load */, S = window.SETTINGS, keys = Object.keys(S);
  // Hidden from visitors: the panel shows only when the address ends in #tune
  const on = location.hash === '#tune';
  addEventListener('hashchange', () => location.reload());
  const file = {}, live = {}; keys.forEach(k => { file[k] = live[k] = S[k].value; });
  if (on) try { // ignore remembered values once settings.js itself has been changed
    const m = JSON.parse(localStorage.getItem(KEY));
    if (m && JSON.stringify(m.file) === JSON.stringify(file)) keys.forEach(k => { if (Number.isFinite(m.live[k])) live[k] = Math.min(S[k].max, Math.max(S[k].min, m.live[k])); });
  } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ file, live })); } catch (e) {} };

  function build(el, onChange, onDone) {
    const btn = window.InkAbyss.button;
    el.innerHTML = '<div class="head label"><span>TUNE</span><span id="fps"></span></div>' +
      keys.map(k => '<div class="r label"><label for="t-' + k + '">' + S[k].label + '</label><input id="t-' + k + '" type="range" min="' + S[k].min + '" max="' + S[k].max + '" step="' + S[k].step + '"><output for="t-' + k + '"></output></div>').join('') +
      '<div class="btns">' + btn('RESET', { kind: 'slate' }) + btn('COPY', { kind: 'slate' }) + btn('DONE', { kind: 'slate' }) + '</div>';
    const show = () => keys.forEach(k => { const i = el.querySelector('#t-' + k); i.value = live[k]; i.nextElementSibling.value = live[k]; });
    keys.forEach(k => el.querySelector('#t-' + k).addEventListener('input', e => { live[k] = +e.target.value; e.target.nextElementSibling.value = live[k]; save(); onChange(); }));
    const [reset, copy, done] = el.querySelectorAll('.btns button');
    reset.onclick = () => { Object.assign(live, file); save(); show(); onChange(); };
    copy.onclick = async () => {
      const text = window.BRAND.NAME + ' settings: ' + keys.map(k => S[k].label.toLowerCase() + ' ' + live[k]).join(', ');
      let ok = true; try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
      copy.firstChild.textContent = ok ? 'COPIED' : 'NO COPY';
      setTimeout(() => { copy.firstChild.textContent = 'COPY'; }, 1200);
    };
    done.onclick = onDone;
    show();
  }
  window.TUNE = { on, live, build };
})();
