// Search inside the open note: its text and the texts on its board. Matches are painted with the CSS Highlight API, so
// the note itself is never touched: nothing to save, nothing in undo.
'use strict';
const NoteFind = (() => {
  const box = $('#nf'), input = $('#nf-q'), count = $('#nf-n'), ed = $('#ed'), scroll = $('#ed-scroll'), world = $('#world');
  const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');
  const BLOCK = 'p,h1,h2,h3,li,td,th,pre,blockquote,summary,div';
  const MAX = 5000;
  let hits = [], idx = -1, timer = 0;
  const shown = (el) => !el.closest('[hidden]') && el.getClientRects().length > 0;

  // a word may be split by bold or a link, so text is matched per block, over all its text nodes
  function scan(root, q, item) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let block = null, nodes = [], text = '';
    const flush = () => {
      const lc = norm(text);
      if (lc.length === text.length) for (let at = lc.indexOf(q); at >= 0 && hits.length < MAX; at = lc.indexOf(q, at + q.length)) {
        const r = document.createRange(), end = at + q.length;
        for (const [n, from] of nodes) {
          const to = from + n.nodeValue.length;
          if (at >= from && at < to) r.setStart(n, at - from);
          if (end > from && end <= to) { r.setEnd(n, end - from); break; }
        }
        hits.push({ r, item });
      }
      nodes = []; text = '';
    };
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const b = n.parentElement.closest(BLOCK);
      if (b !== block) { flush(); block = b; }
      nodes.push([n, text.length]); text += n.nodeValue;
    }
    flush();
  }
  function paint() {
    const n = hits.length;
    count.textContent = !input.value.trim() ? '' : n ? `${idx + 1}/${n}${n >= MAX ? '+' : ''}` : '0';
    box.classList.toggle('none', !!input.value.trim() && !n);
    if (!window.CSS || !CSS.highlights) return;
    if (!n) { CSS.highlights.delete('nb-find'); CSS.highlights.delete('nb-find-cur'); return; }
    CSS.highlights.set('nb-find', new Highlight(...hits.map((h) => h.r)));
    const cur = new Highlight(hits[idx].r); cur.priority = 1; CSS.highlights.set('nb-find-cur', cur);
  }
  function find() {
    hits = [];
    const q = norm(input.value.trim());
    if (q) {
      if (!$('#text-view').hidden && shown($('#text-view'))) scan(ed, q, null);
      if (!$('#board-view').hidden) for (const t of $$('.bi-text', world)) scan(t, q, t.parentElement.dataset.id);
    }
    idx = hits.length ? Math.min(Math.max(idx, 0), hits.length - 1) : -1;
    paint();
  }
  function show() {
    const h = hits[idx]; if (!h) return;
    if (h.item) { Board.reveal(h.item); return; }
    for (let d = h.r.startContainer.parentElement.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) d.open = true;
    const a = h.r.getBoundingClientRect(), b = scroll.getBoundingClientRect();
    if (a.top < b.top + 30 || a.bottom > b.bottom - 40) scroll.scrollTop += a.top - b.top - b.height / 3;
  }
  function go(d) { find(); if (!hits.length) return; idx = (idx + d + hits.length) % hits.length; paint(); show(); }
  // the note was edited, another one was opened, the mode was switched: count again, but do not jump anywhere
  const seen = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (!box.hidden) find(); }, 120); });

  function open() {
    const s = String(getSelection()).trim();
    if (s && s.length < 80 && !s.includes('\n')) input.value = s;
    if (box.hidden) {
      box.hidden = false;
      for (const el of [ed, world]) seen.observe(el, { childList: true, characterData: true, subtree: true });
      for (const el of [$('#text-view'), $('#board-view')]) seen.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      seen.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    input.focus(); input.select(); idx = 0; find(); show(); input.focus();
  }
  function close() {
    if (box.hidden) return;
    const h = hits[idx];
    seen.disconnect(); clearTimeout(timer); box.hidden = true; hits = []; idx = -1; paint();
    if (h && !h.item && ed.contains(h.r.startContainer)) { ed.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(h.r); } // go on typing where it was found
    else input.blur();
  }
  input.addEventListener('input', () => { idx = 0; find(); show(); });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'F3' && !box.hidden) { e.preventDefault(); go(e.shiftKey ? -1 : 1); } });
  box.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n === 'x') close(); else go(+b.dataset.n); });
  return { open, close, get isOpen() { return !box.hidden; }, get state() { return { n: hits.length, i: idx, items: hits.map((h) => h.item) }; } };
})();
