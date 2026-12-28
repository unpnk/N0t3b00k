// [N0t3b00k] — main process. Everything (profile, cache, notes) lives next to the app, never on the system drive.
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu, Tray, nativeImage, globalShortcut, clipboard, ClipboardItem, screen, safeStorage, net } = require('electron');
// this Electron has the async clipboard: a picture goes in as a PNG blob inside a ClipboardItem
const clipImage = (img) => clipboard.write([new ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })]);
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const NB = require('./src/js/shared.js');
const crypto = require('crypto');
const { Readable } = require('stream');
const { importFile, VIDEO } = require('./lib/importers');
const NBShared = require('./src/js/shared.js');
const IosSync = require('./lib/ios-sync');
const Updater = require('./lib/updater');

const ROOT = __dirname;                                                     // code and assets
// Data lives next to the program: the project folder in development, the folder of N0t3b00k.exe in a build.
// An optional n0t3b00k.json there may point to another vault / profile: { "vault": "...", "data": "..." }.
const BASE = app.isPackaged ? path.dirname(process.execPath) : ROOT;
const PORTABLE = (() => { try { return JSON.parse(fs.readFileSync(path.join(BASE, 'n0t3b00k.json'), 'utf8')); } catch { return {}; } })();
// a path from n0t3b00k.json is used only if its drive exists on this computer (a copy sent to someone else falls back to local folders)
const fromBase = (p) => { if (!p) return null; const r = path.resolve(BASE, p); return fs.existsSync(path.parse(r).root) ? r : null; };
// self-tests get their own profile: they never touch the user's one and can run while the app is open
const TESTING = !!process.env.NB_SELFTEST;
const DATA = TESTING && process.env.NB_SELFTEST_OUT ? path.join(process.env.NB_SELFTEST_OUT, '..', 'ui-profile' + (process.env.NB_SELFTEST_SLOT || '')) : fromBase(PORTABLE.data) || path.join(BASE, '.appdata');
if (TESTING) { app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); app.commandLine.appendSwitch('disable-renderer-backgrounding'); }
// test windows open on the second monitor when there is one, and never take the focus
const testArea = () => { const p = screen.getPrimaryDisplay(); return (screen.getAllDisplays().find((d) => d.id !== p.id) || p).workArea; };
const VAULT = process.env.NOTEBOOK_VAULT ? path.resolve(process.env.NOTEBOOK_VAULT) : fromBase(PORTABLE.vault) || path.join(BASE, 'vault');
const START_HIDDEN = process.argv.includes('--hidden');
const NOTES = path.join(VAULT, 'notes');
const CLAUDE = path.join(VAULT, 'claude');
const CLAUDE_NOTES = path.join(CLAUDE, 'notes');
const INBOX = path.join(CLAUDE, 'inbox');
const SETTINGS = path.join(VAULT, 'settings.json');
const WINSTATE = path.join(DATA, 'window.json');
const LOCK = path.join(VAULT, 'lock.json');

fs.mkdirSync(DATA, { recursive: true });
app.setPath('userData', DATA);
app.setPath('sessionData', DATA);
app.setPath('crashDumps', path.join(DATA, 'crash'));
app.setAppLogsPath(path.join(DATA, 'logs'));
app.setName('N0t3b00k');
app.setAppUserModelId('unpnk.n0t3b00k');

protocol.registerSchemesAsPrivileged([{ scheme: 'nb', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif', html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
  css: 'text/css', js: 'text/javascript', json: 'application/json', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf' };
// a playable preview gets ad-SDK stubs (mraid / dapi / window.open) injected right after its doctype
const PLAYABLE_STUB = "<script>/* [N0t3b00k] playable preview: stubs for ad SDKs; CTA clicks are reported to the viewer, nothing opens */\n(function(){var post=function(t,d){try{parent.postMessage({__nb:1,t:t,d:d},'*')}catch(e){}};var L={};\nvar size=function(){return{width:innerWidth,height:innerHeight}};var fire=function(e,a){(L[e]||[]).slice().forEach(function(f){try{f.apply(null,a||[])}catch(x){}})};\nwindow.mraid={getVersion:function(){return'3.0'},getState:function(){return'default'},isViewable:function(){return true},getPlacementType:function(){return'interstitial'},\naddEventListener:function(e,f){(L[e]=L[e]||[]).push(f)},removeEventListener:function(e,f){L[e]=(L[e]||[]).filter(function(x){return x!==f})},\nopen:function(u){post('cta',String(u||''))},close:function(){post('close','')},expand:function(){},useCustomClose:function(){},unload:function(){post('close','')},\ngetMaxSize:size,getScreenSize:size,getCurrentPosition:function(){var s=size();return{x:0,y:0,width:s.width,height:s.height}},getDefaultPosition:function(){var s=size();return{x:0,y:0,width:s.width,height:s.height}},\nsupports:function(){return false},setOrientationProperties:function(){},getOrientationProperties:function(){return{allowOrientationChange:true,forceOrientation:'none'}},isAudioMuted:function(){return false}};\nwindow.dapi={isReady:function(){return true},addEventListener:function(e,f){(L['d_'+e]=L['d_'+e]||[]).push(f)},removeEventListener:function(){},\nopenStoreUrl:function(){post('cta','store')},getScreenSize:size,isViewable:function(){return true},getAudioVolume:function(){return 1}};\nwindow.open=function(u){post('cta',String(u||''));return null};\nwindow.addEventListener('error',function(e){post('error',String(e.message||e))});\nvar go=function(){fire('ready');fire('viewableChange',[true]);fire('stateChange',['default']);fire('d_viewableChange',[{isViewable:true}]);fire('d_adResized',[size()])};\nsetTimeout(go,60);window.addEventListener('resize',function(){fire('sizeChange',[innerWidth,innerHeight]);fire('d_adResized',[size()])});post('loaded','')})();</script>";

const ID_RE = /^[a-f0-9-]{8,40}$/i;
const okId = (id) => typeof id === 'string' && ID_RE.test(id);
const newId = () => crypto.randomUUID();

async function writeAtomic(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, data);
  await fsp.rename(tmp, file);
}
async function readJson(file, fallback) {
  try { return JSON.parse(await fsp.readFile(file, 'utf8')); } catch { return fallback; }
}

async function saveAsset(id, name, data) {
  if (!okId(id)) throw new Error('bad id');
  const ext = (path.extname(name).slice(1).toLowerCase().replace(/[^a-z0-9]/g, '') || 'png').slice(0, 5);
  const stem = path.basename(name, path.extname(name)).replace(/[^\wЀ-ӿ-]+/g, '_').slice(0, 40) || 'image';
  const fname = `${crypto.randomBytes(3).toString('hex')}-${stem}.${ext}`;
  const dir = path.join(NOTES, id, 'assets');
  await fsp.mkdir(dir, { recursive: true });
  if (typeof data === 'string') await fsp.copyFile(data, path.join(dir, fname)); // a source path: copy, never load big videos into memory
  else await fsp.writeFile(path.join(dir, fname), data);
  return `nb://vault/notes/${id}/assets/${encodeURIComponent(fname)}`;
}
const copyAsset = (id, src) => saveAsset(id, path.basename(src), src);

// ---------- private notes: AES-256-GCM, key from scrypt(password); the key lives only in memory ----------
let lockKey = null;
const kdf = (pw, salt) => new Promise((res, rej) => crypto.scrypt(String(pw), salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
const seal = (key, text) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
};
const unseal = (key, o) => {
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
  d.setAuthTag(Buffer.from(o.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(o.data, 'base64')), d.final()]).toString('utf8');
};
async function readPrivate(key) {
  const out = [];
  for (const d of await fsp.readdir(NOTES, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory() || !okId(d.name)) continue;
    const n = await readJson(path.join(NOTES, d.name, 'note.json'), null);
    if (!n || !n.private || !n.enc) continue;
    try { const p = JSON.parse(unseal(key, n.enc)); if (p.id === d.name) out.push({ ...NB.healNote(p), private: true }); } catch {}
  }
  return out;
}

// in self-test mode save dialogs resolve to the test output folder
const saveDialog = (opts) => (process.env.NB_SELFTEST
  ? Promise.resolve({ canceled: false, filePath: path.join(process.env.NB_SELFTEST_OUT || DATA, path.basename(opts.defaultPath)) })
  : dialog.showSaveDialog(win, opts));

// ---------- window ----------
let win = null;
let closing = false;

async function createWindow() {
  const st = TESTING ? { width: 1280, height: 820, x: testArea().x + 20, y: testArea().y + 20 } : await readJson(WINSTATE, {});
  win = new BrowserWindow({
    width: st.width || 1280, height: st.height || 820, x: st.x, y: st.y,
    minWidth: 380, minHeight: 300,
    frame: false, show: false, backgroundColor: '#F5F5F3',
    icon: path.join(ROOT, 'assets', 'icon.png'),
    alwaysOnTop: !!st.pinned,
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true,
    },
  });
  if (st.pinned) win.setAlwaysOnTop(true, 'floating');
  // maximize() also shows a hidden window: on a tray start (autostart) it waits until the window is opened
  if (st.maximized) { if (START_HIDDEN && !process.env.NB_SELFTEST) win.once('show', () => win.maximize()); else win.maximize(); }
  // show as soon as the page has loaded (ready-to-show can lag by seconds); the window background matches the theme
  let shown = false;
  const reveal = () => { if (shown || !win || win.isDestroyed()) return; shown = true; if (TESTING) { win.setIgnoreMouseEvents(true); /* a stray click of the user must not land in a test */ win.showInactive(); if (process.env.NB_SELFTEST_SIZE) win.setSize(...process.env.NB_SELFTEST_SIZE.split('x').map(Number)); win.webContents.focus(); return; } if (START_HIDDEN) return; win.show(); };
  win.once('ready-to-show', reveal);
  win.webContents.once('did-finish-load', () => setTimeout(reveal, 60));
  if (process.env.NB_SELFTEST) runSelftest(win, process.env.NB_SELFTEST, process.env.NB_SELFTEST_OUT || path.join(DATA, 'selftest'));
  win.loadFile(path.join(ROOT, 'src', 'index.html'));

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  try { win.webContents.session.setSpellCheckerLanguages(['ru', 'en-US']); } catch {}
  // misspelled word under the right click: suggestions go to the editor's own popup
  win.webContents.on('context-menu', (_e, p) => {
    if (p.misspelledWord) win.webContents.send('spell:menu', { word: p.misspelledWord, suggestions: (p.dictionarySuggestions || []).slice(0, 5) });
  });
  win.on('maximize', () => win.webContents.send('win:state', { maximized: true }));
  win.on('unmaximize', () => win.webContents.send('win:state', { maximized: false }));

  win.on('close', (e) => {
    if (closing) return;
    e.preventDefault();
    if (prefs.closeToTray && !quitting && tray) { win.hide(); return; }
    closing = true;
    const b = win.getNormalBounds();
    try { fs.writeFileSync(WINSTATE, JSON.stringify({ ...b, maximized: win.isMaximized(), pinned: win.isAlwaysOnTop() })); } catch {}
    win.webContents.send('app:flush'); // renderer saves pending edits, then answers 'app:flushed'
    setTimeout(() => { if (win && !win.isDestroyed()) win.destroy(); }, 2500);
  });
  win.on('closed', () => { win = null; if (quick && !quick.isDestroyed()) quick.destroy(); });
}
const showMain = () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); };

