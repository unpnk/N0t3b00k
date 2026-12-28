// How much CPU and memory the notebook takes: in use, in the background, hidden in the tray, with a big board.
// 100 % = one core. node tests/ui.js load.js [--exe ...]
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const real = Document.prototype.hasFocus;
  const focus = (on) => { document.hasFocus = () => on; window.dispatchEvent(new Event(on ? 'focus' : 'blur')); };
  const use = (label, ms = 6000) => ({ usage: { label, ms }, errors: errs.splice(0), wait: 50 });
  const big = () => {
    const items = [], T = ['sticky', 'rect', 'ellipse', 'text'];
    for (let i = 0; i < 600; i++) { const type = T[i % 4]; items.push({ id: 'load' + i, type, x: (i % 30) * 260, y: ((i / 30) | 0) * 260, w: 180, h: type === 'text' ? 30 : 160, text: 'item number ' + i + (i % 3 ? '' : ' with a longer text inside it'), color: 'paper' }); }
    for (let i = 0; i < 300; i++) items.push({ id: 'arr' + i, type: 'arrow', from: 'load' + i, to: 'load' + (i + 31), pts: [[0, 0], [1, 1]], color: 'ink' });
    return { items, view: { x: 0, y: 0, z: 1 } };
  };
  const steps = [
    async () => { document.querySelector('#btn-new').click(); await sleep(100); document.querySelector('#title').value = 'Load'; document.querySelector('#title').dispatchEvent(new Event('input')); focus(true); return { errors: [], wait: 4000 }; },
    () => use('text note, window in use'),
    () => { focus(false); return { errors: [], wait: 1500 }; },
    () => use('text note, another app in front'),
    () => ({ win: 'hide', errors: [], wait: 1500 }),
    () => use('hidden in the tray'),
    () => { focus(true); return { win: 'show', errors: [], wait: 1000 }; },
    async () => {
      window.__nb.setMode('board'); await sleep(900);
      const n = window.__nb.S.notes.get(window.__nb.S.cur); n.board = big();
      const t0 = performance.now(); Board.load(n.board); const load = performance.now() - t0;
      const t1 = performance.now(); Board.setView({ x: 40, y: 40, z: 0.1 }); const first = performance.now() - t1;
      const t2 = performance.now(); Board.setView({ x: 40, y: 40, z: 0.11 }); const next = performance.now() - t2;
      const t3 = performance.now(); Board.select(['load1', 'load2', 'load3']); const select = performance.now() - t3;
      return { errors: errs.splice(0), wait: 1500, metric: { board: '600 items + 300 arrows', loadMs: +load.toFixed(1), firstZoomOutMs: +first.toFixed(1), nextZoomMs: +next.toFixed(1), selectMs: +select.toFixed(1) } };
    },
    () => use('board of 900 items, in use'),
    () => { focus(false); return { errors: [], wait: 1500 }; },
    () => use('board of 900 items, another app in front'),
    () => { document.hasFocus = real; return { done: true, errors: errs.splice(0) }; },
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
