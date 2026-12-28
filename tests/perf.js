// Scenario: a big vault (1500 notes). Boot, list, search and switching must stay fast. node tests/ui.js perf.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const time = (fn) => { const t = performance.now(); const r = fn(); return [performance.now() - t, r]; };
  const steps = [
    () => {
      const S = window.__nb.S;
      check('all notes loaded', S.notes.size >= 1500, S.notes.size);
      check('boot finished under 6 s', performance.now() < 6000, Math.round(performance.now()));
      return out({ metric: { notes: S.notes.size, readyAtMs: Math.round(performance.now()) }, shot: 'perf-list' });
    },
    () => {
      const S = window.__nb.S;
      window.__nb.Search.query('прогрев'); // first query builds the per-note text cache
      const [cold] = time(() => window.__nb.Search.query('уникальнаяфраза'));
      const [warm, ids] = time(() => window.__nb.Search.query('уникальнаяфраза'));
      const [multi] = time(() => window.__nb.Search.query('проект бюджет релиз'));
      check('search finds the one note', ids.length === 1 && S.notes.get(ids[0]).title.endsWith('#777'), ids.length);
      check('warm search under 60 ms', warm < 60, Math.round(warm));
      window.__nb.Search.close();
      return out({ metric: { searchColdMs: Math.round(cold), searchWarmMs: +warm.toFixed(1), searchThreeWordsMs: +multi.toFixed(1) } });
    },
    () => {
      const [filter] = time(() => { const i = document.querySelector('#search'); i.value = 'бюджет'; i.dispatchEvent(new Event('input')); });
      const shown = document.querySelectorAll('.note-item').length;
      const i = document.querySelector('#search'); i.value = ''; i.dispatchEvent(new Event('input'));
      const [folder] = time(() => document.querySelector('.nav-item[data-type="folder"]').click());
      check('list filter under 400 ms', filter < 400, Math.round(filter));
      return out({ metric: { listFilterMs: Math.round(filter), filtered: shown, folderSwitchMs: Math.round(folder) } });
    },
    () => {
      document.querySelector('.nav-item[data-type="all"]').click();
      const items = [...document.querySelectorAll('.note-item')].slice(0, 40);
      const [open] = time(() => items.forEach((el) => el.click()));
      const board = [...window.__nb.S.notes.values()].find((n) => n.mode === 'split');
      const [b] = time(() => { document.querySelector(`.nav-item[data-type="all"]`).click(); window.__nb.openFound(board, ''); });
      check('opening 40 notes under 2 s', open < 2000, Math.round(open));
      return out({ metric: { open40NotesMs: Math.round(open), openBoardNoteMs: Math.round(b) }, shot: 'perf-board' });
    },
    () => {
      const S = window.__nb.S;
      const ids = [...S.notes.keys()].slice(100, 160);
      S.pick = new Set(ids);
      const [t] = time(() => { document.querySelector('#pickbar') && null; });
      const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
      return out({ metric: { heapMB: mem, misc: Math.round(t) } });
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
