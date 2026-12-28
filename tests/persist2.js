// Restart scenario, part 2: everything from persist1.js survived a restart; private notes are locked again.
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const check = (name, cond, extra) => { if (!cond) errs.push(`${name} ${extra !== undefined ? JSON.stringify(extra) : ''}`); return !!cond; };
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lk = () => document.querySelector('.lk-input');
  const steps = [
    () => {
      const S = window.__nb.S;
      check('no onboarding after restart', !document.querySelector('#hub') && !document.body.classList.contains('pre-build'));
      check('theme kept', document.body.dataset.theme === 'shadow', document.body.dataset.theme);
      check('language kept', S.settings.lang === 'en' && document.querySelector('#list-title').textContent === 'ALL NOTES');
      check('nick and avatar kept', S.settings.user.nick === 'MORPHEUS' && S.settings.user.avatar === 'ghost' && document.querySelector('#me').textContent.includes('@MORPHEUS'));
      check('ascii field kept', S.settings.field === 'life');
      check('private locked after restart', !S.lock.open && S.privateCount === 1, [S.lock, S.privateCount]);
      check('private note not readable while locked', ![...S.notes.values()].some((n) => n.title === 'Persist me'));
      return out({ shot: 'persist-after' });
    },
    async () => {
      window.__p = window.__nb.unlock(); await sleep(400);
      lk().value = 'p3rsist'; lk().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      check('unlocks after restart', (await window.__p) === true);
      const n = [...window.__nb.S.notes.values()].find((x) => x.title === 'Persist me');
      check('note, table and board restored', n && /data-f="=A1\+2"/.test(n.html) && n.board.items.some((i) => i.type === 'rect') && n.mode === 'split', n && [n.mode, n.board.items.length]);
      document.querySelector('.nav-item[data-type="private"]').click();
      document.querySelector(`.note-item[data-id="${n.id}"]`).click();
      await sleep(300);
      check('formula recomputed on open', [...document.querySelectorAll('#ed td')][1].textContent === '42');
      return out({ shot: 'persist-private' });
    },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message] }; } };
})();
