// MCP server test: node tests/mcp.js  (uses a throwaway vault in .tools/tmp)
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const V = path.join(ROOT, '.tools', 'tmp', 'mcp-vault');
fs.rmSync(V, { recursive: true, force: true });
const mk = (n) => { fs.mkdirSync(path.join(V, 'notes', n.id), { recursive: true }); fs.writeFileSync(path.join(V, 'notes', n.id, 'note.json'), JSON.stringify(n)); };
fs.mkdirSync(V, { recursive: true });
fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ claude: true, folders: ['Работа', 'Общая'], claudeFolders: ['Общая'] }));
mk({ id: 'aaaaaaaa-0000-4000-8000-000000000001', title: 'План', folder: 'Работа', claude: true, created: 1, updated: 2, mode: 'text', html: '<h1>Цели</h1><ul><li>рост</li></ul>', md: '## Цели\n\n- рост\n- найм', board: { items: [] } });
mk({ id: 'cccccccc-0000-4000-8000-000000000003', private: true, enc: { iv: 'x', tag: 'y', data: 'z' } }); // encrypted private note
mk({ id: 'dddddddd-0000-4000-8000-000000000004', title: 'Из общей папки', folder: 'Общая', claude: false, created: 1, updated: 4, mode: 'text', html: '<p>видна через папку</p>', md: 'видна через папку', board: { items: [] } });
mk({ id: 'bbbbbbbb-0000-4000-8000-000000000002', title: 'Секрет', folder: '', claude: false, created: 1, updated: 3, mode: 'text', html: '<p>пароль</p>', md: 'пароль', board: { items: [] } });

const srv = spawn(process.execPath, [path.join(ROOT, 'mcp', 'server.js')], { env: { ...process.env, NOTEBOOK_VAULT: V } });
let buf = '', id = 0;
const waiting = new Map();
srv.stdout.on('data', (d) => {
  buf += d;
  let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m); } }
});
srv.stderr.on('data', (d) => process.stderr.write(d));
const rpc = (method, params) => new Promise((res) => { const k = ++id; waiting.set(k, res); srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, params }) + '\n'); });
const tool = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); return { text: r.result.content[0].text, err: !!r.result.isError }; };

let pass = 0, fail = 0;
const check2 = (c, m) => { if (!c) throw new Error(m); };
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message.split('\n').slice(0, 6).join('\n       ')); } };

