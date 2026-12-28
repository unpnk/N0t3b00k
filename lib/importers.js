// File importers: turn any supported file into a neutral description the renderer converts into a note.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { pathToFileURL } = require('url');

const TEXT = new Set(['txt', 'text', 'log', 'ini', 'cfg', 'conf', 'nfo', 'srt', 'vtt', 'env']);
const MD = new Set(['md', 'markdown', 'mdown', 'mkd']);
const CODE = new Set(['json', 'xml', 'yaml', 'yml', 'toml', 'js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx', 'py', 'css', 'scss', 'less',
  'c', 'cpp', 'h', 'hpp', 'cs', 'java', 'kt', 'go', 'rs', 'php', 'rb', 'sh', 'bat', 'cmd', 'ps1', 'sql', 'lua', 'tex', 'swift', 'vue', 'svelte']);
const IMG = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif']);
const VIDEO = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv']);
const MAX = 800 * 1024 * 1024;

function decodeText(buf) {
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return buf.subarray(3).toString('utf8');
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2));
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1251').decode(buf); }
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');

// ---------- RTF ----------
function rtfToText(buf) {
  const s = buf.toString('latin1');
  const cp = (s.match(/\\ansicpg(\d+)/) || [])[1] || '1252';
  let dec;
  try { dec = new TextDecoder('windows-' + cp); } catch { dec = new TextDecoder('windows-1252'); }
  const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'header', 'footer', 'headerl', 'headerr', 'footerl',
    'footerr', 'generator', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'object', 'listtable',
    'listoverridetable', 'rsidtbl', 'xmlnstbl', 'fldinst', 'filetbl', 'revtbl', 'mmathPr', 'wgrffmtfilter']);
  const SYM = { par: '\n', line: '\n', sect: '\n', page: '\n', tab: '\t', emdash: '—', endash: '–', bullet: '•',
    lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', cell: '\t', row: '\n', '~': ' ' };
  let out = '', i = 0, skip = false, uc = 1, ignore = 0;
  const stack = [];
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '{') { stack.push([skip, uc]); i++; }
    else if (c === '}') { const st = stack.pop(); if (st) { skip = st[0]; uc = st[1]; } i++; }
    else if (c === '\\') {
      const d = s[i + 1];
      if (d === '\\' || d === '{' || d === '}') { if (ignore) ignore--; else if (!skip) out += d; i += 2; }
      else if (d === "'") {
        const byte = parseInt(s.substr(i + 2, 2), 16);
        if (ignore) ignore--; else if (!skip && !isNaN(byte)) out += dec.decode(Uint8Array.of(byte));
        i += 4;
      }
      else if (d === '*') { skip = true; i += 2; }
      else if (d === '\n' || d === '\r') { if (!skip) out += '\n'; i += 2; }
      else {
        const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(s.slice(i + 1, i + 40));
        if (!m) { if (!skip && SYM[d]) out += SYM[d]; i += 2; continue; }
        const [all, word, num] = m;
        i += 1 + all.length;
        if (SKIP.has(word)) skip = true;
        else if (word === 'uc') uc = +num || 0;
        else if (word === 'u' && num !== undefined) {
          let code = +num; if (code < 0) code += 65536;
          if (!skip) out += String.fromCharCode(code);
          ignore = uc;
        }
        else if (SYM[word] && !skip) out += SYM[word];
      }
    }
    else if (c === '\r' || c === '\n') i++;
    else { if (ignore) ignore--; else if (!skip) out += c; i++; }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- CSV ----------
function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ''));
}

