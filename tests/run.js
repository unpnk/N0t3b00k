// Importer tests: node tests/run.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const JSZip = require('jszip');
const { importFile, rtfToText, parseCsv, scanImages, decodeText } = require('../lib/importers');

const ROOT = path.join(__dirname, '..');
const TMP = path.join(ROOT, '.tools', 'tmp', 'tests');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
const saved = [];
let n = 0;
const ctx = {
  root: ROOT,
  newId: () => `0000000${++n}-aaaa-bbbb-cccc-000000000000`,
  saveAsset: async (id, name, data) => { saved.push({ id, name, size: data.length }); return `nb://vault/notes/${id}/assets/${name}`; },
};
const w = (name, data) => { const p = path.join(TMP, name); fs.writeFileSync(p, data); return p; };
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
}

function minimalPdf(text) {
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  const stream = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`;
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = '%PDF-1.4\n';
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

(async () => {
  console.log('importers');
  await t('utf8 / bom / utf16 / cp1251 decoding', () => {
    assert.strictEqual(decodeText(Buffer.from('привет')), 'привет');
    assert.strictEqual(decodeText(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('ok')])), 'ok');
    assert.strictEqual(decodeText(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('hi', 'utf16le')])), 'hi');
    assert.strictEqual(decodeText(Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2])), 'Привет');
  });
  await t('rtf: text, cyrillic \\u and \\\'xx, skipped groups', () => {
    const s = rtfToText(Buffer.from("{\\rtf1\\ansi\\ansicpg1251{\\fonttbl{\\f0 Arial;}}{\\*\\generator X;}\\f0 Hello \\b bold\\b0\\par \\'cf\\'f0\\'e8 \\u1084?\\u1080?\\u1088?\\par}", 'latin1'));
    assert.ok(s.includes('Hello bold'), s);
    assert.ok(s.includes('При мир'), JSON.stringify(s));
    assert.ok(!s.includes('Arial') && !s.includes('X;'));
  });
  await t('csv: quotes, delimiter detection', () => {
    assert.deepStrictEqual(parseCsv('a;b;c\n1;"x;y";"he said ""hi"""\n'), [['a', 'b', 'c'], ['1', 'x;y', 'he said "hi"']]);
    assert.deepStrictEqual(parseCsv('a,b\r\n1,2'), [['a', 'b'], ['1', '2']]);
  });
  await t('txt / md / code / html routing', async () => {
    assert.strictEqual((await importFile(w('a.txt', 'hello'), ctx)).kind, 'text');
    const md = await importFile(w('Заметка.md', '# T\n- [ ] x'), ctx);
    assert.strictEqual(md.kind, 'md'); assert.strictEqual(md.title, 'Заметка');
    assert.strictEqual((await importFile(w('a.json', '{"a":1}'), ctx)).kind, 'code');
    assert.strictEqual((await importFile(w('a.html', '<p>x</p>'), ctx)).kind, 'html');
    assert.strictEqual((await importFile(w('noext', 'plain text'), ctx)).kind, 'text');
  });
  await t('binary of unknown type is rejected', async () => {
    await assert.rejects(importFile(w('a.bin', Buffer.from([0, 1, 2, 0, 3])), ctx), /не поддерживается/);
  });
  await t('xlsx: shared strings, numbers, gaps, sheet names', async () => {
    const z = new JSZip();
    z.file('xl/workbook.xml', '<workbook><sheets><sheet name="Бюджет" sheetId="1"/></sheets></workbook>');
    z.file('xl/sharedStrings.xml', '<sst><si><t>Имя</t></si><si><t>Сумма</t></si><si><r><t>Сер</t></r><r><t>гей</t></r></si></sst>');
    z.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>42.5</v></c></row></sheetData></worksheet>');
    const r = await importFile(w('b.xlsx', await z.generateAsync({ type: 'nodebuffer' })), ctx);
    assert.strictEqual(r.kind, 'tables');
    assert.strictEqual(r.sheets[0].name, 'Бюджет');
    assert.deepStrictEqual(r.sheets[0].rows, [['Имя', '', 'Сумма'], ['Сергей', '', '42.5']]);
  });
  await t('odt: paragraphs', async () => {
    const z = new JSZip();
    z.file('content.xml', '<office:document-content><office:body><office:text><text:h>Заголовок</text:h><text:p>Один<text:s/>два &amp; три</text:p></office:text></office:body></office:document-content>');
    const r = await importFile(w('c.odt', await z.generateAsync({ type: 'nodebuffer' })), ctx);
    assert.strictEqual(r.text, 'Заголовок\nОдин два & три');
  });
  await t('docx via mammoth', async () => {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Жирный</w:t></w:r><w:r><w:t xml:space="preserve"> текст</w:t></w:r></w:p></w:body></w:document>');
    const r = await importFile(w('d.docx', await z.generateAsync({ type: 'nodebuffer' })), ctx);
    assert.strictEqual(r.kind, 'html');
    assert.ok(/<strong>Жирный<\/strong> текст/.test(r.html), r.html);
  });
  await t('pdf text extraction', async () => {
    const r = await importFile(w('e.pdf', minimalPdf('Hello PDF world')), ctx);
    assert.strictEqual(r.kind, 'pages');
    assert.strictEqual(r.pages.length, 1);
    assert.ok(r.pages[0].includes('Hello PDF world'), JSON.stringify(r.pages));
  });
  const png = fs.readFileSync(path.join(ROOT, 'assets', 'icon.png'));
  await t('image import stores asset', async () => {
    saved.length = 0;
    const r = await importFile(w('pic.png', png), ctx);
    assert.strictEqual(r.kind, 'image');
    assert.strictEqual(saved.length, 1);
    assert.strictEqual(saved[0].size, png.length);
  });
  await t('pureref .pur: finds embedded PNG and JPEG, keeps sizes, skips junk', async () => {
    // fake jpeg: SOI, SOF0 (h=20,w=30), SOS with stuffed bytes + RST, EOI
    const jpg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.alloc(14, 0x41),
      Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x14, 0x00, 0x1e, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]),
      Buffer.from([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0]), Buffer.alloc(600, 0x55), Buffer.from([0xff, 0x00, 0x12, 0xff, 0xd3, 0x34]),
      Buffer.from([0xff, 0xd9]),
    ]);
    const junk = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1, 0x7f, 0x7f]);
    const pur = Buffer.concat([Buffer.from('PureRef header 1.11 '), junk, Buffer.alloc(100, 7), png, Buffer.alloc(33, 1), jpg, Buffer.alloc(50, 2), png, Buffer.from('trailer')]);
    const found = scanImages(pur);
    assert.strictEqual(found.length, 3, JSON.stringify(found));
    assert.deepStrictEqual(found.map((f) => f.ext), ['png', 'jpg', 'png']);
    assert.strictEqual(found[0].end - found[0].start, png.length);
    assert.deepStrictEqual([found[1].w, found[1].h], [30, 20]);
    saved.length = 0;
    const r = await importFile(w('refs.pur', pur), ctx);
    assert.strictEqual(r.kind, 'board');
    assert.strictEqual(r.images.length, 3);
    assert.strictEqual(saved.length, 3);
  });
  await t('pureref without images is an error', async () => {
    await assert.rejects(importFile(w('empty.pur', Buffer.alloc(2000, 3)), ctx), /не найдено/);
  });
  const REAL_PUR = 'D:/3D/HELM_M/Helmet.pur';
  if (fs.existsSync(REAL_PUR)) await t('pureref 2.x real file: sqlite pages, layout, all images decode-ready', async () => {
    const { parsePur2 } = require('../lib/importers');
    const s = parsePur2(fs.readFileSync(REAL_PUR));
    assert.ok(s, 'parsed');
    assert.strictEqual(s.images.length, 128);
    assert.ok(s.items.length >= 120, 'placed ' + s.items.length);
    const ok = (im) => (im.ext === 'png' ? im.data[0] === 0x89 && im.data.subarray(-8, -4).toString() === 'IEND'
      : im.ext === 'webp' ? im.data.toString('latin1', 0, 4) === 'RIFF' && im.data.toString('latin1', 8, 12) === 'WEBP' && im.data.readUInt32LE(4) + 8 === im.data.length
        : im.data[0] === 0xff && im.data[1] === 0xd8 && im.data[im.data.length - 2] === 0xff && im.data[im.data.length - 1] === 0xd9);
    const bad = s.images.filter((im) => !ok(im)).map((im) => im.ext);
    assert.deepStrictEqual(bad, [], 'complete images');
    assert.ok(s.texts.some((x) => x.text === 'Рендеры'), 'text items');
    saved.length = 0;
    const r = await importFile(REAL_PUR, ctx);
    assert.strictEqual(r.kind, 'board'); assert.strictEqual(r.images.length, 128); assert.ok(r.placed.length >= 120);
  });

  console.log('own format .n0t3');
  await t('bundle import: new ids, assets saved, urls rewritten in text and board', async () => {
    const oldId = '11111111-2222-3333-4444-555555555555';
    const oldUrl = `nb://vault/notes/${oldId}/assets/${encodeURIComponent('ab12-фото.png')}`;
    const z = new JSZip();
    z.file('manifest.json', JSON.stringify({ format: 'n0t3b00k', version: 1, folder: 'Проект', notes: [
      { id: oldId, title: 'Общая заметка', mode: 'split', html: `<p>Привет</p><p><img src="${oldUrl}"></p>`, board: { items: [{ id: 'x1', type: 'image', src: oldUrl, x: 0, y: 0, w: 10, h: 10 }, { id: 'x2', type: 'sticky', x: 0, y: 0, w: 1, h: 1, text: 'ok' }] }, claude: true, created: 5, updated: 6 },
    ] }));
    z.file(`assets/${oldId}/ab12-фото.png`, png);
    saved.length = 0;
    const r = await importFile(w('share.n0t3', await z.generateAsync({ type: 'nodebuffer' })), ctx);
    assert.strictEqual(r.kind, 'bundle'); assert.strictEqual(r.folder, 'Проект'); assert.strictEqual(r.notes.length, 1);
    const nn = r.notes[0];
    assert.notStrictEqual(nn.id, oldId); assert.strictEqual(nn.mode, 'split'); assert.strictEqual(nn.claude, false, 'shared notes are private by default');
    assert.strictEqual(saved.length, 1); assert.strictEqual(saved[0].size, png.length);
    assert.ok(!nn.html.includes(oldId) && nn.html.includes(`nb://vault/notes/${nn.id}/assets/`), nn.html);
    assert.ok(nn.board.items[0].src.startsWith(`nb://vault/notes/${nn.id}/`), nn.board.items[0].src);
    assert.strictEqual(nn.board.items[1].text, 'ok');
  });
  await t('bundle: garbage zip rejected', async () => {
    const z = new JSZip(); z.file('manifest.json', '{"format":"other"}');
    await assert.rejects(importFile(w('bad.n0t3', await z.generateAsync({ type: 'nodebuffer' })), ctx), /не файл/);
  });

  console.log('shared (board format)');
  const NB = require('../src/js/shared.js');
  await t('outline -> tree with bound arrows', () => {
    const tree = NB.mdOutline('# Проект\n## Цели\n- рост\n  - SEO\n- [ ] релиз\n## Риски\nсроки горят\n', null);
    assert.strictEqual(tree.text, 'Проект');
    assert.deepStrictEqual(tree.children.map((c) => c.text), ['Цели', 'Риски']);
    assert.strictEqual(tree.children[0].children[0].children[0].text, 'SEO');
    assert.strictEqual(tree.children[0].children[1].text, '☐ релиз');
    const items = NB.treeToItems(tree);
    const nodes = items.filter((i) => i.type !== 'arrow'), arrows = items.filter((i) => i.type === 'arrow');
    assert.strictEqual(nodes.length, 7); assert.strictEqual(arrows.length, 6);
    assert.ok(arrows.every((a) => nodes.some((n) => n.id === a.from) && nodes.some((n) => n.id === a.to)));
    // no overlaps between nodes
    for (const a of nodes) for (const b of nodes) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `overlap ${a.text}/${b.text}`);
  });
  await t('compact ops: create, alias arrows, edit, delete cascades arrows', () => {
    let r = NB.applyOps({ items: [] }, '+ rect "Старт" @0,0 as=a\n+ sticky "Идея" @300,0 pink align=center as=b\n+ arrow a>b\n+ text "заметка"\nbad line');
    assert.strictEqual(r.created.length, 4); assert.strictEqual(r.errors.length, 1);
    const b = r.board.items.find((i) => i.text === 'Идея');
    assert.strictEqual(b.color, 'pink'); assert.strictEqual(b.align, 'center');
    const auto = r.board.items.find((i) => i.text === 'заметка'); assert.ok(auto.x > 300, 'auto placed right of content');
    const sid = '#' + NB.short(b.id);
    r = NB.applyOps(r.board, `~ ${sid} "Идея 2" @10,500 valign=bottom fs=30`);
    const b2 = r.board.items.find((i) => i.id === b.id);
    assert.deepStrictEqual([b2.text, b2.x, b2.y, b2.valign, b2.fs], ['Идея 2', 10, 500, 'bottom', 30]);
    r = NB.applyOps(r.board, `- ${sid}`);
    assert.ok(!r.board.items.some((i) => i.type === 'arrow'), 'arrow removed with its target');
    const c = NB.boardCompact(r.board);
    assert.ok(/^board: 2 items/.test(c) && c.includes('rect @0,0 200x110') && c.includes('"Старт"'), c);
  });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
})();