// ---------- tray + quick note ----------
let tray = null, quick = null, quitting = false;
let prefs = { closeToTray: false, quickKey: 'Control+Alt+N', lang: 'ru' };
const TR = (ru, en) => (prefs.lang === 'en' ? en : ru);
function makeTray() {
  try {
    const img = nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('[N0t3b00k]');
    const menu = () => Menu.buildFromTemplate([
      { label: TR('Открыть [N0t3b00k]', 'Open [N0t3b00k]'), click: showMain },
      { label: `${TR('Быстрая заметка', 'Quick note')}${prefs.quickKey ? '   ' + prefs.quickKey.replace('Control', 'Ctrl') : ''}`, click: openQuick },
      { type: 'separator' },
      { label: TR('Выход', 'Quit'), click: () => { quitting = true; if (win) win.close(); else app.quit(); } },
    ]);
    tray.setContextMenu(menu());
    tray.on('click', showMain);
    tray.refresh = () => tray.setContextMenu(menu());
  } catch { tray = null; }
}
function registerQuickKey() {
  globalShortcut.unregisterAll();
  if (!prefs.quickKey) return true;
  try { return globalShortcut.register(prefs.quickKey, openQuick); } catch { return false; }
}
function openQuick() {
  if (quick && !quick.isDestroyed()) { quick.show(); quick.focus(); quick.webContents.send('quick:reset'); return quick; }
  const area = TESTING ? testArea() : screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const W = 460, H = 330;
  quick = new BrowserWindow({
    width: W, height: H, x: Math.round(area.x + (area.width - W) / 2), y: Math.round(area.y + area.height * 0.22),
    frame: false, resizable: false, minimizable: false, maximizable: false, alwaysOnTop: true, skipTaskbar: true, show: false,
    transparent: true, backgroundColor: '#00000000', icon: path.join(ROOT, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  quick.setAlwaysOnTop(true, 'floating');
  quick.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  quick.webContents.on('will-navigate', (e) => e.preventDefault());
  quick.once('ready-to-show', () => { if (TESTING) quick.showInactive(); else { quick.show(); quick.focus(); } });
  quick.on('closed', () => { quick = null; });
  quick.loadFile(path.join(ROOT, 'src', 'quick.html'));
  return quick;
}
ipcMain.handle('app:prefs', (_e, p) => {
  prefs = { closeToTray: !!(p && p.closeToTray), quickKey: p && typeof p.quickKey === 'string' ? p.quickKey : '', lang: p && p.lang === 'en' ? 'en' : 'ru' };
  const ok = registerQuickKey();
  if (tray && tray.refresh) tray.refresh();
  return ok;
});
ipcMain.handle('quick:info', async () => {
  const s = (await readJson(SETTINGS, {})) || {};
  return { theme: s.theme || 'paper', font: s.font || 'sans', lang: s.lang || 'ru', folders: Array.isArray(s.folders) ? s.folders : [] };
});
ipcMain.handle('quick:save', async (_e, { text, folder }) => {
  const src = String(text || '').replace(/\r\n?/g, '\n').trim();
  if (!src) return null;
  const lines = src.split('\n');
  const title = lines[0].replace(/^#+\s*/, '').trim().slice(0, 200) || 'Быстрая заметка';
  const body = lines.slice(1).join('\n').trim();
  const now = Date.now();
  const f = String(folder || '').trim().slice(0, 40);
  const note = { id: newId(), title, folder: f, pinned: false, deleted: null, claude: false, created: now, updated: now, mode: 'text',
    html: body ? NBShared.mdToHtml(body) : '<p><br></p>', board: { items: [] }, md: body };
  const json = JSON.stringify(note);
  ownWrites.set(note.id, sha1(json));
  await writeAtomic(path.join(NOTES, note.id, 'note.json'), json);
  if (win && !win.isDestroyed()) win.webContents.send('note:quick', note);
  return { id: note.id, title, folder: f };
});
ipcMain.handle('quick:close', () => { if (quick && !quick.isDestroyed()) quick.hide(); });
ipcMain.handle('quick:open', () => { openQuick(); });
// ---------- start with Windows ----------
const loginArgs = (hidden) => [...(app.isPackaged ? [] : [ROOT]), ...(hidden ? ['--hidden'] : [])];
// On Windows autostart is a Task Scheduler task "at logon" for the current user (no admin rights): Windows once skipped
// the Run-key entry at logon while running the others. The task waits 10 s after logon, never stops by itself
// (the scheduler's default limit is 72 h) and ignores battery rules. Other systems keep Electron's login items.
// Self-tests never touch the real system: they get a pretend switch (a test once wiped the user's real entry).
const { execFile } = require('child_process');
const TASK = app.isPackaged ? 'N0t3b00k' : 'N0t3b00k (dev)';
const schtasks = (args) => new Promise((resolve) => execFile('schtasks', args, { windowsHide: true, encoding: 'utf8' }, (err, out) => resolve(err ? null : String(out || ''))));
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function taskXml() {
  const user = `${process.env.USERDOMAIN || ''}${process.env.USERDOMAIN ? '\\' : ''}${process.env.USERNAME || require('os').userInfo().username}`;
  const args = [...loginArgs(true)].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>[N0t3b00k]: start in the tray at logon</Description></RegistrationInfo>
  <Triggers><LogonTrigger><Enabled>true</Enabled><UserId>${xmlEsc(user)}</UserId><Delay>PT10S</Delay></LogonTrigger></Triggers>
  <Principals><Principal id="Author"><UserId>${xmlEsc(user)}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><ExecutionTimeLimit>PT0S</ExecutionTimeLimit><StartWhenAvailable>true</StartWhenAvailable><Enabled>true</Enabled></Settings>
  <Actions Context="Author"><Exec><Command>${xmlEsc(process.execPath)}</Command><Arguments>${xmlEsc(args)}</Arguments><WorkingDirectory>${xmlEsc(path.dirname(process.execPath))}</WorkingDirectory></Exec></Actions>
</Task>`;
}
// the old Run-key entries (both variants) are removed whenever the task is set or cleared
const clearRunKey = () => { for (const h of [false, true]) try { app.setLoginItemSettings({ openAtLogin: false, path: process.execPath, args: loginArgs(h) }); } catch {} };
const runKeyOn = () => [false, true].some((h) => { try { return app.getLoginItemSettings({ path: process.execPath, args: loginArgs(h) }).openAtLogin; } catch { return false; } });
async function setTask(on) {
  if (!on) { await schtasks(['/Delete', '/TN', TASK, '/F']); return; }
  const f = path.join(DATA, 'autostart-task.xml');
  fs.writeFileSync(f, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(taskXml(), 'utf16le')]));
  await schtasks(['/Create', '/TN', TASK, '/XML', f, '/F']);
  try { fs.rmSync(f, { force: true }); } catch {}
}
// "on" only when the task exists and starts this very exe (a copy moved elsewhere counts as off)
async function taskOn() {
  const out = await schtasks(['/Query', '/TN', TASK, '/XML']);
  return !!out && out.toLowerCase().includes(xmlEsc(process.execPath).toLowerCase());
}
let fakeAutostart = false;
async function autostartOn() {
  if (process.env.NB_SELFTEST) return fakeAutostart;
  if (process.platform !== 'win32') return runKeyOn();
  return taskOn();
}
ipcMain.handle('app:autostart', async (_e, { on } = {}) => {
  if (process.env.NB_SELFTEST) { fakeAutostart = !!on; return fakeAutostart; }
  if (process.platform !== 'win32') {
    clearRunKey();
    if (on) app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args: loginArgs(true) });
    return runKeyOn();
  }
  clearRunKey();
  await setTask(!!on);
  return taskOn();
});
ipcMain.handle('win:full', (_e, on) => { win.setFullScreen(!!on); return win.isFullScreen() || !!on; });
ipcMain.handle('win:tray', () => { if (tray) win.hide(); else win.minimize(); return !!tray; });
ipcMain.handle('spell:replace', (_e, w) => { if (win) win.webContents.replaceMisspelling(String(w || '')); return true; });
ipcMain.handle('spell:add', (_e, w) => { try { win.webContents.session.addWordToSpellCheckerDictionary(String(w || '')); } catch {} return true; });
ipcMain.handle('clip:write', async (_e, text) => { await clipboard.writeText(String(text || '').slice(0, 5000000)); return true; });
ipcMain.handle('clip:read', async () => {
  // clipboard calls are async in some Electron builds and readHTML may be missing: await everything, fall back to read('text/html')
  let html = '', text = '';
  try { html = String((await (typeof clipboard.readHTML === 'function' ? clipboard.readHTML() : clipboard.read('text/html'))) || ''); } catch {}
  try { text = String((await clipboard.readText()) || ''); } catch {}
  return { html, text };
});

// ---------- iPhone Notes through the user's own Gmail ----------
// The account lives in .appdata (this computer, this Windows user), never in the vault: it is not exported, not shared
// with colleagues and not visible to Claude. The app password is encrypted with Windows DPAPI (safeStorage).
const IOS = path.join(DATA, 'ios-account.json');
let iosBusy = false;
const iosHuman = (e) => {
  const m = String((e && (e.responseText || e.message)) || e);
  if ((e && e.authenticationFailed) || /AUTHENTICATIONFAILED|Invalid credentials|Application-specific password/i.test(m)) return 'GMAIL НЕ ПРИНЯЛ ПАРОЛЬ. НУЖЕН «ПАРОЛЬ ПРИЛОЖЕНИЯ», А НЕ ОБЫЧНЫЙ ПАРОЛЬ';
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|getaddrinfo/i.test(m)) return 'НЕТ СВЯЗИ С IMAP.GMAIL.COM';
  if (/IMAP.*disabled|not enabled/i.test(m)) return 'В GMAIL ВЫКЛЮЧЕН IMAP';
  return m.slice(0, 120).toUpperCase();
};
async function iosAccount() {
  const a = await readJson(IOS, null);
  if (!a) return null;
  let pass = '';
  try { pass = safeStorage.decryptString(Buffer.from(a.pass, 'base64')); } catch {}
  return { ...a, pass };
}
ipcMain.handle('ios:status', async () => {
  const a = await readJson(IOS, null);
  return a ? { connected: true, email: a.email, mailbox: a.mailbox, lastSync: a.lastSync || 0, count: Object.keys(a.map || {}).length }
    : { connected: false, secure: safeStorage.isEncryptionAvailable() };
});
ipcMain.handle('ios:connect', async (_e, { email, pass } = {}) => {
  email = String(email || '').trim().toLowerCase(); pass = String(pass || '').replace(/\s+/g, '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || pass.length < 8) return { ok: false, error: 'ВВЕДИТЕ GMAIL И ПАРОЛЬ ПРИЛОЖЕНИЯ' };
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'WINDOWS НЕ ДАЁТ ЗАШИФРОВАТЬ ПАРОЛЬ' };
  try {
    const r = await IosSync.testLogin({ email, pass });
    await writeAtomic(IOS, JSON.stringify({ email, pass: safeStorage.encryptString(pass).toString('base64'), mailbox: r.mailbox, map: {}, lastSync: 0 }));
    return { ok: true, mailbox: r.mailbox };
  } catch (e) { return { ok: false, error: iosHuman(e) }; }
});
ipcMain.handle('ios:disconnect', async () => { await fsp.rm(IOS, { force: true }); return true; });
ipcMain.handle('ios:sync', async (_e, { notes } = {}) => {
  if (iosBusy) return { ok: false, error: 'УЖЕ ИДЁТ' };
  const a = await iosAccount();
  if (!a || !a.pass) return { ok: false, error: 'IPHONE НЕ ПОДКЛЮЧЁН' };
  iosBusy = true;
  try {
    const plan = await IosSync.sync(a, (notes || []).filter((n) => okId(n.id)), a.map || {});
    const conv = (x) => ({ ...x, html: IosSync.fromApple(x.html, x.title) });
    const { pass, ...rest } = a;
    await writeAtomic(IOS, JSON.stringify({ ...rest, pass: (await readJson(IOS, {})).pass, map: plan.map, lastSync: Date.now() }));
    return { ok: true, create: plan.create.map(conv), update: plan.update.map(conv), conflicts: plan.conflicts.map(conv), trash: plan.trash,
      pushed: plan.push.length + plan.replace.length, removed: plan.removeRemote.length };
  } catch (e) { return { ok: false, error: iosHuman(e) }; } finally { iosBusy = false; }
});
// after the app stored (sanitized) notes coming from the phone, remember their hashes so they are not pushed back
ipcMain.handle('ios:mark', async (_e, list) => {
  const a = await readJson(IOS, null); if (!a) return false;
  for (const n of list || []) if (a.map && a.map[n.id]) a.map[n.id].hash = IosSync.hashNote(n);
  await writeAtomic(IOS, JSON.stringify(a));
  return true;
});

// ---------- is a Claude Code session with our MCP server running right now? ----------
// how Claude Code starts our MCP server: the portable node in dev, the app's own exe (as plain node) in the build
function mcpInfo() {
  const server = path.join(ROOT, 'mcp', 'server.js');
  const devNode = path.join(ROOT, '.tools', 'node', 'node.exe');
  const useDev = !app.isPackaged && fs.existsSync(devNode);
  const env = { NOTEBOOK_VAULT: VAULT };
  if (!useDev) env.ELECTRON_RUN_AS_NODE = '1';
  return { command: useDev ? devNode : process.execPath, args: [server], env };
}
const MCP_BEAT = path.join(VAULT, 'claude', '.mcp-session.json');
function claudeOnline() {
  try {
    const b = JSON.parse(fs.readFileSync(MCP_BEAT, 'utf8'));
    if (Date.now() - b.at > 35000) return false;
    try { process.kill(b.pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
  } catch { return false; }
}
ipcMain.handle('claude:online', () => claudeOnline());
ipcMain.handle('win:show', () => { showMain(); return true; });
// which AI is connected right now (written by the MCP server from its client info)
ipcMain.handle('claude:client', () => { try { return JSON.parse(fs.readFileSync(MCP_BEAT, 'utf8')).client || ''; } catch { return ''; } });

// ---------- bridge for private notes: the MCP server asks, the app asks the user for the password, then answers ----------
// a local named pipe; the token in vault/claude/.bridge.json keeps other programs from talking to it by accident
const BRIDGE = path.join(VAULT, 'claude', '.bridge.json');
const aiWaits = new Map(); let aiSeq = 0;
ipcMain.on('ai:res', (_e, { rid, result, error }) => { const w = aiWaits.get(rid); if (w) { aiWaits.delete(rid); w({ result, error }); } });
function startBridge() {
  const token = crypto.randomBytes(16).toString('hex');
  const pipe = process.platform === 'win32' ? `\\\\.\\pipe\\n0t3b00k-${process.pid}-${crypto.randomBytes(4).toString('hex')}` : path.join(require('os').tmpdir(), `n0t3b00k-${process.pid}.sock`);
  const srv = require('net').createServer((sock) => {
    let buf = '';
    sock.on('error', () => {});
    sock.on('data', async (d) => {
      buf += d; const i = buf.indexOf('\n'); if (i < 0) return;
      let req; try { req = JSON.parse(buf.slice(0, i)); } catch { sock.end(JSON.stringify({ error: 'bad request' }) + '\n'); return; }
      if (req.token !== token) { sock.end(JSON.stringify({ error: 'bad token' }) + '\n'); return; }
      if (!win || win.isDestroyed()) { sock.end(JSON.stringify({ error: 'окно программы закрыто' }) + '\n'); return; }
      const rid = ++aiSeq;
      const res = await new Promise((resolve) => { aiWaits.set(rid, resolve); win.webContents.send('ai:req', { rid, op: String(req.op || ''), args: req.args || {}, client: String(req.client || '') }); setTimeout(() => { if (aiWaits.delete(rid)) resolve({ error: 'нет ответа' }); }, 115000); });
      sock.end(JSON.stringify(res) + '\n');
    });
  });
  srv.listen(pipe, () => { try { fs.mkdirSync(path.dirname(BRIDGE), { recursive: true }); fs.writeFileSync(BRIDGE, JSON.stringify({ pipe, token, pid: process.pid })); } catch {} });
  srv.on('error', () => {});
  app.on('will-quit', () => { try { const b = JSON.parse(fs.readFileSync(BRIDGE, 'utf8')); if (b.pid === process.pid) fs.rmSync(BRIDGE, { force: true }); } catch {} });
}
let lastOnline = null;
setInterval(() => { const o = claudeOnline(); if (o !== lastOnline && win && !win.isDestroyed()) win.webContents.send('claude:online', o); lastOnline = o; }, 4000).unref();

// ---------- lock IPC ----------
// lock.json v2: a random data key (DEK) encrypts the notes; it is stored twice — wrapped by the password
// and wrapped by the code phrase. The phrase can therefore reset a forgotten password without touching notes.
// v1 (key = scrypt(password)) is upgraded in place: that key simply becomes the DEK.
const normPhrase = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const wrap = async (secret, dek) => { const salt = crypto.randomBytes(16); return { salt: salt.toString('base64'), wrap: seal(await kdf(secret, salt), dek.toString('base64')) }; };
const unwrap = async (secret, w) => { try { return Buffer.from(unseal(await kdf(secret, Buffer.from(w.salt, 'base64')), w.wrap), 'base64'); } catch { return null; } };
async function keyFromPassword(l, pw) {
  if (!l) return null;
  if (l.v === 2) return unwrap(pw, l.pw);
  const key = await kdf(pw, Buffer.from(l.salt, 'base64'));
  try { return unseal(key, l.check) === 'n0t3b00k' ? key : null; } catch { return null; }
}
const writeLock = async (dek, pw, phrase, q) => writeAtomic(LOCK, JSON.stringify({ v: 2, kdf: 'scrypt', N: 1 << 15, pw: await wrap(pw, dek), ph: { ...(await wrap(normPhrase(phrase), dek)), ...(Number.isInteger(q) ? { q } : {}) } }));
const lockInfo = async () => { const l = await readJson(LOCK, null); return { set: !!l, open: !!lockKey, phrase: !!(l && l.v === 2), q: l && l.ph && Number.isInteger(l.ph.q) ? l.ph.q : null }; };
ipcMain.handle('lock:status', lockInfo);
ipcMain.handle('lock:setup', async (_e, { pw, phrase, q } = {}) => {
  if (fs.existsSync(LOCK)) throw new Error('already set');
  if (String(pw || '').length < 4 || normPhrase(phrase).length < (Number.isInteger(q) ? 3 : 8)) return { ok: false, error: 'short' };
  const dek = crypto.randomBytes(32);
  await writeLock(dek, pw, phrase, q);
  lockKey = dek;
  return { ok: true, notes: [] };
});
ipcMain.handle('lock:unlock', async (_e, pw) => {
  const l = await readJson(LOCK, null);
  if (!l) return { ok: false, error: 'none' };
  const key = await keyFromPassword(l, pw);
  if (!key) return { ok: false };
  lockKey = key;
  return { ok: true, notes: await readPrivate(key), needPhrase: l.v !== 2 };
});
// add (or replace) the code phrase; the current password must be given again
ipcMain.handle('lock:phrase', async (_e, { pw, phrase, q } = {}) => {
  const l = await readJson(LOCK, null);
  const key = await keyFromPassword(l, pw);
  if (!key || normPhrase(phrase).length < (Number.isInteger(q) ? 3 : 8)) return { ok: false };
  await writeLock(key, pw, phrase, q);
  lockKey = key;
  return { ok: true };
});
ipcMain.handle('lock:checkPhrase', async (_e, phrase) => {
  const l = await readJson(LOCK, null);
  return !!(l && l.v === 2 && (await unwrap(normPhrase(phrase), l.ph)));
});
// forgotten password: the phrase unwraps the data key, a new password wraps it again
ipcMain.handle('lock:reset', async (_e, { phrase, pw } = {}) => {
  const l = await readJson(LOCK, null);
  if (!l || l.v !== 2 || String(pw || '').length < 4) return { ok: false };
  const dek = await unwrap(normPhrase(phrase), l.ph);
  if (!dek) return { ok: false };
  await writeAtomic(LOCK, JSON.stringify({ ...l, pw: await wrap(pw, dek) }));
  lockKey = dek;
  return { ok: true, notes: await readPrivate(dek) };
});
// change the password from settings: the old password, the code phrase or the security answer proves it is you
ipcMain.handle('lock:change', async (_e, { old, pw } = {}) => {
  const l = await readJson(LOCK, null);
  if (!l) return { ok: false };
  let dek = await keyFromPassword(l, old);
  if (!dek && l.v === 2) dek = await unwrap(normPhrase(old), l.ph);
  if (!dek) return { ok: false };
  if (pw === undefined) return { ok: true };
  if (String(pw).length < 4 || l.v !== 2) return { ok: false };
  await writeAtomic(LOCK, JSON.stringify({ ...l, pw: await wrap(pw, dek) }));
  lockKey = dek;
  return { ok: true, notes: await readPrivate(dek) };
});
ipcMain.handle('lock:lock', () => { lockKey = null; return true; });

// Developer self-test (only when NB_SELFTEST points at a script): runs window.__step(i) and screenshots each step.
function runSelftest(w, script, out) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = [];
  const T0 = Date.now();
  w.once('show', () => log.push('window shown at ' + (Date.now() - T0) + 'ms'));
  w.webContents.once('did-finish-load', () => log.push('loaded at ' + (Date.now() - T0) + 'ms'));
  w.webContents.on('console-message', (e) => { const m = e.message || ''; if (e.level === 'error' || e.level === 3) log.push('console: ' + m); });
  w.webContents.on('render-process-gone', (_e, d) => log.push('render gone: ' + d.reason));
  w.webContents.once('did-finish-load', async () => {
    fs.mkdirSync(out, { recursive: true });
    try {
      await wait(2600);
      await w.webContents.executeJavaScript(`window.__selftestOut = ${JSON.stringify(out.replace(/\\/g, '/'))};`);
      await w.webContents.executeJavaScript(fs.readFileSync(script, 'utf8'));
      for (let i = 0; i < 100; i++) {
        const r = await w.webContents.executeJavaScript(`window.__step(${i})`);
        log.push(`step ${i}: ${JSON.stringify(r)}`);
        await wait(r && r.wait ? r.wait : 450);
        if (r && r.shot) { let img = null; for (let k = 0; k < 4 && !img; k++) { try { img = await w.webContents.capturePage(); } catch { await wait(400); } } if (img) fs.writeFileSync(path.join(out, `${String(i).padStart(2, '0')}-${r.shot}.png`), img.toPNG()); else log.push('capture failed: ' + r.shot); }
        if (r && r.size) { if (w.isMaximized()) w.unmaximize(); w.setSize(r.size[0], r.size[1]); await wait(500); }
        if (r && r.external) { // simulate another process (MCP) editing a note
          const f = path.join(NOTES, r.external.id, 'note.json');
          const n = JSON.parse(fs.readFileSync(f, 'utf8'));
          fs.writeFileSync(f, JSON.stringify({ ...n, ...r.external.patch, updated: Date.now() }));
          await wait(1200);
        }
        if (r && r.quick) { // drive the quick-note window
          const q = openQuick(); await wait(1600);
          for (const js of [].concat(r.quick.js || [])) { log.push('quick: ' + JSON.stringify(await q.webContents.executeJavaScript(js))); await wait(500); }
          if (r.quick.shot) fs.writeFileSync(path.join(out, `${String(i).padStart(2, '0')}-${r.quick.shot}.png`), (await q.webContents.capturePage()).toPNG());
          for (const js of [].concat(r.quick.after || [])) { log.push('quick: ' + JSON.stringify(await q.webContents.executeJavaScript(js))); await wait(700); }
        }
        if (r && r.bridge) { // talk to our own private-notes bridge like the MCP server does; the answer lands in window.__bridgeRes
          const b = JSON.parse(fs.readFileSync(BRIDGE, 'utf8')), sock = require('net').connect(b.pipe); let acc = '';
          sock.on('data', (d) => { acc += d; if (acc.includes('\n')) { sock.end(); w.webContents.executeJavaScript(`window.__bridgeRes = ${JSON.stringify(acc.trim())}`).catch(() => {}); } });
          sock.on('error', (e) => w.webContents.executeJavaScript(`window.__bridgeRes = ${JSON.stringify('ERR ' + e.message)}`).catch(() => {}));
          sock.write(JSON.stringify({ token: r.bridge.badToken ? 'x' : b.token, op: r.bridge.op, args: r.bridge.args || {}, client: 'claude-code' }) + '\n');
        }
        if (r && r.win) { if (r.win === 'hide') w.hide(); else if (r.win === 'show') w.showInactive(); else if (r.win === 'reload') { await w.webContents.executeJavaScript('window.nb && 1'); } await wait(400); }
        if (r && r.usage) { // CPU and memory of all our processes over a few seconds (100 % = one core)
          app.getAppMetrics(); await wait(r.usage.ms || 5000);
          const m = app.getAppMetrics(); const cores = require('os').cpus().length; for (const x of m) x.cpu.percentCPUUsage *= cores; // Electron divides by the number of cores
          log.push('metric ' + JSON.stringify({ usage: r.usage.label, cpu: +m.reduce((a, x) => a + x.cpu.percentCPUUsage, 0).toFixed(1), byType: Object.fromEntries(m.map((x) => [x.type + (x.name ? ':' + x.name.slice(0, 12) : ''), `${x.cpu.percentCPUUsage.toFixed(1)}% ${Math.round(x.memory.workingSetSize / 1024)}MB`])), memMB: Math.round(m.reduce((a, x) => a + (x.memory.privateBytes || x.memory.workingSetSize), 0) / 1024) }));
        }
        if (r && r.metric) log.push('metric ' + JSON.stringify(r.metric));
        if (r && r.mcpBeat) { fs.mkdirSync(path.dirname(MCP_BEAT), { recursive: true }); fs.writeFileSync(MCP_BEAT, JSON.stringify({ pid: process.pid, at: Date.now() })); }
        if (r && r.checkFile) { const raw = fs.readFileSync(path.join(NOTES, r.checkFile, 'note.json'), 'utf8'); log.push('encrypted on disk: ' + JSON.stringify({ enc: raw.includes('"enc"'), leaksTitle: raw.includes('Списки') || raw.includes('дефис') })); }
        if (r && r.files) log.push('files: ' + JSON.stringify(fs.readdirSync(out).filter((x) => !x.endsWith('.png'))));
        if (!r || r.done) break;
      }
    } catch (err) { log.push('ERROR ' + (err && err.stack || err)); }
    fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n'));
    closing = true; app.exit(0);
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => showMain());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    // vault assets; byte ranges are supported so videos can stream and seek
    protocol.handle('nb', async (req) => {
      try {
        const u = new URL(req.url);
        const file = path.resolve(VAULT, '.' + decodeURIComponent(u.pathname));
        if (u.host !== 'vault' || !file.startsWith(NOTES + path.sep)) return new Response('forbidden', { status: 403 });
        const st = await fsp.stat(file);
        const type = MIME[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
        if (type.startsWith('text/html')) { // HTML attachments: always fresh, a playable gets its stubs
          let html = await fsp.readFile(file, 'utf8');
          if (u.searchParams.get('pl') === '1') { const m = /^\s*<!doctype[^>]*>/i.exec(html); html = m ? m[0] + PLAYABLE_STUB + html.slice(m[0].length) : PLAYABLE_STUB + html; }
          return new Response(html, { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
        }
        const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
        if (m && (m[1] || m[2])) {
          let start, end;
          if (m[1]) { start = +m[1]; end = m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1; } else { start = Math.max(0, st.size - +m[2]); end = st.size - 1; }
          if (start > end || start >= st.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } });
          return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status: 206, headers: {
            'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes' } });
        }
        return new Response(Readable.toWeb(fs.createReadStream(file)), { headers: { 'Content-Type': type, 'Content-Length': String(st.size), 'Accept-Ranges': 'bytes' } });
      } catch { return new Response('not found', { status: 404 }); }
    });
    await fsp.mkdir(NOTES, { recursive: true });
    await fsp.mkdir(INBOX, { recursive: true });
    try { await fsp.copyFile(path.join(ROOT, 'docs', 'CLAUDE_READING_GUIDE.md'), path.join(CLAUDE, 'README.md')); } catch {}
    await createWindow();
    makeTray();
    startBridge();
    if (START_HIDDEN && !tray) showMain(); // never leave the user without a window
    // an older autostart entry in the Run key: move it to the scheduler task (Windows), or to the tray variant elsewhere
    if (!process.env.NB_SELFTEST) try {
      if (runKeyOn()) {
        clearRunKey();
        if (process.platform === 'win32') await setTask(true);
        else app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args: loginArgs(true) });
      }
    } catch {}
    const s0 = await readJson(SETTINGS, null);
    if (s0 && s0.closeToTray) prefs.closeToTray = true;
    registerQuickKey();
    watchInbox();
    watchNotes();
    if (app.isPackaged) setTimeout(() => { if (!updating) Updater.cleanup(ROOT); }, TESTING ? 500 : 15000); // this version runs: drop the previous one
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch {} });
}

// ---------- updates from GitHub releases (lib/updater.js) ----------
// The page never passes an address or a version here: what gets installed is only what the last check found.
let found = null, updating = false;
const OWN = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')); } catch { return {}; } })();
const TEST_API = TESTING && process.env.NB_UPDATE_API; // a local fake GitHub, self-tests only
const updFetch = (u, o) => net.fetch(u, { ...o, credentials: 'omit' });
ipcMain.handle('update:check', async () => {
  if (!app.isPackaged || (TESTING && !TEST_API)) return { state: 'off' };
  try {
    const r = await Updater.check({ fetch: updFetch, repo: Updater.repoOf(OWN), version: app.getVersion(), electron: process.versions.electron, ...(TEST_API ? { api: TEST_API, from: TEST_API } : {}) });
    found = r.state === 'found' ? r : null;
    return found ? { state: 'found', version: r.version, notes: r.notes, full: !r.file } : { state: r.state };
  } catch (e) { console.error('update check:', e.message); return { state: 'offline' }; }
});
ipcMain.handle('update:install', async (e) => {
  if (!found || updating) return { ok: false };
  if (!found.file) { shell.openExternal(found.page); return { ok: false, page: true }; }
  updating = true;
  try {
    const data = await Updater.download({ fetch: updFetch, file: found.file, onProgress: (p) => { if (!e.sender.isDestroyed()) e.sender.send('update:progress', p); } });
    await Updater.install({ data, appDir: ROOT, version: found.version, electron: process.versions.electron });
  } catch (err) { updating = false; console.error('update:', err.message); return { ok: false, error: err.message }; }
  if (!TESTING) setTimeout(() => { // the usual quit: the page saves everything first, then the new version starts
    app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--hidden') });
    quitting = true; if (win) win.close(); else app.quit();
  }, 1200);
  return { ok: true };
});

// ---------- vault ----------
ipcMain.handle('vault:load', async () => {
  const settings = await readJson(SETTINGS, null);
  const notes = [];
  let privateCount = 0, damaged = 0;
  for (const d of await fsp.readdir(NOTES, { withFileTypes: true })) {
    if (!d.isDirectory() || !okId(d.name)) continue;
    const file = path.join(NOTES, d.name, 'note.json');
    const n = await readJson(file, undefined);
    if (n && n.private) { privateCount++; continue; }
    const good = n && n.id === d.name ? NB.healNote(n) : null;
    if (!good) { if (fs.existsSync(file)) damaged++; continue; } // left on disk as it is
    // something had to be repaired: keep the original next to it once, so nothing is lost
    if (JSON.stringify({ ...good, view: 0 }).length !== JSON.stringify({ ...n, view: 0 }).length) await fsp.copyFile(file, file + '.damaged', fs.constants.COPYFILE_EXCL).catch(() => {});
    notes.push(good);
  }
  return { settings, notes, damaged, privateCount, lock: await lockInfo(), autostart: await autostartOn(), packaged: app.isPackaged, selftest: !!process.env.NB_SELFTEST, version: app.getVersion(), paths: { root: BASE, vault: VAULT, claude: CLAUDE }, mcp: mcpInfo() };
});

ipcMain.handle('settings:save', (_e, s) => writeAtomic(SETTINGS, JSON.stringify(s, null, 2)));

// remember what we wrote ourselves, so the watcher only reports changes made by others (MCP / Claude)
const ownWrites = new Map();
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
ipcMain.handle('note:save', async (_e, note) => {
  if (!note || !okId(note.id)) throw new Error('bad note');
  let json;
  if (note.private) {
    if (!lockKey) throw new Error('locked');
    const { md, ...rest } = note; // no plain-text markdown copy for private notes
    json = JSON.stringify({ id: note.id, private: true, enc: seal(lockKey, JSON.stringify({ ...rest, claude: false })) });
  } else json = JSON.stringify(note);
  ownWrites.set(note.id, sha1(json));
  await writeAtomic(path.join(NOTES, note.id, 'note.json'), json);
  return true;
});

function watchNotes() {
  const timers = new Map();
  try {
    fs.watch(NOTES, { recursive: true }, (_ev, file) => {
      if (!file) return;
      const parts = String(file).split(/[\\/]/);
      if (parts.length !== 2 || parts[1] !== 'note.json' || !okId(parts[0])) return;
      const id = parts[0];
      clearTimeout(timers.get(id));
      timers.set(id, setTimeout(async () => {
        const json = await fsp.readFile(path.join(NOTES, id, 'note.json'), 'utf8').catch(() => null);
        if (!json) return;
        const h = sha1(json);
        if (ownWrites.get(id) === h) return;
        ownWrites.set(id, h);
        let note; try { note = JSON.parse(json); } catch { return; }
        if (note && note.id === id && !note.private && win && !win.isDestroyed()) win.webContents.send('note:external', note);
      }, 300));
    });
  } catch {}
}

// ---------- own format: .n0t3 = zip { manifest.json, assets/<noteId>/<file> } ----------
ipcMain.handle('bundle:export', async (_e, { name, folder, notes }) => {
  const JSZip = require('jszip');
  const safe = String(name || 'notes').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim().slice(0, 80) || 'notes';
  const r = await saveDialog({ title: TR('Экспорт в формат [N0t3b00k]', 'Export to [N0t3b00k] format'), defaultPath: path.join(BASE, `${safe}.n0t3`), filters: [{ name: '[N0t3b00k]', extensions: ['n0t3'] }] });
  if (r.canceled || !r.filePath) return null;
  const zip = new JSZip();
  const manifest = { format: 'n0t3b00k', version: 1, app: 'N0t3b00k', exported: new Date().toISOString(), folder: folder || null, notes: [] };
  for (const n of notes || []) {
    if (!n || !okId(n.id)) continue;
    const { md, ...rest } = n;
    manifest.notes.push(rest);
    const dir = path.join(NOTES, n.id, 'assets');
    for (const f of await fsp.readdir(dir).catch(() => [])) zip.file(`assets/${n.id}/${f}`, await fsp.readFile(path.join(dir, f)));
  }
  zip.file('manifest.json', JSON.stringify(manifest));
  zip.file('README.txt', 'Файл [N0t3b00k]. Откройте программу N0t3b00k и перетащите файл в окно или нажмите ИМПОРТ.\n');
  await fsp.writeFile(r.filePath, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } }));
  return r.filePath;
});

ipcMain.handle('note:remove', async (_e, id) => {
  if (!okId(id)) throw new Error('bad id');
  await fsp.rm(path.join(NOTES, id), { recursive: true, force: true });
  return true;
});

ipcMain.handle('asset:save', (_e, { id, name, data }) => saveAsset(id, String(name || 'image.png'), Buffer.from(data)));
ipcMain.handle('asset:copy', async (_e, { id, file }) => {
  const ext = typeof file === 'string' ? path.extname(file).slice(1).toLowerCase() : '';
  if (typeof file !== 'string' || !path.isAbsolute(file) || !(VIDEO.has(ext) || ext === 'html' || ext === 'htm')) throw new Error('bad file');
  if ((ext === 'html' || ext === 'htm') && (await fsp.stat(file)).size > 50 * 1024 * 1024) throw new Error('too big');
  return copyAsset(id, file);
});
// HTML attachments: pick a file, and the modification time so an open viewer reloads when the file changes (e.g. Claude edited it)
ipcMain.handle('html:pick', async () => {
  if (process.env.NB_SELFTEST) return process.env.NB_HTML_PICK || null;
  const r = await dialog.showOpenDialog(win, { title: TR('HTML или playable', 'HTML or playable'), properties: ['openFile'], filters: [{ name: 'HTML', extensions: ['html', 'htm'] }] });
  return r.canceled ? null : r.filePaths[0];
});
const assetFile = (url) => { try { const u = new URL(url); const f = path.resolve(VAULT, '.' + decodeURIComponent(u.pathname)); return u.protocol === 'nb:' && u.host === 'vault' && f.startsWith(NOTES + path.sep) ? f : null; } catch { return null; } };
ipcMain.handle('asset:mtime', async (_e, url) => { const f = assetFile(url); if (!f) return 0; try { return (await fsp.stat(f)).mtimeMs; } catch { return 0; } });
ipcMain.handle('asset:copyImage', (_e, url) => {
  const f = assetFile(url); if (!f) return false;
  const img = nativeImage.createFromPath(f);
  if (img.isEmpty()) return false; // svg / unsupported: nothing to copy as a bitmap
  return clipImage(img).then(() => true, () => false);
});
ipcMain.handle('asset:saveAs', async (_e, { url, name }) => {
  const f = assetFile(url); if (!f) return null;
  const ext = path.extname(f).slice(1).toLowerCase();
  const base = String(name || path.basename(f).replace(/^[0-9a-f]{6}-/, '')).replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim() || path.basename(f);
  const r = await saveDialog({ title: TR('Сохранить файл', 'Save file'), defaultPath: path.join(app.getPath('downloads'), base.endsWith('.' + ext) ? base : `${base}.${ext}`), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  await fsp.copyFile(f, r.filePath);
  return r.filePath;
});
ipcMain.handle('win:capture', async (_e, r) => {
  const img = await win.webContents.capturePage({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.w)), height: Math.max(1, Math.round(r.h)) });
  return img.toDataURL();
});
const shotDir = (d) => (d && fs.existsSync(path.parse(d).root) ? d : path.join(app.getPath('pictures'), 'N0t3b00k'));
ipcMain.handle('shot:deliver', async (_e, { data, to, format, dir }) => {
  const img = nativeImage.createFromDataURL(String(data || ''));
  if (img.isEmpty()) return { ok: false };
  const out = { ok: true };
  if (to !== 'disk') await clipImage(img).catch(() => { out.clipFailed = true; });
  if (to !== 'clip') {
    const d = process.env.NB_SELFTEST ? (process.env.NB_SELFTEST_OUT || DATA) : shotDir(dir);
    await fsp.mkdir(d, { recursive: true });
    const t = new Date(), p2 = (x) => String(x).padStart(2, '0');
    const file = path.join(d, `board-${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}.${format === 'jpg' ? 'jpg' : 'png'}`);
    await fsp.writeFile(file, format === 'jpg' ? img.toJPEG(92) : img.toPNG());
    out.file = file;
  }
  return out;
});
ipcMain.handle('shot:pickDir', async () => { const r = await dialog.showOpenDialog(win, { title: TR('Папка для скриншотов', 'Screenshot folder'), properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle('shot:defaultDir', () => shotDir(null));
ipcMain.handle('file:reveal', (_e, f) => { if (typeof f === 'string' && path.isAbsolute(f)) shell.showItemInFolder(f); return true; });
ipcMain.handle('asset:reveal', (_e, url) => { const f = assetFile(url); if (f) shell.showItemInFolder(f); return !!f; });

// ---------- import / export ----------
const importCtx = { root: ROOT, newId, saveAsset, copyAsset };
async function importMany(files) {
  const out = [];
  for (const f of files) {
    try { out.push(await importFile(f, importCtx)); }
    catch (err) { out.push({ error: String(err.message || err), source: f, title: path.basename(f) }); }
  }
  return out;
}
ipcMain.handle('file:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: TR('Импорт в [N0t3b00k]', 'Import into [N0t3b00k]'), properties: ['openFile', 'multiSelections'],
    filters: [
      { name: TR('Все поддерживаемые', 'All supported'), extensions: ['n0t3', 'txt', 'md', 'markdown', 'rtf', 'docx', 'odt', 'pdf', 'html', 'htm', 'csv', 'tsv', 'xlsx',
        'json', 'xml', 'yaml', 'yml', 'log', 'pur', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', ...VIDEO] },
      { name: TR('Все файлы', 'All files'), extensions: ['*'] },
    ],
  });
  return r.canceled ? [] : importMany(r.filePaths);
});
// settings backup: read a .n0t3cfg file picked by the user (self-test: the file in the test output folder)
ipcMain.handle('settings:import', async () => {
  let file;
  if (process.env.NB_SELFTEST) file = path.join(process.env.NB_SELFTEST_OUT || DATA, 'n0t3b00k-settings.n0t3cfg');
  else {
    const r = await dialog.showOpenDialog(win, { title: TR('Импорт настроек', 'Import settings'), properties: ['openFile'], filters: [{ name: 'N0t3b00k settings', extensions: ['n0t3cfg', 'json'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    file = r.filePaths[0];
  }
  try { const st = await fsp.stat(file); if (st.size > 2e6) return { error: 'big' }; return { text: await fsp.readFile(file, 'utf8') }; } catch { return { error: 'read' }; }
});
ipcMain.handle('file:import', (_e, files) => importMany((files || []).filter((f) => typeof f === 'string' && path.isAbsolute(f))));

ipcMain.handle('file:export', async (_e, { name, ext, content }) => {
  const safe = String(name || 'note').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim() || 'note';
  const r = await saveDialog({ title: ext === 'n0t3cfg' ? TR('Экспорт настроек', 'Export settings') : TR('Экспорт заметки', 'Export note'), defaultPath: path.join(BASE, `${safe}.${ext}`), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, content, 'utf8');
  return r.filePath;
});

// ---------- Claude Code bridge ----------
const slug = (t) => (String(t || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, '')) || 'Без названия';
const vaultUrlToPath = (md) => md.replace(/nb:\/\/vault\/([^\s)"']+)/g, (_, p) => path.join(VAULT, decodeURIComponent(p)).replace(/\\/g, '/'));
const iso = (t) => new Date(t || Date.now()).toISOString();

ipcMain.handle('claude:sync', async (_e, { enabled, notes }) => {
  await fsp.mkdir(CLAUDE_NOTES, { recursive: true });
  await fsp.mkdir(INBOX, { recursive: true });
  const keep = new Set();
  const rows = [];
  if (enabled) {
    for (const n of notes || []) {
      if (!okId(n.id)) continue;
      const fname = `${slug(n.title)}--${n.id.slice(0, 8)}.md`;
      keep.add(fname);
      const body = [
        '---', `id: ${n.id}`, `title: ${JSON.stringify(n.title || 'Без названия')}`, `folder: ${JSON.stringify(n.folder || '')}`,
        `mode: ${n.mode === 'board' ? 'board' : 'text'}`, `created: ${iso(n.created)}`, `updated: ${iso(n.updated)}`, 'source: N0t3b00k', '---', '',
        `# ${n.title || 'Без названия'}`, '', vaultUrlToPath(n.md || '').trim(), '',
      ].join('\n');
      const file = path.join(CLAUDE_NOTES, fname);
      const old = await fsp.readFile(file, 'utf8').catch(() => null);
      if (old !== body) await writeAtomic(file, body);
      rows.push(`| [${(n.title || 'Без названия').replace(/\|/g, '/')}](notes/${encodeURI(fname)}) | ${n.folder || '—'} | ${n.mode === 'board' ? 'доска' : 'текст'} | ${iso(n.updated).slice(0, 16).replace('T', ' ')} |`);
    }
  }
  for (const f of await fsp.readdir(CLAUDE_NOTES)) {
    if (f.endsWith('.md') && !keep.has(f)) await fsp.rm(path.join(CLAUDE_NOTES, f), { force: true });
  }
  const index = [
    '# [N0t3b00k] — заметки, открытые для Claude', '',
    enabled ? `Заметок с доступом: ${rows.length}. Обновлено: ${iso().slice(0, 16).replace('T', ' ')} UTC.` : 'Доступ Claude выключен в настройках [N0t3b00k] (ВИД → CLAUDE CODE). Заметки не экспортируются.', '',
    ...(rows.length ? ['| Заметка | Папка | Тип | Изменена (UTC) |', '|---|---|---|---|', ...rows] : []), '',
    'Правила чтения — в файле `README.md` рядом.', '',
  ].join('\n');
  await writeAtomic(path.join(CLAUDE, 'INDEX.md'), index);
  return rows.length;
});