// ---------- XLSX / ODT (zip + xml) ----------
async function parseXlsx(buf) {
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(buf);
  const read = async (name) => (zip.file(name) ? zip.file(name).async('string') : '');
  const shared = [];
  const ss = await read('xl/sharedStrings.xml');
  for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)) {
    shared.push([...(m[1] || '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unxml(t[1])).join(''));
  }
  const names = [...(await read('xl/workbook.xml')).matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map((m) => unxml(m[1]));
  const files = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  const sheets = [];
  for (let si = 0; si < files.length; si++) {
    const xml = await read(files[si]);
    const rows = [];
    for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      if (rows.length >= 1000) break;
      const row = [];
      for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (/\br="([A-Z]+)\d+"/.exec(cm[1]) || [])[1];
        let col = row.length;
        if (ref) { col = 0; for (const ch of ref) col = col * 26 + (ch.charCodeAt(0) - 64); col--; }
        if (col > 60) continue;
        const type = (/\bt="(\w+)"/.exec(cm[1]) || [])[1];
        const body = cm[2] || '';
        let v = (/<v>([\s\S]*?)<\/v>/.exec(body) || [])[1];
        if (type === 's') v = shared[+v] ?? '';
        else if (type === 'inlineStr') v = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unxml(t[1])).join('');
        else if (type === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
        else v = v === undefined ? '' : unxml(v);
        while (row.length < col) row.push('');
        row[col] = String(v);
      }
      rows.push(row);
    }
    while (rows.length && !rows[rows.length - 1].some((x) => x)) rows.pop();
    if (rows.length) sheets.push({ name: names[si] || `Лист ${si + 1}`, rows });
  }
  return sheets;
}

async function parseOdt(buf) {
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('content.xml');
  if (!f) throw new Error('В файле нет content.xml');
  let xml = await f.async('string');
  xml = xml.replace(/<text:tab[^>]*\/>/g, '\t').replace(/<text:line-break[^>]*\/>/g, '\n').replace(/<text:s[^>]*\/>/g, ' ')
    .replace(/<\/text:(p|h)>/g, '\n').replace(/<[^>]+>/g, '');
  return unxml(xml).trim();
}

// ---------- PDF ----------
async function parsePdf(buf, root) {
  const mod = pathToFileURL(path.join(root, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href;
  const pdfjs = await import(mod);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, isEvalSupported: false, verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let text = '', lastY = null;
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      const y = it.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2 && !text.endsWith('\n')) text += '\n';
      text += it.str;
      if (it.hasEOL) text += '\n';
      lastY = y;
    }
    pages.push(text.trim());
  }
  await doc.destroy();
  return pages;
}

