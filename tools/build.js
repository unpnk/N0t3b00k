// Builds a portable Windows version: dist/N0t3b00k/N0t3b00k.exe (+ Electron runtime, app in resources/app).
// Uses the local Electron from node_modules — nothing is installed on the system drive.
//   .tools\node\node.exe tools\build.js [--vault <path>]   (--vault writes n0t3b00k.json so the build opens that vault)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const OUT = arg('--out') ? path.resolve(arg('--out')) : path.join(ROOT, 'dist', 'N0t3b00k'); // e.g. --out F:\N0t3b00k (SSD)
const APP = path.join(OUT, 'resources', 'app');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const log = (m) => console.log('[build] ' + m);
// plain recursive copy: fs.cpSync crashes Node on some cross-drive copies on Windows
function copyDir(src, dst) {
  const st = fs.statSync(src);
  if (!st.isDirectory()) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); return; }
  fs.mkdirSync(dst, { recursive: true });
  for (const d of fs.readdirSync(src, { withFileTypes: true })) copyDir(path.join(src, d.name), path.join(dst, d.name));
}

log(`N0t3b00k ${pkg.version}`);
// rebuild in place: everything goes except user data and the vault pointer
const KEEP = new Set(['vault', '.appdata', 'n0t3b00k.json']);
fs.mkdirSync(OUT, { recursive: true });
for (const name of fs.readdirSync(OUT)) if (!KEEP.has(name)) fs.rmSync(path.join(OUT, name), { recursive: true, force: true });

// 1. Electron runtime, renamed
copyDir(path.join(ROOT, 'node_modules', 'electron', 'dist'), OUT);
fs.rmSync(path.join(OUT, 'resources', 'default_app.asar'), { force: true });
fs.renameSync(path.join(OUT, 'electron.exe'), path.join(OUT, 'N0t3b00k.exe'));
log('runtime copied');

// 2. the app itself
const copy = (rel) => copyDir(path.join(ROOT, rel), path.join(APP, rel));
for (const rel of ['main.js', 'preload.js', 'src', 'lib', 'assets', 'docs', 'mcp']) copy(rel);
const { devDependencies, scripts, ...prod } = pkg;
prod.electron = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'electron', 'package.json'), 'utf8')).version; // lib/updater.js: an update must be made for the same Electron
fs.writeFileSync(path.join(APP, 'package.json'), JSON.stringify(prod, null, 2));
fs.copyFileSync(path.join(ROOT, 'package-lock.json'), path.join(APP, 'package-lock.json'));
log('app copied');

// 3. production dependencies only (from the local npm cache)
const NODE = path.join(ROOT, '.tools', 'node');
const env = { ...process.env, npm_config_cache: path.join(ROOT, '.tools', 'npm-cache'), TEMP: path.join(ROOT, '.tools', 'tmp'), TMP: path.join(ROOT, '.tools', 'tmp'), PATH: NODE + path.delimiter + process.env.PATH };
execFileSync(path.join(NODE, 'npm.cmd'), ['ci', '--omit=dev', '--prefer-offline', '--no-audit', '--no-fund'], { cwd: APP, env, stdio: 'inherit', shell: true });
fs.rmSync(path.join(APP, 'package-lock.json'), { force: true });
log('dependencies installed');

// 4. icon and version info on the exe
const rcedit = path.join(ROOT, 'node_modules', 'rcedit', 'bin', process.arch === 'ia32' ? 'rcedit.exe' : 'rcedit-x64.exe');
execFileSync(rcedit, [path.join(OUT, 'N0t3b00k.exe'), '--set-icon', path.join(ROOT, 'assets', 'icon.ico'),
  '--set-version-string', 'ProductName', 'N0t3b00k', '--set-version-string', 'FileDescription', '[N0t3b00k]',
  '--set-version-string', 'CompanyName', 'UNPNK', '--set-version-string', 'LegalCopyright', 'UNPNK x CLAUDE CODE',
  '--set-file-version', pkg.version, '--set-product-version', pkg.version]);
log('icon set');

// 5. optional: point the build at an existing vault / profile
const vault = arg('--vault');
if (vault) {
  const data = arg('--data') || path.join(path.dirname(path.resolve(vault)), '.appdata');
  fs.writeFileSync(path.join(OUT, 'n0t3b00k.json'), JSON.stringify({ vault: path.resolve(vault), data: path.resolve(data) }, null, 2));
  log(`uses vault ${path.resolve(vault)}`);
}
fs.writeFileSync(path.join(OUT, 'README.txt'), [
  `[N0t3b00k] ${pkg.version} · UNPNK × CLAUDE CODE`, '',
  'Запуск: N0t3b00k.exe. Программа портативная: ничего не устанавливает.',
  vault ? `Заметки: ${path.resolve(vault)} (см. n0t3b00k.json).` : 'Заметки и настройки лежат рядом: папки vault и .appdata.',
  'Автозапуск с Windows и старт в трее — C0NF1G → ОКНО.', '',
].join('\r\n'));

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((a, d) => a + (d.isDirectory() ? size(path.join(dir, d.name)) : fs.statSync(path.join(dir, d.name)).size), 0);
log(`done: ${OUT} (${Math.round(size(OUT) / 1048576)} MB)`);
