// Full-text search across all notes (title, text, board), as a command palette. Pure in-memory, cached per note.
'use strict';
const Search = (() => {
  const box = $('#find'), input = $('#find-q'), list = $('#find-list'), meta = $('#find-meta');
  let src = null, results = [], idx = 0;
  const cache = new WeakMap(); // note -> { raw, lc }
  const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');

  function hay(n) {
    const raw = src.text(n);
    let c = cache.get(n);
    if (!c || c.raw !== raw || c.title !== n.title) { c = { raw, title: n.title || '', lc: norm(raw), tl: norm(n.title || '') }; cache.set(n, c); }
    return c;
  }
  const hl = (s, terms) => {
    let out = esc(s);
    for (const t of terms) if (t) out = out.replace(new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/е/g, '[её]'), 'gi'), (m) => `<mark>${m}</mark>`);
    return out;
  };
  function run() {
    const t0 = performance.now();
    const q = norm(input.value.trim());
    const terms = q.split(/\s+/).filter(Boolean);
    const all = src.notes();
    const ps = src.privateState();
    results = [];
    if (!terms.length) {
      results = all.slice().sort((a, b) => b.updated - a.updated).slice(0, 8).map((n) => ({ n, score: 0, at: -1 }));
    } else {
      for (const n of all) {
        const h = hay(n);
        let ok = true, score = 0;
        for (const t of terms) {
          const inT = h.tl.includes(t), at = h.lc.indexOf(t);
          if (!inT && at < 0) { ok = false; break; }
          if (inT) score += 30;
          if (at >= 0) score += 6 + Math.min(10, h.lc.split(t).length - 1);
        }
        if (!ok) continue;
        if (h.tl.includes(q)) score += 60;
        if (h.tl.startsWith(q)) score += 30;
        score += Math.max(0, 8 - (Date.now() - n.updated) / 864e5 / 4);
        results.push({ n, score, at: h.lc.indexOf(terms[0]) });
      }
      results.sort((a, b) => b.score - a.score);
      if (results.length > 60) results.length = 60;
    }
    idx = 0;
    const ms = performance.now() - t0;
    meta.textContent = terms.length ? `${String(results.length).padStart(2, '0')} / ${all.length} · ${ms < 1 ? '<1' : Math.round(ms)} MS` : 'НЕДАВНИЕ';
    const lockRow = ps.include && ps.locked ? '<button class="find-row find-lock" data-lock="1"><span class="fr-title">▚ ЛИЧНЫЕ ЗАКРЫТЫ</span><span class="fr-snip">Введите пароль, чтобы искать и по ним</span></button>' : '';
    list.innerHTML = results.map((r, i) => {
      const h = hay(r.n);
      let snip;
      if (r.at >= 0) { const a = Math.max(0, r.at - 50); snip = (a ? '…' : '') + h.raw.slice(a, r.at + 110).replace(/\s+/g, ' '); }
      else snip = h.raw.replace(/\s+/g, ' ').slice(0, 140);
      const tags = [r.n.private ? '<b class="acc">' + I18N.L('ЛИЧНОЕ', 'PRIVATE') + '</b>' : '', r.n.folder ? `<b class="ghost">${esc(r.n.folder.toUpperCase())}</b>` : '', r.n.mode !== 'text' ? `<b class="ghost">${r.n.mode === 'board' ? I18N.L('ДОСКА', 'BOARD') : I18N.L('ТЕКСТ + ДОСКА', 'TEXT + BOARD')}</b>` : ''].join('');
      return `<button class="find-row${i === idx ? ' on' : ''}" data-i="${i}" style="--i:${Math.min(i, 12)}"><span class="fr-top"><span class="fr-title">${hl(r.n.title || 'Без названия', terms)}</span><span class="fr-tags">${tags}</span><span class="fr-date">${fmtSmart(r.n.updated)}</span></span><span class="fr-snip">${hl(snip, terms) || '<i>пусто</i>'}</span></button>`;
    }).join('') + lockRow + (terms.length && !results.length ? '<div class="find-empty label dim">НИЧЕГО НЕ НАЙДЕНО</div>' : '');
  }
  const mark = () => { $$('.find-row', list).forEach((b) => b.classList.toggle('on', +b.dataset.i === idx)); const on = $('.find-row.on', list); if (on) on.scrollIntoView({ block: 'nearest' }); };
  function choose(i) {
    const r = results[i]; if (!r) return;
    const q = input.value.trim();
    close();
    src.open(r.n, q);
  }
  function open() {
    if (!src) return;
    box.hidden = false;
    ASCII.scramble($('#find-cap'), 'ПОИСК ПО ВСЕМ ЗАМЕТКАМ', 260);
    input.focus(); input.select();
    run();
  }
  function close() { box.hidden = true; }
  input.addEventListener('input', run);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyK')) { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (results.length) { idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); choose(idx); }
  });
  list.addEventListener('mousedown', async (e) => {
    const b = e.target.closest('.find-row'); if (!b) return;
    e.preventDefault();
    if (b.dataset.lock) { close(); if (await src.unlock()) open(); return; }
    choose(+b.dataset.i);
  });
  list.addEventListener('mousemove', (e) => { const b = e.target.closest('.find-row[data-i]'); if (b && +b.dataset.i !== idx) { idx = +b.dataset.i; mark(); } });
  box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
  return { setSource(s) { src = s; }, open, close, get isOpen() { return !box.hidden; }, query: (q) => { input.value = q; run(); return results.map((r) => r.n.id); } };
})();
