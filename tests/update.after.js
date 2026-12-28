// Second start in tests/update.js: the updated copy opens with its notes and says the new version is the latest.
(() => {
  const errs = []; const $ = (s) => document.querySelector(s), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const check = (n, c, x) => { if (!c) errs.push(n + ' ' + JSON.stringify(x)); };
  window.__step = async (i) => {
    if (i) return { done: true, errors: [] };
    await sleep(2500);
    check('new version runs', $('#tb-tag').textContent === 'V99.0', $('#tb-tag').textContent);
    check('notes are there', window.__nb.S.notes.size >= 1, window.__nb.S.notes.size);
    const r = await nb.updateCheck(); check('nothing newer', r.state === 'latest', r);
    return { errors: errs };
  };
})();
