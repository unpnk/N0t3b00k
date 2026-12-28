// Run by tests/update.js in a throwaway copy of the program: the fake GitHub has version 99.0.0.
(() => {
  const errs = []; window.addEventListener('error', (e) => errs.push(String(e.message)));
  const check = (n, c, x) => { if (!c) errs.push(n + ' ' + JSON.stringify(x)); };
  const out = (o) => ({ errors: errs.splice(0), ...o }), $ = (s) => document.querySelector(s);
  const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
  const steps = [
    async () => { $('#btn-settings').click(); $('.cfg-tabs [data-tab="about"]').click(); check('check button', $('#upd-btn')); $('#upd-btn').click(); check('found', await until(() => $('#upd-btn') && $('#tb-tag').classList.contains('upd'), 8000), window.__nb.S.upd); check('tag', $('#tb-tag').textContent === '↑ V99.0.0', $('#tb-tag').textContent); return out({ shot: 'found', wait: 300 }); },
    async () => { $('#auto-update').click(); await new Promise((r) => setTimeout(r, 100)); check('switch off', window.__nb.S.settings.autoUpdate === false); $('#auto-update').click(); $('#upd-btn').click(); check('installed', await until(() => window.__nb.S.upd.state === 'done', 40000), window.__nb.S.upd); return out({ shot: 'done' }); },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
