// Screenshots of the four toast styles in two themes. node tests/ui.js toasts.js
(() => {
  const errs = []; window.addEventListener('error', (e) => errs.push(String(e.message)));
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const steps = [];
  for (const theme of ['paper', 'phosphor']) for (const st of ['rings', 'frame', 'term', 'raster']) {
    steps.push(() => { const S = window.__nb.S; S.settings.theme = theme; document.body.dataset.theme = theme; S.settings.toastStyle = st; window.__toast('ИМПОРТИРОВАНО: 3'); return out({ wait: 1300, shot: `toast-${theme}-${st}` }); });
  }
  steps.push(() => out({ done: true }));
  window.__step = async (i) => (steps[i] ? steps[i]() : out({ done: true }));
})();