// ---------- PureRef 2.x (.pur): QDataStream header + SQLite pages ----------
// Tables found by reverse engineering (PureRef 2.0.x, file version "2.1"):
//   images: [?, ?, url, url, FORMAT, md5, BLOB, width, height]
//   items:  [parent, ?, name, QVariant<QTransform>, QVariant<BigRational>, z, visible, ?, ?]
//   image item extras (same rowid as item): [imageId, ?, ?, ?, QVariant<QTransform> local, QVariant<QPainterPath> crop, ?, ?]
//   text items: [?, ?, QVariant<QSizeF>, ?, html, ?]
// Binary QVariants are stored in TEXT columns as Latin-1 -> UTF-8.
function parsePur2(buf) {
  const { readLeafRows } = require('./sqlite-pages');
  const rows = readLeafRows(buf, 4096, 0, true);
  const bin = (v) => (v && v.text ? Buffer.from(v.text.toString('utf8'), 'latin1') : null);
  const str = (v) => (v && v.text ? v.text.toString('utf8') : typeof v === 'string' ? v : '');
  const qtf = (b) => {
    if (!b || b.length < 77) return null;
    const m = []; for (let k = 0; k < 9; k++) m.push(b.readDoubleBE(5 + k * 8));
    return m.every(Number.isFinite) ? m : null;
  };
  const qpath = (b) => {
    if (!b) return [];
    const i = b.indexOf('QPainterPath'); if (i < 0) return [];
    let o = i + 12; const n = b.readUInt32BE(o); o += 4;
    const pts = [];
    for (let k = 0; k < n && o + 20 <= b.length; k++) { pts.push([b.readDoubleBE(o + 4), b.readDoubleBE(o + 12)]); o += 20; }
    return pts;
  };
  const SIG = { PNG: 'png', JPG: 'jpg', JPEG: 'jpg', GIF: 'gif', WEBP: 'webp', BMP: 'bmp' };
  const images = new Map();
  const items = [], extras = new Map(), texts = [];
  for (const r of rows) {
    const v = r.values;
    if (v.length === 9 && Buffer.isBuffer(v[6]) && v[6].length > 32) {
      const fmt = str(v[4]).toUpperCase();
      const b = v[6];
      const ext = SIG[fmt] || (b[0] === 0x89 ? 'png' : b[0] === 0xff ? 'jpg' : null);
      if (ext) images.set(r.rowid, { data: b, ext, w: +v[7] || 0, h: +v[8] || 0, url: str(v[2]) || str(v[3]) });
    } else if (v.length === 9) {
      const T = qtf(bin(v[3]));
      if (T) items.push({ id: r.rowid, T, z: typeof v[5] === 'number' ? v[5] : 0, visible: v[6] !== 0, name: str(v[2]) });
    } else if (v.length === 8) {
      extras.set(r.rowid, { image: typeof v[0] === 'number' ? v[0] : r.rowid, local: qtf(bin(v[4])), crop: qpath(bin(v[5])) });
    } else if (v.length === 6 && /<!DOCTYPE|<html/i.test(str(v[4]))) {
      texts.push({ id: r.rowid, html: str(v[4]) });
    }
  }
  if (!images.size) return null;
  const out = { images: [], items: [], texts: [] };
  const used = new Map();
  const imgIndex = (id) => {
    if (used.has(id)) return used.get(id);
    const im = images.get(id); if (!im) return -1;
    out.images.push(im); used.set(id, out.images.length - 1); return out.images.length - 1;
  };
  const itemById = new Map(items.map((i) => [i.id, i]));
  for (const it of items.sort((a, b) => a.z - b.z)) {
    if (!it.visible) continue;
    const ex = extras.get(it.id);
    if (!ex) continue;
    const idx = imgIndex(ex.image);
    if (idx < 0) continue;
    const im = out.images[idx];
    const [m11, m12, , m21, m22, , dx, dy] = it.T;
    const L = ex.local || [1, 0, 0, 0, 1, 0, -im.w / 2, -im.h / 2, 1];
    // local image rect in item space (after the local transform), optionally cropped
    let x0 = L[6], y0 = L[7], x1 = L[6] + im.w * L[0], y1 = L[7] + im.h * L[4];
    if (ex.crop.length >= 3) {
      const xs = ex.crop.map((p) => p[0]), ys = ex.crop.map((p) => p[1]);
      x0 = Math.max(x0, Math.min(...xs)); x1 = Math.min(x1, Math.max(...xs));
      y0 = Math.max(y0, Math.min(...ys)); y1 = Math.min(y1, Math.max(...ys));
    }
    if (!(x1 > x0 && y1 > y0)) continue;
    const sx = Math.hypot(m11, m12) || 1, sy = Math.hypot(m21, m22) || 1;
    const rot = Math.atan2(m12, m11) * 180 / Math.PI;
    const flipX = m11 * m22 - m12 * m21 < 0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const sceneCx = m11 * cx + m21 * cy + dx, sceneCy = m12 * cx + m22 * cy + dy;
    const w = (x1 - x0) * sx, h = (y1 - y0) * sy;
    const crop = [(x0 - L[6]) / (im.w * L[0]), (y0 - L[7]) / (im.h * L[4]), (x1 - x0) / (im.w * L[0]), (y1 - y0) / (im.h * L[4])];
    const full = crop[0] < 0.001 && crop[1] < 0.001 && crop[2] > 0.999 && crop[3] > 0.999;
    out.items.push({ image: idx, x: sceneCx - w / 2, y: sceneCy - h / 2, w, h, rot: Math.abs(rot) > 0.01 ? rot : 0, flip: flipX, crop: full ? null : crop });
  }
  for (const t of texts) {
    const it = itemById.get(t.id);
    const text = t.html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) continue;
    const s = it ? Math.hypot(it.T[0], it.T[1]) || 1 : 1;
    out.texts.push({ text, x: it ? it.T[6] : 0, y: it ? it.T[7] : 0, scale: s });
  }
  // images present in the file but not placed on the canvas: keep them, laid out below
  for (const id of images.keys()) if (!used.has(id)) imgIndex(id);
  return out;
}

