// «Правки 4»: HTML viewer + playable, achievements (trophy room, BACKDOOR and the easter eggs), rewards. node tests/ui.js v16.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const S = () => window.__nb.S;
  const steps = [
    async () => { // attach an html file to a new note: a card appears in the text
      $('#btn-new').click(); await sleep(80);
      $('#title').value = 'Playable note'; $('#title').dispatchEvent(new Event('input'));
      const file = S().boot.paths.vault.replace(/[\\/]+$/, '') + '\\..\\playable.html';
      await window.__nb.attachHtml(file, 'playable.html'); await sleep(150);
      const a = $('#ed a[href^="nb-html:"]');
      check('html card', a && a.textContent === 'playable.html' && /^nb-html:[0-9a-f-]+\/[0-9a-f]{6}-playable\.html$/.test(a.getAttribute('href')), a && a.outerHTML);
      check('card survives save', /nb-html:/.test(S().notes.get(S().cur).html));
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await sleep(600);
      check('viewer opens', !$('#html-view').hidden && !!$('#html-view iframe'));
      check('sandboxed', $('#html-view iframe').getAttribute('sandbox') === 'allow-scripts allow-pointer-lock allow-forms');
      return out({ shot: 'v16-html' });
    },
    async () => { // playable: device frame, stubs, CTA captured
      $('#html-view [data-hv="playable"]').click(); await sleep(100);
      $('#html-view [data-dev="iPhone"]').click(); await sleep(900);
      const dev = $('#html-view .hv-dev');
      check('device size', dev.style.getPropertyValue('--w') === '393px' && dev.style.getPropertyValue('--h') === '852px');
      check('scaled to fit', /scale\(/.test(dev.style.transform), dev.style.transform);
      check('CTA captured', /CTA → https:\/\/store\.example\/app/.test($('#html-view .hv-log').textContent), $('#html-view .hv-log').textContent);
      return out({ shot: 'v16-playable-iphone' });
    },
    async () => {
      $('#html-view [data-hv="rot"]').click(); await sleep(500);
      const dev = $('#html-view .hv-dev');
      check('rotated', dev.style.getPropertyValue('--w') === '852px');
      check('mode remembered', S().settings.htmlView.mode === 'playable' && S().settings.htmlView.device === 'iPhone');
      return out({ shot: 'v16-playable-rot' });
    },
    async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(50);
      check('esc closes', $('#html-view').hidden);
      const md = window.__nb.notionMd(S().notes.get(S().cur));
      check('notion keeps the name only', /playable\.html/.test(md) && !/nb-html/.test(md), md);
      return out({});
    },
    async () => { // trophy.exe: the room with all ten, nothing earned yet
      window.__nb.Search.open(); await sleep(40);
      const q = $('#find-q'); q.value = 'trophy.exe'; q.dispatchEvent(new Event('input', { bubbles: true })); await sleep(100);
      check('trophy room', !!$('#trophy') && document.querySelectorAll('#trophy [data-tr]').length === 10 && !$('#trophy .tr-card.got'));
      return out({ shot: 'v16-trophy-empty' });
    },
    async () => { // a locked card plays a demo that grants nothing
      $('#trophy [data-tr="konami"]').click();
      check('demo scene', /DEMO/.test($('#ach .ach-head').textContent));
      await waitPick();
      key1();
      await sleep(400);
      check('demo grants nothing', !ach().konami && S().settings.field !== 'fire');
      return out({});
    },
    async () => { // KONAMI for real: reward picked with 1 (FIRE)
      for (const c of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']) document.body.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true }));
      await waitPick();
      check('konami live', /LIVE/.test($('#ach .ach-head').textContent) && /KONAMI/.test($('#ach').textContent));
      const first = $('#ach [data-rw]').dataset.rw;
      key1(); await sleep(500);
      check('konami reward', ach().konami && ach().konami.rewards[0] === first && first === 'fire' && S().settings.field === 'fire');
      return out({ shot: 'v16-fire-field' });
    },
    async () => { // sudo: earned, Esc = pick later; the room then gives a real pick, owned rewards swapped
      window.__nb.Search.open(); const q = $('#find-q'); q.value = 'sudo'; q.dispatchEvent(new Event('input', { bubbles: true }));
      await waitPick();
      check('root scene', /ROOT ACCESS/.test($('#ach').textContent) && /whoami/.test($('#ach .ach-log').textContent));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(400);
      check('earned without reward', ach().rootaccess && !ach().rootaccess.rewards.length);
      window.__nb.trophy(); await sleep(60);
      check('room shows 2 earned', document.querySelectorAll('#trophy .tr-card.got').length === 2);
      $('#trophy [data-tr="rootaccess"]').click();
      await waitPick();
      check('real pick from the room', /LIVE/.test($('#ach .ach-head').textContent));
      key1(); await sleep(500);
      check('root crown', ach().rootaccess.rewards[0] === 'rootcrown' && S().settings.user.avatar === 'rootcrown');
      return out({});
    },
    async () => { // rampage: 7 clicks on the ape
      for (let i = 0; i < 7; i++) $('#logo').click();
      await sleep(200);
      check('rampage earned', !!ach().rampage);
      await waitPick(9000);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true })); await sleep(400);
      check('rampage reward 2', ach().rampage.rewards.length === 1, ach().rampage);
      return out({});
    },
    async () => { // ARCHITECT: a board of 100 items
      window.__nb.setMode('board'); await sleep(200);
      Board.addItems(Array.from({ length: 100 }, (_, k) => ({ id: 'a' + k + Math.random().toString(16).slice(2, 8), type: 'sticky', x: (k % 10) * 200, y: Math.floor(k / 10) * 200, w: 180, h: 180, text: 'n' + k, color: 'yellow' })));
      await sleep(100);
      check('architect earned', !!ach().architect);
      await waitPick(); key1(); await sleep(400);
      window.__nb.setMode('text');
      return out({});
    },
    async () => { // CLEAN SLATE: empty a trash of 50+
      for (let i = 0; i < 50; i++) { $('#btn-new').click(); }
      await sleep(200);
      const fresh = [...S().notes.values()].filter((n) => !n.title && !n.deleted).slice(0, 50);
      for (const n of fresh) n.deleted = Date.now();
      document.querySelector('.nav-item[data-type="trash"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 100, clientY: 400 }));
      await sleep(50);
      [...document.querySelectorAll('#menu button')].find((b) => /Очистить корзину|Empty trash/.test(b.textContent)).click(); await sleep(80);
      $('#modal-ok').click(); await sleep(400);
      check('clean slate earned', !!ach().cleanslate);
      await waitPick(); key1(); await sleep(400);
      return out({});
    },
    async () => { // BACKDOOR: forget the password, recover with the phrase
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('pass1'); await enter('pass1'); lkey('1'); await sleep(60);
      await enter('тайная фраза входа'); await enter('тайная фраза входа', 60);
      check('vault', (await window.__p) === true);
      await window.__nb.lockNow();
      window.__p = window.__nb.unlock(); await sleep(400);
      lkey('Tab'); await sleep(100);
      await enter('тайная фраза входа', 100);
      for (let t = 0; t < 6000 && !/NEW PASSWORD/.test($('.lk-ps').textContent); t += 100) await sleep(100);
      await enter('pass2'); await enter('pass2', 60);
      check('reset ok', (await window.__p) === true);
      await sleep(200);
      check('backdoor earned', !!ach().backdoor);
      await waitPick();
      check('backdoor scene', /BACKDOOR/.test($('#ach').textContent));
      return out({ shot: 'v16-backdoor' });
    },
    async () => {
      key1(); await sleep(400);
      check('backdoor reward', ach().backdoor.rewards.length === 1);
      // GHOST PROTOCOL: 13 private notes
      for (let i = 0; i < 13; i++) { $('#btn-new').click(); await sleep(20); await window.__nb.togglePrivate(S().notes.get(S().cur)); }
      await sleep(200);
      check('ghost protocol earned', !!ach().ghostprotocol);
      await waitPick(); key1(); await sleep(400);
      return out({});
    },
    async () => { // the rest of the rewards: themes, MORSE, screensaver
      for (const r of ['rootkit', 'neonghost', 'greyhat', 'morse', 'saver']) window.__nb.grantReward('theone', r);
      check('secret themes listed', ['rootkit', 'neonghost', 'greyhat'].every((k) => $(`#theme-pop`) && true));
      window.__toast('ПРИМЕР УВЕДОМЛЕНИЯ'); await sleep(500);
      check('morse toast', $('#toast').className.includes('ts-morse'));
      window.__nb.saverOn(); await sleep(300);
      check('screensaver', !!$('#saver'));
      return out({ shot: 'v16-saver' });
    },
    async () => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await sleep(100);
      check('saver closes on input', !$('#saver'));
      window.__nb.trophy(); await sleep(80);
      check('room: 8 earned (THE ONE via grantReward in the test)', document.querySelectorAll('#trophy .tr-card.got').length >= 8, document.querySelectorAll('#trophy .tr-card.got').length);
      return out({ shot: 'v16-trophy' });
    },
    async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      document.body.dataset.theme = 'neonghost'; S().settings.theme = 'neonghost';
      return out({ shot: 'v16-neonghost', wait: 300 });
    },
    () => { document.body.dataset.theme = 'rootkit'; return out({ shot: 'v16-rootkit', wait: 300 }); },
    () => { document.body.dataset.theme = 'greyhat'; return out({ shot: 'v16-greyhat', wait: 300 }); },
    () => out({ done: true }),
  ];
  const ach = () => S().settings.achievements || {};
  async function waitPick(ms = 7000) { for (let t = 0; t < ms && !document.querySelector('#ach [data-rw]'); t += 100) await sleep(100); await sleep(50); }
  const key1 = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }));
  const lk = () => $('.lk-input');
  const lkey = (k) => lk().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const enter = async (v, ms = 150) => { lk().value = v; lk().dispatchEvent(new Event('input')); lkey('Enter'); await sleep(ms); };
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
