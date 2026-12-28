// Board tools of v1.5: text | board divider, line weight + auto weight, scaling several objects together, align / distribute.
// node tests/ui.js v18.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const S = () => window.__nb.S;
  const near = (a, b, e = 0.6) => Math.abs(a - b) <= e;
  const it = (id) => Board.data().items.find((i) => i.id === id);
  const key = (code, o = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: o.key || code, code, bubbles: true, cancelable: true, ...o }));
  const pe = (el, t, x, y, o = {}) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, ...o }));
  const drag = (el, x0, y0, x1, y1, o) => { pe(el, 'pointerdown', x0, y0, o); pe($('#board'), 'pointermove', (x0 + x1) / 2, (y0 + y1) / 2, o); pe($('#board'), 'pointermove', x1, y1, o); pe($('#board'), 'pointerup', x1, y1, o); };
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const strokePx = (id) => { const p = $(`#world [data-id="${id}"] .ink`), v = Board.getView(); return parseFloat(getComputedStyle(p).strokeWidth) * v.z; };
  const setBoard = (items) => { const n = S().notes.get(S().cur); n.board = { items, view: { x: 100, y: 100, z: 1 } }; Board.load(n.board); };
  const base = () => [
    { id: 'aaaa0001', type: 'sticky', x: 0, y: 0, w: 180, h: 180, text: 'one two three four five six', color: 'yellow' },
    { id: 'aaaa0002', type: 'rect', x: 300, y: 60, w: 120, h: 80, text: 'box', color: 'paper' },
    { id: 'aaaa0003', type: 'ellipse', x: 520, y: 200, w: 100, h: 100, text: '', color: 'paper' },
    { id: 'aaaa0004', type: 'pen', pts: [[0, 300], [60, 340], [120, 300]], color: 'ink' },
    { id: 'aaaa0005', type: 'arrow', from: 'aaaa0001', to: 'aaaa0002', pts: [[0, 0], [1, 1]], color: 'ink' },
  ];
  const dragDivider = (dx) => {
    const h = $('.split-h[data-split="text"]'), [x, y] = centre(h);
    pe(h, 'pointerdown', x, y); pe(h, 'pointermove', x + dx, y); pe(h, 'pointerup', x + dx, y);
  };
  // tools / zoom / selection bars: inside the board, not over each other
  const bars = () => {
    const b = $('#board-view').getBoundingClientRect(), l = ['#board-tools', '#board-zoom', '#board-selbar'].filter((q) => !$(q).hidden).map((q) => [q, $(q).getBoundingClientRect()]);
    bars.why = l.map(([q, r]) => [q, Math.round(r.left - b.left), Math.round(b.right - r.right), Math.round(r.top), Math.round(r.bottom)]);
    return l.every(([, r]) => r.left >= b.left - 1 && r.right <= b.right + 1) && l.every(([, r], i) => l.every(([, q], j) => i === j || r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top));
  };
  const steps = [
    async () => { // the divider between text and board
      $('#btn-new').click(); await sleep(80); $('#title').value = 'Board v18'; $('#title').dispatchEvent(new Event('input'));
      const h = $('.split-h[data-split="text"]');
      check('no divider in text mode', getComputedStyle(h).display === 'none');
      window.__nb.setMode('split'); await sleep(900);
      const [x, y] = centre(h);
      check('divider can be grabbed with a mouse', document.elementFromPoint(x, y) === h, String(document.elementFromPoint(x, y) && document.elementFromPoint(x, y).id));
      dragDivider(60); await sleep(30);
      const w0 = $('#text-view').offsetWidth, b0 = $('#board-view').offsetWidth;
      dragDivider(-50); await sleep(30);
      check('text shrinks, board grows', near($('#text-view').offsetWidth, w0 - 50, 2) && near($('#board-view').offsetWidth, b0 + 50, 2), [w0, $('#text-view').offsetWidth]);
      dragDivider(-3000); await sleep(30);
      check('keeps a minimum', $('#text-view').offsetWidth >= 215 && $('#board-view').offsetWidth > 300, $('#text-view').offsetWidth);
      dragDivider(3000); await sleep(30);
      check('and on the other side', $('#board-view').offsetWidth >= 215, $('#board-view').offsetWidth);
      check('saved', S().settings.layout.text > 0.5);
      check('bars fit a narrow board', bars(), bars.why);
      return out({ shot: 'v18-split-wide' });
    },
    async () => { // panels hidden: still works; double click resets; the list divider works next to the board too
      document.body.classList.add('compact'); await sleep(450);
      const w0 = $('#text-view').offsetWidth; dragDivider(-200); await sleep(30);
      check('works with panels hidden', near($('#text-view').offsetWidth, w0 - 200, 2));
      document.body.classList.remove('compact'); await sleep(450);
      $('.split-h[data-split="text"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(30);
      check('double click resets', near($('#text-view').offsetWidth / $('#views').offsetWidth, 0.44, 0.01), $('#text-view').offsetWidth / $('#views').offsetWidth);
      window.__nb.setMode('board'); await sleep(900);
      const lh = $('.split-h[data-split="list"]'), [x, y] = centre(lh), l0 = $('#list').offsetWidth;
      check('list divider reachable in board mode', document.elementFromPoint(x, y) === lh);
      pe(lh, 'pointerdown', x, y); pe(lh, 'pointermove', x + 80, y); pe(lh, 'pointerup', x + 80, y); await sleep(500);
      check('list resizes in board mode', near($('#list').offsetWidth, l0 + 80, 2));
      lh.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(450);
      return out({ size: [820, 640], wait: 300 });
    },
    async () => {
      window.__nb.setMode('split'); await sleep(900);
      const w0 = $('#text-view').offsetWidth; dragDivider(60); await sleep(30);
      check('works in a narrow window', near($('#text-view').offsetWidth, w0 + 60, 3), [w0, $('#text-view').offsetWidth]);
      $('.split-h[data-split="text"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      window.__nb.setMode('board');
      return out({ size: [1280, 820], wait: 500 });
    },
    async () => { // line weight is set by hand and zooms with the board; nothing changes by itself
      setBoard(base()); await sleep(60); const same = JSON.stringify(Board.data().items);
      const fs = () => parseFloat(getComputedStyle($('#world [data-id="aaaa0001"] .bi-text')).fontSize);
      for (const z of [1, 0.05, 3]) { Board.setView({ x: 100, y: 100, z }); await sleep(30); check(`weight and text follow the zoom ${z}`, near(strokePx('aaaa0005'), 2.2 * z, 0.02) && fs() === 15, [strokePx('aaaa0005'), fs()]); }
      check('zoom changes no item', JSON.stringify(Board.data().items) === same); check('no auto button', !$('#auto-weight'));
      Board.setView({ x: 100, y: 100, z: 0.05 });
      $('#board-tools [data-t="arrow"]').click(); const val = () => parseFloat($('#board-selbar .sw-val').textContent);
      check('weight control with a drawing tool', !$('#board-selbar').hidden && !!$('#board-selbar .sw-val'));
      for (let i = 0; i < 12; i++) $('#board-selbar [data-a="sw+"]').click(); const chosen = val(); check('set before drawing', chosen >= 48, chosen);
      const r = $('#board').getBoundingClientRect(), n0 = Board.data().items.length;
      drag($('#board'), r.left + 300, r.top + 400, r.left + 500, r.top + 460); await sleep(30);
      const a = Board.data().items[Board.data().items.length - 1];
      check('arrow drawn with it', Board.data().items.length === n0 + 1 && a.type === 'arrow' && a.sw === chosen, [a.sw, chosen]); check('visible at 5 %', strokePx(a.id) > 2, strokePx(a.id));
      $('#board-selbar [data-a="sw+"]').click(); check('thicker', it(a.id).sw > chosen); $('#board-selbar [data-a="sw-"]').click(); $('#board-selbar [data-a="sw-"]').click(); check('thinner', it(a.id).sw < chosen);
      key('KeyZ', { ctrlKey: true }); check('undo of the weight', it(a.id).sw === chosen);
      check('choice saved', S().settings.boardLines.sw > 0); Board.setPrefs({ sw: 0 });
      return out({ shot: 'v18-weight' });
    },
    async () => { // scale several objects together
      setBoard(base()); await sleep(60); $('#board').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 700, clientY: 500 }));
      document.activeElement.blur(); key('KeyA', { ctrlKey: true }); await sleep(40);
      check('shared frame', !!$('#sel-box') && document.querySelectorAll('#sel-box .gh').length === 4);
      check('align buttons', document.querySelectorAll('#board-selbar [data-arr]').length === 10);
      const h = $('.gh[data-h="se"]'), [x, y] = centre(h);
      check('corner can be grabbed', document.elementFromPoint(x, y) === h);
      const b0 = Board.data().items;
      drag(h, x, y, x + 310, y + 170); await sleep(30);
      const k = it('aaaa0001').w / 180;
      check('grew', k > 1.3, k);
      for (const id of ['aaaa0001', 'aaaa0002', 'aaaa0003']) { const a = b0.find((i) => i.id === id), b = it(id); check(`uniform ${id}`, near(b.w / a.w, k, 1e-6) && near(b.h / a.h, k, 1e-6) && near(b.x, a.x * k, 0.01) && near(b.y, a.y * k, 0.01), [b, k]); }
      check('text scaled', near(it('aaaa0001').fs / 15, k, 1e-6));
      check('pen scaled', near(it('aaaa0004').pts[2][0], 120 * k, 0.01));
      check('bound arrow follows', near(it('aaaa0005').pts[0][0], 180 * k, 30), it('aaaa0005').pts);
      const again = Board.data().items; key('KeyZ', { ctrlKey: true });
      check('one undo restores all', JSON.stringify(Board.data().items) === JSON.stringify(b0));
      key('KeyY', { ctrlKey: true });
      check('redo', JSON.stringify(Board.data().items) === JSON.stringify(again));
      check('selection survives undo / redo', Board.selection.length === 5, Board.selection);
      check('bars do not overlap', bars(), bars.why);
      return out({ shot: 'v18-group' });
    },
    async () => { // the opposite corner stays; Alt = around the centre; tiny scale stops before collapsing
      for (const [c, fx, fy] of [['nw', 1, 1], ['ne', 0, 1], ['sw', 1, 0], ['se', 0, 0]]) {
        setBoard(base()); Board.select(['aaaa0001', 'aaaa0002', 'aaaa0003']); await sleep(20);
        const u = () => { const l = Board.data().items.slice(0, 3); const x = Math.min(...l.map((i) => i.x)), y = Math.min(...l.map((i) => i.y)); return { x, y, x2: Math.max(...l.map((i) => i.x + i.w)), y2: Math.max(...l.map((i) => i.y + i.h)) }; };
        const a = u(), h = $(`.gh[data-h="${c}"]`), [x, y] = centre(h);
        drag(h, x, y, x + (fx ? -100 : 100), y + (fy ? -60 : 60));
        const b = u();
        check(`${c}: opposite corner fixed`, near(fx ? b.x2 : b.x, fx ? a.x2 : a.x, 0.01) && near(fy ? b.y2 : b.y, fy ? a.y2 : a.y, 0.01), [a, b]);
      }
      setBoard(base()); Board.select(['aaaa0001', 'aaaa0002']); const h = $('.gh[data-h="se"]'), [x, y] = centre(h);
      drag(h, x, y, x + 100, y + 40, { altKey: true });
      const m = Board.data().items; check('Alt keeps the centre', near((Math.min(m[0].x, m[1].x) + Math.max(m[0].x + m[0].w, m[1].x + m[1].w)) / 2, 210, 0.01));
      setBoard(base()); Board.select(['aaaa0001', 'aaaa0002']); { const g = $('.gh[data-h="se"]'), [p, q] = centre(g); drag(g, p, q, p - 5000, q - 5000); }
      check('never collapses', Board.data().items.slice(0, 2).every((i) => i.w > 1 && i.h > 1 && isFinite(i.x)), Board.data().items.slice(0, 2));
      check('proportions kept at the limit', near(it('aaaa0001').w / it('aaaa0002').w, 1.5, 1e-6));
      return out({});
    },
    async () => { // align, distribute, stack
      const run = (how, ids = ['aaaa0001', 'aaaa0002', 'aaaa0003']) => { setBoard(base()); Board.select(ids); $(`#board-selbar [data-arr="${how}"]`).click(); return ids.map(it); };
      const all = (l, f) => l.every((i) => near(f(i), f(l[0]), 0.01));
      check('left', all(run('left'), (i) => i.x)); check('right', all(run('right'), (i) => i.x + i.w)); check('hcenter', all(run('hcenter'), (i) => i.x + i.w / 2));
      check('top', all(run('top'), (i) => i.y)); check('bottom', all(run('bottom'), (i) => i.y + i.h)); check('vcenter', all(run('vcenter'), (i) => i.y + i.h / 2));
      let l = run('disth'); check('equal gaps, ends stay', near(l[1].x - 180, l[2].x - l[1].x - 120, 0.01) && l[0].x === 0 && l[2].x === 520, l.map((i) => i.x));
      l = run('distv'); { const s = [...l].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2); check('vertical gaps', near(s[1].y - s[0].y - s[0].h, s[2].y - s[1].y - s[1].h, 0.01)); }
      l = run('row'); check('row', all(l, (i) => i.y + i.h / 2) && l[1].x > l[0].x + l[0].w && l[2].x > l[1].x + l[1].w);
      l = run('col'); check('column', all(l, (i) => i.x + i.w / 2)); { const s = [...l].sort((a, b) => a.y - b.y); check('column has no overlaps', s[1].y > s[0].y + s[0].h && s[2].y > s[1].y + s[1].h); }
      setBoard(base()); Board.select(['aaaa0001', 'aaaa0002']); check('distribute needs three', $('[data-arr="disth"]').disabled);
      key('KeyA', { altKey: true }); check('Alt+A aligns left', it('aaaa0002').x === 0);
      setBoard(base()); Board.select(['aaaa0001', 'aaaa0002', 'aaaa0003']); key('KeyH', { altKey: true, shiftKey: true }); check('Alt+Shift+H distributes', near(it('aaaa0002').x - 180, 520 - it('aaaa0002').x - 120, 0.01));
      return out({ shot: 'v18-align' });
    },
    async () => { // a real big picture: the case from the report
      const c = document.createElement('canvas'); c.width = 6000; c.height = 4000; const g = c.getContext('2d'); g.fillStyle = '#456'; g.fillRect(0, 0, 6000, 4000);
      setBoard([{ id: 'bbbb0001', type: 'image', src: '', x: 0, y: 0, w: 6000, h: 4000 }, { id: 'bbbb0002', type: 'image', src: '', x: 9000, y: 1000, w: 6000, h: 4000 }, { id: 'bbbb0003', type: 'arrow', from: 'bbbb0001', to: 'bbbb0002', pts: [[0, 0], [1, 1]], color: 'accent' }]);
      Board.fit(); await sleep(500);
      const z = Board.getView().z;
      check('zoomed far out', z < 0.1, z);
      Board.select(['bbbb0003']); for (let i = 0; i < 12; i++) $('#board-selbar [data-a="sw+"]').click();
      check('arrow between big pictures can be made visible', strokePx('bbbb0003') > 1.5, strokePx('bbbb0003'));
      const d = $('#world [data-id="bbbb0003"] .ink').getBoundingClientRect(); check('arrow head has a size on screen', d.height > 5, d.height);
      return out({ shot: 'v18-big' });
    },
    async () => { // search inside the open note: text, split words, tables, the board; Ctrl+F, Enter, Shift+Enter, Esc
      window.__nb.setMode('split'); await sleep(900);
      const html = '<p>Кот и <b>ко</b>т, ещё КОТ.</p>' + '<p>пустая строка</p>'.repeat(60) + '<table><tbody><tr><td>кот</td><td>нет</td></tr></tbody></table><details><summary>т</summary><p>скрытый кот</p></details><p>ёлка</p>';
      Editor.load(html); const before = Editor.html();
      setBoard([{ id: 'eeee0001', type: 'sticky', x: 0, y: 0, w: 180, h: 180, text: 'на доске кот', color: 'yellow' }, { id: 'eeee0002', type: 'rect', x: 5000, y: 0, w: 180, h: 80, text: 'Кот далеко', color: 'paper' }]);
      getSelection().removeAllRanges(); document.activeElement.blur(); key('KeyF', { ctrlKey: true }); await sleep(30);
      const q = $('#nf-q'), type = (v) => { q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); }, press = (k, o = {}) => q.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true, ...o }));
      check('Ctrl+F opens the bar with focus', NoteFind.isOpen && document.activeElement === q);
      type('кот'); check('finds everything', NoteFind.state.n === 7, NoteFind.state); check('counter', $('#nf-n').textContent === '1/7', $('#nf-n').textContent);
      for (let i = 0; i < 3; i++) press('Enter'); await sleep(30);
      check('goes to a far match', $('#ed-scroll').scrollTop > 300, $('#ed-scroll').scrollTop); check('focus stays in the bar', document.activeElement === q);
      press('Enter'); check('opens a folded block', $('#ed details').open);
      press('Enter'); press('Enter'); await sleep(250); check('shows the item on the board', NoteFind.state.i === 6 && Board.selection[0] === 'eeee0002', [NoteFind.state, Board.selection]);
      press('Enter'); check('goes round', NoteFind.state.i === 0); press('Enter', { shiftKey: true }); check('and back', NoteFind.state.i === 6);
      type('елка'); check('е finds ё', NoteFind.state.n === 1); type('zzz'); check('nothing found', $('#nf-n').textContent === '0' && $('#nf').classList.contains('none'));
      type('кот'); $('#ed p').textContent = 'без зверей'; await sleep(300); check('counts again after an edit', NoteFind.state.n === 4, NoteFind.state.n);
      window.__nb.setMode('text'); await sleep(900); check('text mode: only the text', NoteFind.state.n === 2, NoteFind.state); window.__nb.setMode('split'); await sleep(900);
      window.__shotNext = true; return out({ shot: 'v18-find' });
    },
    async () => {
      const q = $('#nf-q'); q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      check('Esc closes and clears', !NoteFind.isOpen && !CSS.highlights.has('nb-find')); check('the found word is selected in the text', /кот/i.test(String(getSelection())), String(getSelection()));
      check('no marks left in the note', !/mark|nb-find/.test(Editor.html()));
      key('KeyF', { ctrlKey: true, shiftKey: true }); check('Ctrl+Shift+F: the list filter', document.activeElement === $('#search')); document.activeElement.blur();
      window.__nb.setMode('board'); await sleep(900); return out({});
    },
    async () => { // English interface has no Russian in the new bar; weights survive the compact format
      check('compact has sw', /sw=6/.test(NBShared.boardCompact({ items: [{ id: 'cccc0001', type: 'arrow', pts: [[0, 0], [9, 9]], from: 'x1', to: 'x2', sw: 6 }] })));
      const r = NBShared.applyOps({ items: [] }, '+ rect "a" @0,0 as=a sw=8\n+ rect "b" @300,0 as=b\n+ arrow a>b sw=5'); check('ops take sw', r.errors.length === 0 && r.board.items[0].sw === 8 && r.board.items[2].sw === 5, r.errors);
      setBoard(base()); Board.select(['aaaa0001', 'aaaa0002', 'aaaa0003']);
      $('#btn-settings').click(); $('.cfg-tabs [data-tab="look"]').click(); $('[data-lang="en"]').click(); await sleep(250); $('#settings').hidden = true;
      Board.select(['aaaa0001', 'aaaa0002', 'aaaa0003']); await sleep(60);
      const left = [...document.querySelectorAll('#board-selbar [title], #board-zoom [title]')].map((e) => e.title).filter((t) => /[а-яё]/i.test(t));
      check('board bars in English', !left.length, left);
      return out({});
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