// ---------- PureRef 1.x fallback: pull out every embedded PNG / JPEG ----------
function scanImages(buf) {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const JPG = Buffer.from([0xff, 0xd8, 0xff]);
  const found = [];
  const png = (s) => {
    let p = s + 8, w = 0, h = 0;
    while (p + 12 <= buf.length) {
      const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8);
      if (!/^[A-Za-z]{4}$/.test(type)) return null;
      if (type === 'IHDR') { w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12); }
      p += 12 + len;
      if (type === 'IEND') return w && h && p <= buf.length ? { end: p, w, h, ext: 'png' } : null;
    }
    return null;
  };
  const jpg = (s) => {
    let p = s + 2, w = 0, h = 0;
    while (p + 4 <= buf.length) {
      if (buf[p] !== 0xff) return null;
      const m = buf[p + 1];
      if (m === 0xff) { p++; continue; }
      if (m === 0xd9) return w && h ? { end: p + 2, w, h, ext: 'jpg' } : null;
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { p += 2; continue; }
      const len = buf.readUInt16BE(p + 2);
      if (len < 2) return null;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = buf.readUInt16BE(p + 5); w = buf.readUInt16BE(p + 7); }
      p += 2 + len;
      if (m === 0xda) { // entropy-coded data: run to the next real marker
        for (;;) {
          p = buf.indexOf(0xff, p);
          if (p < 0 || p + 1 >= buf.length) return null;
          const n = buf[p + 1];
          if (n === 0x00 || (n >= 0xd0 && n <= 0xd7)) { p += 2; continue; }
          if (n === 0xff) { p++; continue; }
          break;
        }
      }
    }
    return null;
  };
  let pos = 0;
  while (pos < buf.length) {
    const a = buf.indexOf(PNG, pos), b = buf.indexOf(JPG, pos);
    if (a < 0 && b < 0) break;
    const isPng = a >= 0 && (b < 0 || a < b);
    const start = isPng ? a : b;
    const r = isPng ? png(start) : jpg(start);
    if (r && r.end - start > 512 && r.w >= 8 && r.h >= 8) { found.push({ start, ...r }); pos = r.end; }
    else pos = start + 1;
  }
  return found;
}

// ---------- own format (.n0t3) ----------
async function importBundle(buf, ctx, title) {
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(buf);
  const mf = zip.file('manifest.json');
  if (!mf) throw new Error('Это не файл [N0t3b00k]');
  const manifest = JSON.parse(await mf.async('string'));
  if (manifest.format !== 'n0t3b00k' || !Array.isArray(manifest.notes)) throw new Error('Это не файл [N0t3b00k]');
  if (manifest.version > 1) throw new Error('Файл из более новой версии программы');
  const str = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');
  const notes = [];
  for (const n of manifest.notes) {
    if (!n || typeof n.id !== 'string') continue;
    const id = ctx.newId();
    let html = str(n.html, 20 * 1024 * 1024);
    let board = JSON.stringify(n.board && Array.isArray(n.board.items) ? n.board : { items: [] });
    const prefix = `assets/${n.id}/`;
    for (const name of Object.keys(zip.files)) {
      if (!name.startsWith(prefix) || zip.files[name].dir) continue;
      const fname = name.slice(prefix.length);
      if (!fname || fname.includes('/')) continue;
      const url = await ctx.saveAsset(id, fname, await zip.files[name].async('nodebuffer'));
      for (const old of new Set([`nb://vault/notes/${n.id}/assets/${encodeURIComponent(fname)}`, `nb://vault/notes/${n.id}/assets/${fname}`])) {
        html = html.split(old).join(url);
        board = board.split(JSON.stringify(old).slice(1, -1)).join(url);
      }
    }
    const now = Date.now();
    notes.push({
      id, title: str(n.title, 200), folder: str(n.folder, 40), pinned: !!n.pinned, claude: false,
      created: +n.created || now, updated: +n.updated || now,
      mode: ['text', 'board', 'split'].includes(n.mode) ? n.mode : 'text', html, board: JSON.parse(board),
    });
  }
  if (!notes.length) throw new Error('В файле нет заметок');
  return { kind: 'bundle', title, notes, folder: str(manifest.folder, 40) || null };
}

