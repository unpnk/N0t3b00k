// v1.4 features: config dropdowns, N3TW0RK tab, MCP copy, note links, Notion copy, image bar, narrow window,
// board mouse (thumb wheel, side buttons), password change, toast plates in light/dark. node tests/ui.js v14.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const put = (el, end = true) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(!end ? true : false); getSelection().removeAllRanges(); getSelection().addRange(r); };
  const typeIn = (txt) => { document.execCommand('insertText', false, txt); $('#ed').dispatchEvent(new InputEvent('input', { bubbles: true })); };
  const lk = () => $('.lk-input');
  const key = (k) => lk().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const enter = async (v, ms = 150) => { lk().value = v; lk().dispatchEvent(new Event('input')); key('Enter'); await sleep(ms); };
  let target, source;
  const steps = [
    async () => { // config: look tab is three groups with dropdowns, RU/EN, crew tab
      check('claude icon before C0NF1G was opened', !!$('#note-claude .claude-mark'));
      $('#btn-settings').click(); await sleep(50);
      $('.cfg-tabs [data-tab="look"]').click();
      const langs = [...document.querySelectorAll('#settings [data-lang]')].map((b) => b.textContent);
      check('languages RU / EN', langs.join() === 'RU,EN', langs);
      check('text block left the config', !$('#settings [data-font]') && !$('#size-range') && !$('#spell'));
      const md = (sel) => $(sel).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const s0 = window.__nb.S.settings.size || 16;
      md('#tb-look [data-tl="bigger"]');
      check('toolbar size +', window.__nb.S.settings.size === s0 + 1 && $('#tb-look .tl-size b').textContent === String(s0 + 1));
      md('#tb-look [data-tl="smaller"]');
      md('#tb-look [data-tl="width"]'); $('#tl-pop [data-tw="narrow"]').click();
      check('toolbar width', document.body.dataset.width === 'narrow');
      md('#tb-look [data-tl="width"]'); $('#tl-pop [data-tw="normal"]').click();
      md('#tb-look [data-tl="spell"]'); $('#tl-pop [data-ts="spell"]').click();
      check('toolbar spell off', $('#ed').spellcheck === false && !$('#tb-look .tl-spell').classList.contains('is-on'));
      $('#tl-pop [data-ts="spell"]').click();
      check('toolbar spell on', $('#ed').spellcheck === true);
      const al = $('#tl-alpha'); al.value = '30'; al.dispatchEvent(new Event('input', { bubbles: true }));
      check('wave strength', getComputedStyle(document.documentElement).getPropertyValue('--spell-a').trim() === '30%' && window.__nb.S.settings.spellAlpha === 30);
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      check('popover closes', $('#tl-pop').hidden);
      // the last dropdown at the bottom of the panel scrolls fully into view
      $('.cfg-panels').scrollTop = 0;
      const last = [...document.querySelectorAll('#settings .dd-btn')].pop(); last.click(); await sleep(600);
      const lr = last.nextElementSibling.getBoundingClientRect(), pr = $('.cfg-panels').getBoundingClientRect();
      check('dropdown fully visible', lr.bottom <= pr.bottom + 1 && lr.top >= pr.top - 1, [lr.top, lr.bottom, pr.top, pr.bottom]);
      last.click();
      $('#settings .dd-btn').click(); // theme dropdown opens
      check('dropdown opens', !$('#settings .dd-list').hidden);
      $('#settings .dd-list [data-theme-k="ink"]').click();
      check('dropdown picks', document.body.dataset.theme === 'ink');
      const names = [...document.querySelectorAll('#settings [data-toast] .dd-l')].map((e) => e.textContent);
      check('toast names', names.join() === 'PING,DEDSEC,SHELL,DITHER', names);
      const fields = [...document.querySelectorAll('#settings [data-field] .dd-l')].map((e) => e.textContent);
      check('field names english', fields.join() === 'VORTEX,GLOBE,CONWAY,BITRAIN,NULL', fields);
      return out({ shot: 'v14-look-ink' });
    },
    async () => {
      check('no N3TW0RK tab', !$('.cfg-tabs [data-tab="crew"]'));
      $('.cfg-tabs [data-tab="claude"]').click(); await sleep(30);
      const t = window.__nb.mcpText();
      check('mcp text', /claude mcp add n0t3b00k/.test(t) && /mcp[\\/]server\.js/.test(t) && /NOTEBOOK_VAULT=/.test(t), t);
      check('claude code mascot', $('.claude-mark') && $('.claude-mark').querySelectorAll('rect').length > 30);
      $('.cfg-tabs [data-tab="keys"]').click(); await sleep(30);
      check('mouse rows', document.querySelectorAll('#settings [data-mouse]').length >= 15);
      $('#settings [data-mouse="x1:fit"]').click();
      check('mouse bind saved', window.__nb.S.settings.mouse.x1 === 'fit');
      $('#settings [data-mouse="x1:undo"]').click();
      return out({ shot: 'v14-keys' });
    },
    async () => { // toasts on a light theme: solid plates, no overflow
      $('#settings').hidden = true;
      const S = window.__nb.S; S.settings.theme = 'paper'; document.body.dataset.theme = 'paper';
      const res = [];
      for (const st of ['rings', 'frame', 'term', 'raster']) {
        S.settings.toastStyle = st; window.__toast('ИМПОРТИРОВАНО: 3'); await sleep(1250);
        const b = $('#toast .ts-text b'), r = b.getBoundingClientRect();
        const tr = document.createRange(); tr.selectNodeContents(b); const t = tr.getBoundingClientRect(); res.push([st, t.left >= r.left - 1 && t.right <= r.right + 1, getComputedStyle(b).fontWeight]);
      }
      check('toast text fits', res.every((x) => x[1]), res);
      check('toast weight light', res.every((x) => +x[2] <= 600), res);
      S.settings.toastStyle = 'frame'; window.__toast('ПРИМЕР УВЕДОМЛЕНИЯ');
      return out({ wait: 1100, shot: 'v14-toast-frame-paper' });
    },
    async () => { // note links
      $('#btn-new').click(); await sleep(80);
      $('#title').value = 'Target note'; $('#title').dispatchEvent(new Event('input'));
      target = window.__nb.S.cur;
      $('#btn-new').click(); await sleep(80);
      $('#title').value = 'Source note'; $('#title').dispatchEvent(new Event('input'));
      source = window.__nb.S.cur;
      const ed = $('#ed'); ed.focus(); put(ed.lastElementChild || ed);
      typeIn('see [[Targ');
      await sleep(50);
      check('[[ popup lists notes', !$('#slash').hidden && /Target note/.test($('#slash').textContent), $('#slash').textContent);
      return out({ shot: 'v14-link-popup' });
    },
    async () => {
      $('#slash').querySelector('button').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      await sleep(50);
      const a = $('#ed a[href^="nb-note:"]');
      check('link inserted', a && a.getAttribute('href') === 'nb-note:' + target && a.textContent === 'Target note', $('#ed').innerHTML);
      // a table + highlight for the Notion copy
      typeIn(' ');
      const md = window.__nb.notionMd(window.__nb.S.notes.get(source));
      check('notion md: title + plain link text', md.startsWith('# Source note') && /see Target note/.test(md) && !/nb-note/.test(md), md);
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await sleep(80);
      check('link opens the note', window.__nb.S.cur === target);
      return out({});
    },
    async () => { // notion: tables and to-dos survive
      const n = { title: 'T', html: '<h2>Plan</h2><ul class="todo"><li data-checked="true">done</li><li data-checked="false">next</li></ul><table><tr><td>a</td><td>b</td></tr><tr><td>1</td><td>2</td></tr></table><p><mark>hi</mark></p>', board: { items: [{ text: 'sticky one' }] } };
      const md = window.__nb.notionMd(n);
      check('notion todo', /- \[x\] done/.test(md) && /- \[ \] next/.test(md), md);
      check('notion table', /\| a \| b \|/.test(md) && /\| --- \| --- \|/.test(md), md);
      check('notion highlight plain', /\bhi\b/.test(md) && !/==/.test(md), md);
      check('notion board list', /- sticky one/.test(md), md);
      return out({});
    },
    async () => { // image bar
      const ed = $('#ed'); ed.focus(); put(ed);
      document.execCommand('insertHTML', false, '<p>Text that should flow around the picture, long enough to wrap a few lines on the side of it.</p>');
      document.execCommand('insertHTML', false, '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==">');
      const img = ed.querySelector('img'); img.style.width = '160px'; img.style.height = '90px';
      img.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await sleep(30);
      check('image bar shows', !$('#img-bar').hidden);
      $('#img-bar [data-ia="wr"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      $('#img-bar [data-iw="50"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      check('image aligned', img.dataset.a === 'wr' && img.dataset.w === '50' && getComputedStyle(img).float === 'right');
      check('alignment kept by sanitize', /data-a="wr"/.test(window.__nb.S.notes.get(window.__nb.S.cur).html));
      img.style.width = ''; img.style.height = '';
      return out({ shot: 'v14-image' });
    },
    async () => { // board: thumb wheel pans, side buttons run their binding, zoom stays smooth
      window.__nb.setMode('board'); await sleep(200);
      const b = $('#board'), r = b.getBoundingClientRect();
      document.querySelector('#board-tools button[data-t="rect"]').click();
      const at = (x, y, t, o = {}) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + y, button: 0, pointerId: 1, ...o }));
      at(100, 100, 'pointerdown'); at(220, 180, 'pointermove'); at(220, 180, 'pointerup');
      const n0 = Board.data().items.length;
      const tx = () => $('#world').style.transform;
      const t0 = tx();
      b.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 120, deltaY: 0, clientX: r.left + 200, clientY: r.top + 200 }));
      await sleep(40);
      const v = Board.data().view;
      check('horizontal wheel pans', /translate\(/.test(tx()) && tx() !== t0 && b.classList.contains('moving'), [t0, tx()]);
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: r.top + 300, button: 3, pointerId: 2 }));
      check('side back = undo', Board.data().items.length === n0 - 1, Board.data().items.length);
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: r.top + 300, button: 4, pointerId: 2 }));
      check('side forward = redo', Board.data().items.length === n0);
      // wheel burst: many events, one transform write per frame, the layer drops after the gesture
      for (let i = 0; i < 40; i++) b.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -20, clientX: r.left + 200, clientY: r.top + 200 }));
      await sleep(400);
      check('layer dropped after zoom', !b.classList.contains('moving'));
      check('--px follows zoom', Math.abs(parseFloat(getComputedStyle($('#world')).getPropertyValue('--px')) - 1 / Board.data().view.z) < 1e-3);
      return out({});
    },
    async () => { // middle button pans by default
      const b = $('#board'), r = b.getBoundingClientRect();
      const v0 = Board.data().view;
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: r.top + 300, button: 1, pointerId: 1 }));
      b.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, clientX: r.left + 360, clientY: r.top + 330, button: 1, pointerId: 1 }));
      b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: r.left + 360, clientY: r.top + 330, button: 1, pointerId: 1 }));
      await sleep(250);
      const v1 = Board.data().view;
      check('middle drag pans', Math.round(v1.x - v0.x) === 60 && Math.round(v1.y - v0.y) === 30, [v0, v1]);
      window.__nb.setMode('text');
      return out({ size: [860, 640], wait: 500 });
    },
    async () => { // narrow window: the note alone, Alt+1 list, Alt+2 folders
      check('narrow mode', document.body.classList.contains('narrow'), innerWidth);
      const vis = (el) => { const r = el.getBoundingClientRect(); return r.right > 4; };
      check('only the note', !vis($('#list')) && !vis($('#sidebar')));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', altKey: true, bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', altKey: true, bubbles: true }));
      await sleep(400);
      check('alt+1 shows list', document.body.dataset.peek === 'list' && vis($('#list')), document.body.dataset.peek);
      return out({ shot: 'v14-narrow-list' });
    },
    async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', altKey: true, bubbles: true }));
      await sleep(400);
      check('alt+2 shows folders', document.body.dataset.peek === 'nav' && $('#sidebar').getBoundingClientRect().left >= -1);
      const shot = 'v14-narrow-nav';
      setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 10);
      return out({ shot, wait: 500 });
    },
    async () => {
      check('esc back to the note', !document.body.dataset.peek);
      return out({ size: [1280, 820], wait: 400 });
    },
    async () => { // password: set, then change it with the code phrase
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('old-pass'); await enter('old-pass'); key('1'); await sleep(60);
      await enter('зелёный слон летит'); await enter('зелёный слон летит', 60);
      check('vault created', (await window.__p) === true);
      window.__p = window.__nb.changePassword(); await sleep(400);
      check('change asks old key', /OLD KEY/.test($('.lk-ps').textContent));
      await enter('wrong one', 1200);
      check('wrong old key denied', /НЕ ПОДОШЛО|NO MATCH/.test($('.lk-status').textContent), $('.lk-status').textContent);
      await enter('Зелёный слон, летит', 1200);
      await enter('new-pass'); await enter('new-pass', 60);
      check('changed', (await window.__p) === true);
      await window.__nb.lockNow();
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('new-pass', 1300);
      check('new password opens', (await window.__p) === true);
      return out({});
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
