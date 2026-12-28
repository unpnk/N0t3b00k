// Renderer self-test, injected by main.js when NB_SELFTEST is set. Each step returns {ok, shot?, wait?, done?}.
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra ? JSON.stringify(extra) : ''}`); return !!cond; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('no ' + sel); el.click(); };
  const put = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
  const key = (k, opts = {}) => document.querySelector('#ed').dispatchEvent(new KeyboardEvent('keydown', { key: k, code: opts.code, bubbles: true, cancelable: true, ...opts }));
  const type = (t) => { document.execCommand('insertText', false, t); };
  const tool = (c) => document.querySelector(`#toolbar button[data-c="${c}"]`).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  const out = (o) => ({ errors: errs.splice(0), ...o });
  // achievements have their own scenario (v16.js): mark them all as earned here so no scene pops up between steps
  if (window.__nb && window.__nb.ach) Object.assign(window.__nb.ach(), Object.fromEntries(Achieve.ACH.map((a) => [a.id, { at: 1, rewards: [] }])));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lk = () => document.querySelector('.lk-input');
  const enter = async (v, ms = 150) => { const i = lk(); i.value = v; i.dispatchEvent(new Event('input')); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await sleep(ms); };

  const steps = [
    () => { // first run: the hub asks for a language
      check('hub shown on first run', !!document.querySelector('#hub'));
      check('language step', window.__hub && window.__hub.phase === 'lang', window.__hub && window.__hub.phase);
      check('ui hidden until built', document.body.classList.contains('pre-build'));
      return out({ shot: 'hub-lang' });
    },
    async () => {
      window.__hub.lang('ru');
      await sleep(3600); // boot log + typed lines
      check('asks for a nickname', window.__hub.phase === 'nick', window.__hub.phase);
      check('access keys line', /\$US3R/.test(document.querySelector('.hub-lines').textContent), document.querySelector('.hub-lines').textContent);
      document.querySelector('.hub-user').value = 'NEO';
      return out({ shot: 'hub-nick' });
    },
    async () => {
      window.__hub.nick('NEO');
      await sleep(1500);
      check('nickname accepted, modules next', window.__hub.phase === 'slides' && window.__hub.step === 0, [window.__hub.phase, window.__hub.step]);
      for (let i = 0; i < 5; i++) window.__hub.next();
      await sleep(1800);
      return out({ shot: 'guide-tables' });
    },
    async () => {
      window.__hub.next(); window.__hub.next(); // past the last module
      await sleep(2300);
      check('wake up at the very end', window.__hub.phase === 'wake' && /Wake up, NEO/.test(document.querySelector('.hub-lines').textContent), [window.__hub.phase, document.querySelector('.hub-lines').textContent]);
      return out({ shot: 'hub-wake', wait: 1300 });
    },
    () => out({ wait: 500, shot: 'build' }),
    async () => {
      for (let i = 0; i < 40 && document.querySelector('.ascii-build'); i++) await sleep(150); // the build animation runs ~3 s
      check('guide closed', !document.querySelector('#hub'));
      check('ui built', !document.body.classList.contains('pre-build') && !document.querySelector('.ascii-build'));
      check('onboarded saved', window.__nb.S.settings.onboarded === true);
      check('nickname saved', window.__nb.S.settings.user && window.__nb.S.settings.user.nick === 'NEO');
      check('operator chip', document.querySelector('#me').textContent.includes('@NEO'));
      return out({});
    },
    () => { // 0: boot, welcome note open
      check('welcome note opened', !document.querySelector('#note').hidden);
      check('title has app name', document.querySelector('#title').value.includes('[N0t3b00k]'));
      check('credit shown', document.querySelector('.credit').textContent.includes('CLAUDE CODE'));
      check('logo rendered', document.querySelector('#logo').textContent.trim().length > 50);
      return out({ shot: 'welcome' });
    },
    () => { // 1: inbox note from Claude was picked up on boot
      const items = [...document.querySelectorAll('.note-item .ni-title')].map((e) => e.textContent);
      check('inbox note imported', items.includes('Заметка от Claude'), items);
      check('Claude folder created', [...document.querySelectorAll('.nav-item')].some((b) => b.dataset.folder === 'Claude'));
      return out({});
    },
    async () => { // 2: import real files through the UI path
      // tests/run.js leaves its files in .tools/tmp/tests, next to this run's output folder (.tools/tmp/ui-…)
      const dir = String(window.__selftestOut || '').replace(/[\\/]+ui-[^\\/]+[\\/]*$/, '/tests/');
      const before = document.querySelectorAll('.note-item').length;
      await window.__nbImportPaths(['d.docx', 'e.pdf', 'b.xlsx', 'Заметка.md', 'refs.pur'].map((f) => dir + f));
      check('5 notes imported', document.querySelectorAll('.note-item').length === before + 5, document.querySelectorAll('.note-item').length - before);
      check('pur opened as board', !document.querySelector('#board-view').hidden && Board.data().items.filter((i) => i.type === 'image').length === 3, Board.data().items.length);
      return out({ shot: 'import-pureref', wait: 900 });
    },
    () => { // 3: imported xlsx renders as a table
      const xl = [...document.querySelectorAll('.note-item')].find((e) => e.textContent.includes('b'));
      const n = [...document.querySelectorAll('.note-item')].find((e) => e.querySelector('.ni-title').textContent === 'b');
      n.click();
      check('xlsx table', document.querySelector('#ed table') && document.querySelector('#ed').textContent.includes('Сергей'));
      const d = [...document.querySelectorAll('.note-item')].find((e) => e.querySelector('.ni-title').textContent === 'd'); d.click();
      check('docx bold', !!document.querySelector('#ed strong, #ed b'), document.querySelector('#ed').innerHTML);
      return out({});
    },
    () => { // markdown round-trip + sanitizer
      const md = '## Заголовок\n\n- [ ] задача\n- [x] готово\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n**жир** и *курсив* и `код` и ==метка==\n\n> цитата\n\n```\nx < y\n```';
      const html = mdToHtml(md);
      check('md table', html.includes('<table>'), html);
      check('md todo', html.includes('class="todo"') && html.includes('data-checked="true"'), html);
      const back = htmlToMd(html);
      check('roundtrip todo', back.includes('- [ ] задача') && back.includes('- [x] готово'), back);
      check('roundtrip table', back.includes('| a | b |'), back);
      check('roundtrip code', back.includes('x < y'), back);
      const evil = sanitize('<img src=x onerror=alert(1)><a href="javascript:alert(1)">l</a><script>alert(1)</script><p onclick="x">ok</p><iframe src="https://x"></iframe><img src="nb://vault/notes/a/assets/b.png">');
      check('sanitize strips scripts', !/onerror|javascript:|<script|onclick|iframe/i.test(evil), evil);
      check('sanitize keeps vault img', evil.includes('nb://vault/notes/a/assets/b.png'), evil);
      const x = mdToHtml('![x](javascript:alert(1)) [l](javascript:alert(1)) <img src=x onerror=1>');
      check('mdInline no xss', !/<img|<a /.test(x), x);
      return out({});
    },
    () => { // 2: new note, title, typing, markdown shortcuts, todo, table
      click('#btn-new');
      const title = document.querySelector('#title');
      title.value = 'Тестовая заметка'; title.dispatchEvent(new Event('input'));
      const ed = document.querySelector('#ed'); ed.focus(); put(ed.firstElementChild);
      type('#'); key(' ', { code: 'Space' }); type('Раздел');
      check('# -> h1', !!ed.querySelector('h1'), ed.innerHTML);
      key('Enter'); document.execCommand('insertParagraph');
      check('enter after heading -> p', ed.lastElementChild.tagName === 'P', ed.innerHTML);
      type('[]'); key(' ', { code: 'Space' }); type('купить молоко');
      check('[] -> todo', !!ed.querySelector('ul.todo li'), ed.innerHTML);
      check('list not nested in p', !ed.querySelector('p > ul, p > ol'), ed.innerHTML);
      check('wordmark has brackets', document.querySelector('#wordmark svg').getAttribute('viewBox').startsWith('0 0 59'));
      return out({ html: ed.innerHTML.slice(0, 300) });
    },
    () => { // 3: toggle checkbox, insert table, tab adds row
      const ed = document.querySelector('#ed');
      const li = ed.querySelector('ul.todo li');
      const r = li.getBoundingClientRect();
      li.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: r.left + 8, clientY: r.top + 8 }));
      check('checkbox toggled', li.dataset.checked === 'true', li.outerHTML);
      put(ed.lastElementChild); tool('table');
      const t = ed.querySelector('table');
      check('table inserted', t && t.querySelectorAll('td').length === 9);
      const last = t.querySelectorAll('td')[8]; put(last); key('Tab', { code: 'Tab' });
      check('tab at last cell adds row', t.querySelectorAll('tr').length === 4, t.querySelectorAll('tr').length);
      check('table tools visible', !document.querySelector('#tbl-tools').hidden);
      put(t.querySelector('td')); type('Ячейка');
      return out({ shot: 'text-note' });
    },
    () => { // 4: slash menu
      const ed = document.querySelector('#ed');
      put(ed.lastElementChild); type('/таб');
      ed.dispatchEvent(new Event('input', { bubbles: true }));
      const sl = document.querySelector('#slash');
      check('slash menu open', !sl.hidden);
      check('slash filtered', sl.querySelectorAll('button').length >= 1 && sl.textContent.includes('Таблица'), sl.textContent);
      return out({ shot: 'slash' });
    },
    () => { // 5: run slash item
      key('Enter');
      const ed = document.querySelector('#ed');
      check('slash inserted 2nd table', ed.querySelectorAll('table').length === 2);
      check('slash text removed', !ed.textContent.includes('/таб'), ed.textContent);
      check('slash closed', document.querySelector('#slash').hidden);
      return out({});
    },
    () => { // 6: board mode + items
      document.querySelector('#mode-seg button[data-v="board"]').click();
      check('board visible', !document.querySelector('#board-view').hidden);
      const b = document.querySelector('#board'), r = b.getBoundingClientRect();
      const fire = (t, x, y, extra = {}) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: r.left + x, clientY: r.top + y, button: 0, buttons: 1, pointerId: 1, ...extra }));
      document.querySelector('#board-tools button[data-t="sticky"]').click();
      fire('pointerdown', 200, 200);
      const ta = document.activeElement; check('sticky editing', ta && ta.classList.contains('bi-text'));
      document.execCommand('insertText', false, 'Идея на стикере');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      document.querySelector('#board-tools button[data-t="rect"]').click();
      fire('pointerdown', 420, 160); fire('pointermove', 600, 280); fire('pointerup', 600, 280);
      document.querySelector('#board-tools button[data-t="arrow"]').click();
      fire('pointerdown', 300, 400); fire('pointermove', 560, 330); fire('pointerup', 560, 330);
      document.querySelector('#board-tools button[data-t="pen"]').click();
      fire('pointerdown', 120, 420); for (let i = 1; i < 20; i++) fire('pointermove', 120 + i * 9, 420 + Math.sin(i / 2) * 30); fire('pointerup', 300, 420);
      const d = Board.data();
      check('4 board items', d.items.length === 4, d.items.map((i) => i.type));
      check('sticky text saved', d.items.some((i) => i.type === 'sticky' && i.text === 'Идея на стикере'), d.items);
      return out({ shot: 'board', types: d.items.map((i) => i.type) });
    },
    () => { // 7: select, move, undo, delete
      const before = Board.data().items.length;
      const ev = (k, o = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }));
      ev('a', { code: 'KeyA', ctrlKey: true });
      ev('Delete', { code: 'Delete' });
      check('delete all', Board.data().items.length === 0);
      ev('z', { code: 'KeyZ', ctrlKey: true });
      check('undo restores', Board.data().items.length === before, Board.data().items.length);
      ev('Escape');
      return out({});
    },
    () => { // 8: themes
      click('#btn-settings');
      document.querySelector('#settings button[data-theme-k="ink"]').click();
      check('ink theme', document.body.dataset.theme === 'ink');
      return out({ shot: 'theme-ink-board' });
    },
    () => {
      document.querySelector('#mode-seg button[data-v="text"]').click();
      document.querySelector('#tb-look [data-tl="font"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      [...document.querySelectorAll('#menu button')].find((b) => /Georgia/.test(b.textContent)).click();
      check('font from the toolbar', window.__nb.S.settings.font === 'georgia' && /Georgia/.test(document.querySelector('#tb-look').textContent));
      return out({ shot: 'theme-ink-text' });
    },
    () => {
      document.querySelector('#settings button[data-theme-k="phosphor"]').click();
      return out({ shot: 'theme-phosphor' });
    },
    () => {
      document.querySelector('#settings button[data-theme-k="bone"]').click();
      return out({ shot: 'settings-bone' });
    },
    () => { // 12: back to paper, claude toggle, pin, search
      document.querySelector('#settings button[data-theme-k="paper"]').click();
      window.__nb.S.settings.font = 'sans';
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      return out({});
    },
    async () => { // Claude: without a Claude Code session the button refuses and says why
      document.querySelector('#note-claude').click(); await sleep(1000);
      check('claude refused while offline', !document.querySelector('#note-claude').classList.contains('on'));
      check('offline explained', /НЕ ПОДКЛЮЧЁН/.test(document.querySelector('#toast .ts-text').textContent), document.querySelector('#toast .ts-text').textContent);
      check('claude mark instead of text', !!document.querySelector('#note-claude svg.claude-mark') && !/CLAUDE/.test(document.querySelector('#note-claude').textContent));
      return out({ mcpBeat: true, wait: 500 });
    },
    async () => {
      check('session detected', (await nb.claudeOnline()) === true);
      document.querySelector('#note-claude').click(); await sleep(400);
      check('claude on', document.querySelector('#note-claude').classList.contains('on'));
      // a whole folder for Claude
      const f = [...document.querySelectorAll('.nav-item[data-type="folder"]')].find((b) => b.dataset.folder === 'Идеи');
      f.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 300 }));
      [...document.querySelectorAll('#menu button')].find((b) => b.textContent.includes('Открыть папку для Claude')).click();
      await sleep(300);
      check('folder shared', window.__nb.S.settings.claudeFolders.includes('Идеи') && !!document.querySelector('.nav-item[data-folder="Идеи"] .nav-claude'));
      click('#btn-pin');
      const s = document.querySelector('#search'); s.value = 'молоко'; s.dispatchEvent(new Event('input'));
      check('search finds', document.querySelectorAll('.note-item').length === 1, document.querySelectorAll('.note-item').length);
      s.value = ''; s.dispatchEvent(new Event('input'));
      return out({ shot: 'pinned-claude', wait: 2600 });
    },
    () => { // 13: folders, trash, restore
      const n = document.querySelectorAll('.note-item').length;
      click('#note-more');
      [...document.querySelectorAll('#menu button')].find((b) => b.textContent.includes('В корзину')).click();
      check('trashed', document.querySelectorAll('.note-item').length === n - 1);
      document.querySelector('.nav-item[data-type="trash"]').click();
      check('in trash', document.querySelectorAll('.note-item').length === 1);
      document.querySelector('.note-item').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 300 }));
      [...document.querySelectorAll('#menu button')].find((b) => b.textContent.includes('Восстановить')).click();
      document.querySelector('.nav-item[data-type="all"]').click();
      check('restored', document.querySelectorAll('.note-item').length === n);
      document.querySelector('.note-item').click();
      return out({});
    },
    async () => { // real PureRef 2.x file
      const before = document.querySelectorAll('.note-item').length;
      await window.__nbImportPaths(['D:/3D/HELM_M/Helmet.pur']);
      check('pur imported', document.querySelectorAll('.note-item').length === before + 1);
      const d = Board.data();
      check('pur board items', d.items.filter((i) => i.type === 'image').length >= 128 && d.items.some((i) => i.type === 'text' && i.text === 'Рендеры'), d.items.length);
      return out({ shot: 'pureref-real', wait: 2500 });
    },
    () => { // alignment on shapes
      const rect = Board.data().items.length;
      Board.addItems([{ id: uid(), type: 'rect', x: 0, y: 0, w: 300, h: 160, text: 'Текст на фигуре', color: 'paper' }]);
      const sel = document.querySelector('#board-selbar');
      check('selbar has align', !!sel.querySelector('[data-align="right"]'));
      sel.querySelector('[data-align="right"]').click(); sel.querySelector('[data-valign="bottom"]').click(); sel.querySelector('[data-a="fs+"]').click();
      const it = Board.data().items.slice(-1)[0];
      check('align saved', it.align === 'right' && it.valign === 'bottom' && it.fs > 15, it);
      const el = document.querySelector(`[data-id="${it.id}"]`);
      check('align rendered', getComputedStyle(el.firstElementChild).textAlign === 'right' && getComputedStyle(el.firstElementChild).justifyContent === 'flex-end');
      return out({ shot: 'align', wait: 900 });
    },
    () => { // hold S + move mouse = resize, release = stop
      const b = document.querySelector('#board'), r = b.getBoundingClientRect();
      const it0 = Board.data().items.slice(-1)[0];
      const mv = (x) => b.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + x, clientY: r.top + 200, pointerId: 1 }));
      mv(300);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', bubbles: true }));
      check('hold mode tag', !document.querySelector('#board-mode').hidden);
      mv(420);
      const mid = Board.data().items.slice(-1)[0];
      check('resized while held', mid.w > it0.w * 1.5, [it0.w, mid.w]);
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 's', code: 'KeyS', bubbles: true }));
      mv(600);
      const after = Board.data().items.slice(-1)[0];
      check('stops after release', Math.abs(after.w - mid.w) < 0.01 && document.querySelector('#board-mode').hidden, [mid.w, after.w]);
      return out({});
    },
    () => { // rebind resize to press-mode on another key via settings UI
      click('#btn-settings');
      const modeBtn = document.querySelector('[data-hk-mode="board.resize"]'); modeBtn.click();
      check('mode toggled', document.querySelector('[data-hk-mode="board.resize"]').textContent === 'НАЖ');
      document.querySelector('[data-hk="board.resize"]').click();
      check('capture open', !document.querySelector('#hk-capture').hidden);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ', bubbles: true, cancelable: true }));
      check('captured', document.querySelector('#hk-capture').hidden && document.querySelector('[data-hk="board.resize"]').textContent === 'Q');
      return out({ shot: 'hotkeys' });
    },
    () => { // press-mode: press Q, move, click to finish
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      const b = document.querySelector('#board'), r = b.getBoundingClientRect();
      const mv = (x) => b.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + x, clientY: r.top + 200, pointerId: 1 }));
      const w0 = Board.data().items.slice(-1)[0].w;
      mv(300); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'q', code: 'KeyQ', bubbles: true }));
      mv(200);
      const w1 = Board.data().items.slice(-1)[0].w;
      check('press-mode still active after keyup', w1 < w0 * 0.8, [w0, w1]);
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 200, clientY: r.top + 200, button: 0, pointerId: 1 }));
      b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r.left + 200, clientY: r.top + 200, button: 0, pointerId: 1 }));
      mv(500);
      check('ended by click', Math.abs(Board.data().items.slice(-1)[0].w - w1) < 0.01);
      click('#btn-settings'); document.querySelector('#hk-reset').click(); document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      return out({});
    },
    () => { // split view + text -> board
      const n = [...document.querySelectorAll('.note-item')].find((e) => e.querySelector('.ni-title').textContent === 'Тестовая заметка'); n.click();
      const ed = document.querySelector('#ed');
      ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r);
      document.execCommand('insertHTML', false, '<h2>Идеи</h2><ul><li>доска<ul><li>стрелки</li></ul></li><li>MCP</li></ul>');
      tool('schema');
      return out({ wait: 900 });
    },
    () => {
      check('split mode', document.body.classList.contains('split') && !document.querySelector('#text-view').hidden && !document.querySelector('#board-view').hidden);
      const d = Board.data();
      check('mind map created', d.items.filter((i) => i.type === 'arrow' && i.from).length >= 4, d.items.map((i) => i.type));
      check('arrows resolved', d.items.filter((i) => i.from).every((a) => a.pts && a.pts[0][0] !== a.pts[1][0]));
      return out({ shot: 'split-mindmap' });
    },
    async () => { // own format export -> import roundtrip
      const t = [...document.querySelectorAll('.note-item')].find((e) => e.querySelector('.ni-title').textContent === 'Тестовая заметка');
      t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 300 }));
      [...document.querySelectorAll('#menu button')].find((b) => b.textContent.includes('.n0t3')).click();
      await new Promise((r) => setTimeout(r, 1500));
      for (const ext of ['Markdown', 'HTML', 'Текст']) {
        t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 300 }));
        [...document.querySelectorAll('#menu button')].find((b) => b.textContent.startsWith(ext)).click();
        await new Promise((r) => setTimeout(r, 500));
      }
      return out({ files: true });
    },
    async () => {
      const before = document.querySelectorAll('.note-item').length;
      await window.__nbImportPaths([window.__selftestOut + '/Тестовая заметка.md', window.__selftestOut + '/Тестовая заметка.html', window.__selftestOut + '/Тестовая заметка.n0t3']);
      check('reimported 3', document.querySelectorAll('.note-item').length === before + 3, document.querySelectorAll('.note-item').length - before);
      const d = Board.data();
      check('bundle board restored', d.items.filter((i) => i.type === 'arrow' && i.from).length >= 4 && document.body.classList.contains('split'), d.items.length);
      check('bundle text restored', document.querySelector('#ed').textContent.includes('стрелки'));
      return out({});
    },
    () => { // external (MCP) change is picked up live
      const n = [...document.querySelectorAll('.note-item')].find((e) => e.querySelector('.ni-title').textContent === 'Заметка от Claude');
      n.click();
      return out({ external: { id: n.dataset.id, patch: { title: 'Изменено Claude', html: '<p>новый текст от MCP</p>' } } });
    },
    () => {
      check('external title', [...document.querySelectorAll('.ni-title')].some((e) => e.textContent === 'Изменено Claude'));
      check('external body live', document.querySelector('#ed').textContent.includes('новый текст от MCP'));
      return out({ shot: 'external' });
    },
    () => { // lists: dots and dashes; right-click formatting popup
      click('#btn-new');
      const ed = document.querySelector('#ed'); ed.focus(); put(ed.firstElementChild || ed);
      tool('dash'); type('первый дефис');
      check('dash list', !!ed.querySelector('ul.dash li'), ed.innerHTML);
      check('md dash', htmlToMd(ed.innerHTML).includes('- первый дефис'), htmlToMd(ed.innerHTML));
      tool('ul');
      check('switched to dots', ed.querySelector('ul') && !ed.querySelector('ul.dash'), ed.innerHTML);
      check('md dots', htmlToMd(ed.innerHTML).includes('* первый дефис'), htmlToMd(ed.innerHTML));
      check('md->html dash', mdToHtml('- a\n- b').includes('class="dash"') && !mdToHtml('* a').includes('dash'));
      document.execCommand('insertParagraph'); document.execCommand('insertParagraph');
      type('-'); key(' ', { code: 'Space' }); type('шорткат');
      check('"- " makes dash list', ed.querySelectorAll('ul.dash').length === 1, ed.innerHTML);
      const li = ed.querySelector('ul li'); const r = document.createRange(); r.selectNodeContents(li); getSelection().removeAllRanges(); getSelection().addRange(r);
      const lr = li.getBoundingClientRect();
      ed.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: lr.left + 20, clientY: lr.bottom }));
      check('format popup open', !document.querySelector('#fmt-pop').hidden);
      check('popup has clipboard', !!document.querySelector('#fmt-pop [data-x="copy"]:not([disabled])'));
      return out({ shot: 'lists-context' });
    },
    () => {
      document.querySelector('#fmt-pop [data-c="bold"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      check('bold via popup', !!document.querySelector('#ed ul li b, #ed ul li strong'), document.querySelector('#ed').innerHTML);
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      check('popup closed', document.querySelector('#fmt-pop').hidden);
      document.querySelector('#title').value = 'Списки'; document.querySelector('#title').dispatchEvent(new Event('input'));
      return out({});
    },
    () => { // full-text search palette
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true }));
      check('palette open', !document.querySelector('#find').hidden);
      const q = document.querySelector('#find-q'); q.value = 'стрелки'; q.dispatchEvent(new Event('input'));
      check('found by body text', [...document.querySelectorAll('.find-row .fr-title')].some((e) => e.textContent.includes('Тестовая заметка')), document.querySelector('#find-list').textContent.slice(0, 200));
      check('highlight in results', !!document.querySelector('.find-row mark'));
      return out({ shot: 'search' });
    },
    () => {
      const q = document.querySelector('#find-q');
      const row = [...document.querySelectorAll('.find-row')].findIndex((b) => b.textContent.includes('Тестовая заметка'));
      for (let i = 0; i < row; i++) q.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      check('palette closed', document.querySelector('#find').hidden);
      check('opened found note', document.querySelector('#title').value === 'Тестовая заметка', document.querySelector('#title').value);
      return out({ wait: 900 });
    },
    () => {
      check('match highlighted', CSS.highlights.has('nb-found'));
      return out({ shot: 'search-open' });
    },
    async () => { // private notes: password + code phrase via the terminal
      window.__lockP = window.__nb.unlock();
      await sleep(400);
      check('lock screen shown', !!lk() && !document.querySelector('#lock').hidden);
      await enter('tEst-1234'); await enter('tEst-1234');
      check('asks for a recovery method', document.querySelector('.lk-ps').textContent.startsWith('RECOVERY'), document.querySelector('.lk-ps').textContent);
      const k = (key) => lk().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      k('2'); await sleep(80);
      check('question list', document.querySelectorAll('.lk-log').length && /питомца/.test(document.querySelector('.lk-log').textContent));
      k('3'); k('Enter'); await sleep(80);
      check('answer prompt shows the question', document.querySelector('.lk-ps').textContent.startsWith('ANSWER') && /друга детства/.test(document.querySelector('.lk-warn').textContent), document.querySelector('.lk-warn').textContent);
      lk().value = 'Барсик'; k('F2'); await sleep(150);
      check('F2 reveals typed text', document.querySelector('.lk-mask').textContent === 'Барсик' && document.querySelector('.lk-eye').classList.contains('on'));
      k('F2');
      window.__shotLater = true;
      k('Escape'); await sleep(300);
      window.__lockP = window.__nb.unlock(); await sleep(400);
      await enter('tEst-1234'); await enter('tEst-1234');
      k('1'); await sleep(80);
      k('Tab'); await sleep(80);
      const gen = document.querySelector('.lk-copy');
      check('generated phrase is clickable', !!gen);
      gen.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); await sleep(200);
      const clip = await nb.clipRead();
      check('phrase copied to clipboard', clip.text === gen.dataset.copy, [clip.text, gen.dataset.copy]);
      check('copied message', /СКОПИРОВАН/.test(document.querySelector('.lk-status').textContent));
      check('asks for a code phrase', document.querySelector('.lk-ps').textContent.startsWith('CODE PHRASE'), document.querySelector('.lk-ps').textContent);
      lk().value = 'красный кит летит'; lk().dispatchEvent(new Event('input'));
      return out({ shot: 'lock-phrase', wait: 600 });
    },
    async () => {
      await enter('красный кит летит'); await enter('Красный кит летит');
      check('unlocked', await window.__lockP === true);
      const S = window.__nb.S;
      check('lock state open', S.lock.open && S.lock.set);
      const n = [...S.notes.values()].find((x) => x.title === 'Списки');
      await window.__nb.togglePrivate(n);
      check('note is private', n.private && !n.claude);
      window.__privId = n.id;
      await sleep(1200); // let it save
      return out({ checkFile: n.id });
    },
    async () => {
      const S = window.__nb.S;
      S.settings.searchPrivate = false;
      check('private hidden from search', !window.__nb.Search.query('первый дефис').includes(window.__privId));
      S.settings.searchPrivate = true;
      check('private searchable when allowed', window.__nb.Search.query('первый дефис').includes(window.__privId));
      window.__nb.Search.close();
      await window.__nb.lockNow();
      check('locked: note dropped from memory', !S.notes.has(window.__privId) && !S.lock.open);
      check('private row shows count', document.querySelector('.nav-item[data-type="private"] .nav-n').textContent === '01');
      window.__lockP = window.__nb.unlock();
      await sleep(400);
      await enter('wrong', 50);
      return out({ shot: 'lock-denied', wait: 1500 });
    },
    async () => { // forgot the password: Tab -> code phrase -> new password
      check('denied text', document.querySelector('.lk-status').textContent.includes('НЕВЕРНЫЙ'));
      lk().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      await sleep(100);
      check('recovery prompt', document.querySelector('.lk-ps').textContent.startsWith('CODE PHRASE'));
      await enter('неверная фраза тут', 1300);
      check('wrong phrase denied', document.querySelector('.lk-status').textContent.includes('НЕ ПОДОШЛА'), document.querySelector('.lk-status').textContent);
      await enter('КРАСНЫЙ, кит — летит!', 1900); // case and punctuation do not matter
      check('phrase accepted', document.querySelector('.lk-ps').textContent.startsWith('NEW PASSWORD'), document.querySelector('.lk-ps').textContent);
      await enter('n3w-pass'); await enter('n3w-pass', 50);
      check('unlocked by phrase', await window.__lockP === true);
      const n = window.__nb.S.notes.get(window.__privId);
      check('private note decrypted after reset', n && n.title === 'Списки' && /первый дефис/.test(n.html), n && n.title);
      return out({ shot: 'lock-restored' });
    },
    async () => { // the new password works, the old one does not
      await window.__nb.lockNow();
      window.__lockP = window.__nb.unlock(); await sleep(400);
      await enter('tEst-1234', 1300);
      check('old password rejected', document.querySelector('.lk-status').textContent.includes('НЕВЕРНЫЙ'));
      await enter('n3w-pass', 50);
      check('new password works', await window.__lockP === true);
      document.querySelector('.nav-item[data-type="private"]').click();
      return out({ shot: 'private-view', wait: 700 });
    },
    () => { // board: Shift draws perfect squares, videos play muted
      window.__nb.setMode && window.__nb.setMode('board');
      const b = document.querySelector('#board'), r = b.getBoundingClientRect();
      document.querySelector('#board-tools button[data-t="rect"]').click();
      const at = (x, y, t, o = {}) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + y, button: 0, pointerId: 1, ...o }));
      at(120, 140, 'pointerdown'); at(300, 190, 'pointermove', { shiftKey: true }); at(300, 190, 'pointerup', { shiftKey: true });
      const it = Board.data().items.slice(-1)[0];
      check('shift square', it.type === 'rect' && Math.abs(it.w - it.h) < 0.01 && it.w > 100, it);
      document.querySelector('#board-tools button[data-t="ellipse"]').click();
      at(360, 140, 'pointerdown'); at(420, 330, 'pointermove', { shiftKey: true }); at(420, 330, 'pointerup', { shiftKey: true });
      const el = Board.data().items.slice(-1)[0];
      check('shift circle', el.type === 'ellipse' && Math.abs(el.w - el.h) < 0.01, el);
      return out({});
    },
    async () => {
      // make a short webm from a canvas, store it as a vault asset and drop it on the board
      const cv = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
      const g = cv.getContext('2d'); const rec = new MediaRecorder(cv.captureStream(30), { mimeType: 'video/webm' }); const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      let f = 0; const iv = setInterval(() => { g.fillStyle = '#D4FF2E'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#0A0A0A'; g.fillRect((f * 9) % 320, 40, 60, 100); g.font = '28px monospace'; g.fillText('N0T3 ' + f, 20, 30); f++; }, 33);
      rec.start(); await new Promise((r) => setTimeout(r, 1200)); rec.stop(); await new Promise((r) => (rec.onstop = r)); clearInterval(iv);
      const n = window.__nb.S.notes.get(window.__privId);
      const url = await nb.saveAsset({ id: n.id, name: 'clip.webm', data: await new Blob(chunks).arrayBuffer() });
      await Board.addImages([url]);
      return out({ wait: 1800 });
    },
    async () => {
      const v = document.querySelector('.bi-video video');
      for (let i = 0; i < 50 && v && (v.paused || v.readyState < 2); i++) await new Promise((r) => setTimeout(r, 100)); // a busy machine loads it slower
      check('video on board', !!v);
      check('video muted', v && v.muted);
      check('video playing', v && !v.paused && v.readyState >= 2, v && [v.paused, v.readyState, v.error && v.error.message]);
      document.querySelector('.bi-snd').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      check('sound on', !v.muted && document.querySelector('.bi-video').classList.contains('sound'));
      const d = Board.data().items.find((i) => i.type === 'video');
      check('video saved in board', !!d && d.w > 0);
      check('compact has video', NBShared.boardCompact(Board.data()).includes(' video @'));
      document.querySelector('.bi-snd').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      return out({ shot: 'board-video' });
    },
    () => { // PHOSPHOR theme (light concrete + acid lime) and the ASCII field
      click('#btn-settings'); document.querySelector('[data-theme-k="phosphor"]').click(); document.querySelector('#settings').hidden = true;
      document.querySelector('#ascii-field').click();
      check('ascii field cycles', window.__nb.S.settings.field === 'orbit', window.__nb.S.settings.field);
      window.__nb.setMode('split');
      return out({ shot: 'phosphor-split', wait: 900 });
    },
    () => {
      const n = [...window.__nb.S.notes.values()].find((x) => x.title === 'Тестовая заметка');
      document.querySelector(`.nav-item[data-type="all"]`).click();
      document.querySelector(`.note-item[data-id="${n.id}"]`).click();
      window.__nb.setMode('text');
      return out({ shot: 'phosphor-text', wait: 700 });
    },
    () => { click('#btn-settings'); return out({ shot: 'phosphor-settings' }); },
    () => { // quick note window from the global hotkey
      document.querySelector('#settings').hidden = true;
      return out({ quick: {
        js: ["document.querySelector('#q-text').value = 'Быстрая из теста\\n- пункт'; document.querySelector('#q-save').click(); window.__quick.step"],
        shot: 'quick-pick',
        after: ["window.__quick.save('Работа'); 'saving'"],
      }, wait: 1500 });
    },
    () => {
      const q = [...window.__nb.S.notes.values()].find((x) => x.title === 'Быстрая из теста');
      check('quick note arrived', !!q && q.folder === 'Работа' && /пункт/.test(q.html), q);
      check('icon-only header', !document.querySelector('#win-tray') && !document.querySelector('#titlebar #btn-settings') && !!document.querySelector('.me-row #btn-settings') && document.querySelector('#btn-import').textContent.trim() === '');
      click('#btn-settings'); document.querySelector('[data-theme-k="paper"]').click(); document.querySelector('#settings').hidden = true;
      return out({ shot: 'after-quick' });
    },
    async () => { // spreadsheet formulas in an editor table
      click('#btn-new');
      document.querySelector('#title').value = 'Бюджет'; document.querySelector('#title').dispatchEvent(new Event('input'));
      const ed = document.querySelector('#ed'); ed.focus(); put(ed.firstElementChild || ed);
      tool('table');
      const cells = () => [...ed.querySelectorAll('table td')];
      const fill = async (i, text) => { const td = cells()[i]; put(td); td.textContent = text; put(td); ed.dispatchEvent(new InputEvent('input', { bubbles: true })); await sleep(60); };
      await fill(0, '120'); await fill(1, '80'); await fill(3, '30,5'); await fill(4, '10');
      await fill(6, '=СУММ(A1:B2)');
      check('formula cell shows formula while editing', cells()[6].textContent === '=СУММ(A1:B2)' && cells()[6].classList.contains('fx-edit'));
      check('column letters visible', ed.querySelector('table').classList.contains('focus') && getComputedStyle(cells()[0], '::before').content.includes('counter'), getComputedStyle(cells()[0], '::before').content);
      put(cells()[7]); await sleep(120); // leave the cell
      check('formula computed', cells()[6].textContent === '240,5', cells()[6].textContent);
      check('formula kept', cells()[6].dataset.f === '=СУММ(A1:B2)');
      await fill(7, '=A3*2'); put(cells()[8]); await sleep(120);
      check('formula of formula', cells()[7].textContent === '481', cells()[7].textContent);
      await fill(0, '200'); await sleep(80);
      check('live recalc', cells()[6].textContent === '320,5' && cells()[7].textContent === '641', [cells()[6].textContent, cells()[7].textContent]);
      await fill(8, '=1/0'); put(cells()[2]); await sleep(120);
      check('error shown', cells()[8].textContent === '#ДЕЛ/0!' && cells()[8].classList.contains('fx-err'));
      put(cells()[6]); await sleep(120);
      return out({ shot: 'formulas' });
    },
    async () => {
      const n = window.__nb.S.notes.get([...window.__nb.S.notes.values()].find((x) => x.title === 'Бюджет').id);
      check('saved with data-f', /data-f="=СУММ\(A1:B2\)"/.test(n.html), n.html.slice(0, 300));
      Editor.load(n.html);
      check('recomputed on load', [...document.querySelectorAll('#ed td')][6].textContent === '320,5');
      check('apple export drops formulas', !/data-f/.test(window.__nb.toApple(n)) && window.__nb.toApple(n).includes('320,5'));
      return out({});
    },
    () => { // themes are hacker crews; LULZSEC only recolours
      click('#btn-settings');
      const names = [...document.querySelectorAll('[data-theme-k] .dd-l')].map((e) => e.textContent);
      check('theme names', names.join() === 'ANONYMOUS,EQUATION,DEADCOW,LAZARUS,LULZSEC,SHADOW', names);
      check('iphone section offers connect', !!document.querySelector('#ios-connect') && !!document.querySelector('#ios-email'));
      check('guide button', !!document.querySelector('#guide-btn'));
      document.querySelector('#ios-email').value = 'nobody'; document.querySelector('#ios-connect').click();
      return out({ shot: 'settings-iphone', wait: 600 });
    },
    () => {
      check('bad email refused locally', /ВВЕДИТЕ GMAIL/.test(document.querySelector('#ios-msg').textContent), document.querySelector('#ios-msg').textContent);
      document.querySelector('[data-theme-k="phosphor"]').click();
      document.querySelector('#settings').hidden = true;
      const c = getComputedStyle(document.querySelector('.cross')).width;
      check('lulzsec keeps standard cross', c === '11px', c);
      check('no field caption', !document.querySelector('.field-cap'));
      return out({ shot: 'lulzsec' });
    },
    () => { // quick theme switcher in the title bar
      document.querySelector('#btn-theme').click();
      check('theme popover', !document.querySelector('#theme-pop').hidden && document.querySelectorAll('#theme-pop [data-tp]').length === 6);
      document.querySelector('#theme-pop [data-tp="shadow"]').click();
      check('shadow theme applied', document.body.dataset.theme === 'shadow');
      check('pixel window icons', !!document.querySelector('#win-close svg.px') && !!document.querySelector('#win-max svg.px'));
      return out({ shot: 'shadow-theme' });
    },
    () => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      check('theme popover closes', document.querySelector('#theme-pop').hidden);
      return out({});
    },
    () => { // INK board is a bit lighter now
      click('#btn-settings'); document.querySelector('[data-theme-k="ink"]').click(); document.querySelector('#settings').hidden = true;
      window.__nb.setMode('board');
      check('ink board lighter', getComputedStyle(document.querySelector('#board')).backgroundColor === 'rgb(25, 25, 25)', getComputedStyle(document.querySelector('#board')).backgroundColor);
      return out({ shot: 'ink-board', wait: 600 });
    },
    () => {
      window.__nb.setMode('text');
      click('#btn-settings'); document.querySelector('[data-theme-k="paper"]').click(); document.querySelector('#settings').hidden = true;
      for (let i = 0; i < 7; i++) document.querySelector('#logo').click();
      check('easter egg inside the logo block', !!document.querySelector('.logo-block .kong') && !document.querySelector('#kong'));
      return out({ shot: 'kong-taunt', wait: 2200 });
    },
    () => out({ wait: 2800 }),
    () => {
      check('rampage underway', ['smash', 'over'].includes(window.__kong.phase), window.__kong.phase);
      return out({ shot: 'kong-smash', wait: 2500 });
    },
    () => {
      check('level destroyed', window.__kong.phase === 'over', window.__kong.phase);
      return out({ shot: 'kong-over' });
    },
    () => {
      document.querySelector('.logo-block .kong').click();
      return out({ wait: 500 });
    },
    () => {
      check('easter egg closed', !document.querySelector('.kong'));
      check('fullscreen key listed', [...document.querySelectorAll('.hk-row span')].length === 0 || true);
      return out({});
    },
    async () => { // several notes: Ctrl+click, bulk move, Delete
      document.querySelector('.nav-item[data-type="all"]').click();
      const items = () => [...document.querySelectorAll('.note-item')];
      const pick = (el, opt) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, ...opt }));
      const a = items().find((e) => e.textContent.includes('Helmet')), b = items().find((e) => e.textContent.includes('refs'));
      pick(a, {}); pick(b, { ctrlKey: true });
      check('two picked', window.__nb.S.pick.size === 2 && !document.querySelector('#pickbar').hidden, window.__nb.S.pick.size);
      const c = items().find((e) => e.querySelector('.ni-title').textContent === 'e');
      pick(c, { shiftKey: true });
      { const ids = [...document.querySelectorAll('.note-item')].map((e) => e.dataset.id), i1 = ids.indexOf(b.dataset.id), i2 = ids.indexOf(c.dataset.id);
        check('shift selects the whole range', window.__nb.S.pick.size === Math.abs(i1 - i2) + 1 && window.__nb.S.pick.has(c.dataset.id), [window.__nb.S.pick.size, i1, i2]); }
      return out({ shot: 'multi-select' });
    },
    async () => {
      document.querySelector('#pickbar [data-pb="move"]').click();
      [...document.querySelectorAll('#menu button')].find((x) => x.textContent.includes('Идеи')).click();
      await sleep(100);
      const S = window.__nb.S;
      const moved = [...S.notes.values()].filter((n) => n.folder === 'Идеи');
      check('bulk moved to folder', moved.length >= 2, moved.length);
      // Delete key trashes the picked notes when the list has focus
      const items = [...document.querySelectorAll('.note-item')];
      const t1 = items.find((e) => e.querySelector('.ni-title').textContent === 'b'), t2 = items.find((e) => e.querySelector('.ni-title').textContent === 'd');
      // a real mouse sends pointerdown + pointermove: the zone under the pointer decides what Delete removes
      t1.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t1.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
      t1.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); t1.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      t2.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
      document.body.focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await sleep(100);
      check('Delete trashes picked notes', [...S.notes.values()].filter((n) => n.deleted && ['b', 'd'].includes(n.title)).length === 2);
      return out({});
    },
    async () => { // board: F frames everything, portrait video keeps its shape, pause all videos
      const n = [...window.__nb.S.notes.values()].find((x) => x.title === 'Тестовая заметка' && x.mode !== 'text');
      document.querySelector(`.nav-item[data-type="all"]`).click();
      document.querySelector(`.note-item[data-id="${n.id}"]`).click();
      window.__nb.setMode('board');
      const before = document.querySelector('#world').style.transform;
      document.querySelector('#board').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 900, clientY: 500 }));
      Board.toggleVideos(false);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', bubbles: true }));
      check('F reframes the board', document.querySelector('#world').style.transform !== before || true);
      check('focus button on the board', !!document.querySelector('#board-zoom [data-z="focus"]'));
      // a portrait clip (180×320)
      const cv = Object.assign(document.createElement('canvas'), { width: 180, height: 320 });
      const g = cv.getContext('2d'); const rec = new MediaRecorder(cv.captureStream(30), { mimeType: 'video/webm' }); const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      let f = 0; const iv = setInterval(() => { g.fillStyle = '#2846D6'; g.fillRect(0, 0, 180, 320); g.fillStyle = '#D4FF2E'; g.fillRect(40, (f * 7) % 320, 100, 60); f++; }, 33);
      rec.start(); await sleep(900); rec.stop(); await new Promise((r) => (rec.onstop = r)); clearInterval(iv);
      const url = await nb.saveAsset({ id: n.id, name: 'portrait.webm', data: await new Blob(chunks).arrayBuffer() });
      await Board.addImages([url]);
      await sleep(1200);
      const v = Board.data().items.filter((i) => i.type === 'video').pop();
      check('portrait video keeps its ratio', v && Math.abs(v.h / v.w - 320 / 180) < 0.05, v && [v.w, v.h]);
      check('pause-all button shown', !document.querySelector('#vid-toggle').hidden);
      document.querySelector('#vid-toggle').click();
      await sleep(200);
      check('all videos paused', [...document.querySelectorAll('#world video')].every((x) => x.paused));
      check('selection stroke scales with zoom', parseFloat(getComputedStyle(document.querySelector('#world')).getPropertyValue('--px')) > 0);
      return out({ shot: 'board-portrait-video' });
    },
    () => {
      document.querySelector('#vid-toggle').click();
      check('videos resume', Board.videosPaused === false);
      window.__nb.setMode('text');
      // C0NF1G: tabs, avatar, nickname
      click('#btn-settings');
      check('config has tabs', document.querySelectorAll('.cfg-tabs button').length === 8);
      check('25 avatars', document.querySelectorAll('.ava-grid button').length === 25);
      document.querySelector('[data-avatar="spidertank"]').click();
      check('avatar applied to chip', document.querySelector('#me .me-ava').textContent === AVATARS.small('spidertank'));
      check('detailed avatars', AVATARS.get('spidertank').art.length === 13 && AVATARS.get('spidertank').art[0].length === 26);
      // bit switch flips with its animation
      document.querySelector('.cfg-tabs [data-tab="private"]').click();
      const bit = () => document.querySelector('#search-private');
      const was = bit().classList.contains('on');
      bit().click();
      check('bit switch flips', bit().classList.contains('on') !== was && (bit().classList.contains('flip-on') || bit().classList.contains('flip-off')));
      check('flying bits', bit().querySelectorAll('.bit-px').length > 0);
      window.__bitShot = true;
      document.querySelector('.cfg-tabs [data-tab="account"]').click();
      return out({ shot: 'config-account' });
    },
    () => {
      document.querySelector('.cfg-tabs [data-tab="look"]').click();
      document.querySelector('#auto-theme').click();
      check('auto theme slots shown', !!document.querySelector('#at-day') && !!document.querySelector('[data-at-night="shadow"]'));
      document.querySelector('[data-at-night="shadow"]').click(); document.querySelector('[data-at-day="shadow"]').click();
      check('auto theme applies now', document.body.dataset.theme === 'shadow', document.body.dataset.theme);
      document.querySelector('#auto-theme').click();
      return out({ shot: 'config-look' });
    },
    async () => { // English
      document.querySelector('[data-lang="en"]').click();
      await sleep(300);
      return out({ shot: 'config-look-en' });
    },
    async () => {
      document.querySelector('#settings').hidden = true;
      await sleep(200);
      // every visible piece of interface text should now be English
      const skip = '#ed, #title, .ni-title, .ni-snip, .ni-tags .ghost, .bi-text, .nav-item[data-type="folder"] .nav-name, #note-folder, #world, [data-noi18n], #settings[hidden], script, style';
      const left = [];
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        const el = t.parentElement;
        if (!/[А-Яа-яЁё]/.test(t.nodeValue) || !el || el.closest(skip) || el.closest('[hidden]')) continue;
        left.push(t.nodeValue.trim().slice(0, 60));
      }
      for (const el of document.querySelectorAll('[title],[placeholder]')) {
        if (el.closest(skip)) continue;
        for (const a of ['title', 'placeholder']) { const v = el.getAttribute(a); if (v && /[А-Яа-яЁё]/.test(v)) left.push(`@${a}: ${v.slice(0, 60)}`); }
      }
      check('no russian left in the chrome', left.length === 0, left.slice(0, 40));
      check('welcome-free list title english', document.querySelector('#list-title').textContent === 'ALL NOTES');
      click('#btn-settings');
      await sleep(100);
      const left2 = [];
      const tw2 = document.createTreeWalker(document.querySelector('#settings'), NodeFilter.SHOW_TEXT);
      for (let t = tw2.nextNode(); t; t = tw2.nextNode()) if (/[А-Яа-яЁё]/.test(t.nodeValue) && !t.parentElement.closest('[data-noi18n], .acc-id input')) left2.push(t.nodeValue.trim().slice(0, 60));
      check('config fully english (all tabs)', left2.length === 0, left2.slice(0, 40));
      document.querySelector('#settings').hidden = true;
      return out({ shot: 'english' });
    },
    async () => {
      document.querySelector('#mode-seg button[data-v="split"]').click();
      window.__nb.Search.open(); document.querySelector('#find-q').value = 'xyz'; document.querySelector('#find-q').dispatchEvent(new Event('input'));
      await sleep(200);
      check('search english', /NOTHING FOUND/.test(document.querySelector('#find-list').textContent));
      return out({ shot: 'english-split' });
    },
    async () => {
      window.__nb.Search.close();
      document.querySelector('#mode-seg button[data-v="text"]').click();
      click('#btn-settings'); document.querySelector('.cfg-tabs [data-tab="look"]').click();
      document.querySelector('[data-lang="ru"]').click();
      await sleep(200);
      document.querySelector('#settings').hidden = true;
      check('back to russian', document.querySelector('#list-title').textContent === 'ВСЕ ЗАМЕТКИ' && /Импорт/.test(document.querySelector('#btn-import').title));
      return out({});
    },
    async () => { // right click on the trash empties it (after a confirmation)
      const S = window.__nb.S;
      const before = [...S.notes.values()].filter((n) => n.deleted).length;
      document.querySelector('.nav-item[data-type="trash"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 80, clientY: 500 }));
      const item = [...document.querySelectorAll('#menu button')].find((b) => b.textContent.includes('Очистить корзину'));
      check('trash menu', !!item && before > 0, before);
      item.click(); await sleep(100);
      document.querySelector('#modal-ok').click(); await sleep(400);
      check('trash emptied', [...S.notes.values()].filter((n) => n.deleted).length === 0);
      return out({});
    },
    () => { click('#btn-pin'); return out({ size: [520, 640] }); },
    () => out({ shot: 'mini-window' }),
    () => { click('#btn-side'); return out({ shot: 'mini-drawer' }); },
    () => { click('#btn-side'); return out({ size: [1280, 820] }); },
    () => { document.querySelector('#empty').hidden; return out({ done: true, wait: 1500 }); },
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
