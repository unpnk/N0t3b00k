// Every screen in every window format: usual 16:9, laptop, ultrawide, vertical, small. In each one nothing may leave the
// window, bars may not cover each other, and every visible button must really be clickable. node tests/ui.js formats.js
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const SIZES = [[1280, 720], [1366, 768], [1920, 1080], [2560, 1080], [3440, 1440], [1080, 1860], [820, 640], [1280, 820]];
  const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const name = (e) => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName) + ' ' + (e.title || e.textContent || '').trim().slice(0, 24);
  function layout(where) {
    const W = innerWidth, H = innerHeight, bad = [];
    if (document.documentElement.scrollWidth > W + 1) bad.push('page wider than the window');
    const modal = [...document.querySelectorAll('#settings,#find')].find((m) => vis(m)); // things under an open window are covered on purpose
    for (const b of document.querySelectorAll('button')) {
      if (b.closest('#side,#sidebar,#list') && b.closest('#side,#sidebar,#list').getBoundingClientRect().right <= 1) continue; // folders and list slide in on a hotkey when the window is narrow
      if (!vis(b) || (modal && !modal.contains(b))) continue;
      const r = b.getBoundingClientRect(); if (r.width < 2) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      let clip = false; // scrolled out of a scrolling panel is fine
      for (let p = b.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowX + c.overflowY)) { const q = p.getBoundingClientRect(); if (x < q.left || x > q.right || y < q.top || y > q.bottom) clip = true; } }
      if (clip) continue;
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) { bad.push('outside: ' + name(b)); continue; }
      const h = document.elementFromPoint(x, y);
      if (h !== b && !b.contains(h)) bad.push(`covered: ${name(b)} by ${h ? name(h) : 'nothing'}`);
    }
    if (bad.length) errs.push(`${W}x${H} ${where}: ${[...new Set(bad)].slice(0, 5).join(' | ')}`);
  }
  const items = [['sticky', 0, 0, 180, 180], ['rect', 300, 60, 120, 80], ['ellipse', 520, 200, 100, 100]].map(([type, x, y, w, h], i) => ({ id: 'aaaa000' + i, type, x, y, w, h, text: 'item ' + i, color: 'paper' }));
  const all = () => Board.select(items.map((x) => x.id));
  const steps = [async () => {
    $('#btn-new').click(); await sleep(80); $('#title').value = 'Formats'; $('#title').dispatchEvent(new Event('input'));
    Editor.load('<h1>Заголовок</h1><p>' + 'обычный текст заметки '.repeat(60) + '</p><table><tr><td>1</td><td>2</td></tr></table>');
    return { errors: errs.splice(0), size: SIZES[0], wait: 200 };
  }];
  SIZES.forEach((s, i) => steps.push(async () => {
    const nb = window.__nb, tag = s.join('x');
    if (Math.abs(innerWidth - s[0]) > 20) errs.push(`window is ${innerWidth}x${innerHeight}, wanted ${tag}`);
    nb.setMode('text'); await sleep(700); layout('text');
    NoteFind.open(); await sleep(150); layout('text, search'); NoteFind.close();
    nb.setMode('split'); await sleep(900); layout('split');
    const n = nb.S.notes.get(nb.S.cur); n.board = { items, view: { x: 40, y: 200, z: 0.5 } }; Board.load(n.board);
    all(); await sleep(350); layout('split, selected');
    nb.setMode('board'); await sleep(900); all(); await sleep(350); layout('board, selected');
    $('#btn-settings').click(); await sleep(350);
    for (const t of [...document.querySelectorAll('.cfg-tabs [data-tab]')].map((x) => x.dataset.tab)) { $(`.cfg-tabs [data-tab="${t}"]`).click(); await sleep(60); layout('settings ' + t); }
    $('#settings').hidden = true;
    nb.Search.open(); await sleep(300); layout('search'); nb.Search.close(); await sleep(200);
    nb.setMode('split'); await sleep(900); all(); await sleep(300);
    return { errors: errs.splice(0), shot: 'fmt-' + tag, metric: { format: tag, inner: `${innerWidth}x${innerHeight}` } };
  }, () => ({ size: SIZES[i + 1] || [1280, 820], wait: 200, errors: [] })));
  steps.push(() => ({ done: true, errors: errs.splice(0) }));
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
