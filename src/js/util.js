// Shared helpers: DOM, dot-matrix text, HTML sanitizer, Markdown <-> HTML.
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { esc, safeHref, safeSrc, mdInline, mdToHtml } = NBShared;
const uid = () => crypto.randomUUID();
const debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.cancel = () => clearTimeout(t); return d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad2 = (n) => String(n).padStart(2, '0');
const fmtDate = (t) => { const d = new Date(t); return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`; };
const fmtTime = (t) => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtSmart = (t) => (new Date(t).toDateString() === new Date().toDateString() ? fmtTime(t) : fmtDate(t));

// ---------- dot-matrix display font (5x7) ----------
const DOT_FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100', '.': '00000 00000 00000 00000 00000 01100 01100', '-': '00000 00000 00000 11111 00000 00000 00000',
  ':': '00000 01100 01100 00000 01100 01100 00000', '/': '00001 00010 00010 00100 01000 01000 10000', '+': '00000 00100 00100 11111 00100 00100 00000',
  '%': '11001 11010 00010 00100 01000 01011 10011', '[': '01110 01000 01000 01000 01000 01000 01110', ']': '01110 00010 00010 00010 00010 00010 01110', ' ': '00000 00000 00000 00000 00000 00000 00000',
};
/** Renders text as an inline SVG of dots; height in px, colour = currentColor. */
function dotText(text, h = 14) {
  const chars = String(text).toUpperCase().split('').filter((c) => DOT_FONT[c]);
  const cols = chars.length * 6 - 1;
  let dots = '';
  chars.forEach((c, ci) => DOT_FONT[c].split(' ').forEach((row, y) => {
    for (let x = 0; x < 5; x++) if (row[x] === '1') dots += `<circle cx="${ci * 6 + x + 0.5}" cy="${y + 0.5}" r="0.4"/>`;
  }));
  const w = (h / 7) * Math.max(cols, 1);
  return `<svg class="dot-svg" viewBox="0 0 ${Math.max(cols, 1)} 7" width="${w.toFixed(1)}" height="${h}" fill="currentColor">${dots}</svg>`;
}

// ---------- HTML sanitizer (everything shown in the editor passes through here) ----------
const SAN_OK = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'HR', 'A', 'IMG', 'DIV', 'DETAILS', 'SUMMARY', 'MARK', 'SUB', 'SUP']);
const SAN_DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'HEAD', 'TITLE', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON',
  'TEXTAREA', 'SELECT', 'NOSCRIPT', 'VIDEO', 'AUDIO', 'CANVAS', 'TEMPLATE', 'FRAME', 'FRAMESET', 'BASE', 'COLGROUP', 'COL']);
const BLOCKS = 'P,H1,H2,H3,UL,OL,BLOCKQUOTE,PRE,TABLE,HR,DIV,DETAILS';

// Parses HTML into a fully inert tree (template contents: no image loads, no handlers, no scripts).
function inert(html) {
  const t = document.createElement('template');
  // inline handlers never survive sanitizing anyway; dropping them before parsing keeps even inert trees free of them
  t.innerHTML = String(html || '').replace(/(<[^>]*?)\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1').replace(/(<[^>]*?)\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1');
  const box = t.content.ownerDocument.createElement('div');
  box.append(t.content);
  return box;
}
function sanitize(html) {
  const body = inert(html), doc = body.ownerDocument;
  const walk = (node) => {
    for (const el of [...node.childNodes]) {
      if (el.nodeType === 8) { el.remove(); continue; }
      if (el.nodeType !== 1) continue;
      let tag = el.tagName;
      if (SAN_DROP.has(tag)) { el.remove(); continue; }
      walk(el);
      if (/^H[4-6]$/.test(tag)) tag = 'H3';
      if (tag === 'DIV' && !el.classList.contains('callout')) tag = el.querySelector(BLOCKS) ? '' : 'P';
      if (tag === 'IMG' && !safeSrc(el.getAttribute('src'))) { el.remove(); continue; }
      if (!tag || !SAN_OK.has(tag)) { el.replaceWith(...el.childNodes); continue; }
      let out = el;
      if (tag !== el.tagName) { out = doc.createElement(tag); out.append(...el.childNodes); for (const a of [...el.attributes]) out.setAttribute(a.name, a.value); el.replaceWith(out); }
      for (const a of [...out.attributes]) {
        const n = a.name, v = a.value;
        const keep = (n === 'href' && tag === 'A' && safeHref(v)) || (n === 'src' && tag === 'IMG') || (n === 'data-w' && tag === 'IMG' && /^([1-9][05]|100)$/.test(v)) || (n === 'data-a' && tag === 'IMG' && /^(left|center|right|wl|wr)$/.test(v)) ||
          (n === 'class' && ((tag === 'UL' && (v === 'todo' || v === 'dash')) || (tag === 'DIV' && v === 'callout'))) ||
          (n === 'data-checked' && tag === 'LI' && /^(true|false)$/.test(v)) || ((n === 'colspan' || n === 'rowspan') && /^\d{1,2}$/.test(v)) || (n === 'open' && tag === 'DETAILS') ||
          (n === 'data-f' && (tag === 'TD' || tag === 'TH') && /^=/.test(v) && v.length < 1000) ||
          (n === 'data-c' && tag === 'MARK' && /^(green|blue|pink|orange|acid)$/.test(v));
        if (!keep) out.removeAttribute(n);
      }
    }
  };
  walk(body);
  return body.innerHTML;
}

// Markdown -> HTML lives in shared.js (NBShared.mdToHtml)

const textToHtml = (t) => String(t).replace(/\r\n?/g, '\n').split('\n').map((l) => `<p>${esc(l) || '<br>'}</p>`).join('');
const tableHtml = (rows) => {
  const n = Math.max(1, ...rows.map((r) => r.length));
  return '<table><tbody>' + rows.map((r) => '<tr>' + Array.from({ length: n }, (_, k) => `<td>${esc(r[k] ?? '') || '<br>'}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
};