// ---------- entry ----------
/** @param {string} file  @param {{root:string, newId:()=>string, saveAsset:(id:string,name:string,data:Buffer)=>Promise<string>}} ctx */
async function importFile(file, ctx) {
  const ext = path.extname(file).slice(1).toLowerCase();
  const title = path.basename(file, path.extname(file));
  const st = await fsp.stat(file);
  if (!st.isFile()) throw new Error('Это не файл');
  if (st.size > MAX) throw new Error('Файл слишком большой');
  const id = ctx.newId();
  const base = { id, title, source: file };
  if (VIDEO.has(ext) && ctx.copyAsset) return { ...base, kind: 'video', url: await ctx.copyAsset(id, file) };
  const buf = await fsp.readFile(file);

  if (IMG.has(ext)) {
    const url = await ctx.saveAsset(id, path.basename(file), buf);
    return { ...base, kind: 'image', url };
  }
  if (ext === 'pur') {
    let scene = null;
    try { scene = parsePur2(buf); } catch { scene = null; }
    if (scene) {
      const images = [];
      for (let i = 0; i < scene.images.length; i++) {
        const im = scene.images[i];
        const url = await ctx.saveAsset(id, `ref-${String(i + 1).padStart(3, '0')}.${im.ext}`, im.data);
        images.push({ url, w: im.w, h: im.h });
      }
      return { ...base, kind: 'board', images, placed: scene.items, texts: scene.texts };
    }
    const imgs = scanImages(buf);
    if (!imgs.length) throw new Error('В файле PureRef не найдено изображений');
    const images = [];
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      const url = await ctx.saveAsset(id, `ref-${String(i + 1).padStart(3, '0')}.${im.ext}`, buf.subarray(im.start, im.end));
      images.push({ url, w: im.w, h: im.h });
    }
    return { ...base, kind: 'board', images };
  }
  if (ext === 'n0t3') return importBundle(buf, ctx, title);
  if (MD.has(ext)) return { ...base, kind: 'md', text: decodeText(buf) };
  if (ext === 'html' || ext === 'htm') return { ...base, kind: 'html', html: decodeText(buf) };
  if (ext === 'rtf') return { ...base, kind: 'text', text: rtfToText(buf) };
  if (ext === 'odt') return { ...base, kind: 'text', text: await parseOdt(buf) };
  if (ext === 'docx') {
    const mammoth = require('mammoth');
    const res = await mammoth.convertToHtml({ buffer: buf });
    let html = res.value, n = 0;
    const jobs = [];
    html = html.replace(/src="data:image\/([a-z0-9.+-]+);base64,([^"]+)"/gi, (_, type, b64) => {
      const token = `@@IMG${n++}@@`;
      const e = type.replace('jpeg', 'jpg').replace('svg+xml', 'svg').replace(/[^a-z0-9]/g, '');
      jobs.push(ctx.saveAsset(id, `image-${n}.${e}`, Buffer.from(b64, 'base64')).then((url) => [token, url]));
      return `src="${token}"`;
    });
    for (const [token, url] of await Promise.all(jobs)) html = html.replace(token, url);
    return { ...base, kind: 'html', html };
  }
  if (ext === 'pdf') return { ...base, kind: 'pages', pages: await parsePdf(buf, ctx.root) };
  if (ext === 'csv' || ext === 'tsv') return { ...base, kind: 'tables', sheets: [{ name: title, rows: parseCsv(decodeText(buf)).slice(0, 2000) }] };
  if (ext === 'xlsx' || ext === 'xlsm') {
    const sheets = await parseXlsx(buf);
    if (!sheets.length) throw new Error('Таблица пуста');
    return { ...base, kind: 'tables', sheets };
  }
  if (CODE.has(ext)) return { ...base, kind: 'code', text: decodeText(buf) };
  if (TEXT.has(ext) || !buf.subarray(0, 8192).includes(0)) return { ...base, kind: 'text', text: decodeText(buf) };
  throw new Error(`Формат .${ext || '?'} не поддерживается`);
}

module.exports = { importFile, decodeText, rtfToText, parseCsv, scanImages, parsePur2, VIDEO };
