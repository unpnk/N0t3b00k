// Scenario: a v1.1 user updates. Old password still opens the vault, the app asks for a recovery method once,
// the old private note decrypts, and the security-question recovery then resets the password. node tests/ui.js upgrade.js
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
  const steps = [
    () => {
      const S = window.__nb.S;
      check('no onboarding for an existing user', !document.querySelector('#hub'));
      check('theme kept', document.body.dataset.theme === 'ink');
      check('private note counted while locked', S.privateCount === 1 && !S.lock.open, [S.privateCount, S.lock]);
      check('private note not in memory', ![...S.notes.values()].some((n) => n.private));
      return out({ shot: 'upgrade-start' });
    },
    async () => {
      window.__p = window.__nb.unlock(); await sleep(400);
      check('no recovery hint for an old vault', !/TAB/.test(document.querySelector('.lk-hint').textContent), document.querySelector('.lk-hint').textContent);
      await enter('wrong', 1300);
      check('wrong old password rejected', /НЕВЕРНЫЙ/.test(document.querySelector('.lk-status').textContent));
      await enter('old-pass', 1300);
      check('legacy vault asks for recovery', document.querySelector('.lk-ps').textContent.startsWith('RECOVERY'), document.querySelector('.lk-ps').textContent);
      key('2'); await sleep(60); key('ArrowDown'); key('Enter'); await sleep(60); // question #2: city of birth
      check('question shown', /городе/.test(document.querySelector('.lk-warn').textContent), document.querySelector('.lk-warn').textContent);
      await enter('Казань'); await enter('казань!', 60);
      check('unlocked after upgrade', (await window.__p) === true);
      const n = [...window.__nb.S.notes.values()].find((x) => x.private);
      check('old private note decrypted', n && /4242/.test(n.html), n && n.title);
      return out({ shot: 'upgrade-unlocked' });
    },
    async () => {
      const st = await nb.lockStatus();
      check('vault upgraded to v2 with a question', st.phrase && st.q === 1, st);
      await window.__nb.lockNow();
      // forgot the password -> answer the question
      window.__p = window.__nb.unlock(); await sleep(400);
      check('recovery hint mentions the question', /КОНТРОЛЬНОМУ ВОПРОСУ/.test(document.querySelector('.lk-hint').textContent));
      key('Tab'); await sleep(80);
      check('question asked on recovery', /городе/.test(document.querySelector('.lk-warn').textContent) && document.querySelector('.lk-ps').textContent.startsWith('ANSWER'));
      await enter('Москва', 1300);
      check('wrong answer rejected', /ОТВЕТ НЕ ПОДОШЁЛ/.test(document.querySelector('.lk-status').textContent));
      await enter('  КАЗАНЬ ', 1900);
      check('answer accepted (case/space-insensitive)', document.querySelector('.lk-ps').textContent.startsWith('NEW PASSWORD'));
      await enter('brand-new'); await enter('brand-new', 60);
      check('unlocked with the new password', (await window.__p) === true);
      check('note still readable', [...window.__nb.S.notes.values()].some((x) => x.private && /4242/.test(x.html)));
      await window.__nb.lockNow();
      window.__p = window.__nb.unlock(); await sleep(400);
      await enter('old-pass', 1300);
      check('old password no longer works', /НЕВЕРНЫЙ/.test(document.querySelector('.lk-status').textContent));
      await enter('brand-new', 60);
      check('new password works', (await window.__p) === true);
      return out({ shot: 'upgrade-done' });
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
