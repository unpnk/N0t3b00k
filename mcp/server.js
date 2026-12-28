#!/usr/bin/env node
// [N0t3b00k] MCP server for Claude Code and Codex. stdio JSON-RPC (newline-delimited).
// Privacy: only notes with the AI button on (or in a shared folder, with the global switch on) are visible or writable.
// Private notes are reachable only through the running app, after the user types the password in the app itself.
// Token economy: short paths (one assets header per note), paged boards and text, terse tool descriptions.
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const net = require('net');
const NB = require('../src/js/shared.js');

const ROOT = path.join(__dirname, '..');
const VAULT = process.env.NOTEBOOK_VAULT ? path.resolve(process.env.NOTEBOOK_VAULT) : path.join(ROOT, 'vault');
const NOTES = path.join(VAULT, 'notes');
const SETTINGS = path.join(VAULT, 'settings.json');
const ID_RE = /^[a-f0-9-]{8,40}$/i;
const BOARD_MARK = '## Доска\n\n```nb-board';
const OUT_DIR = path.join(VAULT, 'claude', 'exports');
const slash = (p) => String(p).replace(/\\/g, '/');

// ---------- vault access ----------
const readJson = async (f, d) => { try { return JSON.parse(await fsp.readFile(f, 'utf8')); } catch { return d; } };
async function writeAtomic(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, data);
  await fsp.rename(tmp, file);
}
async function settings() { return { claude: true, folders: [], claudeFolders: [], ...(await readJson(SETTINGS, {})) }; }
const saveSettings = (s) => writeAtomic(SETTINGS, JSON.stringify(s, null, 2));
// a note is visible when its own AI button is on, or its whole folder was shared; private notes never
const visibleTo = (s) => (n) => n && !n.private && (n.claude || (n.folder && (s.claudeFolders || []).includes(n.folder)));

// ---------- heartbeat: the app shows the AI as connected while this file is fresh ----------
const BEAT = path.join(VAULT, 'claude', '.mcp-session.json');
let client = 'unknown';
const beat = () => { try { fs.mkdirSync(path.dirname(BEAT), { recursive: true }); fs.writeFileSync(BEAT, JSON.stringify({ pid: process.pid, at: Date.now(), client })); } catch {} };
beat();
setInterval(beat, 10000).unref();
const bye = () => { try { const b = JSON.parse(fs.readFileSync(BEAT, 'utf8')); if (b.pid === process.pid) fs.rmSync(BEAT, { force: true }); } catch {} };
process.on('exit', bye);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { bye(); process.exit(0); });
process.stdin.on('end', () => { bye(); process.exit(0); });