ipcMain.handle('inbox:scan', async () => {
  const out = [];
  const done = path.join(INBOX, '.imported');
  for (const d of await fsp.readdir(INBOX, { withFileTypes: true }).catch(() => [])) {
    if (!d.isFile() || !/\.(md|markdown|txt)$/i.test(d.name)) continue;
    const file = path.join(INBOX, d.name);
    try {
      const text = await fsp.readFile(file, 'utf8');
      await fsp.mkdir(done, { recursive: true });
      await fsp.rename(file, path.join(done, `${Date.now()}-${d.name}`));
      out.push({ name: d.name.replace(/\.[^.]+$/, ''), text });
    } catch {}
  }
  return out;
});

function watchInbox() {
  let t = null;
  try {
    fs.watch(INBOX, () => {
      clearTimeout(t);
      t = setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('inbox:changed'); }, 700);
    });
  } catch {}
}

// ---------- window controls ----------
ipcMain.handle('win:min', () => win.minimize());
ipcMain.handle('win:max', () => { if (win.isMaximized()) win.unmaximize(); else win.maximize(); return win.isMaximized(); });
ipcMain.handle('win:close', () => win.close());
ipcMain.handle('win:pin', (_e, on) => { win.setAlwaysOnTop(!!on, 'floating'); return win.isAlwaysOnTop(); });
ipcMain.handle('win:info', () => ({ pinned: win.isAlwaysOnTop(), maximized: win.isMaximized() }));
ipcMain.on('app:flushed', () => { if (win && !win.isDestroyed()) win.destroy(); });

ipcMain.handle('shell:open', (_e, url) => {
  try {
    const u = new URL(String(url));
    if (['http:', 'https:', 'mailto:'].includes(u.protocol)) return shell.openExternal(u.href);
  } catch {}
  return false;
});
ipcMain.handle('shell:reveal', (_e, which) => shell.openPath(which === 'claude' ? CLAUDE : VAULT));
