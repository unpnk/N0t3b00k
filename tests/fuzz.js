// The big bug hunt: (1) a damaged vault, (2) thousands of random actions on the board, (3) the same in the text editor.
// After every action the state is checked against rules that must always hold. A failure prints its seed and the last
// actions, so it can be replayed. node tests/ui.js fuzz.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push('ERR ' + String(e.message) + ' @' + String(e.filename).split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.stack || e.reason).slice(0, 300)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`.slice(0, 500)); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0, 8), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const S = () => window.__nb.S;
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pe = (el, t, x, y, o = {}) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, ...o }));
  const key = (code, o = {}) => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: o.key || code, code, bubbles: true, cancelable: true, ...o })); document.body.dispatchEvent(new KeyboardEvent('keyup', { key: o.key || code, code, bubbles: true })); };

  // ---------- rules of a healthy board ----------
  function boardRules() {
    const { items, view } = Board.data(), bad = [];
    const ids = new Set();
    const num = (v) => typeof v === 'number' && isFinite(v);
    for (const i of items) {
      if (ids.has(i.id)) bad.push('duplicate id ' + i.id); ids.add(i.id);
      if (i.pts) { if (i.pts.length < 2 || !i.pts.every((p) => num(p[0]) && num(p[1]))) bad.push('points ' + JSON.stringify(i).slice(0, 120)); }
      else if (![i.x, i.y, i.w, i.h].every(num) || i.w <= 0 || i.h <= 0) bad.push('geometry ' + JSON.stringify(i).slice(0, 160));
      if (i.fs !== undefined && !(num(i.fs) && i.fs > 0)) bad.push('font ' + i.fs);
      if (i.sw !== undefined && !(num(i.sw) && i.sw > 0)) bad.push('weight ' + i.sw);
    }
    for (const i of items) if (i.from && (!ids.has(i.from) || !ids.has(i.to))) bad.push('arrow to nowhere ' + i.id);
    if (![view.x, view.y, view.z].every(num) || view.z <= 0) bad.push('view ' + JSON.stringify(view));
    const dom = document.querySelectorAll('#world > [data-id]').length;
    if (dom !== items.length) bad.push(`dom ${dom} != items ${items.length}`);
    if (Board.selection.some((id) => !ids.has(id))) bad.push('ghost selection');
    if (/NaN|undefined|Infinity/.test($('#world').innerHTML.replace(/>[^<]*</g, '><'))) bad.push('NaN in the drawing');
    return bad;
  }
  // ---------- random board actions, through the same events a mouse and a keyboard send ----------
  function boardActions(R) {
    const b = $('#board'), pick = (a) => a[(R() * a.length) | 0], r = () => b.getBoundingClientRect();
    const pt = () => { const q = r(); return [q.left + 20 + R() * (q.width - 40), q.top + 20 + R() * (q.height - 40)]; };
    const mod = () => ({ shiftKey: R() < 0.25, altKey: R() < 0.1 });
    const drag = (el, p, q, o) => { pe(el, 'pointerdown', ...p, o); for (let i = 1; i <= 3; i++) pe(b, 'pointermove', p[0] + (q[0] - p[0]) * i / 3, p[1] + (q[1] - p[1]) * i / 3, o); pe(b, R() < 0.03 ? 'pointercancel' : 'pointerup', ...q, o); };
    const itemEl = () => { const l = [...document.querySelectorAll('#world > [data-id]')]; return l.length ? pick(l) : null; };
    const hit = (el) => el.classList.contains('bi-svg') ? el.children[0] : el;
    const bar = () => { const l = [...document.querySelectorAll('#board-selbar button:not(:disabled)')].filter((x) => x.dataset.a !== 'del' || R() < 0.1); if (l.length) pick(l).click(); };
    return {
      draw: () => { const t = pick(['rect', 'ellipse', 'arrow', 'pen', 'sticky', 'text']); $(`#board-tools [data-t="${t}"]`).click(); const from = R() < 0.6 && itemEl(); drag(from ? hit(from) : b, pt(), pt(), mod()); if (Board.editing) { const a = document.activeElement; if (a && a.isContentEditable) document.execCommand('insertText', false, pick(['a', 'слово два', '😀', '<b>x</b>', '\n\n', ' '])); Board.flush(); } if (R() < 0.7) $('#board-tools [data-t="select"]').click(); },
      moveItem: () => { const e = itemEl(); if (e) drag(hit(e), pt(), pt(), mod()); },
      marquee: () => { $('#board-tools [data-t="select"]').click(); drag(b, pt(), pt(), mod()); },
      all: () => key('KeyA', { ctrlKey: true }),
      scale: () => { const h = [...document.querySelectorAll('.gh, .handle')]; if (h.length) { const e = pick(h), q = e.getBoundingClientRect(); drag(e, [q.left, q.top], pt(), mod()); } },
      bar, bar2: bar,
      align: () => { if (Board.selection.length < 2) key('KeyA', { ctrlKey: true }); const l = [...document.querySelectorAll('[data-arr]:not(:disabled)')]; if (l.length) pick(l).click(); else key(pick(['KeyA', 'KeyH', 'KeyD', 'KeyW', 'KeyV', 'KeyS']), { altKey: true, shiftKey: R() < 0.3 }); },
      undo: () => key('KeyZ', { ctrlKey: true }), undo2: () => { for (let i = R() * 8; i > 0; i--) key('KeyZ', { ctrlKey: true }); },
      redo: () => key('KeyY', { ctrlKey: true }), dup: () => { if (Board.data().items.length < 120) key('KeyD', { ctrlKey: true }); },
      del: () => { if (R() < 0.4) key('Delete'); }, nudge: () => key(pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']), { key: pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']), shiftKey: R() < 0.5 }),
      wheel: () => { const [x, y] = pt(); b.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: (R() - 0.5) * 1600, deltaX: R() < 0.2 ? (R() - 0.5) * 3000 : 0, ctrlKey: R() < 0.2 })); },
      pan: () => drag(b, pt(), pt(), { button: 1 }), fit: () => key('KeyF'),
      modal: () => { const code = pick(['KeyS', 'KeyG', 'KeyZ', 'Space']); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, bubbles: true, cancelable: true })); pe(b, 'pointermove', ...pt()); pe(b, 'pointermove', ...pt()); if (R() < 0.3) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); document.body.dispatchEvent(new KeyboardEvent('keyup', { key: code, code, bubbles: true })); },
      edit: () => { const e = itemEl(); if (!e || e.classList.contains('bi-svg')) return; const p = pt(); pe(e, 'pointerdown', ...p); pe(b, 'pointerup', ...p); pe(e, 'pointerdown', ...p); pe(b, 'pointerup', ...p); if (Board.editing) { document.execCommand(pick(['insertText', 'delete']), false, 'правка ' + ((R() * 99) | 0)); Board.flush(); } },
      reload: () => { const d = Board.data(); Board.flush(); const e = Board.data(); Board.load(e); if (JSON.stringify(Board.data().items) !== JSON.stringify(e.items)) throw new Error('load(data()) changed the items'); void d; },
    };
  }
  let changes = 0, peak = 0;
  async function fuzzBoard(seed, n) {
    let last = ''; const R = rng(seed), A = boardActions(R), names = Object.keys(A), log = [];
    Board.load({ items: [], view: { x: 0, y: 0, z: 1 } }); document.activeElement.blur(); pe($('#board'), 'pointermove', $('#board').getBoundingClientRect().left + 60, $('#board').getBoundingClientRect().top + 60);
    for (let i = 0; i < n; i++) {
      const a = names[(R() * names.length) | 0]; log.push(a); if (log.length > 12) log.shift();
      const e0 = errs.length;
      try { A[a](); } catch (e) { errs.push(`seed ${seed} step ${i} ${a}: ${e.message}`); }
      const now = JSON.stringify(Board.data().items); if (now !== last) changes++; last = now; peak = Math.max(peak, Board.data().items.length);
      const bad = boardRules();
      if (bad.length || errs.length > e0) { errs.push(`seed ${seed} step ${i} [${log.join(' ')}]: ${bad.slice(0, 3).join(' | ')}`); return false; }
      if (i % 40 === 0) await sleep(0);
    }
    // undo to the bottom and redo to the top must give exactly the same board
    Board.flush(); $('#board-tools [data-t="select"]').click(); Board.addItems([{ id: 'last' + seed, type: 'rect', x: 0, y: 0, w: 50, h: 50, text: '', color: 'paper' }]); await sleep(30);
    const top = JSON.stringify(Board.data().items);
    for (let i = 0; i < 90; i++) key('KeyZ', { ctrlKey: true });
    const b1 = boardRules(); for (let i = 0; i < 90; i++) key('KeyY', { ctrlKey: true });
    if (b1.length) errs.push(`seed ${seed} after full undo: ${b1[0]}`);
    check(`seed ${seed}: undo / redo is exact`, JSON.stringify(Board.data().items) === top);
    return true;
  }
  // ---------- text editor ----------
  function editorRules() {
    const ed = $('#ed'), bad = [], html = Editor.html();
    const clean = sanitize(html), twice = sanitize(clean);
    if (clean !== twice) bad.push('sanitize is not stable');
    if (ed.querySelector('p p, p ul, p table, h1 p, script, iframe')) bad.push('broken nesting ' + (ed.querySelector('p p, p ul, p table, h1 p') || ed.querySelector('script, iframe')).parentElement.outerHTML.slice(0, 200));
    if ([...ed.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) bad.push('loose text at the top level');
    try { NBShared.mdToHtml(htmlToMd(html)); } catch (e) { bad.push('markdown: ' + e.message); }
    return bad;
  }
  async function fuzzEditor(seed, n) {
    const R = rng(seed), pick = (a) => a[(R() * a.length) | 0], ed = $('#ed'), log = [];
    Editor.load('<p>начало</p>'); ed.focus();
    const caret = () => { const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) t.push(w.currentNode); const s = getSelection(); if (!t.length) { s.selectAllChildren(ed); s.collapseToEnd(); return; } const x = pick(t), y = R() < 0.4 ? pick(t) : x; s.setBaseAndExtent(x, (R() * (x.length + 1)) | 0, y, (R() * (y.length + 1)) | 0); };
    const cmd = [...document.querySelectorAll('#toolbar [data-c]')].map((b) => b.dataset.c).filter((c) => !['schema', 'image', 'link', 'mark'].includes(c));
    const ek = (k, o = {}) => ed.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true, ...o }));
    const A = {
      type: () => document.execCommand('insertText', false, pick(['слово ', 'x', '- ', '# ', '1. ', '[] ', '=1+1', '/', '[[', '😀', '**ж** ', '> ', '```'])), type2: () => document.execCommand('insertText', false, 'ещё текст '),
      enter: () => { if (ek('Enter')) document.execCommand('insertParagraph'); }, back: () => { if (ek('Backspace')) document.execCommand('delete'); }, tab: () => ek('Tab', { shiftKey: R() < 0.4 }),
      cmd: () => $(`#toolbar [data-c="${pick(cmd)}"]`).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })),
      caret, caret2: caret, undo: () => document.execCommand('undo'), redo: () => document.execCommand('redo'),
      paste: () => { const d = new DataTransfer(); d.setData('text/html', pick(['<h1>H</h1><div>a<div>b</div></div>', '<table><tr><td><p>1</p><td><ul><li>x</ul></table>', '<b onclick=1>жир</b><script>1</script>', '<ul><li>1<ol><li>2</ol></ul>', '<p style="color:red">c</p><style>p{}</style>'])); d.setData('text/plain', 'plain'); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); },
      reload: () => Editor.load(Editor.html()),
    };
    const names = Object.keys(A);
    for (let i = 0; i < n; i++) {
      const a = names[(R() * names.length) | 0]; log.push(a); if (log.length > 12) log.shift();
      const e0 = errs.length;
      try { A[a](); } catch (e) { errs.push(`editor seed ${seed} step ${i} ${a}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); }
      if (i % 10 === 0) { await sleep(0); const bad = editorRules(); if (bad.length || errs.length > e0) { errs.push(`editor seed ${seed} step ${i} [${log.join(' ')}]: ${bad.slice(0, 2).join(' | ')}`); return false; } }
      if (ed.textContent.length > 6000) Editor.load('<p>снова</p>');
    }
    return true;
  }
  const board = (seeds, n) => async () => { window.__nb.setMode('board'); await sleep(60); let ok = 0; for (const s of seeds) if (await fuzzBoard(s, n)) ok++; return out({ metric: { boardRuns: ok, of: seeds.length, steps: n, changes, peakItems: peak } }); };
  const editor = (seeds, n) => async () => { window.__nb.setMode('text'); await sleep(60); let ok = 0; for (const s of seeds) if (await fuzzEditor(s, n)) ok++; return out({ metric: { editorRuns: ok, of: seeds.length, steps: n } }); };
  const seq = (a, n) => Array.from({ length: n }, (_, i) => a + i);
  const steps = [
    async () => { // the damaged vault
      check('app started', !!window.__nb && !!document.querySelector('#nav .nav-item'));
      const notes = [...S().notes.values()];
      check('the healthy note is listed', notes.some((n) => n.title === 'good note'));
      let opened = 0;
      for (const n of notes) {
        const e0 = errs.length;
        try { const el = document.querySelector(`.note-item[data-id="${n.id}"]`); if (el) el.click(); else window.__nb.openFound && window.__nb.openFound(n); await sleep(60);
          for (const m of ['text', 'split', 'board']) { window.__nb.setMode(m); await sleep(25); if (m !== 'text') { const bad = boardRules(); if (bad.length) errs.push(bad[0]); Board.fit(); } }
          opened++; } catch (e) { errs.push(e.stack.split('\n').slice(0, 2).join(' ')); }
        if (errs.length > e0) errs[errs.length - 1] = `note ${n.id.slice(-2)}: ` + errs[errs.length - 1];
      }
      check('no script from a note ran', window.__pwned === undefined, window.__pwned);
      return out({ metric: { damagedNotes: notes.length, opened }, shot: 'fuzz-damaged' });
    },
    async () => { // settings with wrong types: every tab renders
      $('#btn-settings').click(); for (const b of [...document.querySelectorAll('.cfg-tabs [data-tab]')].map((x) => x.dataset.tab)) { $(`.cfg-tabs [data-tab="${b}"]`).click(); await sleep(30); }
      check('settings open', !$('#settings').hidden && document.querySelectorAll('.cfg-tabs button').length === 8); $('#settings').hidden = true;
      window.__nb.Search.open(); $('#find-q').value = 'healthy'; $('#find-q').dispatchEvent(new Event('input', { bubbles: true })); await sleep(150); check('search works', /good note/.test($('#find').textContent)); window.__nb.Search.close();
      if (window.__nb.ach) Object.assign(S().settings.achievements = {}, Object.fromEntries(Achieve.ACH.map((a) => [a.id, { at: 1, rewards: [] }])));
      $('#btn-new').click(); await sleep(80); $('#title').value = 'fuzz'; $('#title').dispatchEvent(new Event('input'));
      return out({});
    },
    board(seq(1, 5), 700), board(seq(100, 5), 700), board(seq(200, 5), 700), board(seq(300, 3), 2000),
    editor(seq(1, 6), 500), editor(seq(100, 6), 500),
    () => out({ done: true, shot: 'fuzz-end' }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { errors: [...errs.splice(0), 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
