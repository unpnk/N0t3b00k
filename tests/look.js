// Visual pass: boot timing + screenshots of main screens in a few themes (no assertions). node tests/ui.js look.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  const out = (o) => ({ errors: errs.splice(0), ready: document.body.classList.contains('ready'), t: Math.round(performance.now()), ...o });
  const theme = (t) => { document.querySelector('#btn-settings').click(); document.querySelector(`[data-theme-k="${t}"]`).click(); document.querySelector('#settings').hidden = true; };
  const probe = () => { const a = document.querySelector('#app'); return { op: getComputedStyle(a).opacity, anims: a.getAnimations().map((x) => [x.animationName, x.playState, Math.round(x.currentTime)]), vis: document.visibilityState, focus: document.hasFocus() }; };
  const steps = [() => out({ shot: 'boot', ...probe() }), () => out({ shot: 'boot2', wait: 1000, ...probe() })];
  for (const t of ['paper', 'phosphor', 'ink']) {
    steps.push(() => { theme(t); return out({ shot: t + '-text', wait: 700 }); });
    steps.push(() => { document.querySelector('#mode-seg button[data-v="split"]').click(); return out({ shot: t + '-split', wait: 900 }); });
    steps.push(() => { document.querySelector('#mode-seg button[data-v="text"]').click(); document.querySelector('#btn-settings').click(); return out({ shot: t + '-settings', wait: 600 }); });
    steps.push(() => { document.querySelector('#settings').hidden = true; return out({}); });
  }
  steps.push(() => out({ done: true }));
  window.__step = async (i) => (steps[i] ? steps[i]() : out({ done: true }));
})();
