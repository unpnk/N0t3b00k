// Updates from GitHub releases. A release carries two files made by tools/release.js:
//   N0t3b00k-1.6.0-win64.zip                    the whole program, for a first download
//   N0t3b00k-1.6.0-app-electron45.3.3.zip       only resources/app, what a running copy downloads
// The small one is enough while the Electron version is the same (and N0t3b00k.exe may be held by an MCP server, so it
// could not be replaced anyway). With another Electron the user is sent to the release page. Notes are never touched.
// No Electron here: fetch and paths come from outside, so tests run it on plain Node.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const JSZip = require('jszip');

const nums = (v) => { const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v || '').trim()); return m ? m.slice(1).map(Number) : null; };
function newer(a, b) { // is a newer than b; anything that is not x.y.z is never newer
  const x = nums(a), y = nums(b); if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
// "github:owner/name" or a github.com address in package.json -> owner/name
const repoOf = (pkg) => { const r = pkg && (typeof pkg.repository === 'string' ? pkg.repository : pkg.repository && pkg.repository.url); const m = /^(?:github:|(?:git\+)?https:\/\/github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(r || ''); return m ? m[1] : null; };
const HEAD = { 'User-Agent': 'N0t3b00k', Accept: 'application/vnd.github+json' };

async function check({ fetch, repo, version, electron, api = 'https://api.github.com', from = 'https://github.com/' }) {
  if (!repo) return { state: 'off' };
  const res = await fetch(`${api}/repos/${repo}/releases/latest`, { headers: HEAD });
  if (res.status === 404) return { state: 'latest' }; // no releases yet
  if (!res.ok) throw new Error('http ' + res.status);
  const r = await res.json();
  if (!newer(r.tag_name, version)) return { state: 'latest' };
  const v = nums(r.tag_name).join('.');
  const a = (Array.isArray(r.assets) ? r.assets : []).find((x) => x && x.name === `N0t3b00k-${v}-app-electron${electron}.zip`);
  const sha = a && /^sha256:([a-f0-9]{64})$/.exec(a.digest || '');
  const ok = sha && String(a.browser_download_url).startsWith(from);
  return { state: 'found', version: v, page: `https://github.com/${repo}/releases/latest`, notes: String(r.body || '').slice(0, 4000), file: ok ? { url: a.browser_download_url, sha256: sha[1], size: +a.size || 0 } : null };
}

async function download({ fetch, file, onProgress = () => {} }) {
  const res = await fetch(file.url, { headers: { 'User-Agent': 'N0t3b00k' } });
  if (!res.ok || !res.body) throw new Error('http ' + res.status);
  const parts = [], hash = crypto.createHash('sha256'); let got = 0;
  for await (const c of res.body) { const b = Buffer.from(c); parts.push(b); hash.update(b); got += b.length; if (file.size) onProgress(Math.min(1, got / file.size)); }
  if (hash.digest('hex') !== file.sha256) throw new Error('checksum mismatch');
  return Buffer.concat(parts);
}

// unpack next to the running app, look at what came, and only then swap the folders; the old one stays as app.old
async function install({ data, appDir, version, electron }) {
  const next = appDir + '.new', old = appDir + '.old';
  await fsp.rm(next, { recursive: true, force: true });
  try {
    const zip = await JSZip.loadAsync(data);
    for (const f of Object.values(zip.files)) {
      const name = f.unsafeOriginalName || f.name;
      const to = path.resolve(next, name);
      if (!to.startsWith(next + path.sep)) throw new Error('bad path in the archive');
      if (f.dir) continue;
      await fsp.mkdir(path.dirname(to), { recursive: true });
      await fsp.writeFile(to, await f.async('nodebuffer'));
    }
    const pkg = JSON.parse(await fsp.readFile(path.join(next, 'package.json'), 'utf8'));
    if (pkg.version !== version || pkg.electron !== electron) throw new Error('not the promised version');
    for (const f of ['main.js', 'preload.js', path.join('src', 'index.html'), 'node_modules']) await fsp.access(path.join(next, f));
    await fsp.rm(old, { recursive: true, force: true });
    await fsp.rename(appDir, old);
    try { await fsp.rename(next, appDir); } catch (e) { await fsp.rename(old, appDir); throw e; }
  } catch (e) { await fsp.rm(next, { recursive: true, force: true }).catch(() => {}); throw e; }
}
// the new version has started: the previous one is not needed any more
const cleanup = (appDir) => Promise.all(['.old', '.new'].map((x) => fsp.rm(appDir + x, { recursive: true, force: true }).catch(() => {})));

module.exports = { newer, repoOf, check, download, install, cleanup };