// ---------- HTML -> Markdown ----------
function htmlToMd(html) {
  const root = inert(html);
  const inl = (node) => {
    let s = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { s += n.nodeValue.replace(/ /g, ' '); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.tagName, c = () => inl(n);
      const wrap = (m) => { const x = c(); return x.trim() ? x.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`) : x; };
      if (t === 'BR') s += '\n';
      else if (t === 'B' || t === 'STRONG') s += wrap('**');
      else if (t === 'I' || t === 'EM') s += wrap('*');
      else if (t === 'S' || t === 'STRIKE' || t === 'DEL') s += wrap('~~');
      else if (t === 'MARK') s += wrap('==');
      else if (t === 'CODE') s += '`' + n.textContent + '`';
      else if (t === 'A') s += `[${c()}](${n.getAttribute('href') || ''})`;
      else if (t === 'IMG') s += `![image](${n.getAttribute('src') || ''})`;
      else if (t === 'UL' || t === 'OL') s += '\n' + list(n, 1);
      else s += c();
    }
    return s;
  };
  const list = (el, depth) => {
    let s = '', k = 1;
    for (const li of el.children) {
      if (li.tagName !== 'LI') continue;
      const mark = el.tagName === 'OL' ? `${k++}.` : el.classList.contains('todo') || el.classList.contains('dash') ? '-' : '*';
      const box = el.classList.contains('todo') ? (li.dataset.checked === 'true' ? '[x] ' : '[ ] ') : '';
      const clone = li.cloneNode(true);
      const subs = [...clone.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
      subs.forEach((x) => x.remove());
      s += `${'  '.repeat(depth)}${mark} ${box}${inl(clone).trim().replace(/\n/g, ' ')}\n`;
      for (const sub of [...li.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL')) s += list(sub, depth + 1);
    }
    return s;
  };
  const block = (el) => {
    const t = el.tagName;
    if (/^H[1-3]$/.test(t)) return `${'#'.repeat(+t[1] + 1)} ${inl(el).trim()}\n\n`; // +1: the note title is the H1
    if (t === 'UL' || t === 'OL') return list(el, 0) + '\n';
    if (t === 'BLOCKQUOTE') return inl(el).trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n';
    if (t === 'PRE') return '```\n' + el.textContent.replace(/\n$/, '') + '\n```\n\n';
    if (t === 'HR') return '---\n\n';
    if (t === 'TABLE') {
      const rows = [...el.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => inl(c).trim().replace(/\n+/g, ' ').replace(/\|/g, '\\|')));
      if (!rows.length) return '';
      const n = Math.max(...rows.map((r) => r.length));
      const line = (r) => '| ' + Array.from({ length: n }, (_, k) => r[k] || ' ').join(' | ') + ' |';
      return [line(rows[0]), '|' + ' --- |'.repeat(n), ...rows.slice(1).map(line)].join('\n') + '\n\n';
    }
    if (t === 'DIV' && el.classList.contains('callout')) return '> [!NOTE]\n' + blocks(el).trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n';
    if (t === 'DETAILS') { const sm = el.querySelector('summary'); const c = el.cloneNode(true); c.querySelector('summary')?.remove(); return `**▸ ${sm ? inl(sm).trim() : ''}**\n\n${blocks(c)}`; }
    if (t === 'DIV') return blocks(el);
    const x = inl(el).trim();
    return x ? x + '\n\n' : '';
  };
  const blocks = (node) => {
    let s = '', run = '';
    const flush = () => { if (run.trim()) s += run.trim() + '\n\n'; run = ''; };
    for (const n of node.childNodes) {
      if (n.nodeType === 1 && n.matches(BLOCKS)) { flush(); s += block(n); }
      else if (n.nodeType === 1) { const w = n.ownerDocument.createElement('span'); w.append(n.cloneNode(true)); run += inl(w); }
      else if (n.nodeType === 3) run += n.nodeValue;
    }
    flush();
    return s;
  };
  return blocks(root).replace(/\n{3,}/g, '\n\n').trim();
}

const htmlToText = (html) => inert((html || '').replace(/<(\/p|\/h\d|\/li|br|\/tr|\/td|\/th|\/div|\/pre|\/blockquote|ul|ol)(\s[^>]*)?>/gi, (m) => (/^<\/t[dh]/i.test(m) ? m + ' ' : m + '\n'))).textContent.replace(/\n{3,}/g, '\n\n').trim();

// Board section for Claude: compact one-line-per-item format (see docs/CLAUDE_READING_GUIDE.md)
function boardToMd(board) {
  const items = (board && board.items) || [];
  if (!items.length) return '';
  return '## Доска\n\n```nb-board\n' + NBShared.boardCompact(board, { imagePath: (src) => src }) + '\n```';
}
function boardToMdLegacy(board) {
  const items = (board && board.items) || [];
  if (!items.length) return '';
  const g = { sticky: [], text: [], shape: [], image: [], draw: 0, arrow: 0 };
  for (const it of items) {
    const t = (it.text || '').trim().replace(/\n+/g, ' / ');
    if (it.type === 'sticky' && t) g.sticky.push(t);
    else if (it.type === 'text' && t) g.text.push(t);
    else if ((it.type === 'rect' || it.type === 'ellipse') && t) g.shape.push(t);
    else if (it.type === 'image') g.image.push(it.src);
    else if (it.type === 'pen') g.draw++;
    else if (it.type === 'arrow') g.arrow++;
  }
  let s = `## Доска\n\nЭлементов: ${items.length}` + (g.draw ? `, рисунков от руки: ${g.draw}` : '') + (g.arrow ? `, стрелок: ${g.arrow}` : '') + '.\n\n';
  if (g.sticky.length) s += '### Стикеры\n\n' + g.sticky.map((t) => `- ${t}`).join('\n') + '\n\n';
  if (g.text.length) s += '### Текст\n\n' + g.text.map((t) => `- ${t}`).join('\n') + '\n\n';
  if (g.shape.length) s += '### Фигуры с подписями\n\n' + g.shape.map((t) => `- ${t}`).join('\n') + '\n\n';
  if (g.image.length) s += '### Изображения\n\n' + g.image.map((u) => `- ![image](${u})`).join('\n') + '\n\n';
  return s.trim();
}

const imageSize = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth || 300, h: im.naturalHeight || 200 }); im.onerror = () => res({ w: 300, h: 200 }); im.src = url; });
