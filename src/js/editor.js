// Rich-text editor: formatting, checklists, tables, slash menu, markdown shortcuts.
'use strict';
const Editor = (() => {
  const ed = $('#ed'), scroll = $('#ed-scroll'), toolbar = $('#toolbar'), slash = $('#slash'), tblTools = $('#tbl-tools');
  let onChange = () => {}, onImage = async () => null, onAsk = async () => null, onSchema = () => {}, onNotes = () => [], onOpenNote = () => {}, onHtml = () => {}, onOpenHtml = () => {}, onMediaMenu = () => {};
  const changed = () => { fixEmpty(); onChange(); };

  // ----- selection helpers -----
  const sel = () => window.getSelection();
  const inEd = (n) => n && (n === ed || ed.contains(n));
  const anchorEl = () => { const s = sel(); if (!s.rangeCount || !inEd(s.anchorNode)) return null; return s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; };
  const closest = (q) => { const a = anchorEl(); const r = a && a.closest(q); return r && inEd(r) && r !== ed ? r : null; };
  const curBlock = () => closest('p,h1,h2,h3,li,blockquote,pre,td,th,summary,div');
  const topBlock = () => { let n = anchorEl(); if (!n || n === ed) return null; while (n.parentElement !== ed) n = n.parentElement; return n; };
  const textBefore = () => {
    const s = sel(), b = curBlock();
    if (!s.rangeCount || !b) return null;
    const r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset);
    return r.toString();
  };
  const caretTo = (el, atEnd) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(!atEnd); const s = sel(); s.removeAllRanges(); s.addRange(r); };
  // text and inline tags lying directly in the editor (after deleting a block or a paste) get a paragraph of their own
  const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'CODE', 'A', 'MARK', 'SUB', 'SUP', 'SPAN', 'FONT', 'IMG']);
  const NESTED = ['p', 'h1', 'h2', 'h3'].flatMap((h) => BLOCKS.split(',').map((b) => `${h} ${b}`)).join(',');
  const wrapLoose = () => {
    const s = sel(), keep = s.rangeCount && inEd(s.anchorNode) && s.anchorNode !== ed ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
    let p = null;
    for (const n of [...ed.childNodes]) {
      if (n.nodeType === 3 || (n.nodeType === 1 && (INLINE.has(n.nodeName) || (n.nodeName === 'BR' && p)))) {
        if (!p) { if (n.nodeType === 3 && !n.nodeValue.trim()) continue; p = document.createElement('p'); n.before(p); }
        p.append(n); if (n.nodeName === 'BR') p = null;
      } else p = null;
    }
    if (keep) { try { s.setBaseAndExtent(...keep); } catch {} }
  };
  const fixEmpty = () => {
    // execCommand and pasting sometimes put a block inside a paragraph or a heading; lift it out while keeping the caret
    const loose = [...ed.childNodes].some((n) => (n.nodeType === 3 ? n.nodeValue.trim() : n.nodeType === 1 && INLINE.has(n.nodeName)));
    if (loose) wrapLoose();
    const nested = $$(NESTED, ed); // outer ones first
    if (nested.length) {
      const s = sel(); const keep = s.rangeCount ? [s.anchorNode, s.anchorOffset] : null;
      for (const list of nested) {
        const p = list.parentElement && list.parentElement.closest('p,h1,h2,h3');
        if (!p || !ed.contains(p)) continue;
        // text that stood after the list stays after it
        const r = document.createRange(); r.setStartAfter(list); r.setEndAfter(p.lastChild);
        const tail = r.extractContents();
        p.after(list);
        if (tail.textContent.trim() || tail.querySelector('img')) { const q = document.createElement(p.nodeName); q.append(tail); list.after(q); }
        if (!p.textContent.trim() && !p.querySelector('img')) p.remove();
      }
      if (keep && keep[0] && ed.contains(keep[0])) { try { s.collapse(keep[0], keep[1]); } catch {} }
    }
    for (const u of $$('ul.dash ul:not(.todo):not(.dash)', ed)) u.classList.add('dash'); // indented items keep the dash look
    if (!ed.firstChild || (ed.childNodes.length === 1 && ed.firstChild.nodeName === 'BR')) { ed.innerHTML = '<p><br></p>'; if (document.activeElement === ed) caretTo(ed.firstChild); }
    const last = ed.lastElementChild;
    if (last && last.matches('table,pre,hr,div.callout,details')) ed.append(Object.assign(document.createElement('p'), { innerHTML: '<br>' }));
  };
  const exec = (cmd, val = null) => { ed.focus(); document.execCommand(cmd, false, val); changed(); };

  // ----- commands -----
  const fmt = (tag) => { const b = curBlock(); exec('formatBlock', b && b.tagName === tag.toUpperCase() && tag !== 'p' ? 'p' : tag); };
  const insertBlock = (el, focusEl) => {
    ed.focus();
    const top = topBlock();
    if (top && top.tagName === 'P' && !top.textContent.trim() && !top.querySelector('img')) top.replaceWith(el);
    else if (top) top.after(el); else ed.append(el);
    changed();
    caretTo(focusEl || el);
  };
  // bullet lists come in two looks: dots (default) and dashes (ul.dash); clicking the active look turns the list off
  const listKind = (kind) => {
    const u = closest('ul');
    if (u) {
      const todo = u.classList.contains('todo'), dash = u.classList.contains('dash');
      if (!todo && (kind === 'dash') === dash) { exec('insertUnorderedList'); return; }
      u.classList.remove('todo'); $$(':scope > li', u).forEach((l) => l.removeAttribute('data-checked'));
      u.classList.toggle('dash', kind === 'dash'); if (!u.classList.length) u.removeAttribute('class');
      changed(); return;
    }
    exec('insertUnorderedList');
    const n = closest('ul'); if (n && kind === 'dash') { n.classList.add('dash'); changed(); }
  };
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };

  const C = {
    p: () => fmt('p'), h1: () => fmt('h1'), h2: () => fmt('h2'), h3: () => fmt('h3'),
    bold: () => exec('bold'), italic: () => exec('italic'), underline: () => exec('underline'), strike: () => exec('strikeThrough'),
    ul: () => listKind('dot'),
    dash: () => listKind('dash'),
    ol: () => exec('insertOrderedList'),
    todo: () => {
      let u = closest('ul');
      if (!u) { exec('insertUnorderedList'); u = closest('ul'); }
      if (!u) return;
      if (u.classList.contains('todo')) { u.classList.remove('todo'); $$(':scope > li', u).forEach((l) => l.removeAttribute('data-checked')); }
      else { u.classList.add('todo'); $$(':scope > li', u).forEach((l) => { l.dataset.checked = 'false'; }); }
      changed();
    },
    quote: () => fmt('blockquote'),
    code: () => fmt('pre'),
    hr: () => { const hr = document.createElement('hr'); const p = make('<p><br></p>'); insertBlock(hr); hr.after(p); caretTo(p); changed(); },
    table: () => {
      const t = make('<table><tbody>' + '<tr><td><br></td><td><br></td><td><br></td></tr>'.repeat(3) + '</tbody></table>');
      insertBlock(t, t.querySelector('td'));
    },
    callout: () => { const c = make('<div class="callout"><p><br></p></div>'); insertBlock(c, c.firstChild); },
    toggle: () => { const d = make(`<details open><summary>${I18N.L('Заголовок', 'Heading')}</summary><p><br></p></details>`); insertBlock(d, d.querySelector('summary')); const r = document.createRange(); r.selectNodeContents(d.querySelector('summary')); sel().removeAllRanges(); sel().addRange(r); },
    mark: (color) => {
      if (color === undefined) { openMarks(); return; }
      const m = closest('mark');
      if (m) { if (color === 'none') m.replaceWith(...m.childNodes); else if (color === 'yellow') m.removeAttribute('data-c'); else m.dataset.c = color; changed(); return; }
      if (color === 'none') return;
      const s = sel(); if (!s.rangeCount || s.isCollapsed) return;
      const el = document.createElement('mark'); if (color !== 'yellow') el.dataset.c = color;
      try { s.getRangeAt(0).surroundContents(el); changed(); } catch { /* selection spans several blocks */ }
    },
    note: () => { exec('insertText', '[['); updateSlash(); },
    html: () => { saved = sel().rangeCount && inEd(sel().anchorNode) ? sel().getRangeAt(0).cloneRange() : null; onHtml(); },
    link: async () => {
      const s = sel(); if (!s.rangeCount || !inEd(s.anchorNode)) return;
      const range = s.getRangeAt(0).cloneRange();
      const a = closest('a');
      let url = await onAsk('ССЫЛКА', a ? a.getAttribute('href') : 'https://');
      if (url === null) return;
      url = url.trim();
      ed.focus(); s.removeAllRanges(); s.addRange(range);
      if (!url || url === 'https://') { exec('unlink'); return; }
      if (!/^(https?:|mailto:)/i.test(url)) url = 'https://' + url;
      if (range.collapsed) exec('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`); else exec('createLink', url);
    },
    image: () => { $('#img-input').accept = 'image/*'; saved =sel().rangeCount && inEd(sel().anchorNode) ? sel().getRangeAt(0).cloneRange() : null; $('#img-input').click(); },
    date: () => { const d = new Date(); exec('insertText', `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} `); },
    clear: () => exec('removeFormat'),
  };
  let saved = null;

  async function insertImages(files) {
    for (const f of files) {
      const url = await onImage(f);
      if (!url) continue;
      ed.focus();
      if (saved) { sel().removeAllRanges(); sel().addRange(saved); saved = null; }
      if (!inEd(sel().anchorNode)) caretTo(ed, true);
      exec('insertHTML', `<img src="${esc(url)}">`);
    }
  }
  $('#img-input').addEventListener('change', (e) => {
    const files = [...e.target.files]; e.target.value = '';
    if (!$('#text-view').hidden && !e.target.accept.includes('video')) insertImages(files); else document.dispatchEvent(new CustomEvent('nb:board-images', { detail: files }));
  });

  // ----- toolbar -----
  const TOOLS = [
    ['h1', 'H1', 'Заголовок 1'], ['h2', 'H2', 'Заголовок 2'], ['h3', 'H3', 'Заголовок 3'], null,
    ['bold', '<b>B</b>', 'Жирный (Ctrl+B)'], ['italic', '<i>I</i>', 'Курсив (Ctrl+I)'], ['underline', '<u>U</u>', 'Подчёркнутый (Ctrl+U)'],
    ['strike', '<s>S</s>', 'Зачёркнутый'], ['mark', '<mark>M</mark>', 'Выделить маркером'], null,
    ['ul', '•', 'Список с точками (* и пробел)'], ['dash', '–', 'Список с дефисами (- и пробел)'], ['ol', '1.', 'Нумерованный список'], ['todo', '[x]', 'Чек-лист'], null,
    ['quote', '❞', 'Цитата'], ['code', '{ }', 'Блок кода'], ['callout', '(!)', 'Выноска'], ['toggle', '▸', 'Сворачиваемый блок'], null,
    ['table', '▦', 'Таблица'], ['hr', '┄', 'Разделитель'], ['image', '▨', 'Изображение'], ['link', '↗', 'Ссылка'], ['clear', 'Tx', 'Очистить формат'],
  ];
  const btn = (t) => `<button data-c="${t[0]}" title="${t[2]}">${t[1]}</button>`;
  toolbar.innerHTML = TOOLS.map((t) => (t ? btn(t) : '<i></i>')).join('') +
    '<span class="tb-space"></span><span id="tb-look"></span><i class="tb-sep"></i><button data-c="schema" class="tb-schema" title="Превратить заголовки и списки в схему на доске (Ctrl+Shift+B)"><svg viewBox="0 0 16 12" width="16" height="12"><rect x=".5" y="4.5" width="4" height="3"/><rect x="11.5" y=".5" width="4" height="3"/><rect x="11.5" y="8.5" width="4" height="3"/><path d="M4.5 6H8M8 2v8M8 2h3.5M8 10h3.5"/></svg>СХЕМА</button>';
  // marker colours: a small palette next to the M button (toolbar or right-click popup)
  const MARKS = [['yellow', 'Жёлтый'], ['green', 'Зелёный'], ['blue', 'Синий'], ['pink', 'Розовый'], ['orange', 'Оранжевый'], ['acid', 'Кислотный']];
  const markPop = document.createElement('div'); markPop.id = 'mark-pop'; markPop.className = 'menu'; markPop.hidden = true; document.body.append(markPop);
  let markRange = null;
  function openMarks() {
    const s = sel(); markRange = s.rangeCount && inEd(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    const anchor = (!pop.hidden && $('[data-c="mark"]', pop)) || $('[data-c="mark"]', toolbar);
    markPop.innerHTML = MARKS.map(([c, n]) => `<button data-mc="${c}" title="${n}"><mark ${c === 'yellow' ? '' : `data-c="${c}"`}>M</mark></button>`).join('') + '<button data-mc="none" title="Убрать маркер">✕</button>';
    markPop.hidden = false;
    const r = anchor.getBoundingClientRect();
    markPop.style.left = clamp(r.left - 8, 8, innerWidth - markPop.offsetWidth - 8) + 'px'; markPop.style.top = r.bottom + 6 + 'px';
  }
  markPop.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const b = e.target.closest('[data-mc]'); if (!b) return;
    ed.focus(); if (markRange) { sel().removeAllRanges(); sel().addRange(markRange); }
    C.mark(b.dataset.mc); markPop.hidden = true; pop.hidden = true;
  });
  document.addEventListener('mousedown', (e) => { if (!markPop.hidden && !markPop.contains(e.target) && !e.target.closest('[data-c="mark"]')) markPop.hidden = true; }, true);
  const runCmd = (c) => {
    if (c === 'schema') { onSchema(); return; }
    if (!inEd(sel().anchorNode)) { ed.focus(); caretTo(ed.lastElementChild || ed, true); }
    C[c]();
  };
  toolbar.addEventListener('mousedown', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.preventDefault();
    runCmd(b.dataset.c);
  });

  // ----- right-click: the same formatting tools + clipboard, next to the pointer -----
  const pop = $('#fmt-pop');
  const POP = ['h1', 'h2', 'h3', null, 'bold', 'italic', 'underline', 'strike', 'mark', null, 'ul', 'dash', 'ol', 'todo', null, 'quote', 'code', 'callout', 'link', 'clear'];
  const closePop = () => { pop.hidden = true; };
  function openPop(x, y) {
    const s = sel(), has = s.rangeCount && !s.isCollapsed && inEd(s.anchorNode);
    pop.innerHTML = '<div class="fp-row">' + POP.map((c) => (c ? btn(TOOLS.find((t) => t && t[0] === c)) : '<i></i>')).join('') + '</div>' +
      `<div class="fp-row fp-clip"><button data-x="cut" ${has ? '' : 'disabled'}>ВЫРЕЗАТЬ<kbd>Ctrl+X</kbd></button><button data-x="copy" ${has ? '' : 'disabled'}>КОПИРОВАТЬ<kbd>Ctrl+C</kbd></button><button data-x="paste">ВСТАВИТЬ<kbd>Ctrl+V</kbd></button><button data-x="all">ВСЁ<kbd>Ctrl+A</kbd></button></div>`;
    syncState(pop);
    pop.hidden = false;
    pop.style.left = clamp(x, 8, innerWidth - pop.offsetWidth - 8) + 'px';
    pop.style.top = (y + pop.offsetHeight + 12 > innerHeight ? Math.max(8, y - pop.offsetHeight - 8) : y + 8) + 'px';
  }
  // no preventDefault: it would stop Electron's context-menu event, which carries the spelling suggestions (Electron shows no menu of its own)
  ed.addEventListener('contextmenu', (e) => { if (e.target.tagName === 'IMG') { e.preventDefault(); onMediaMenu({ type: 'image', src: e.target.getAttribute('src') }, e.clientX, e.clientY); return; } openPop(e.clientX, e.clientY); });
  nb.on('spell:menu', ({ word, suggestions }) => {
    if (pop.hidden || !word) return;
    const row = document.createElement('div'); row.className = 'fp-row fp-spell';
    row.innerHTML = (suggestions.length ? suggestions.map((w) => `<button data-sp="${esc(w)}">${esc(w)}</button>`).join('') : '<span class="fp-none">нет вариантов</span>') +
      `<button data-spadd="${esc(word)}" title="Больше не подчёркивать это слово">+ В СЛОВАРЬ</button>`;
    pop.prepend(row);
  });
  pop.addEventListener('mousedown', async (e) => {
    e.preventDefault();
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.sp) { closePop(); ed.focus(); await nb.spellReplace(b.dataset.sp); changed(); return; }
    if (b.dataset.spadd) { closePop(); await nb.spellAdd(b.dataset.spadd); return; }
    if (b.dataset.c) { runCmd(b.dataset.c); syncState(pop); return; }
    const x = b.dataset.x; closePop(); ed.focus();
    if (x === 'copy' || x === 'cut') { document.execCommand(x); if (x === 'cut') changed(); }
    else if (x === 'all') { const r = document.createRange(); r.selectNodeContents(ed); sel().removeAllRanges(); sel().addRange(r); }
    else if (x === 'paste') {
      const { html, text } = await nb.clipRead().catch(() => ({}));
      if (closest('pre')) exec('insertText', text || '');
      else if (html) exec('insertHTML', sanitize(html.replace(/<!--StartFragment-->|<!--EndFragment-->/g, '')));
      else if (text) exec('insertText', text);
    }
  });
  document.addEventListener('mousedown', (e) => { if (!pop.hidden && !pop.contains(e.target)) closePop(); }, true);
  document.addEventListener('keydown', (e) => { if (!pop.hidden && e.key === 'Escape') { e.preventDefault(); closePop(); } }, true);
  scroll.addEventListener('scroll', closePop);
  window.addEventListener('blur', closePop);

  // ----- slash menu -----
  const SLASH = [
    ['p', 'Текст', 'обычный абзац', 'text paragraph текст'], ['h1', 'Заголовок 1', '#', 'h1 heading заголовок'], ['h2', 'Заголовок 2', '##', 'h2 heading заголовок'],
    ['h3', 'Заголовок 3', '###', 'h3 heading заголовок'], ['ul', 'Список · точки', '*', 'list bullet список точки'], ['dash', 'Список — дефисы', '-', 'list dash список дефис тире'],
    ['ol', 'Нумерованный', '1.', 'numbered ordered нумерованный список'],
    ['todo', 'Чек-лист', '[]', 'todo check чек задачи'], ['quote', 'Цитата', '>', 'quote цитата'], ['code', 'Код', '```', 'code код'],
    ['table', 'Таблица', '3×3', 'table таблица'], ['hr', 'Разделитель', '---', 'divider hr линия разделитель'], ['callout', 'Выноска', '(!)', 'callout note выноска заметка'],
    ['toggle', 'Свернуть', '▸', 'toggle details свернуть спойлер'], ['image', 'Изображение', '▨', 'image picture изображение картинка фото'],
    ['link', 'Ссылка', '↗', 'link url ссылка'], ['html', 'HTML / playable', '</>', 'html playable креатив страница веб web'], ['note', 'Ссылка на заметку', '[[', 'note link заметка ссылка wiki'], ['date', 'Дата', 'сегодня', 'date today дата сегодня'],
  ];
  let slashItems = [], slashIdx = 0, slashLen = 0, slashMode = 'block';
  const closeSlash = () => { slash.hidden = true; };
  function updateSlash() {
    const t = textBefore();
    const w = t === null || closest('pre') ? null : /\[\[([^\[\]\n]{0,40})$/.exec(t);
    const m = w || t === null ? null : /(?:^|\s)\/([^\s/]{0,14})$/.exec(t);
    if ((!m && !w) || closest('pre')) return closeSlash();
    if (w) {
      // [[ + a few letters: pick one of your notes, it becomes a link
      const q = w[1].trim().toLowerCase();
      slashItems = onNotes().filter((n) => !q || (n.title || '').toLowerCase().includes(q)).slice(0, 12).map((n) => ['@note', n.title || I18N.L('Без названия', 'Untitled'), n.folder || '', n.id]);
      slashMode = 'note';
      if (!slashItems.length) slashItems = [['@none', I18N.L('Нет таких заметок', 'No such notes'), '', '']];
      slashLen = w[1].length + 2;
    } else {
      const q = m[1].toLowerCase();
      slashItems = SLASH.filter((s) => !q || s[1].toLowerCase().includes(q) || s[3].includes(q));
      slashMode = 'block';
      if (!slashItems.length) return closeSlash();
      slashLen = m[1].length + 1;
    }
    slashIdx = 0;
    renderSlash();
    const s = sel(); let r = s.getRangeAt(0).getBoundingClientRect();
    if (!r.width && !r.height && !r.top) r = (curBlock() || ed).getBoundingClientRect();
    slash.hidden = false;
    const mh = slash.offsetHeight, mw = slash.offsetWidth;
    slash.style.left = clamp(r.left, 8, innerWidth - mw - 8) + 'px';
    slash.style.top = (r.bottom + mh + 12 > innerHeight ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
  }
  function renderSlash() {
    slash.innerHTML = `<div class="menu-cap">${slashMode === 'note' ? 'ССЫЛКА НА ЗАМЕТКУ' : 'БЛОКИ'}</div>` + slashItems.map((s, i) => `<button data-i="${i}" class="${i === slashIdx ? 'on' : ''}"${s[0][0] === '@' ? ' data-noi18n' : ''}><span>${s[0][0] === '@' ? '◇ ' + esc(s[1]) : s[1]}</span><kbd>${esc(s[2])}</kbd></button>`).join('');
    const on = $('.on', slash); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function runSlash(i) {
    const item = slashItems[i]; closeSlash(); if (!item) return;
    const s = sel();
    if (s.rangeCount && s.anchorNode.nodeType === 3 && s.anchorOffset >= slashLen) {
      const r = document.createRange(); r.setStart(s.anchorNode, s.anchorOffset - slashLen); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents();
      const b = curBlock(); if (b && !b.childNodes.length) b.append(document.createElement('br'));
    }
    if (item[0] === '@none') return;
    if (item[0] === '@note') {
      // a space typed right before [[ must survive as a visible gap before the link
      const s2 = sel(), tn = s2.anchorNode, off = s2.anchorOffset;
      if (tn && tn.nodeType === 3 && off && tn.nodeValue[off - 1] === ' ') { tn.nodeValue = tn.nodeValue.slice(0, off - 1) + ' ' + tn.nodeValue.slice(off); const r = document.createRange(); r.setStart(tn, off); r.collapse(true); s2.removeAllRanges(); s2.addRange(r); }
      exec('insertHTML', `<a href="nb-note:${esc(item[3])}">${esc(item[1])}</a>&nbsp;`); changed(); return;
    }
    C[item[0]]();
  }
  slash.addEventListener('mousedown', (e) => { const b = e.target.closest('button'); e.preventDefault(); if (b) runSlash(+b.dataset.i); });

  // ----- keyboard -----
  const MD = { '#': 'h1', '##': 'h2', '###': 'h3', '>': 'quote', '-': 'dash', '*': 'ul', '+': 'ul', '1.': 'ol', '1)': 'ol', '[]': 'todo', '[ ]': 'todo' };
  const cutPrefix = () => {
    const s = sel(), b = curBlock();
    const r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents();
    if (!b.textContent && !b.querySelector('br,img')) b.append(document.createElement('br'));
    caretTo(b);
  };
  ed.addEventListener('keydown', (e) => {
    if (!slash.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); slashIdx = (slashIdx + (e.key === 'ArrowDown' ? 1 : -1) + slashItems.length) % slashItems.length; renderSlash(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); runSlash(slashIdx); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeSlash(); return; }
    }
    const b = curBlock();
    if (e.key === ' ' && b && b.tagName === 'P' && b.parentElement === ed && sel().isCollapsed) {
      const cmd = MD[textBefore()];
      if (cmd) { e.preventDefault(); cutPrefix(); C[cmd](); return; }
    }
    if (e.key === 'Enter' && fxCell && closest('td,th') === fxCell) { // Enter in a formula cell: commit, move down
      e.preventDefault();
      const cell = fxCell, table = cell.closest('table'), [c, r] = cellPos(cell);
      commitFx(cell); changed();
      const below = table.rows[r + 1] && table.rows[r + 1].cells[c];
      caretTo(below || cell, true);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && b) {
      const pre = closest('pre');
      if (pre) {
        e.preventDefault();
        if (e.ctrlKey) { const p = make('<p><br></p>'); pre.after(p); caretTo(p); changed(); } else exec('insertText', '\n');
        return;
      }
      if (b.tagName === 'P' && b.parentElement === ed) {
        const t = b.textContent.trim();
        if (t === '```') { e.preventDefault(); b.innerHTML = '<br>'; caretTo(b); C.code(); return; }
        if (t === '---' || t === '***') { e.preventDefault(); b.innerHTML = '<br>'; caretTo(b); C.hr(); return; }
      }
      if (b.tagName === 'SUMMARY') { e.preventDefault(); const d = b.parentElement; d.open = true; let p = b.nextElementSibling; if (!p) { p = make('<p><br></p>'); d.append(p); } caretTo(p); return; }
      if (b.tagName === 'LI' && b.parentElement.classList.contains('todo')) setTimeout(() => { const li = closest('li'); if (li && li !== b && li.parentElement.classList.contains('todo')) { li.dataset.checked = 'false'; changed(); } });
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const cell = closest('td,th');
      if (cell) {
        const cells = $$('td,th', cell.closest('table'));
        let next = cells[cells.indexOf(cell) + (e.shiftKey ? -1 : 1)];
        if (!next && !e.shiftKey) { tableOp('row+'); next = $$('td,th', cell.closest('table'))[cells.length]; }
        if (next) caretTo(next, true);
      } else if (closest('pre')) exec('insertText', '  ');
      else if (closest('li')) exec(e.shiftKey ? 'outdent' : 'indent');
      return;
    }
    if (e.key === 'Backspace' && b && sel().isCollapsed && textBefore() === '') {
      const box = closest('div.callout,blockquote');
      if (box && box.parentElement === ed && !box.textContent.trim()) { e.preventDefault(); const p = make('<p><br></p>'); box.replaceWith(p); caretTo(p); changed(); }
    }
  });
  ed.addEventListener('input', () => { fxInput(); changed(); updateSlash(); });
  ed.addEventListener('blur', () => setTimeout(closeSlash, 120));

  // ----- clicks: checkboxes, links, image size -----
  ed.addEventListener('mousedown', (e) => {
    const li = e.target.nodeType === 1 && e.target.closest('li');
    if (li && li.parentElement.classList.contains('todo') && e.target === li && e.clientX - li.getBoundingClientRect().left < 26) {
      e.preventDefault();
      li.dataset.checked = li.dataset.checked === 'true' ? 'false' : 'true';
      changed();
    }
  });
  ed.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a');
    const href = a ? a.getAttribute('href') || '' : '';
    if (a && href.startsWith('nb-note:')) { e.preventDefault(); onOpenNote(href.slice(8)); }
    else if (a && href.startsWith('nb-html:')) { e.preventDefault(); onOpenHtml(href.slice(8), a.textContent); }
    else if (a && (e.ctrlKey || e.metaKey)) { e.preventDefault(); nb.openExternal(href); }
    else if (a) e.preventDefault();
  });
  // ----- image bar: click a picture -> align (with or without text wrap) and size -----
  const imgBar = document.createElement('div'); imgBar.id = 'img-bar'; imgBar.hidden = true; document.body.append(imgBar);
  let imgCur = null;
  const IMG_A = [['wl', '◧', 'Слева, текст обтекает'], ['left', '⫷', 'По левому краю'], ['center', '≡', 'По центру'], ['right', '⫸', 'По правому краю'], ['wr', '◨', 'Справа, текст обтекает']];
  function showImgBar(img) {
    imgCur = img;
    const a = img.dataset.a || 'left', w = img.dataset.w || '100';
    imgBar.innerHTML = IMG_A.map(([v, s, t]) => `<button data-ia="${v}" class="${a === v ? 'on' : ''}" title="${I18N.t(t)}">${s}</button>`).join('') + '<i></i>' +
      ['25', '50', '75', '100'].map((v) => `<button data-iw="${v}" class="${w === v ? 'on' : ''}">${v}%</button>`).join('') +
      (['25', '50', '75', '100'].includes(w) ? '' : `<span class="ib-pct">${w}%</span>`);
    imgBar.hidden = false;
    const r = img.getBoundingClientRect();
    imgBar.style.left = clamp(r.left + r.width / 2 - imgBar.offsetWidth / 2, 8, innerWidth - imgBar.offsetWidth - 8) + 'px';
    imgBar.style.top = Math.max(8, r.top - imgBar.offsetHeight - 8) + 'px';
    ed.querySelectorAll('img.img-sel').forEach((x) => x.classList.remove('img-sel')); img.classList.add('img-sel');
    placeGrip();
  }
  const hideImgBar = () => { if (imgBar.hidden) return; imgBar.hidden = true; grip.hidden = true; if (imgCur) imgCur.classList.remove('img-sel'); imgCur = null; };
  // corner grip: drag to resize the picture, 10–100 % of the text column in 5 % steps
  const grip = document.createElement('div'); grip.id = 'img-grip'; grip.hidden = true; grip.title = I18N.t('Потяните, чтобы изменить размер'); document.body.append(grip);
  function placeGrip() {
    if (!imgCur) { grip.hidden = true; return; }
    const r = imgCur.getBoundingClientRect();
    grip.hidden = false; grip.style.left = r.right - 7 + 'px'; grip.style.top = r.bottom - 7 + 'px';
  }
  grip.addEventListener('pointerdown', (e) => {
    if (!imgCur) return;
    e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
    const img = imgCur, cs = getComputedStyle(ed), col = ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const r0 = img.getBoundingClientRect(), a = img.dataset.a || 'left';
    grip.classList.add('drag');
    const move = (ev) => {
      const w = a === 'right' || a === 'wr' ? r0.right - ev.clientX : a === 'center' ? 2 * (ev.clientX - (r0.left + r0.width / 2)) : ev.clientX - r0.left;
      const pct = clamp(Math.round((w / col) * 20) * 5, 10, 100);
      if (pct === 100) delete img.dataset.w; else img.dataset.w = String(pct);
      grip.dataset.pct = pct + '%';
      const r = img.getBoundingClientRect(); grip.style.left = r.right - 7 + 'px'; grip.style.top = r.bottom - 7 + 'px';
    };
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.classList.remove('drag'); img.classList.remove('img-sel'); changed(); img.classList.add('img-sel'); showImgBar(img); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up);
  });
  imgBar.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const b = e.target.closest('button'); if (!b || !imgCur) return;
    if (b.dataset.ia) { if (b.dataset.ia === 'left') delete imgCur.dataset.a; else imgCur.dataset.a = b.dataset.ia; }
    if (b.dataset.iw) { if (b.dataset.iw === '100') delete imgCur.dataset.w; else imgCur.dataset.w = b.dataset.iw; }
    imgCur.classList.remove('img-sel'); changed(); imgCur.classList.add('img-sel');
    showImgBar(imgCur);
  });
  ed.addEventListener('mousedown', (e) => { if (e.target.tagName === 'IMG') setTimeout(() => showImgBar(e.target)); else hideImgBar(); });
  ed.addEventListener('input', hideImgBar);
  ed.addEventListener('keydown', hideImgBar);
  document.addEventListener('scroll', hideImgBar, true);
  document.addEventListener('mousedown', (e) => { if (!imgBar.contains(e.target) && e.target !== grip && e.target.tagName !== 'IMG') hideImgBar(); }, true);
  addEventListener('resize', () => { if (imgCur) showImgBar(imgCur); });
  window.addEventListener('blur', hideImgBar);
  ed.addEventListener('dblclick', (e) => {
    if (e.target.tagName !== 'IMG') return;
    const order = ['100', '75', '50', '25'];
    const cur = e.target.dataset.w || '100';
    e.target.dataset.w = order[(order.indexOf(cur) + 1) % order.length];
    changed();
  });

  // ----- paste -----
  ed.addEventListener('paste', (e) => {
    const cd = e.clipboardData; if (!cd) return;
    const imgs = [...cd.files].filter((f) => f.type.startsWith('image/'));
    e.preventDefault();
    if (imgs.length) { insertImages(imgs); return; }
    const html = cd.getData('text/html'), text = cd.getData('text/plain');
    if (closest('pre')) { exec('insertText', text); return; }
    // "[[Title]]" from "copy link to note" pastes back as a real link
    const wl = /^\[\[([^\[\]\n]+)\]\]$/.exec((text || '').trim());
    const target = wl && onNotes().find((n) => (n.title || '').trim() === wl[1].trim());
    if (target) { exec('insertHTML', `<a href="nb-note:${esc(target.id)}">${esc(target.title)}</a>&nbsp;`); changed(); return; }
    if (html) exec('insertHTML', sanitize(html.replace(/<!--StartFragment-->|<!--EndFragment-->/g, '')));
    else if (text) exec('insertText', text);
  });
  ed.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files.length) e.preventDefault(); });

  // ----- tables -----
  function tableOp(op) {
    const cell = closest('td,th'); if (!cell) return;
    const table = cell.closest('table'), tr = cell.parentElement, idx = [...tr.children].indexOf(cell);
    const rows = $$('tr', table);
    const blank = () => { const td = document.createElement('td'); td.innerHTML = '<br>'; return td; };
    if (op === 'row+') { const n = document.createElement('tr'); for (let i = 0; i < tr.children.length; i++) n.append(blank()); tr.after(n); }
    else if (op === 'col+') rows.forEach((r) => (r.children[idx] ? r.children[idx].after(blank()) : r.append(blank())));
    else if (op === 'row-') { if (rows.length > 1) { const to = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); caretTo(to.children[Math.min(idx, to.children.length - 1)]); } else op = 'del'; }
    else if (op === 'col-') { if (tr.children.length > 1) { rows.forEach((r) => r.children[idx] && r.children[idx].remove()); caretTo(tr.children[Math.min(idx, tr.children.length - 1)]); } else op = 'del'; }
    if (op === 'del') { const p = make('<p><br></p>'); table.replaceWith(p); caretTo(p); }
    changed(); placeTblTools();
  }
  // ----- spreadsheet formulas: a cell starting with "=" keeps its formula in data-f and shows the result -----
  let fxCell = null;
  const cellPos = (td) => [td.cellIndex, td.parentElement.rowIndex];
  function recalc(table, skip) {
    if (!table || typeof Formula === 'undefined') return;
    const rows = [...table.rows];
    const vals = Formula.computeGrid(rows.map((tr) => [...tr.cells].map((td) => ({ f: td.dataset.f, text: td.textContent }))));
    rows.forEach((tr, r) => [...tr.cells].forEach((td, c) => {
      td.classList.toggle('fx', !!td.dataset.f);
      if (!td.dataset.f) { td.classList.remove('fx-err'); return; }
      td.classList.toggle('fx-err', Formula.isErr(vals[r][c]));
      if (td === skip) return;
      const t = Formula.show(vals[r][c]);
      if (td.textContent !== t) { if (t) td.textContent = t; else td.innerHTML = '<br>'; }
    }));
  }
  function commitFx(td) {
    fxCell = null;
    if (!td.isConnected) return;
    const t = td.textContent.trim();
    td.classList.remove('fx-edit');
    if (/^=.+/.test(t)) td.dataset.f = t; else delete td.dataset.f;
    recalc(td.closest('table'));
  }
  function fxInput() {
    const cell = closest('td,th'); if (!cell) return;
    const t = cell.textContent.trim();
    if (t.startsWith('=')) { cell.dataset.f = t; cell.classList.add('fx-edit'); fxCell = cell; }
    else if (cell === fxCell) { delete cell.dataset.f; cell.classList.remove('fx-edit'); fxCell = null; }
    recalc(cell.closest('table'), fxCell === cell ? cell : null);
  }
  function fxFocus() {
    const cell = document.activeElement === ed ? closest('td,th') : null;
    if (fxCell && cell !== fxCell) { commitFx(fxCell); onChange(); }
    if (cell && cell !== fxCell && cell.dataset.f) {
      fxCell = cell; cell.classList.add('fx-edit');
      if (cell.textContent !== cell.dataset.f) { cell.textContent = cell.dataset.f; caretTo(cell, true); }
    }
  }
  function placeTblTools() {
    const t = document.activeElement === ed ? closest('table') : null;
    $$('table.focus', ed).forEach((x) => x !== t && x.classList.remove('focus'));
    if (!t) { tblTools.hidden = true; return; }
    t.classList.add('focus');
    const cell = closest('td,th');
    if (cell) {
      const [c, r] = cellPos(cell);
      $('#fx-ref').innerHTML = `<b>${Formula.ref(c, r)}</b><span>${cell.dataset.f ? esc(cell.dataset.f) : '= ФОРМУЛА: СУММ(A1:A3), A1*2, ЕСЛИ(…)'}</span>`;
    }
    tblTools.hidden = false;
    const tr = t.getBoundingClientRect(), sr = scroll.getBoundingClientRect();
    tblTools.style.top = (tr.bottom - sr.top + scroll.scrollTop + 6) + 'px';
    tblTools.style.left = Math.max(8, tr.left - sr.left) + 'px';
  }
  tblTools.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('button'); if (b) tableOp(b.dataset.a); });
  document.addEventListener('selectionchange', () => { fxFocus(); placeTblTools(); syncState(toolbar); });
  function syncState(box) {
    const a = anchorEl();
    $$('button[data-c]', box).forEach((b) => {
      const c = b.dataset.c; let on = false;
      if (a) {
        if (['bold', 'italic', 'underline'].includes(c)) on = document.queryCommandState(c);
        else if (c === 'strike') on = document.queryCommandState('strikeThrough');
        else if (/^h[1-3]$/.test(c)) on = !!closest(c);
        else if (c === 'todo') on = !!closest('ul.todo');
        else if (c === 'ul') { const u = closest('ul'); on = !!u && !u.classList.contains('todo') && !u.classList.contains('dash'); }
        else if (c === 'dash') { const u = closest('ul'); on = !!u && u.classList.contains('dash'); }
        else if (c === 'ol') on = !!closest('ol');
        else if (c === 'quote') on = !!closest('blockquote');
        else if (c === 'code') on = !!closest('pre');
        else if (c === 'mark') on = !!closest('mark');
        else if (c === 'link') on = !!closest('a');
      }
      b.classList.toggle('on', on);
    });
  }

  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}

  return {
    load(html) { fxCell = null; ed.innerHTML = sanitize(html); $$('table', ed).forEach((t) => { if (t.querySelector('[data-f]')) recalc(t); }); fixEmpty(); scroll.scrollTop = 0; closeSlash(); tblTools.hidden = true; },
    html: () => ed.innerHTML,
    text: () => ed.innerText,
    focus: () => { ed.focus(); caretTo(ed.firstElementChild || ed, true); },
    insertImages,
    /** Inserts an HTML card (a link to an attached .html) at the caret, or at the end. */
    insertHtmlCard(ref, name) {
      ed.focus();
      if (saved) { sel().removeAllRanges(); sel().addRange(saved); saved = null; }
      if (!inEd(sel().anchorNode)) caretTo(ed, true);
      exec('insertHTML', `<p><a href="nb-html:${esc(ref)}">${esc(name)}</a></p><p><br></p>`);
      changed();
    },
    set onChange(f) { onChange = f; }, set onImage(f) { onImage = f; }, set onAsk(f) { onAsk = f; }, set onSchema(f) { onSchema = f; }, set onNotes(f) { onNotes = f; }, set onHtml(f) { onHtml = f; }, set onOpenHtml(f) { onOpenHtml = f; }, set onMediaMenu(f) { onMediaMenu = f; }, set onOpenNote(f) { onOpenNote = f; },
  };
})();