async function allNotes() {
  const out = [];
  for (const d of await fsp.readdir(NOTES, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory() || !ID_RE.test(d.name)) continue;
    const n = await readJson(path.join(NOTES, d.name, 'note.json'), null);
    if (n && n.id === d.name) out.push(n.private ? n : NB.healNote(n));
  }
  return out.sort((a, b) => b.updated - a.updated);
}
async function allowedNotes({ trash = false } = {}) {
  const s = await settings();
  if (!s.claude) throw new Error('Доступ ИИ выключен в [N0t3b00k] (C0NF1G → ИИ). Попросите пользователя включить его.');
  return (await allNotes()).filter((n) => visibleTo(s)(n) && (trash ? !!n.deleted : !n.deleted));
}
async function findNote(ref, opts) {
  const notes = await allowedNotes(opts);
  const r = String(ref || '').trim();
  const k = r.replace(/-/g, '').toLowerCase();
  let hit = notes.filter((n) => n.id.replace(/-/g, '').startsWith(k) && k.length >= 6);
  if (!hit.length) hit = notes.filter((n) => (n.title || '').toLowerCase() === r.toLowerCase());
  if (hit.length > 1) throw new Error(`Неоднозначно: ${hit.map((n) => `${n.id.slice(0, 8)} «${n.title}»`).join(', ')}`);
  if (!hit.length) throw new Error(`Заметка «${r}» не найдена среди открытых для ИИ${opts && opts.trash ? ' в корзине' : ''}. Список — nb_list.`);
  return hit[0];
}
// paths: a note's own assets print as assets/<file> under one header line; anything else stays absolute
const assetsDir = (id) => slash(path.join(NOTES, id, 'assets'));
const shortPath = (id) => (s) => String(s)
  .replace(new RegExp(`nb://vault/notes/${id}/assets/([^\\s)"']+)`, 'g'), (_, f) => 'assets/' + decodeURIComponent(f))
  .replace(new RegExp(`nb-html:${id}/([^\\s)"']+)`, 'gi'), (_, f) => 'assets/' + decodeURIComponent(f))
  .replace(/nb:\/\/vault\/([^\s)"']+)/g, (_, p) => slash(path.join(VAULT, decodeURIComponent(p))))
  .replace(/nb-html:([a-f0-9-]{8,40})\/([^\s)"']+)/gi, (_, nid, f) => slash(path.join(NOTES, nid, 'assets', decodeURIComponent(f))));
const textMd = (n) => { const md = n.md || ''; const i = md.indexOf(BOARD_MARK); return (i >= 0 ? md.slice(0, i) : md).trim(); };
const boardMd = (board) => ((board && board.items && board.items.length) ? `${BOARD_MARK}\n${NB.boardCompact(board, { imagePath: (s) => s })}\n\`\`\`` : '');
async function save(n, { textChanged } = {}) {
  n.updated = Date.now();
  n.md = [textChanged !== undefined ? textChanged : textMd(n), boardMd(n.board)].filter(Boolean).join('\n\n');
  await writeAtomic(path.join(NOTES, n.id, 'note.json'), JSON.stringify(n));
}
const brief = (n) => `${n.id.slice(0, 8)} · ${n.title || 'Без названия'} · ${n.folder || '—'} · ${n.mode || 'text'} · ${new Date(n.updated).toISOString().slice(0, 16).replace('T', ' ')}${n.pinned ? ' · pin' : ''}${n.board && n.board.items && n.board.items.length ? ` · доска ${n.board.items.length}` : ''}`;
const newNote = (props) => { const now = Date.now(); return { id: crypto.randomUUID(), title: 'Без названия', folder: '', pinned: false, deleted: null, claude: true, created: now, updated: now, mode: 'text', html: '', board: { items: [] }, ...props }; };
async function ensureFolder(name) {
  if (!name) return;
  const s = await settings();
  if (!(s.folders || []).includes(name)) { s.folders = [...(s.folders || []), name]; await saveSettings(s); }
}

// ---------- files: copy into a note, read picture sizes without dependencies ----------
const IMG = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp']), VID = new Set(['mp4', 'webm', 'mov', 'm4v']);
async function copyIntoNote(id, file) {
  const src = path.resolve(String(file));
  const st = await fsp.stat(src).catch(() => null);
  if (!st || !st.isFile()) throw new Error(`файл не найден: ${file}`);
  const ext = path.extname(src).slice(1).toLowerCase();
  const stem = path.basename(src, path.extname(src)).replace(/[^\wЀ-ӿ-]+/g, '_').slice(0, 40) || 'file';
  const name = `${crypto.randomBytes(3).toString('hex')}-${stem}.${ext}`;
  await fsp.mkdir(path.join(NOTES, id, 'assets'), { recursive: true });
  await fsp.copyFile(src, path.join(NOTES, id, 'assets', name));
  return { url: `nb://vault/notes/${id}/assets/${encodeURIComponent(name)}`, ext, size: st.size, file: path.join(NOTES, id, 'assets', name) };
}
function imageSize(file) {
  try {
    const fd = fs.openSync(file, 'r'), b = Buffer.alloc(65536); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
    if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString('ascii', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (b.toString('ascii', 0, 2) === 'BM') return { w: b.readInt32LE(18), h: Math.abs(b.readInt32LE(22)) };
    if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const t = b.toString('ascii', 12, 16);
      if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (t === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
      if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1], len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
        i += 2 + len;
      }
    }
  } catch {}
  return null;
}
// `+ image "C:/pic.png"` / `+ video "..."` in board ops: copy the file in first, then the op points at the vault copy
async function prepareMediaOps(n, ops) {
  const lines = String(ops || '').split('\n'), out = [];
  for (const line of lines) {
    const m = /^(\s*\+\s*(image|video)\s+)"((?:[^"\\]|\\.)*)"(.*)$/.exec(line);
    if (!m || /^nb:\/\//.test(m[3])) { out.push(line); continue; }
    const c = await copyIntoNote(n.id, m[3].replace(/\\\\/g, '\\'));
    if (m[2] === 'image' && !IMG.has(c.ext)) throw new Error(`не картинка: ${m[3]}`);
    if (m[2] === 'video' && !VID.has(c.ext)) throw new Error(`не видео (mp4, webm, mov): ${m[3]}`);
    let rest = m[4];
    if (!/\b\d+(\.\d+)?x\d+(\.\d+)?\b/.test(rest)) {
      const sz = m[2] === 'image' ? imageSize(c.file) : { w: 640, h: 360 };
      const k = sz ? Math.min(1, 480 / sz.w) : 1;
      rest += sz ? ` ${Math.round(sz.w * k)}x${Math.round(sz.h * k)}` : ' 420x300';
    }
    out.push(`${m[1]}"${c.url}"${rest}`);
  }
  return out.join('\n');
}

// ---------- import: the same converters as the app ----------
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const textToHtml = (t) => String(t).replace(/\r\n?/g, '\n').split('\n').map((l) => `<p>${escH(l) || '<br>'}</p>`).join('');
const tableHtml = (rows) => { const n = Math.max(1, ...rows.map((r) => r.length)); return `<table>${rows.map((r) => `<tr>${Array.from({ length: n }, (_, i) => `<td>${escH(r[i] == null ? '' : r[i])}</td>`).join('')}</tr>`).join('')}</table>`; };
function fromImport(r) {
  const base = { id: r.id, title: r.title || 'Импорт' };
  if (r.kind === 'text') return { ...base, html: textToHtml(r.text) };
  if (r.kind === 'md') return { ...base, html: NB.mdToHtml(r.text) };
  if (r.kind === 'html') return { ...base, html: r.html };
  if (r.kind === 'code') return { ...base, html: `<pre>${escH(r.text)}</pre>` };
  if (r.kind === 'pages') return { ...base, html: r.pages.map((p, i) => (r.pages.length > 1 ? `<h3>Страница ${i + 1}</h3>` : '') + textToHtml(p)).join('') };
  if (r.kind === 'tables') return { ...base, html: r.sheets.map((s) => (r.sheets.length > 1 ? `<h3>${escH(s.name)}</h3>` : '') + tableHtml(s.rows)).join('') };
  if (r.kind === 'image') return { ...base, html: `<p><img src="${escH(r.url)}"></p>` };
  if (r.kind === 'video') return { ...base, mode: 'board', board: { items: [{ id: crypto.randomUUID(), type: 'video', src: r.url, x: -320, y: -180, w: 640, h: 360 }] } };
  if (r.kind === 'board') {
    let x = 0; const items = [];
    for (const im of r.images) { const w = Math.round((im.w * 260) / (im.h || 1)) || 260; items.push({ id: crypto.randomUUID(), type: 'image', src: im.url, x, y: 0, w, h: 260 }); x += w + 24; }
    return { ...base, mode: 'board', board: { items } };
  }
  return null;
}
async function saveAssetFor(id, name, data) {
  const ext = (path.extname(name).slice(1).toLowerCase().replace(/[^a-z0-9]/g, '') || 'png').slice(0, 5);
  const stem = path.basename(name, path.extname(name)).replace(/[^\wЀ-ӿ-]+/g, '_').slice(0, 40) || 'image';
  const fname = `${crypto.randomBytes(3).toString('hex')}-${stem}.${ext}`;
  await fsp.mkdir(path.join(NOTES, id, 'assets'), { recursive: true });
  if (typeof data === 'string') await fsp.copyFile(data, path.join(NOTES, id, 'assets', fname)); else await fsp.writeFile(path.join(NOTES, id, 'assets', fname), data);
  return `nb://vault/notes/${id}/assets/${encodeURIComponent(fname)}`;
}

// ---------- private notes: only through the running app, which asks the user for the password ----------
function bridge(op, args) {
  return new Promise((resolve, reject) => {
    let info; try { info = JSON.parse(fs.readFileSync(path.join(VAULT, 'claude', '.bridge.json'), 'utf8')); } catch { return reject(new Error('Откройте программу [N0t3b00k]: личные заметки доступны только через неё, после ввода пароля в её окне.')); }
    const sock = net.connect(info.pipe);
    let buf = '';
    const t = setTimeout(() => { sock.destroy(); reject(new Error('Пользователь не ответил в программе (2 мин).')); }, 120000);
    sock.on('error', () => { clearTimeout(t); reject(new Error('Программа [N0t3b00k] не отвечает. Откройте её.')); });
    sock.on('data', (d) => {
      buf += d; const i = buf.indexOf('\n'); if (i < 0) return;
      clearTimeout(t); sock.end();
      let r; try { r = JSON.parse(buf.slice(0, i)); } catch { return reject(new Error('плохой ответ программы')); }
      if (r.error) reject(new Error(r.error)); else resolve(r.result);
    });
    sock.write(JSON.stringify({ token: info.token, op, args, client }) + '\n');
  });
}

// ---------- tools ----------
const S = (props, required = []) => ({ type: 'object', properties: props, required, additionalProperties: false });
const OPS_HELP = 'One op per line. `+ sticky|rect|ellipse|text "Text" [@x,y] [WxH] [color] [align=left|center|right] [valign=top|middle|bottom] [fs=N] [sw=N line width] [as=key]`; `+ image|video "C:/path/file" [@x,y] [WxH] [as=key]` (the file is copied in); `+ arrow #id>#id` (or key>key, @x,y>@x,y); `~ #id [@x,y] [WxH] [color] ["text"] [align=..] [valign=..] [fs=N] [sw=N]`; `- #id`. Colors: yellow pink blue green paper ink accent. No @x,y = auto grid. #id = 6 hex from nb_read.';
const ID = { type: 'string', description: 'note id prefix (≥6) or exact title' };
const TOOLS = [
  { name: 'nb_list', description: 'Notes opened for the AI: id8 · title · folder · mode · updated. trash: true lists the trash.', inputSchema: S({ folder: { type: 'string' }, query: { type: 'string' }, limit: { type: 'number' }, trash: { type: 'boolean' } }) },
  { name: 'nb_read', description: 'Read a note: Markdown + board (one line per item). Paths of its files: assets/<file>, the folder is in the header. Big notes are paged: offset/limit for board lines, from for text chars.', inputSchema: S({ id: ID, part: { type: 'string', enum: ['all', 'text', 'board'] }, offset: { type: 'number' }, limit: { type: 'number' }, from: { type: 'number' } }, ['id']) },
  { name: 'nb_search', description: 'Full-text search: matching lines with note ids.', inputSchema: S({ query: { type: 'string' } }, ['query']) },
  { name: 'nb_folders', description: 'Folders: list (default), create, rename (to), delete (notes stay, without folder).', inputSchema: S({ action: { type: 'string', enum: ['list', 'create', 'rename', 'delete'] }, name: { type: 'string' }, to: { type: 'string' } }) },
  { name: 'nb_create', description: 'Create a note (Markdown). board_ops: same syntax as nb_board. outline: Markdown list → mind map.', inputSchema: S({ title: { type: 'string' }, markdown: { type: 'string' }, folder: { type: 'string' }, mode: { type: 'string', enum: ['text', 'board', 'split'] }, board_ops: { type: 'string' }, outline: { type: 'string' } }, ['title']) },
  { name: 'nb_write_text', description: 'Append Markdown to a note (default) or replace its text.', inputSchema: S({ id: ID, markdown: { type: 'string' }, replace: { type: 'boolean' } }, ['id', 'markdown']) },
  { name: 'nb_board', description: 'Edit a board. ' + OPS_HELP, inputSchema: S({ id: ID, ops: { type: 'string' }, show: { type: 'string', enum: ['split', 'board'] } }, ['id', 'ops']) },
  { name: 'nb_board_outline', description: 'Outline (or the note\'s headings/lists) → mind map with arrows, placed right of the board.', inputSchema: S({ id: ID, outline: { type: 'string' } }, ['id']) },
  { name: 'nb_note', description: 'Note actions: rename (value), move (value = folder, "" = none), pin, unpin, trash, restore (from trash), duplicate, mode (value: text|board|split).', inputSchema: S({ id: ID, action: { type: 'string', enum: ['rename', 'move', 'pin', 'unpin', 'trash', 'restore', 'duplicate', 'mode'] }, value: { type: 'string' } }, ['id', 'action']) },
  { name: 'nb_export', description: 'Export a note (id) or a folder to a file: md, html, txt or n0t3 (the app\'s own format with files). Default dir: vault/claude/exports.', inputSchema: S({ id: ID, folder: { type: 'string' }, format: { type: 'string', enum: ['md', 'html', 'txt', 'n0t3'] }, path: { type: 'string', description: 'file or folder to write to' } }, ['format']) },
  { name: 'nb_import', description: 'Import a file as a note: md, txt, html, docx, odt, rtf, pdf, csv, xlsx, images, video, .pur, .n0t3.', inputSchema: S({ path: { type: 'string' }, folder: { type: 'string' } }, ['path']) },
  { name: 'nb_html', description: 'HTML / playable files of a note. No content: list (paths) + text of `file` (or the only one) if < 300 KB. content: overwrite; create: true + new file name: attach a new file.', inputSchema: S({ id: ID, file: { type: 'string' }, content: { type: 'string' }, create: { type: 'boolean' } }, ['id']) },
  { name: 'nb_private', description: 'Private (password) notes. Works only through the running app: the user must type the password in the app window (never in chat). list | read (id) | write (id, markdown, replace).', inputSchema: S({ action: { type: 'string', enum: ['list', 'read', 'write'] }, id: { type: 'string' }, markdown: { type: 'string' }, replace: { type: 'boolean' } }, ['action']) },
];

async function call(name, a) {
  if (name === 'nb_list') {
    let notes = await allowedNotes({ trash: !!a.trash });
    if (a.folder) notes = notes.filter((n) => (n.folder || '').toLowerCase() === a.folder.toLowerCase());
    if (a.query) { const q = a.query.toLowerCase(); notes = notes.filter((n) => (n.title || '').toLowerCase().includes(q) || (n.md || '').toLowerCase().includes(q)); }
    const lim = Math.min(+a.limit || 100, 500);
    return notes.length ? notes.slice(0, lim).map(brief).join('\n') + (notes.length > lim ? `\n… ещё ${notes.length - lim}` : '') : (a.trash ? 'Корзина пуста.' : 'Нет заметок, открытых для ИИ. Пользователь включает доступ кнопкой ИИ (CLAUDE / CODEX) в заметке или открывает папку.');
  }
  if (name === 'nb_folders') {
    const s = await settings(), act = a.action || 'list', nm = String(a.name || '').trim().slice(0, 40);
    if (act === 'list') return (s.folders || []).map((f) => `${f}${(s.claudeFolders || []).includes(f) ? ' · открыта для ИИ' : ''}`).join('\n') || '(папок нет)';
    if (!nm) throw new Error('нужно name');
    if (act === 'create') { if (!(s.folders || []).includes(nm)) { s.folders = [...(s.folders || []), nm]; await saveSettings(s); } return `Папка «${nm}» есть.`; }
    if (!(s.folders || []).includes(nm)) throw new Error(`нет папки «${nm}»`);
    const to = String(a.to || '').trim().slice(0, 40);
    if (act === 'rename' && !to) throw new Error('нужно to');
    for (const n of await allNotes()) if (n.folder === nm && !n.private) { n.folder = act === 'rename' ? to : ''; await save(n); }
    s.folders = act === 'rename' ? s.folders.map((f) => (f === nm ? to : f)) : s.folders.filter((f) => f !== nm);
    s.claudeFolders = (s.claudeFolders || []).map((f) => (f === nm ? (act === 'rename' ? to : null) : f)).filter(Boolean);
    await saveSettings(s);
    return act === 'rename' ? `«${nm}» → «${to}»` : `Папка «${nm}» удалена, заметки остались без папки.`;
  }
  if (name === 'nb_read') {
    const n = await findNote(a.id);
    const part = a.part || 'all', sp = shortPath(n.id);
    const out = [`# ${n.title || 'Без названия'}`, `id ${n.id} · папка ${n.folder || '—'} · режим ${n.mode || 'text'} · assets: ${assetsDir(n.id)}/`];
    if (part !== 'board') {
      const t = sp(textMd(n)) || '(текста нет)', from = Math.max(0, +a.from || 0), MAX = 12000;
      out.push('', t.slice(from, from + MAX) + (t.length > from + MAX ? `\n… текст продолжается: from=${from + MAX} (всего ${t.length})` : ''));
    }
    if (part !== 'text') {
      const items = (n.board && n.board.items) || [];
      const lim = +a.limit > 0 ? +a.limit : part === 'board' ? 150 : 60;
      if (items.length) out.push('', '```nb-board', NB.boardCompact(n.board, { imagePath: sp, offset: +a.offset || 0, limit: lim }), '```');
    }
    return out.join('\n');
  }
  if (name === 'nb_search') {
    const q = String(a.query || '').toLowerCase(); if (!q) throw new Error('пустой запрос');
    const hits = [];
    for (const n of await allowedNotes()) {
      const lines = [n.title || '', ...String(n.md || '').split('\n')];
      lines.forEach((l, i) => { if (l.toLowerCase().includes(q)) hits.push(`${n.id.slice(0, 8)} L${i}: ${l.trim().slice(0, 140)}`); });
    }
    return hits.slice(0, 60).join('\n') || 'Ничего не найдено.';
  }
  if (name === 'nb_create') {
    const s = await settings();
    if (!s.claude) throw new Error('Доступ ИИ выключен в настройках [N0t3b00k] (C0NF1G → ИИ).');
    const md = String(a.markdown || '');
    const n = newNote({ title: String(a.title).slice(0, 200), folder: String(a.folder || '').slice(0, 40), mode: a.mode || (a.board_ops || a.outline ? (md ? 'split' : 'board') : 'text'), html: NB.mdToHtml(md) });
    let report = '';
    if (a.outline) n.board.items.push(...NB.treeToItems(NB.mdOutline(a.outline, n.title)));
    if (a.board_ops) { const r = NB.applyOps(n.board, await prepareMediaOps(n, a.board_ops)); n.board = r.board; report = opsReport(r); }
    await ensureFolder(n.folder);
    await save(n, { textChanged: md.trim() });
    return `Создано: ${brief(n)}${report ? '\n' + report : ''}`;
  }
  if (name === 'nb_write_text') {
    const n = await findNote(a.id);
    const add = String(a.markdown || '');
    const md = a.replace ? add : [textMd(n), add].filter(Boolean).join('\n\n');
    n.html = a.replace ? NB.mdToHtml(add) : (n.html || '') + NB.mdToHtml(add);
    await save(n, { textChanged: md.trim() });
    return `Готово: ${brief(n)}`;
  }
  if (name === 'nb_board') {
    const n = await findNote(a.id);
    const r = NB.applyOps(n.board || { items: [] }, await prepareMediaOps(n, a.ops));
    n.board = { items: r.board.items, view: (n.board && n.board.view) || undefined };
    if (n.board.view === undefined) delete n.board.view;
    if (a.show) n.mode = a.show; else if (n.mode === 'text' || !n.mode) n.mode = 'split';
    await save(n);
    return opsReport(r) + `\nНа доске ${n.board.items.length} эл.`;
  }
  if (name === 'nb_board_outline') {
    const n = await findNote(a.id);
    const tree = NB.mdOutline(a.outline || textMd(n), a.outline ? null : n.title);
    if (!tree.children.length) throw new Error('В схеме нет пунктов: нужны заголовки или списки.');
    const items = NB.treeToItems(tree);
    const cur = (n.board && n.board.items) || [];
    if (cur.length) {
      const xs = cur.flatMap((i) => (i.pts ? i.pts.map((p) => p[0]) : [i.x + i.w])), ys = cur.flatMap((i) => (i.pts ? i.pts.map((p) => p[1]) : [i.y]));
      const nx = Math.min(...items.filter((i) => !i.pts).map((i) => i.x)), ny = Math.min(...items.filter((i) => !i.pts).map((i) => i.y));
      const dx = Math.max(...xs) + 200 - nx, dy = Math.min(...ys) - ny;
      for (const it of items) if (!it.pts) { it.x += dx; it.y += dy; }
    }
    n.board = { items: [...cur, ...items] };
    if (n.mode === 'text' || !n.mode) n.mode = 'split';
    await save(n);
    return `Добавлено узлов: ${items.filter((i) => i.type !== 'arrow').length}, стрелок: ${items.filter((i) => i.type === 'arrow').length}.`;
  }
  if (name === 'nb_note') {
    const act = a.action;
    const n = await findNote(a.id, { trash: act === 'restore' });
    const v = a.value === undefined ? '' : String(a.value);
    if (act === 'rename') { if (!v.trim()) throw new Error('нужно value'); n.title = v.trim().slice(0, 200); }
    else if (act === 'move') { n.folder = v.trim().slice(0, 40); await ensureFolder(n.folder); }
    else if (act === 'pin' || act === 'unpin') n.pinned = act === 'pin';
    else if (act === 'trash') n.deleted = Date.now();
    else if (act === 'restore') n.deleted = null;
    else if (act === 'mode') { if (!['text', 'board', 'split'].includes(v)) throw new Error('value: text | board | split'); n.mode = v; }
    else if (act === 'duplicate') {
      const d = newNote({ ...JSON.parse(JSON.stringify(n)), id: crypto.randomUUID(), title: `${n.title || 'Без названия'} (копия)`, created: Date.now(), pinned: false, claude: true });
      const src = path.join(NOTES, n.id, 'assets'), files = await fsp.readdir(src).catch(() => []);
      if (files.length) { await fsp.mkdir(path.join(NOTES, d.id, 'assets'), { recursive: true }); for (const f of files) await fsp.copyFile(path.join(src, f), path.join(NOTES, d.id, 'assets', f)); }
      const re = (s) => String(s || '').split(`notes/${n.id}/`).join(`notes/${d.id}/`).split(`nb-html:${n.id}/`).join(`nb-html:${d.id}/`);
      d.html = re(d.html); d.md = re(d.md); d.board = JSON.parse(re(JSON.stringify(d.board || { items: [] })));
      await save(d, { textChanged: re(textMd(n)) });
      return `Копия: ${brief(d)}`;
    } else throw new Error('неизвестное действие');
    await save(n);
    return `Готово: ${brief(n)}`;
  }
  if (name === 'nb_export') {
    const fmt = a.format;
    let notes;
    if (a.id) notes = [await findNote(a.id)];
    else if (a.folder) { notes = (await allowedNotes()).filter((n) => n.folder === a.folder); if (!notes.length) throw new Error(`в папке «${a.folder}» нет открытых для ИИ заметок`); }
    else throw new Error('нужно id или folder');
    const safe = (t) => String(t || 'note').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim().slice(0, 80) || 'note';
    const target = a.path ? path.resolve(a.path) : OUT_DIR;
    const isDir = !path.extname(target);
    if (isDir) await fsp.mkdir(target, { recursive: true }); else await fsp.mkdir(path.dirname(target), { recursive: true });
    if (fmt === 'n0t3') {
      const JSZip = require('jszip');
      const zip = new JSZip();
      const manifest = { format: 'n0t3b00k', version: 1, app: 'N0t3b00k', exported: new Date().toISOString(), folder: a.folder || null, notes: [] };
      for (const n of notes) {
        const { md, ...rest } = n; manifest.notes.push(rest);
        const dir = path.join(NOTES, n.id, 'assets');
        for (const f of await fsp.readdir(dir).catch(() => [])) zip.file(`assets/${n.id}/${f}`, await fsp.readFile(path.join(dir, f)));
      }
      zip.file('manifest.json', JSON.stringify(manifest));
      const file = isDir ? path.join(target, `${safe(a.folder || notes[0].title)}.n0t3`) : target;
      await fsp.writeFile(file, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
      return `Экспорт: ${slash(file)} (${notes.length} заметок)`;
    }
    const files = [];
    for (const n of notes) {
      const md = toAbs(textMd(n)), board = (n.board && n.board.items && n.board.items.length) ? `\n\n${boardMd(n.board)}` : '';
      const body = fmt === 'md' ? `# ${n.title || 'Без названия'}\n\n${md}${toAbs(board)}\n`
        : fmt === 'txt' ? `${n.title || 'Без названия'}\n\n${md.replace(/[*_`#>]/g, '')}\n`
          : `<!doctype html><html lang="ru"><meta charset="utf-8"><title>${escH(n.title)}</title><style>body{font:16px/1.6 "Segoe UI",sans-serif;max-width:760px;margin:48px auto;padding:0 24px}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}</style><h1>${escH(n.title)}</h1>${toAbsHtml(n.html || '')}</html>`;
      const file = isDir || notes.length > 1 ? path.join(isDir ? target : path.dirname(target), `${safe(n.title)}.${fmt}`) : target;
      await fsp.writeFile(file, body, 'utf8'); files.push(slash(file));
    }
    return `Экспорт:\n${files.join('\n')}`;
  }
  if (name === 'nb_import') {
    const s = await settings();
    if (!s.claude) throw new Error('Доступ ИИ выключен.');
    const { importFile } = require('../lib/importers.js');
    const file = path.resolve(String(a.path || ''));
    const r = await importFile(file, { root: ROOT, newId: () => crypto.randomUUID(), saveAsset: saveAssetFor, copyAsset: (id, src) => saveAssetFor(id, path.basename(src), src) });
    const folder = String(a.folder || '').slice(0, 40);
    const made = [];
    if (r.kind === 'bundle') {
      for (const bn of r.notes) { const n = newNote({ ...bn, folder: folder || r.folder || bn.folder || '', claude: true, deleted: null }); await save(n, { textChanged: '' }); made.push(n); }
    } else {
      const props = fromImport(r); if (!props) throw new Error('формат не распознан');
      const n = newNote({ ...props, folder }); await save(n, { textChanged: '' }); made.push(n);
    }
    await ensureFolder(folder || (r.kind === 'bundle' ? r.folder : ''));
    return `Импортировано:\n${made.map(brief).join('\n')}`;
  }
  if (name === 'nb_html') {
    const n = await findNote(a.id);
    const files = await htmlFiles(n);
    if (a.content !== undefined) {
      const content = String(a.content);
      if (Buffer.byteLength(content) > 20 * 1024 * 1024) throw new Error('слишком большой HTML (> 20 МБ)');
      let f = a.file ? files.find((x) => x.name === a.file || x.name.endsWith('-' + a.file)) : files.length === 1 ? files[0] : null;
      if (!f && a.create) {
        const stem = String(a.file || 'page.html').replace(/\.html?$/i, '').replace(/[^\wЀ-ӿ-]+/g, '_').slice(0, 40) || 'page';
        const name2 = `${crypto.randomBytes(3).toString('hex')}-${stem}.html`;
        f = { name: name2, file: path.join(NOTES, n.id, 'assets', name2) };
        await writeAtomic(f.file, content);
        n.html = (n.html || '') + `<p><a href="nb-html:${n.id}/${name2}">${stem}.html</a></p>`;
        await save(n, { textChanged: [textMd(n), `[${stem}.html](nb-html:${n.id}/${name2})`].filter(Boolean).join('\n\n') });
        return `Создан и вложен: ${slash(f.file)}`;
      }
      if (!f) throw new Error(files.length ? `Укажите file: ${files.map((x) => x.name).join(', ')}` : 'У заметки нет HTML-файлов. Чтобы создать: create: true, file: "name.html".');
      await writeAtomic(f.file, content);
      return `Записано ${Buffer.byteLength(content)} байт: ${slash(f.file)}`;
    }
    if (!files.length) return 'У заметки нет HTML-файлов.';
    const pick = a.file ? files.find((x) => x.name === a.file || x.name.endsWith('-' + a.file)) : files.length === 1 ? files[0] : null;
    const list = files.map((x) => `${x.name} · ${Math.round(x.size / 1024)} КБ · ${slash(x.file)}`).join('\n');
    if (!pick) return list;
    if (pick.size > 300 * 1024) return `${list}\n\nФайл большой (${Math.round(pick.size / 1024)} КБ): откройте его по пути через Read и правьте Edit.`;
    return `${list}\n\n--- ${pick.name} ---\n${await fsp.readFile(pick.file, 'utf8')}`;
  }
  if (name === 'nb_private') {
    const r = await bridge(a.action, { id: a.id, markdown: a.markdown, replace: !!a.replace });
    return typeof r === 'string' ? r : JSON.stringify(r);
  }
  throw new Error(`Неизвестный инструмент ${name}`);
}
const toAbs = (s) => String(s).replace(/nb:\/\/vault\/([^\s)"']+)/g, (_, p) => slash(path.join(VAULT, decodeURIComponent(p))));
const toAbsHtml = (s) => String(s).replace(/nb:\/\/vault\/([^\s)"']+)/g, (_, p) => 'file:///' + slash(path.join(VAULT, decodeURIComponent(p))));
async function htmlFiles(n) {
  const dir = path.join(NOTES, n.id, 'assets');
  const out = [];
  for (const f of await fsp.readdir(dir).catch(() => [])) if (/\.html?$/i.test(f)) { const st = await fsp.stat(path.join(dir, f)); out.push({ name: f, file: path.join(dir, f), size: st.size }); }
  return out;
}
function opsReport(r) {
  const lines = [];
  if (r.created.length) lines.push('Созданы: ' + r.created.map((i) => `#${NB.short(i.id)} ${i.type}${i.text ? ' «' + i.text.slice(0, 24) + '»' : ''}`).join(', '));
  if (r.errors.length) lines.push('Ошибки:\n' + r.errors.join('\n'));
  return lines.join('\n') || 'Изменения применены.';
}

// ---------- JSON-RPC over stdio ----------
const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');
const INSTRUCTIONS = '[N0t3b00k] — блокнот пользователя: текст и доски. Видны только заметки, открытые для ИИ (кнопка CLAUDE/CODEX или общая папка). '
  + 'Начните с nb_list. Доски — компактные строки (nb_read / nb_board), большие заметки читаются частями. Картинки на доску: `+ image "путь"`. '
  + 'Личные заметки — nb_private, пароль пользователь вводит в окне программы, не в чате. Изменения программа подхватывает сразу.';
async function handle(msg) {
  const { id, method, params } = msg;
  const reply = (result) => id !== undefined && send({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => id !== undefined && send({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    if (method === 'initialize') {
      client = String((params && params.clientInfo && params.clientInfo.name) || 'unknown').slice(0, 40); beat();
      return reply({ protocolVersion: (params && params.protocolVersion) || '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'n0t3b00k', version: '1.5.0' }, instructions: INSTRUCTIONS });
    }
    if (method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: TOOLS });
    if (method === 'tools/call') {
      try { const text = await call(params.name, params.arguments || {}); return reply({ content: [{ type: 'text', text: String(text) }] }); }
      catch (e) { return reply({ content: [{ type: 'text', text: 'Ошибка: ' + (e && e.message || e) }], isError: true }); }
    }
    if (method && method.startsWith('notifications/')) return;
    return fail(-32601, `Method not found: ${method}`);
  } catch (e) { return fail(-32603, String(e && e.message || e)); }
}
let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
    handle(msg);
  }
});
