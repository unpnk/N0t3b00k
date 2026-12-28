// Scenario: a brand-new user picks ENGLISH in the hub. Everything that follows must be English. node tests/ui.js en-first.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const russianLeft = (root) => {
    const skip = '#ed, #title, .ni-title, .ni-snip, .ni-tags .ghost, .bi-text, .nav-item[data-type="folder"] .nav-name, #note-folder, #world, [data-noi18n], .acc-id input, script, style';
    const left = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const el = t.parentElement;
      if (!/[А-Яа-яЁё]/.test(t.nodeValue) || !el || el.closest(skip)) continue;
      if (root === document.body && el.closest('[hidden]')) continue;
      left.push(t.nodeValue.trim().slice(0, 50));
    }
    return left;
  };
  const steps = [
    () => { check('hub on first run', window.__hub && window.__hub.phase === 'lang'); window.__hub.lang('en'); return out({ wait: 3800 }); },
    async () => { for (let i = 0; i < 60 && window.__hub.phase !== 'nick'; i++) await sleep(150); await sleep(200); return out({}); },
    () => {
      check('nickname prompt in english', /Access keys for user \$US3R have been issued/.test(document.querySelector('.hub-lines').textContent), document.querySelector('.hub-lines').textContent);
      window.__hub.nick('TRINITY'); return out({ wait: 2200, shot: 'en-modules' });
    },
    () => {
      check('modules in english', /NOTES/.test(document.querySelector('.hub-title').textContent) && /Write like in Apple Notes/.test(document.querySelector('.hub-text p').textContent));
      for (let i = 0; i < 7; i++) window.__hub.next();
      return out({ wait: 2300 });
    },
    () => { check('wake up, nick', /Wake up, TRINITY/.test(document.querySelector('.hub-lines').textContent)); return out({ wait: 3200, shot: 'en-built' }); },
    () => {
      const S = window.__nb.S;
      check('hub gone, ui built', !document.querySelector('#hub') && !document.body.classList.contains('pre-build'));
      check('language saved', S.settings.lang === 'en');
      check('welcome note in english', document.querySelector('#title').value.startsWith('Welcome to'), document.querySelector('#title').value);
      check('default folders in english', S.settings.folders.slice(0, 3).join() === 'Personal,Work,Ideas', S.settings.folders);
      check('chrome english', russianLeft(document.body).length === 0, russianLeft(document.body).slice(0, 20));
      check('date english', /[A-Z]{3} \d{4}/.test(document.querySelector('#stat-date').textContent), document.querySelector('#stat-date').textContent);
      return out({ shot: 'en-main' });
    },
    async () => { // every settings tab
      document.querySelector('#btn-settings').click();
      const left = [];
      for (const b of document.querySelectorAll('.cfg-tabs [data-tab]')) { b.click(); await sleep(60); left.push(...russianLeft(document.querySelector('#settings'))); }
      check('config english on every tab', left.length === 0, [...new Set(left)].slice(0, 20));
      document.querySelector('.cfg-tabs [data-tab="look"]').click();
      return out({ shot: 'en-config' });
    },
    async () => {
      document.querySelector('#settings').hidden = true;
      // lock screen strings
      const p = window.__nb.unlock(); await sleep(400);
      check('lock screen english', /CHOOSE A PASSWORD/.test(document.querySelector('.lk-warn').textContent) && /F2 — SHOW INPUT/.test(document.querySelector('.lk-hint').textContent), [document.querySelector('.lk-warn').textContent, document.querySelector('.lk-hint').textContent]);
      check('lock marquee english', /PRIVATE NOTES ARE ENCRYPTED/.test(document.querySelector('.lk-marquee').textContent));
      document.querySelector('.lk-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check('cancel resolves null', (await p) === false);
      // formulas show english errors and decimals
      document.querySelector('#btn-new').click();
      const ed = document.querySelector('#ed'); ed.focus();
      document.querySelector('#toolbar button[data-c="table"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const td = [...ed.querySelectorAll('td')];
      const put = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); };
      put(td[0]); td[0].textContent = '1.5'; ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      put(td[1]); td[1].textContent = '=A1*3'; ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      put(td[2]); td[2].textContent = '=1/0'; ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      put(td[3]); await sleep(150);
      check('english number format', td[1].textContent === '4.5', td[1].textContent);
      check('english error code', td[2].textContent === '#DIV/0!', td[2].textContent);
      // search palette
      window.__nb.Search.open(); document.querySelector('#find-q').value = 'zzzz'; document.querySelector('#find-q').dispatchEvent(new Event('input'));
      await sleep(50);
      check('search english', /NOTHING FOUND/.test(document.querySelector('#find-list').textContent));
      window.__nb.Search.close();
      return out({ shot: 'en-table' });
    },
    () => out({ quick: { js: ["document.querySelector('#q-state').textContent + ' | ' + document.querySelector('#q-save').textContent + ' | ' + document.querySelector('#q-text').placeholder.slice(0, 20)"], shot: 'en-quick' }, wait: 800 }),
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
