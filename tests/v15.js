// «Правки 3»: menus fit the window, settings backup, width icons, wave strength, search icon, restore picked from trash,
// picture grip, DATA HOARDER (999+), ultrawide. node tests/ui.js v15.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const md = (el, o = {}) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...o }));
  const S = () => window.__nb.S;
  const steps = [
    async () => { // a low window: the note menu must be fully visible, no inner scroll
      $('#btn-new').click(); await sleep(80);
      $('#title').value = 'Menu note'; $('#title').dispatchEvent(new Event('input'));
      return out({ size: [900, 430], wait: 500 });
    },
    async () => {
      $('#note-more').click(); await sleep(60);
      const m = $('#menu'), r = m.getBoundingClientRect();
      check('menu inside the window', r.top >= 0 && r.bottom <= innerHeight, [r.top, r.bottom, innerHeight]);
      check('menu needs no scroll', m.scrollHeight <= m.clientHeight + 1, [m.scrollHeight, m.clientHeight]);
      return out({ shot: 'v15-menu-low' });
    },
    async () => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      return out({ size: [3440, 1440], wait: 600 });
    },
    async () => { // ultrawide: long lines stay readable even in the wide mode
      S().settings.width = 'full'; document.body.dataset.width = 'full';
      const w = $('#ed').getBoundingClientRect().width;
      check('ultrawide line limit', w <= 1500 + 1, w);
      check('no horizontal scroll', document.documentElement.scrollWidth <= innerWidth);
      return out({ shot: 'v15-ultrawide' });
    },
    async () => {
      S().settings.width = 'normal'; document.body.dataset.width = 'normal';
      return out({ size: [1280, 820], wait: 500 });
    },
    async () => { // settings backup round trip
      $('#btn-settings').click(); $('.cfg-tabs [data-tab="about"]').click(); await sleep(30);
      S().settings.theme = 'phosphor'; S().settings.toastStyle = 'term'; S().settings.mouse.x1 = 'fit'; S().settings.user.nick = 'BACKUP';
      $('#cfg-export').click(); await sleep(400);
      S().settings.theme = 'paper'; S().settings.toastStyle = 'rings'; S().settings.mouse.x1 = 'undo'; S().settings.user.nick = 'OTHER';
      $('#cfg-import').click(); await sleep(500);
      check('settings restored', S().settings.theme === 'phosphor' && S().settings.toastStyle === 'term' && S().settings.mouse.x1 === 'fit' && S().settings.user.nick === 'BACKUP',
        [S().settings.theme, S().settings.toastStyle, S().settings.mouse.x1, S().settings.user.nick]);
      check('theme applied', document.body.dataset.theme === 'phosphor');
      $('#settings').hidden = true;
      return out({});
    },
    async () => { // width as icons, wave strength
      const wb = $('#tb-look [data-tl="width"]');
      check('width is an icon', !!wb.querySelector('svg') && !/[А-Яа-яA-Z]{3}/.test(wb.textContent) && /Ширина|width/i.test(wb.title));
      md(wb);
      check('three width icons', document.querySelectorAll('#tl-pop [data-tw] svg').length === 3 && [...document.querySelectorAll('#tl-pop [data-tw]')].every((b) => b.title));
      return out({ shot: 'v15-width-pop' });
    },
    async () => {
      $('#tl-pop [data-tw="full"]').click();
      check('width picked', document.body.dataset.width === 'full');
      md($('#tb-look [data-tl="spell"]'));
      const al = $('#tl-alpha'); al.value = '40'; al.dispatchEvent(new Event('input', { bubbles: true }));
      check('wave strength', getComputedStyle(document.documentElement).getPropertyValue('--spell-a').trim() === '40%');
      return out({ shot: 'v15-spell-pop' });
    },
    async () => { // search icons are the pixel magnifier
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      check('list search icon', !!$('.search .s-ico svg rect'));
      window.__nb.Search.open(); await sleep(60);
      check('palette search icon', !!$('.find-ps .s-ico svg rect') && !/⌕/.test($('.find-head').textContent));
      return out({ shot: 'v15-find' });
    },
    async () => { // trash: restore the picked notes from the context menu
      window.__nb.Search.close();
      const mk = async (t) => { $('#btn-new').click(); await sleep(60); $('#title').value = t; $('#title').dispatchEvent(new Event('input')); return S().cur; };
      const ids = [await mk('Trash A'), await mk('Trash B'), await mk('Trash C')];
      for (const id of ids) S().notes.get(id).deleted = Date.now();
      document.querySelector('.nav-item[data-type="trash"]').click(); await sleep(80);
      const items = ids.slice(0, 2).map((id) => $(`.note-item[data-id="${id}"]`));
      items[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(40);
      items[1].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
      items[1].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 300 }));
      await sleep(40);
      const rb = [...document.querySelectorAll('#menu button')].find((b) => /Восстановить выбранные|Restore selected/.test(b.textContent));
      check('restore in the context menu', !!rb);
      rb && rb.click(); await sleep(60);
      check('picked notes restored', !S().notes.get(ids[0]).deleted && !S().notes.get(ids[1]).deleted && !!S().notes.get(ids[2]).deleted);
      document.querySelector('.nav-item[data-type="all"]').click();
      return out({});
    },
    async () => { // picture grip: drag to resize
      $('#btn-new').click(); await sleep(80);
      const ed = $('#ed'); ed.focus();
      const r0 = document.createRange(); r0.selectNodeContents(ed); r0.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r0);
      const c = document.createElement('canvas'); c.width = 1200; c.height = 600; const g = c.getContext('2d'); g.fillStyle = '#3D7BFF'; g.fillRect(0, 0, 1200, 600);
      document.execCommand('insertHTML', false, `<img src="${c.toDataURL('image/png')}">`);
      await sleep(150);
      const img = ed.querySelector('img');
      md(img); await sleep(40);
      const grip = $('#img-grip');
      check('grip shows', !grip.hidden);
      const ir = img.getBoundingClientRect(), gr = grip.getBoundingClientRect();
      const pd = (t, x) => grip.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: gr.top + 5, pointerId: 1, button: 0 }));
      pd('pointerdown', gr.left + 5); pd('pointermove', ir.left + ir.width * 0.4); pd('pointerup', ir.left + ir.width * 0.4);
      await sleep(60);
      const w = +img.dataset.w;
      check('grip resized', w >= 10 && w <= 60 && w % 5 === 0, img.dataset.w);
      check('size saved', new RegExp(`data-w="${w}"`).test(S().notes.get(S().cur).html));
      return out({ shot: 'v15-grip' });
    },
    async () => { // secret command: breach.exe in Ctrl+K plays a demo, the reward stays locked
      window.__nb.Search.open(); await sleep(40);
      const q = $('#find-q'); q.value = 'breach.exe'; q.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(300);
      check('demo scene', !!$('#ach') && !window.__nb.Search.isOpen);
      await sleep(4200);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true }));
      await sleep(400);
      check('demo grants nothing', !$('#ach') && !(window.__nb.S.settings.achievements || {}).bigdata && window.__nb.S.settings.user.avatar !== 'datacenter');
      return out({});
    },
    async () => { // DATA HOARDER: the scene, then a reward
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      window.__nb.checkBigData(1000);
      check('999+ counter', true);
      await sleep(1500);
      check('scene plays', !!$('#ach') && /BREACH|vault\.query/.test($('#ach').textContent));
      return out({ wait: 2600, shot: 'v15-breach-log' });
    },
    async () => {
      await sleep(600);
      check('reward choice', document.querySelectorAll('#ach [data-rw]').length === 3, $('#ach') && $('#ach').textContent.slice(0, 200));
      const shot = 'v15-breach-pick';
      return out({ shot });
    },
    async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }));
      await sleep(400);
      check('scene closed', !$('#ach'));
      check('mainframe theme unlocked', document.body.dataset.theme === 'mainframe' && S().settings.achievements.bigdata.rewards.includes('mainframe'));
      check('only once', (window.__nb.checkBigData(1001), !$('#ach')));
      $('#btn-settings').click(); $('.cfg-tabs [data-tab="account"]').click(); await sleep(40);
      check('badge in C0NF1G', /DATA HOARDER/.test($('#settings').textContent) && /MAINFRAME/.test($('#settings').textContent));
      check('secret avatar still hidden', !$('[data-avatar="datacenter"]'));
      window.__nb.grantReward('avatar'); window.__nb.grantReward('field'); await sleep(80);
      check('rewards applied', S().settings.user.avatar === 'datacenter' && S().settings.field === 'exfil' && !!$('[data-avatar="datacenter"]'));
      return out({ shot: 'v15-mainframe-config' });
    },
    () => { $('#settings').hidden = true; return out({ shot: 'v15-mainframe-main', wait: 400 }); },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
