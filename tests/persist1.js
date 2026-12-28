// Restart scenario, part 1: set things up, then quit. Part 2 (persist2.js) checks them after a fresh start.
// node tests/ui.js persist1.js persist2.js --keep
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lk = () => document.querySelector('.lk-input');
  const key = (k) => lk().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const enter = async (v, ms = 150) => { lk().value = v; lk().dispatchEvent(new Event('input')); key('Enter'); await sleep(ms); };
  const put = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); };
  const steps = [
    async () => { // skip through the hub quickly
      window.__hub.lang('ru'); await sleep(3600);
      window.__hub.nick('MORPHEUS'); await sleep(1400);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); // skip modules -> wake up
      return out({ wait: 4200 });
    },
    async () => {
      const S = window.__nb.S;
      check('built', !document.querySelector('#hub'));
      // theme, language, avatar, ascii field
      document.querySelector('#btn-theme').click(); document.querySelector('#theme-pop [data-tp="shadow"]').click();
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      document.querySelector('#btn-settings').click();
      document.querySelector('[data-avatar="ghost"]').click();
      document.querySelector('.cfg-tabs [data-tab="look"]').click();
      document.querySelector('[data-field="life"]').click();
      document.querySelector('[data-lang="en"]').click();
      // autostart on and off again (leaves the registry clean)
      document.querySelector('.cfg-tabs [data-tab="window"]').click();
      document.querySelector('#autostart').click(); await sleep(300);
      check('autostart turned on', S.boot.autostart === true);
      document.querySelector('#autostart').click(); await sleep(300);
      check('autostart turned off', S.boot.autostart === false);
      document.querySelector('#settings').hidden = true;
      // a note with a formula table and a board
      document.querySelector('#btn-new').click();
      document.querySelector('#title').value = 'Persist me'; document.querySelector('#title').dispatchEvent(new Event('input'));
      const ed = document.querySelector('#ed'); ed.focus();
      document.querySelector('#toolbar button[data-c="table"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const td = [...ed.querySelectorAll('td')];
      put(td[0]); td[0].textContent = '40'; ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      put(td[1]); td[1].textContent = '=A1+2'; ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      put(td[2]); await sleep(150);
      check('formula computed', td[1].textContent === '42', td[1].textContent);
      window.__nb.setMode('split');
      await sleep(200);
      document.querySelector('#board-tools button[data-t="rect"]').click();
      const b = document.querySelector('#board'), r = b.getBoundingClientRect();
      const at = (x, y, t, o = {}) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + y, button: 0, pointerId: 1, ...o }));
      at(80, 120, 'pointerdown'); at(220, 200, 'pointermove'); at(220, 200, 'pointerup');
      // private note with a password + phrase
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('p3rsist'); await enter('p3rsist'); key('1'); await sleep(60);
      await enter('синий кит ныряет'); await enter('синий кит ныряет', 60);
      check('vault created', (await window.__p) === true);
      const n = [...S.notes.values()].find((x) => x.title === 'Persist me');
      await window.__nb.togglePrivate(n);
      await sleep(1500);
      return out({ shot: 'persist-before' });
    },
    () => out({ done: true, wait: 1500 }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
