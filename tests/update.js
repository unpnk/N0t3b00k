// Updates: node tests/update.js [path\to\N0t3b00k.exe]
// Without an exe: lib/updater.js on plain Node, against a fake GitHub and made-up archives (good ones and bad ones).
// With an exe: also the real thing on a throwaway copy of that build: found -> button -> files replaced -> the new version starts.
const fs = require('fs'); const path = require('path'); const http = require('http'); const crypto = require('crypto'); const assert = require('assert');
const { spawn } = require('child_process');
const JSZip = require('jszip'); const U = require('../lib/updater');
const T = path.join(__dirname, '..', '.tools', 'tmp', 'update-test'), EL = '45.0.0';
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } };
const sha = (b) => 'sha256:' + crypto.createHash('sha256').update(b).digest('hex');
const fake = { status: 200, release: null, file: Buffer.alloc(0), asked: [] };
const server = http.createServer((q, r) => {
  fake.asked.push(q);
  if (q.url.startsWith('/repos/')) { r.writeHead(fake.status, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(fake.release || {})); } else { r.writeHead(200, { 'Content-Length': fake.file.length }); r.end(fake.file); }
});
const zipOf = async (files) => { const z = new JSZip(); for (const [k, v] of Object.entries(files)) z.file(k, v); return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }); };
const appFiles = (version, electron = EL) => ({ 'package.json': JSON.stringify({ version, electron }), 'main.js': '// ' + version, 'preload.js': '', 'src/index.html': '<p>', 'node_modules/a/index.js': '1' });
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const API = `http://127.0.0.1:${server.address().port}`;
  const rel = (v, el, file, digest = sha(file)) => { fake.file = file; fake.status = 200; fake.release = { tag_name: 'v' + v, body: 'notes', assets: [{ name: `N0t3b00k-${v}-win64.zip`, browser_download_url: API + '/full', digest: sha(file) }, { name: `N0t3b00k-${v}-app-electron${el}.zip`, browser_download_url: API + '/app.zip', digest, size: file.length }] }; };
  const ask = (o = {}) => U.check({ fetch, repo: 'a/b', version: '1.6.0', electron: EL, api: API, from: API, ...o });
  const app = path.join(T, 'unit', 'app');
  const reset = () => { fs.rmSync(path.join(T, 'unit'), { recursive: true, force: true }); for (const [k, v] of Object.entries(appFiles('1.6.0'))) { fs.mkdirSync(path.dirname(path.join(app, k)), { recursive: true }); fs.writeFileSync(path.join(app, k), v); } };
  const now = () => JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8')).version;
  const refuses = async (data, version = '1.7.0') => { reset(); await assert.rejects(U.install({ data, appDir: app, version, electron: EL })); assert.strictEqual(now(), '1.6.0'); assert.ok(!fs.existsSync(app + '.new')); };

  await t('version order', () => { for (const [a, b, r] of [['1.10.0', '1.9.9', true], ['v1.6.1', '1.6.0', true], ['1.6.0', '1.6.0', false], ['1.5.9', '1.6.0', false], ['2.0.0-beta', '1.6.0', false], ['', '1.0.0', false]]) assert.strictEqual(U.newer(a, b), r, a + ' ' + b); });
  await t('repository from package.json', () => { assert.strictEqual(U.repoOf({ repository: 'github:me/N0t3b00k' }), 'me/N0t3b00k'); assert.strictEqual(U.repoOf({ repository: { url: 'git+https://github.com/me/x.git' } }), 'me/x'); assert.strictEqual(U.repoOf({}), null); assert.strictEqual(U.repoOf({ repository: 'https://evil.com/a/b' }), null); });
  const good = await zipOf(appFiles('1.7.0'));
  await t('new release found, nothing personal sent', async () => { rel('1.7.0', EL, good); fake.asked = []; const r = await ask(); assert.strictEqual(r.state, 'found'); assert.ok(r.file); assert.strictEqual(fake.asked[0].headers['user-agent'], 'N0t3b00k'); assert.ok(!fake.asked[0].headers.cookie); });
  await t('same version / no releases / error', async () => { rel('1.6.0', EL, good); assert.strictEqual((await ask()).state, 'latest'); fake.status = 404; assert.strictEqual((await ask()).state, 'latest'); fake.status = 403; await assert.rejects(ask()); assert.strictEqual((await ask({ repo: null })).state, 'off'); });
  await t('another Electron, no checksum or a foreign address -> by hand', async () => { rel('1.7.0', '46.0.0', good); assert.strictEqual((await ask()).file, null); rel('1.7.0', EL, good, null); assert.strictEqual((await ask()).file, null); rel('1.7.0', EL, good); assert.strictEqual((await ask({ from: 'https://github.com/' })).file, null); });
  await t('download checks the sum', async () => { rel('1.7.0', EL, good); let p = 0; const { file } = await ask(); assert.ok((await U.download({ fetch, file, onProgress: (x) => { p = x; } })).equals(good)); assert.strictEqual(p, 1); fake.file = Buffer.concat([good.subarray(0, 50), Buffer.from('x'), good.subarray(51)]); await assert.rejects(U.download({ fetch, file }), /checksum/); });
  await t('install swaps, keeps the old one, cleanup removes it', async () => { reset(); await U.install({ data: good, appDir: app, version: '1.7.0', electron: EL }); assert.strictEqual(now(), '1.7.0'); assert.ok(fs.existsSync(path.join(app + '.old', 'main.js'))); await U.cleanup(app); assert.ok(!fs.existsSync(app + '.old')); });
  await t('garbage, wrong version, wrong Electron, missing files -> untouched', async () => { await refuses(Buffer.from('not a zip')); await refuses(good, '1.8.0'); await refuses(await zipOf(appFiles('1.7.0', '46.0.0'))); const f = appFiles('1.7.0'); delete f['main.js']; await refuses(await zipOf(f)); });
  await t('a path that climbs out -> untouched', async () => { await refuses(await zipOf({ ...appFiles('1.7.0'), '../../evil.txt': 'x' })); assert.ok(!fs.existsSync(path.join(T, 'evil.txt')) && !fs.existsSync(path.join(T, 'unit', 'evil.txt'))); });
  await t('a file held open -> old version still in place', async () => { reset(); const h = fs.openSync(path.join(app, 'main.js'), 'r'); try { await U.install({ data: good, appDir: app, version: '1.7.0', electron: EL }).catch(() => {}); } finally { fs.closeSync(h); } assert.ok(['1.6.0', '1.7.0'].includes(now())); assert.ok(fs.existsSync(path.join(app, 'src', 'index.html'))); });

  const exe = process.argv[2] && path.resolve(process.argv[2]);
  if (exe) await t('real program updates itself', async () => {
    const copy = path.join(T, 'prog'), A = path.join(copy, 'resources', 'app');
    fs.rmSync(copy, { recursive: true, force: true });
    const cp = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const e of fs.readdirSync(a, { withFileTypes: true })) { if (['vault', '.appdata', 'n0t3b00k.json'].includes(e.name) && a === path.dirname(exe)) continue; const x = path.join(a, e.name), y = path.join(b, e.name); if (e.isDirectory()) cp(x, y); else fs.copyFileSync(x, y); } };
    cp(path.dirname(exe), copy);
    const pkgFile = path.join(A, 'package.json'), pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    pkg.repository = 'github:test/N0t3b00k'; fs.writeFileSync(pkgFile, JSON.stringify(pkg));
    const files = {}; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files[path.relative(A, p).split(path.sep).join('/')] = fs.readFileSync(p); } })(A);
    files['package.json'] = JSON.stringify({ ...pkg, version: '99.0.0' });
    rel('99.0.0', pkg.electron, await zipOf(files));
    const V = path.join(T, 'vault'); fs.rmSync(V, { recursive: true, force: true }); fs.mkdirSync(V, { recursive: true }); fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ onboarded: true, folders: [], keys: {} }));
    const start = (phase) => new Promise((done) => {
      const OUT = path.join(T, 'out-' + phase); fs.rmSync(OUT, { recursive: true, force: true });
      const p = spawn(path.join(copy, path.basename(exe)), [], { cwd: copy, timeout: 90000, env: { ...process.env, NB_SELFTEST: path.join(__dirname, `update.${phase}.js`), NB_SELFTEST_OUT: OUT, NB_SELFTEST_SLOT: '-upd', NB_UPDATE_API: API, NOTEBOOK_VAULT: V } });
      p.on('close', () => { const log = fs.existsSync(path.join(OUT, 'log.txt')) ? fs.readFileSync(path.join(OUT, 'log.txt'), 'utf8') : 'NO LOG'; done(log.split('\n').filter((l) => /"errors":\["|THROW|NO LOG|render gone/.test(l)).join('\n')); });
    });
    assert.strictEqual(await start('find'), '');
    assert.strictEqual(JSON.parse(fs.readFileSync(pkgFile, 'utf8')).version, '99.0.0'); assert.ok(fs.existsSync(A + '.old'));
    assert.strictEqual(await start('after'), '');
    assert.ok(!fs.existsSync(A + '.old'), 'old version not removed'); assert.ok(fs.readdirSync(path.join(V, 'notes')).length >= 1, 'notes lost');
    fs.rmSync(copy, { recursive: true, force: true });
  });
  server.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0;
})();
