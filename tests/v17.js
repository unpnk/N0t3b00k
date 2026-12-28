// «Правки 5»: Delete by zone, fresh trash copy, theme pair on the wheel button, no N3TW0RK tab, AI choice (Codex),
// picture menu, board screenshot, the private-notes bridge (password typed in the app). node tests/ui.js v17.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const S = () => window.__nb.S;
  const key = (k, code, o = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true, cancelable: true, ...o }));
  const lk = () => $('.lk-input');
  const lkey = (k) => lk().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const enter = async (v, ms = 150) => { lk().value = v; lk().dispatchEvent(new Event('input')); lkey('Enter'); await sleep(ms); };
  let noteId;
  const steps = [
    async () => { // Delete over the board removes the board item, never the note (even after clicking the note list)
      $('#btn-new').click(); await sleep(80);
      $('#title').value = 'Zone note'; $('#title').dispatchEvent(new Event('input'));
      noteId = S().cur;
      $(`.note-item[data-id="${noteId}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); // the list zone
      window.__nb.setMode('board'); await sleep(200);
      Board.addItems([{ id: 'zz' + Date.now().toString(16), type: 'sticky', x: 0, y: 0, w: 180, h: 180, text: 'del me', color: 'yellow' }]);
      document.activeElement.blur();
      const b = $('#board'), r = b.getBoundingClientRect();
      b.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + 50, clientY: r.top + 50 }));
      key('a', 'KeyA', { ctrlKey: true }); await sleep(30);
      key('Delete', 'Delete'); await sleep(100);
      check('board item deleted', Board.data().items.length === 0, Board.data().items.length);
      check('note kept', !S().notes.get(noteId).deleted);
      return out({});
    },
    async () => { // the trash gets the latest text even if the save had not run yet
      window.__nb.setMode('text'); await sleep(100);
      const ed = $('#ed'); ed.focus(); document.execCommand('insertText', false, 'fresh words'); ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      $(`.note-item[data-id="${noteId}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      $(`.note-item[data-id="${noteId}"]`).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
      document.activeElement.blur();
      key('Delete', 'Delete'); await sleep(200);
      const n = S().notes.get(noteId);
      check('trashed from the list', !!n.deleted);
      check('trash keeps the fresh text', /fresh words/.test(n.html), n.html);
      return out({});
    },
    async () => { // middle click on the theme icon flips between the last two themes
      $('#btn-theme').click(); $('#theme-pop [data-tp="ink"]').click(); $('#theme-pop [data-tp="fog"]').click();
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      check('pair saved', JSON.stringify(S().settings.themePair) === '["ink","fog"]', S().settings.themePair);
      $('#btn-theme').dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
      check('wheel flips to ink', S().settings.theme === 'ink');
      $('#btn-theme').dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
      check('and back to fog', S().settings.theme === 'fog');
      return out({});
    },
    async () => { // the AI tab: N3TW0RK is gone (Codex itself is not tested, as asked)
      $('#btn-settings').click(); $('.cfg-tabs [data-tab="claude"]').click(); await sleep(40);
      check('no N3TW0RK', !$('.cfg-tabs [data-tab="crew"]') && document.querySelectorAll('.cfg-tabs button').length === 8);
      check('AI choice offered', !!$('#settings [data-ai="claude"]') && !!$('#settings [data-ai="codex"]'));
      $('#settings').hidden = true;
      return out({});
    },
    async () => { // a picture on the board: copy to clipboard, the menu
      $('#btn-new').click(); await sleep(80); noteId = S().cur;
      window.__nb.setMode('board'); await sleep(200);
      const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      await Board.addImages([new File([blob], 'pic.png', { type: 'image/png' })]); await sleep(200);
      const it = Board.data().items.find((i) => i.type === 'image');
      check('picture added', it && /^nb:\/\//.test(it.src));
      await window.__nb.copyMedia(it); await sleep(900);
      check('copied toast', /СКОПИРОВАНА|COPIED/.test($('#toast').textContent), $('#toast').textContent);
      window.__nb.mediaMenu(it, 300, 300); await sleep(30);
      const labels = [...document.querySelectorAll('#menu button')].map((b) => b.textContent);
      check('menu items', labels.some((l) => /Копировать картинку/.test(l)) && labels.some((l) => /Сохранить как/.test(l)) && labels.some((l) => /Показать в папке/.test(l)), labels);
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      return out({});
    },
    async () => { // board screenshot: frame → saved straight to disk, 2×
      S().settings.shot = { to: 'disk', q: 2, format: 'png' };
      window.__nb.Shot.start(); await sleep(50);
      check('shot layer', !!$('#shot-layer'));
      const L = $('#shot-layer'), r = L.getBoundingClientRect();
      const pe = (t, x, y) => L.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + y, button: 0, pointerId: 1 }));
      pe('pointerdown', 40, 40); pe('pointermove', 340, 240); pe('pointerup', 340, 240);
      for (let t = 0; t < 4000 && !S().lastShot; t += 100) await sleep(100);
      const sh = S().lastShot;
      check('shot saved', sh && sh.file && /board-\d{8}-\d{6}\.png$/.test(sh.file), sh);
      check('2× size', sh && sh.w >= 600 * devicePixelRatio - 4 && sh.h >= 400 * devicePixelRatio - 4, sh);
      check('ui restored', !document.body.classList.contains('shooting') && !$('#shot-layer'));
      return out({ files: true });
    },
    async () => { // private notes through the bridge: the app asks, the password is typed here
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('brpass'); await enter('brpass'); lkey('1'); await sleep(60);
      await enter('мост для теста'); await enter('мост для теста', 60);
      check('vault', (await window.__p) === true);
      $('#btn-new').click(); await sleep(60); $('#title').value = 'Secret plan'; $('#title').dispatchEvent(new Event('input'));
      await window.__nb.togglePrivate(S().notes.get(S().cur));
      await window.__nb.lockNow();
      window.__bridgeRes = null;
      return out({ bridge: { op: 'list' }, wait: 600 });
    },
    async () => {
      for (let t = 0; t < 3000 && $('#modal').hidden; t += 100) await sleep(100);
      check('asks first', !$('#modal').hidden && /CLAUDE ПРОСИТ ДОСТУП|CLAUDE ASKS/.test($('#modal').textContent), $('#modal').textContent);
      $('#modal-ok').click();
      for (let t = 0; t < 3000 && !(lk() && !$('#lock').hidden); t += 100) await sleep(100);
      await enter('brpass', 1300);
      for (let t = 0; t < 3000 && !window.__bridgeRes; t += 100) await sleep(100);
      check('list through the bridge', /Secret plan/.test(window.__bridgeRes || ''), window.__bridgeRes);
      window.__bridgeRes = null;
      return out({ bridge: { op: 'write', args: { id: 'Secret plan', markdown: 'added by AI' } }, wait: 600 });
    },
    async () => {
      for (let t = 0; t < 3000 && !window.__bridgeRes; t += 100) await sleep(100);
      check('write within the grant, no second prompt', /Записано/.test(window.__bridgeRes || '') && $('#modal').hidden, window.__bridgeRes);
      check('private note got the text', [...S().notes.values()].some((n) => n.private && /added by AI/.test(n.html)));
      window.__bridgeRes = null;
      return out({ bridge: { op: 'list', badToken: true }, wait: 500 });
    },
    async () => {
      for (let t = 0; t < 2000 && !window.__bridgeRes; t += 100) await sleep(100);
      check('bad token refused', /bad token/.test(window.__bridgeRes || ''), window.__bridgeRes);
      return out({});
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
