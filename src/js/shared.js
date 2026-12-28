// Code shared by the app (window.NBShared) and the MCP server (require): markdown, outline -> board tree,
// and the compact board text format Claude uses to read/build boards with few tokens.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NBShared = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // nb-note:<id> = a link to one of your own notes; nb-html:<note id>/<file> = an HTML / playable attached to a note
const safeHref = (h) => /^(https?:|mailto:|nb-note:[a-f0-9-]{8,40}$|nb-html:[a-f0-9-]{8,40}\/[^\/\\?#"<>]+\.html?$)/i.test(h || '');
  const safeSrc = (s) => /^(nb:\/\/vault\/notes\/|data:image\/(png|jpe?g|gif|webp|bmp);)/i.test(s || '');
  const COLORS = ['yellow', 'pink', 'blue', 'green', 'paper', 'ink', 'accent'];
  const TYPES = ['sticky', 'text', 'rect', 'ellipse', 'arrow', 'pen', 'image', 'video'];
  const rid = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return require('crypto').randomUUID();
  };

  // ---------- Markdown -> HTML ----------
  function mdInline(src) {
    const codes = [];
    let s = esc(src).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^)]*&quot;)?\)/g, (m, alt, u) => (safeSrc(u) ? `<img src="${u}">` : alt ? `[${alt}]` : ''));
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^)]*&quot;)?\)/g, (m, t, u) => (safeHref(u.replace(/&amp;/g, '&')) ? `<a href="${u}">${t}</a>` : t));
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, p, u) => `${p}<a href="${u}">${u}</a>`);
    s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(?<![\w*])__(.+?)__(?![\w*])/g, '<b>$1</b>');
    s = s.replace(/(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])/g, '<i>$1</i>').replace(/(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])/g, '<i>$1</i>');
    s = s.replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/==(.+?)==/g, '<mark>$1</mark>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  }

  function mdToHtml(md) {
    const lines = String(md).replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
    const out = [];
    const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    const renderList = (items, i, indent) => {
      const first = items[i];
      const tag = first.ordered ? 'ol' : 'ul';
      let h = `<${tag}${first.todo ? ' class="todo"' : first.dash ? ' class="dash"' : ''}>`;
      while (i < items.length && items[i].indent >= indent) {
        const it = items[i];
        if (it.indent > indent) { const [sub, ni] = renderList(items, i, it.indent); h = h.replace(/<\/li>$/, sub + '</li>'); i = ni; continue; }
        h += `<li${it.todo ? ` data-checked="${it.checked}"` : ''}>${mdInline(it.text) || '<br>'}</li>`;
        i++;
      }
      return [h + `</${tag}>`, i];
    };
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      let m;
      if ((m = /^\s*(```|~~~)/.exec(line))) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].trim().startsWith(m[1])) buf.push(lines[i++]);
        i++; out.push(`<pre>${esc(buf.join('\n'))}</pre>`); continue;
      }
      if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line))) { const l = Math.min(m[1].length, 3); out.push(`<h${l}>${mdInline(m[2])}</h${l}>`); i++; continue; }
      if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        const callout = buf.length && /^\[!\w+\]$/.test(buf[0].trim());
        const body = buf.filter((b) => !/^\[!\w+\]$/.test(b.trim())).map(mdInline).join('<br>');
        out.push(callout ? `<div class="callout"><p>${body}</p></div>` : `<blockquote>${body}</blockquote>`); continue;
      }
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
        const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => mdInline(c.trim().replace(/\\\|/g, '|')) || '<br>');
        const rows = [cells(line)]; i += 2;
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
        const n = Math.max(...rows.map((r) => r.length));
        out.push('<table><tbody>' + rows.map((r) => '<tr>' + Array.from({ length: n }, (_, k) => `<td>${r[k] || '<br>'}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
        continue;
      }
      if (LIST.test(line)) {
        const items = [];
        while (i < lines.length && (m = LIST.exec(lines[i]))) {
          const todo = /^\[( |x|X)\]\s+(.*)$/.exec(m[3]);
          items.push({ indent: m[1].replace(/\t/g, '  ').length, ordered: /\d/.test(m[2]), dash: m[2] === '-', todo: !!todo, checked: todo ? todo[1] !== ' ' : false, text: todo ? todo[2] : m[3] });
          i++;
        }
        let k = 0;
        while (k < items.length) { const [h, nk] = renderList(items, k, items[k].indent); out.push(h); k = nk; }
        continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|>|```|~~~)/.test(lines[i]) && !LIST.test(lines[i])) buf.push(lines[i++].trim());
      if (buf.length) out.push(`<p>${buf.map(mdInline).join('<br>')}</p>`); else i++;
    }
    return out.join('');
  }

  // ---------- outline (headings + nested lists) -> tree ----------
  const plain = (s) => String(s).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|~~|==|`/g, '').replace(/(^|\s)[*_](\S[^*_]*\S|\S)[*_](?=\s|$)/g, '$1$2').trim();
  function mdOutline(md, title) {
    const rootNode = { text: title || 'Без названия', children: [], level: 0 };
    const heads = [rootNode];
    const lines = String(md).replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
    let listStack = [];
    let inCode = false;
    const cur = () => heads[heads.length - 1];
    for (const raw of lines) {
      if (/^\s*(```|~~~)/.test(raw)) { inCode = !inCode; continue; }
      if (inCode || !raw.trim() || /^\s*\|?\s*:?-{2,}/.test(raw) || /^\s*([-*_])\s*(\1\s*){2,}$/.test(raw)) continue;
      let m;
      if ((m = /^(#{1,6})\s+(.*)$/.exec(raw))) {
        const level = m[1].length;
        if (level === 1 && !rootNode.children.length && heads.length === 1 && !title) { rootNode.text = plain(m[2]); continue; }
        while (heads.length > 1 && heads[heads.length - 1].level >= level) heads.pop();
        const node = { text: plain(m[2]), children: [], level, kind: 'heading' };
        cur().children.push(node); heads.push(node); listStack = [];
        continue;
      }
      if ((m = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/.exec(raw))) {
        const indent = m[1].replace(/\t/g, '  ').length;
        let text = m[2];
        const todo = /^\[( |x|X)\]\s+(.*)$/.exec(text);
        if (todo) text = (todo[1] === ' ' ? '☐ ' : '☑ ') + todo[2];
        while (listStack.length && listStack[listStack.length - 1].indent >= indent) listStack.pop();
        const parent = listStack.length ? listStack[listStack.length - 1].node : cur();
        const node = { text: plain(text), children: [], kind: 'item' };
        parent.children.push(node); listStack.push({ indent, node });
        continue;
      }
      listStack = [];
      let t = raw.trim().replace(/^>\s?/, '');
      if (t.startsWith('|')) t = t.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).filter(Boolean).join(' · ');
      t = plain(t);
      if (t && !/^\[!\w+\]$/.test(t)) cur().children.push({ text: t.length > 140 ? t.slice(0, 137) + '…' : t, children: [], kind: 'para' });
    }
    return rootNode;
  }

  /** Lays out a tree left-to-right and returns board items (nodes + bound arrows). */
  function treeToItems(tree, ox = 0, oy = 0, makeId = rid) {
    const items = [];
    const COLW = 300, GAP = 26;
    const size = (n, d) => {
      const len = (n.text || '').length;
      if (d === 0) return { w: 260, h: 84, type: 'rect', color: 'ink' };
      if (d === 1) return { w: 230, h: Math.max(64, 30 + Math.ceil(len / 22) * 22), type: 'rect', color: 'paper' };
      return { w: 220, h: Math.max(56, 26 + Math.ceil(len / 24) * 21), type: 'sticky', color: d === 2 ? 'yellow' : d === 3 ? 'blue' : 'green' };
    };
    const measure = (n, d) => {
      n._s = size(n, d);
      if (!n.children.length) { n._h = n._s.h; return n._h; }
      const kids = n.children.reduce((a, c) => a + measure(c, d + 1), 0) + GAP * (n.children.length - 1);
      n._h = Math.max(n._s.h, kids);
      return n._h;
    };
    const place = (n, d, top, parentId) => {
      const id = makeId();
      const x = ox + d * COLW, y = top + n._h / 2 - n._s.h / 2;
      items.push({ id, type: n._s.type, x, y: y + oy, w: n._s.w, h: n._s.h, text: n.text, color: n._s.color, align: d < 2 ? 'center' : 'left', valign: 'middle' });
      if (parentId) items.push({ id: makeId(), type: 'arrow', from: parentId, to: id, pts: [[0, 0], [0, 0]], color: 'ink' });
      if (n.children.length) {
        const kidsH = n.children.reduce((a, c) => a + c._h, 0) + GAP * (n.children.length - 1);
        let t = top + (n._h - kidsH) / 2;
        for (const c of n.children) { place(c, d + 1, t, id); t += c._h + GAP; }
      }
    };
    measure(tree, 0);
    place(tree, 0, -tree._h / 2, null);
    return items;
  }

  // ---------- geometry for bound arrows ----------
  function edgePoint(b, tx, ty, ellipse) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return [cx, cy];
    if (ellipse) { const a = b.w / 2, c = b.h / 2; const k = 1 / Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (c * c)); return [cx + dx * k, cy + dy * k]; }
    const k = Math.min(Math.abs((b.w / 2) / (dx || 1e-9)), Math.abs((b.h / 2) / (dy || 1e-9)));
    return [cx + dx * k, cy + dy * k];
  }
  function linkPoints(a, ae, b, be) {
    const pad = 6;
    const ac = [a.x + a.w / 2, a.y + a.h / 2], bc = [b.x + b.w / 2, b.y + b.h / 2];
    const p1 = edgePoint(a, bc[0], bc[1], ae), p2 = edgePoint(b, ac[0], ac[1], be);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1, ux = (p2[0] - p1[0]) / L, uy = (p2[1] - p1[1]) / L;
    return [[p1[0] + ux * pad, p1[1] + uy * pad], [p2[0] - ux * pad, p2[1] - uy * pad]];
  }

  // ---------- compact board format ----------
  const short = (id) => String(id).replace(/-/g, '').slice(0, 6);
  const q = (t) => JSON.stringify(String(t || ''));
  const r0 = (v) => Math.round(v);
  function boardCompact(board, opts = {}) {
    const items = (board && board.items) || [];
    if (!items.length) return 'board: empty';
    const bbox = (it) => {
      if (it.pts) { const xs = it.pts.map((p) => p[0]), ys = it.pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
      return [it.x, it.y, it.x + it.w, it.y + (it.h || 30)];
    };
    const bs = items.map(bbox);
    const head = `board: ${items.length} items, bbox ${r0(Math.min(...bs.map((b) => b[0])))},${r0(Math.min(...bs.map((b) => b[1])))} .. ${r0(Math.max(...bs.map((b) => b[2])))},${r0(Math.max(...bs.map((b) => b[3])))}`;
    const lines = [head];
    const off = Math.max(0, opts.offset || 0), lim = opts.limit > 0 ? opts.limit : Infinity;
    for (const it of items.slice(off, off + lim)) {
      const id = '#' + short(it.id);
      if (it.type === 'arrow' && it.from && it.to) { lines.push(`${id} arrow #${short(it.from)}>#${short(it.to)}${it.color && it.color !== 'ink' ? ' ' + it.color : ''}${it.sw ? ` sw=${it.sw}` : ''}`); continue; }
      if (it.type === 'arrow') { const [a, b] = [it.pts[0], it.pts[it.pts.length - 1]]; lines.push(`${id} arrow @${r0(a[0])},${r0(a[1])}>@${r0(b[0])},${r0(b[1])}`); continue; }
      if (it.type === 'pen') { const b = bbox(it); lines.push(`${id} pen ${it.pts.length}pts @${r0(b[0])},${r0(b[1])} ${r0(b[2] - b[0])}x${r0(b[3] - b[1])}`); continue; }
      let s = `${id} ${it.type} @${r0(it.x)},${r0(it.y)} ${r0(it.w)}x${r0(it.h || 0)}`;
      if (it.color && !(it.type === 'sticky' && it.color === 'yellow') && !(it.type !== 'sticky' && (it.color === 'paper' || it.color === 'ink'))) s += ' ' + it.color;
      const shape = it.type === 'rect' || it.type === 'ellipse';
      if (it.align && it.align !== (shape ? 'center' : 'left')) s += ` align=${it.align}`;
      if (it.valign && it.valign !== (shape ? 'middle' : 'top')) s += ` valign=${it.valign}`;
      if (it.fs) s += ` fs=${r0(it.fs)}`;
      if (it.sw) s += ` sw=${it.sw}`;
      if (it.type === 'image' || it.type === 'video') s += ' ' + (opts.imagePath ? opts.imagePath(it.src) : it.src.split('/').pop());
      else if (it.text) s += ' ' + q(it.text);
      lines.push(s);
    }
    if (off + lim < items.length) lines.push(`… ${items.length - off - lim} more: offset=${off + lim}`);
    return lines.join('\n');
  }

  /**
   * Applies compact ops to a board. One op per line:
   *   + sticky|rect|ellipse|text "Text" [@x,y] [WxH] [color] [align=left|center|right] [valign=top|middle|bottom] [fs=N] [as=key]
   *   + arrow #a>#b | key>key | @x,y>@x,y  [color]
   *   ~ #id [@x,y] [WxH] [color] ["new text"] [align=..] [valign=..] [fs=N]
   *   - #id
   * Unplaced shapes are put in a grid to the right of existing content. Returns {board, created, errors}.
   */
  function applyOps(board, text, makeId = rid) {
    const items = JSON.parse(JSON.stringify((board && board.items) || []));
    const errors = [], created = [];
    const alias = new Map();
    const find = (ref) => {
      if (!ref) return null;
      if (alias.has(ref)) return items.find((i) => i.id === alias.get(ref));
      const k = ref.replace(/^#/, '').replace(/-/g, '');
      if (k.length < 4) return null;
      const hits = items.filter((i) => i.id.replace(/-/g, '').startsWith(k));
      return hits.length === 1 ? hits[0] : null;
    };
    const right = () => {
      let mx = -Infinity, my = Infinity;
      for (const it of items) {
        if (it.pts) for (const p of it.pts) { mx = Math.max(mx, p[0]); my = Math.min(my, p[1]); }
        else { mx = Math.max(mx, it.x + it.w); my = Math.min(my, it.y); }
      }
      return isFinite(mx) ? [mx + 120, isFinite(my) ? my : 0] : [0, 0];
    };
    let grid = null, gi = 0;
    const nextSlot = (w, h) => {
      if (!grid) grid = right();
      const col = gi % 4, row = Math.floor(gi / 4); gi++;
      return [grid[0] + col * 260, grid[1] + row * 240 + (220 - h) / 2 * 0];
    };
    const parseProps = (rest) => {
      const p = {};
      const tm = /"((?:[^"\\]|\\.)*)"/.exec(rest);
      if (tm) { try { p.text = JSON.parse(`"${tm[1]}"`); } catch { p.text = tm[1]; } rest = rest.replace(tm[0], ' '); }
      for (const tok of rest.trim().split(/\s+/).filter(Boolean)) {
        let m;
        if ((m = /^@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(tok))) { p.x = +m[1]; p.y = +m[2]; }
        else if ((m = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(tok))) { p.w = +m[1]; p.h = +m[2]; }
        else if (COLORS.includes(tok)) p.color = tok;
        else if ((m = /^align=(left|center|right)$/.exec(tok))) p.align = m[1];
        else if ((m = /^valign=(top|middle|bottom)$/.exec(tok))) p.valign = m[1];
        else if ((m = /^fs=(\d+(?:\.\d+)?)$/.exec(tok))) p.fs = +m[1];
        else if ((m = /^sw=(\d+(?:\.\d+)?)$/.exec(tok))) p.sw = +m[1];
        else if ((m = /^as=([\w-]+)$/.exec(tok))) p.as = m[1];
        else p.unknown = (p.unknown || []).concat(tok);
      }
      return p;
    };
    const DEF = { sticky: [180, 180, 'yellow'], rect: [200, 110, 'paper'], ellipse: [180, 120, 'paper'], text: [260, 30, 'ink'] };
    String(text || '').split('\n').forEach((line, n) => {
      const L = line.trim();
      if (!L || L.startsWith('//')) return;
      const err = (m) => errors.push(`line ${n + 1}: ${m}`);
      let m;
      if ((m = /^\+\s*arrow\s+(\S+)\s*>\s*(\S+)(.*)$/.exec(L))) {
        const a = m[1], b = m[2], props = parseProps(m[3] || '');
        const pt = (s) => { const k = /^@(-?[\d.]+),(-?[\d.]+)$/.exec(s); return k ? [+k[1], +k[2]] : null; };
        const it = { id: makeId(), type: 'arrow', color: props.color || 'ink', pts: [[0, 0], [0, 0]] };
        const pa = pt(a), pb = pt(b);
        if (pa && pb) it.pts = [pa, pb];
        else { const fa = find(a), fb = find(b); if (!fa || !fb) return err(`unknown item ${!fa ? a : b}`); it.from = fa.id; it.to = fb.id; }
        if (props.sw) it.sw = props.sw;
        items.push(it); created.push(it); if (props.as) alias.set(props.as, it.id);
        return;
      }
      if ((m = /^\+\s*(image|video)\b(.*)$/.exec(L))) {
        const type = m[1], p = parseProps(m[2] || '');
        if (!p.text || !/^nb:\/\/vault\/notes\//.test(p.text)) return err(`${type} needs a file: + ${type} "C:/path/file"`);
        const w = p.w || 420, h = p.h || 300;
        let x = p.x, y = p.y;
        if (x === undefined) [x, y] = nextSlot(w, h);
        const it = { id: makeId(), type, src: p.text, x, y, w, h };
        items.push(it); created.push(it); if (p.as) alias.set(p.as, it.id);
        return;
      }
      if ((m = /^\+\s*(sticky|rect|ellipse|text)\b(.*)$/.exec(L))) {
        const type = m[1], p = parseProps(m[2] || '');
        const [dw, dh, dc] = DEF[type];
        const w = p.w || dw, h = p.h || dh;
        let x = p.x, y = p.y;
        if (x === undefined) [x, y] = nextSlot(w, h);
        const it = { id: makeId(), type, x, y, w, h, text: p.text || '', color: p.color || dc };
        if (p.align) it.align = p.align; else if (type === 'rect' || type === 'ellipse') it.align = 'center';
        if (p.valign) it.valign = p.valign; else if (type === 'rect' || type === 'ellipse') it.valign = 'middle';
        if (p.fs) it.fs = p.fs;
        if (p.sw) it.sw = p.sw;
        items.push(it); created.push(it); if (p.as) alias.set(p.as, it.id);
        return;
      }
      if ((m = /^~\s*(\S+)(.*)$/.exec(L))) {
        const it = find(m[1]); if (!it) return err(`unknown item ${m[1]}`);
        const p = parseProps(m[2] || '');
        if (p.x !== undefined) {
          if (it.pts) { const b0 = it.pts[0]; it.pts = it.pts.map((q2) => [q2[0] - b0[0] + p.x, q2[1] - b0[1] + p.y]); } else { it.x = p.x; it.y = p.y; }
        }
        if (p.w && !it.pts) { it.w = p.w; it.h = p.h; }
        if (p.text !== undefined && it.type !== 'image' && !it.pts) it.text = p.text;
        if (p.color) it.color = p.color;
        if (p.align) it.align = p.align;
        if (p.valign) it.valign = p.valign;
        if (p.fs) it.fs = p.fs;
        if (p.sw) it.sw = p.sw;
        return;
      }
      if ((m = /^-\s*(\S+)$/.exec(L))) {
        const it = find(m[1]); if (!it) return err(`unknown item ${m[1]}`);
        for (let k = items.length - 1; k >= 0; k--) {
          const x = items[k];
          if (x === it || (x.type === 'arrow' && (x.from === it.id || x.to === it.id))) items.splice(k, 1);
        }
        return;
      }
      err(`cannot parse "${L.slice(0, 60)}"`);
    });
    return { board: { ...(board || {}), items, view: board && board.view }, created, errors, short };
  }

  // ---------- healing: whatever is read from disk gets the right shape first, one bad value must never stop the app ----------
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = (v, max) => (typeof v === 'string' ? v : isNum(v) ? String(v) : '').slice(0, max || 1e9);
  function healBoard(b) {
    const src = isObj(b) && Array.isArray(b.items) ? b.items : [], items = [], ids = new Set();
    const pos = (v, d) => (isNum(v) && v > 0 ? v : d);
    for (const i of src) {
      if (!isObj(i) || !TYPES.includes(i.type)) continue;
      const it = { ...i };
      if (typeof it.id !== 'string' || !it.id || ids.has(it.id)) it.id = rid();
      ids.add(it.id);
      if (it.type === 'arrow' || it.type === 'pen') {
        const pts = Array.isArray(it.pts) ? it.pts.filter((p) => Array.isArray(p) && isNum(p[0]) && isNum(p[1])) : [];
        if (pts.length >= 2) it.pts = pts.length === it.pts.length ? it.pts : pts; else if (it.type === 'arrow' && it.from && it.to) it.pts = [[0, 0], [1, 1]]; else continue;
      } else {
        delete it.pts; delete it.from; delete it.to;
        if ((it.type === 'image' || it.type === 'video') && typeof it.src !== 'string') continue;
        if (!isNum(it.x)) it.x = 0; if (!isNum(it.y)) it.y = 0;
        it.w = pos(it.w, 180); it.h = pos(it.h, it.type === 'text' ? 30 : 180);
        if (it.text !== undefined && typeof it.text !== 'string') it.text = str(it.text);
      }
      for (const k of ['fs', 'sw']) if (it[k] !== undefined && !(isNum(it[k]) && it[k] > 0)) delete it[k];
      if (it.color !== undefined && !COLORS.includes(it.color)) delete it.color;
      if (it.crop !== undefined && !(Array.isArray(it.crop) && it.crop.length === 4 && it.crop.every(isNum) && it.crop[2] > 0 && it.crop[3] > 0)) delete it.crop;
      items.push(it);
    }
    for (const it of items) if ((it.from || it.to) && !(it.from !== it.to && ids.has(it.from) && ids.has(it.to))) { delete it.from; delete it.to; }
    const v = isObj(b) && b.view, out = { items };
    if (isObj(v) && isNum(v.x) && isNum(v.y) && isNum(v.z) && v.z > 0) out.view = { x: v.x, y: v.y, z: v.z };
    return out;
  }
  function healNote(n) {
    if (!isObj(n) || typeof n.id !== 'string') return null;
    const now = Date.now(), o = { ...n };
    o.title = str(n.title, 1000); o.folder = str(n.folder, 80); o.html = typeof n.html === 'string' ? n.html : str(n.html);
    if (!['text', 'board', 'split'].includes(o.mode)) o.mode = 'text';
    if (!isNum(o.updated)) o.updated = isNum(o.created) ? o.created : now; if (!isNum(o.created)) o.created = o.updated;
    if (o.deleted && !isNum(o.deleted)) o.deleted = now;
    if (o.md !== undefined && typeof o.md !== 'string') delete o.md;
    o.board = healBoard(n.board);
    return o;
  }
  /** Settings: every known key keeps its type, wrong ones fall back to the default. */
  function healSettings(s, defaults) {
    const o = { ...defaults, ...(isObj(s) ? s : {}) };
    for (const [k, d] of Object.entries(defaults)) {
      if (d === null) continue;
      if (Array.isArray(d)) o[k] = Array.isArray(o[k]) ? [...new Set(o[k].filter((x) => typeof x === 'string' && x.trim()))] : [...d];
      else if (isObj(d)) { o[k] = { ...d, ...(isObj(o[k]) ? o[k] : {}) }; for (const [q, v] of Object.entries(d)) if (typeof o[k][q] !== typeof v) o[k][q] = v; }
      else if (typeof o[k] !== typeof d || (isNum(d) && !isNum(o[k]))) o[k] = d;
    }
    for (const [k, b] of Object.entries(o.keys || {})) if (b !== null && !(isObj(b) && typeof b.code === 'string')) delete o.keys[k];
    for (const k of ['user', 'achievements', 'layout', 'shot', 'boardLines', 'htmlView']) if (o[k] !== undefined && !isObj(o[k])) delete o[k];
    for (const [k, a] of Object.entries(o.achievements || {})) if (!isObj(a) || !Array.isArray(a.rewards)) delete o.achievements[k];
    if (o.themePair !== undefined && !Array.isArray(o.themePair)) delete o.themePair;
    if (o.lang !== undefined && !['ru', 'en'].includes(o.lang)) delete o.lang;
    if (o.lastNote !== null && typeof o.lastNote !== 'string') o.lastNote = null;
    return o;
  }

  return { healBoard, healNote, healSettings, esc, safeHref, safeSrc, mdInline, mdToHtml, mdOutline, treeToItems, linkPoints, boardCompact, applyOps, short, COLORS, TYPES };
});