(async () => {
  console.log('mcp server');
  await t('initialize + tools/list', async () => {
    const r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    assert.strictEqual(r.result.serverInfo.name, 'n0t3b00k');
    srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const l = await rpc('tools/list', {});
    assert.deepStrictEqual(l.result.tools.map((x) => x.name).sort(), ['nb_board', 'nb_board_outline', 'nb_create', 'nb_export', 'nb_folders', 'nb_html', 'nb_import', 'nb_list', 'nb_note', 'nb_private', 'nb_read', 'nb_search', 'nb_write_text']);
  });
  await t('privacy: private note invisible, unreadable, unsearchable', async () => {
    const l = await tool('nb_list', {});
    assert.ok(l.text.includes('План') && !l.text.includes('Секрет'), l.text);
    const r = await tool('nb_read', { id: 'bbbbbbbb' }); assert.ok(r.err, 'must refuse');
    check2(l.text.includes('Из общей папки'), 'note visible through a shared folder');
    const beat = JSON.parse(fs.readFileSync(path.join(V, 'claude', '.mcp-session.json'), 'utf8'));
    check2(beat.pid === srv.pid && Date.now() - beat.at < 15000, 'heartbeat file written');
    const p = await tool('nb_read', { id: 'cccccccc' }); assert.ok(p.err && !l.text.includes('cccccccc'), 'encrypted private note must stay invisible');
    const s = await tool('nb_search', { query: 'пароль' }); assert.ok(!s.text.includes('пароль'), s.text);
  });
  let created;
  await t('create note with outline mind map', async () => {
    const r = await tool('nb_create', { title: 'Схема', folder: 'Новая', markdown: '- [ ] задача', outline: '# Продукт\n## Фичи\n- доска\n- MCP\n## Баги\n- pur' });
    assert.ok(!r.err, r.text);
    created = r.text.match(/([0-9a-f]{8}) · Схема/)[1];
    const st = JSON.parse(fs.readFileSync(path.join(V, 'settings.json'), 'utf8'));
    assert.ok(st.folders.includes('Новая'));
    const rd = await tool('nb_read', { id: created });
    assert.ok(rd.text.includes('- [ ] задача') && /arrow #\w{6}>#\w{6}/.test(rd.text), rd.text);
  });
  await t('board ops via compact lines', async () => {
    const r = await tool('nb_board', { id: created, ops: '+ sticky "Новый" pink as=n\n+ ellipse "Цель" @0,600 as=g\n+ arrow n>g accent' });
    assert.ok(!r.err && /Созданы: #\w{6} sticky/.test(r.text), r.text);
    const rd = await tool('nb_read', { id: 'Схема', part: 'board' });
    assert.ok(rd.text.includes('"Новый"') && rd.text.includes('ellipse @0,600'), rd.text);
    assert.ok(!/ellipse[^\n]*align=center/.test(rd.text), 'defaults omitted');
    const sid = rd.text.match(/#(\w{6}) sticky @[-\d]+,[-\d]+ \d+x\d+ pink "Новый"/)[1];
    const e = await tool('nb_board', { id: created, ops: `~ #${sid} "Изменён" align=right\n- #zzzzzz` });
    assert.ok(e.text.includes('Ошибки') && e.text.includes('zzzzzz'), e.text);
    const rd2 = await tool('nb_read', { id: created, part: 'board' });
    assert.ok(rd2.text.includes('"Изменён"') && rd2.text.includes('align=right'), rd2.text);
  });
  await t('append text keeps board section separate', async () => {
    await tool('nb_write_text', { id: created, markdown: '## Итог\nготово' });
    const n = JSON.parse(fs.readFileSync(path.join(V, 'notes', fs.readdirSync(path.join(V, 'notes')).find((d) => d.startsWith(created)), 'note.json'), 'utf8'));
    assert.ok(n.html.includes('<h2>Итог</h2>') && n.md.indexOf('## Итог') < n.md.indexOf('```nb-board'), n.md);
    assert.strictEqual(n.claude, true);
  });
  await t('outline from note text', async () => {
    const r = await tool('nb_board_outline', { id: 'План' });
    assert.ok(/узлов: 4, стрелок: 3/.test(r.text), r.text); // План → Цели → рост, найм
  });
  await t('html attachments: create, list, read, overwrite, path in nb_read', async () => {
    const c = await tool('nb_html', { id: 'План', file: 'ad.html', create: true, content: '<!doctype html><p>v1</p>' });
    assert.ok(!c.err && /Создан и вложен: .*assets\/[0-9a-f]{6}-ad\.html/.test(c.text), c.text);
    const r = await tool('nb_html', { id: 'План' });
    assert.ok(r.text.includes('<p>v1</p>') && /ad\.html · 0 КБ/.test(r.text), r.text);
    const w = await tool('nb_html', { id: 'План', content: '<!doctype html><p>v2</p>' });
    assert.ok(!w.err, w.text);
    const r2 = await tool('nb_html', { id: 'План', file: 'ad.html' });
    assert.ok(r2.text.includes('<p>v2</p>'), r2.text);
    const rd = await tool('nb_read', { id: 'План', part: 'text' });
    assert.ok(/\[ad\.html\]\(assets\/[0-9a-f]{6}-ad\.html\)/.test(rd.text) && /assets: .*mcp-vault\/notes\/aaaaaaaa-[^ ]*\/assets\//.test(rd.text), rd.text);
    const no = await tool('nb_html', { id: 'bbbbbbbb' }); assert.ok(no.err, 'hidden note refused');
  });
  await t('board: a picture from a file path (copied in, sized from the file), short paths', async () => {
    const png = path.join(V, '..', 'mcp-pic.png');
    // a 300x150 PNG header is enough for the size reader
    const head = Buffer.alloc(33); head.writeUInt32BE(0x89504e47, 0); head.writeUInt32BE(0x0d0a1a0a, 4); head.writeUInt32BE(13, 8); head.write('IHDR', 12); head.writeUInt32BE(300, 16); head.writeUInt32BE(150, 20);
    fs.writeFileSync(png, head);
    const r = await tool('nb_board', { id: 'План', ops: `+ image "${png.replace(/\\/g, '/')}" @0,0 as=p` });
    assert.ok(!r.err && /Созданы: #\w{6} image/.test(r.text), r.text);
    const rd = await tool('nb_read', { id: 'План', part: 'board' });
    assert.ok(/image @0,0 300x150 assets\/[0-9a-f]{6}-mcp-pic\.png/.test(rd.text), rd.text);
    const bad = await tool('nb_board', { id: 'План', ops: '+ image "C:/nope/none.png"' }); assert.ok(bad.err, 'missing file is an error');
  });
  await t('paging: big boards come in parts', async () => {
    const ops = Array.from({ length: 70 }, (_, i) => `+ sticky "s${i}"`).join('\n');
    await tool('nb_board', { id: 'План', ops });
    const rd = await tool('nb_read', { id: 'План' });
    assert.ok(/… \d+ more: offset=60/.test(rd.text), rd.text.slice(-200));
    const p2 = await tool('nb_read', { id: 'План', part: 'board', offset: 60, limit: 20 });
    assert.ok(p2.text.includes('"s5') && !/more: offset/.test(p2.text) || /more: offset=80/.test(p2.text), p2.text.slice(-200));
  });
  await t('note actions: rename, move, pin, duplicate, trash, restore, mode', async () => {
    assert.ok(!(await tool('nb_note', { id: 'План', action: 'rename', value: 'План 2' })).err);
    assert.ok(!(await tool('nb_note', { id: 'План 2', action: 'move', value: 'Общая' })).err);
    assert.ok(!(await tool('nb_note', { id: 'План 2', action: 'pin' })).err);
    const d = await tool('nb_note', { id: 'План 2', action: 'duplicate' }); assert.ok(/Копия: \w{8} · План 2 \(копия\)/.test(d.text), d.text);
    const dup = d.text.match(/Копия: (\w{8})/)[1];
    const dr = await tool('nb_read', { id: dup, part: 'board' }); assert.ok(/assets\/[0-9a-f]{6}-mcp-pic\.png/.test(dr.text) && !dr.text.includes('aaaaaaaa'), 'copy owns its files');
    assert.ok(!(await tool('nb_note', { id: dup, action: 'trash' })).err);
    const tr = await tool('nb_list', { trash: true }); assert.ok(tr.text.includes('(копия)'), tr.text);
    assert.ok((await tool('nb_read', { id: dup })).err, 'trashed note is not readable');
    assert.ok(!(await tool('nb_note', { id: dup, action: 'restore' })).err);
    const m = await tool('nb_note', { id: 'План 2', action: 'mode', value: 'board' }); assert.ok(/· board ·/.test(m.text), m.text);
  });
  await t('folders: create, rename, delete', async () => {
    assert.ok(/есть/.test((await tool('nb_folders', { action: 'create', name: 'Проекты' })).text));
    assert.ok(/Общая.*открыта для ИИ/.test((await tool('nb_folders', {})).text));
    assert.ok(!(await tool('nb_folders', { action: 'rename', name: 'Проекты', to: 'Архив' })).err);
    assert.ok(!(await tool('nb_folders', { action: 'delete', name: 'Архив' })).err);
    assert.ok(!(await tool('nb_folders', {})).text.includes('Архив'));
  });
  await t('export md / n0t3 and import back', async () => {
    const e = await tool('nb_export', { id: 'План 2', format: 'md' }); assert.ok(/exports\/План 2\.md/.test(e.text), e.text);
    const md = fs.readFileSync(path.join(V, 'claude', 'exports', 'План 2.md'), 'utf8'); assert.ok(md.startsWith('# План 2') && md.includes('nb-board'), md.slice(0, 80));
    const z = await tool('nb_export', { folder: 'Общая', format: 'n0t3', path: path.join(V, '..', 'mcp-out') }); assert.ok(/mcp-out\/Общая\.n0t3/.test(z.text), z.text);
    const src = path.join(V, '..', 'mcp-in.md'); fs.writeFileSync(src, '# Импорт\n\n- раз\n- два');
    const i = await tool('nb_import', { path: src, folder: 'Входящие' }); assert.ok(/Импортировано:\n\w{8} · mcp-in · Входящие/.test(i.text), i.text);
    const b = await tool('nb_import', { path: path.join(V, '..', 'mcp-out', 'Общая.n0t3') }); assert.ok(/Импортировано:/.test(b.text) && !b.err, b.text);
  });
  await t('private notes need the running app (no bridge = clear refusal)', async () => {
    const p = await tool('nb_private', { action: 'list' }); assert.ok(p.err && /программ/.test(p.text), p.text);
  });
  await t('global switch off blocks everything', async () => {
    fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ claude: false }));
    const r = await tool('nb_list', {}); assert.ok(r.err && r.text.includes('выключен'), r.text);
  });
  console.log(`\n${pass} passed, ${fail} failed`);
  srv.stdin.end(); process.exitCode = fail ? 1 : 0;
})();
