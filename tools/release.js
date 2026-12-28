// Two zips for a GitHub release, made from a finished build: node tools/release.js <build folder> <output folder>
//   …-win64.zip            the whole program   …-app-electron<version>.zip   what running copies download (lib/updater.js)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const JSZip = require('jszip');
const [dir, out] = process.argv.slice(2).map((p) => path.resolve(p));
const APP = path.join(dir, 'resources', 'app');
const pkg = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'));
const PRIVATE = new Set(['vault', '.appdata', 'n0t3b00k.json']); // a build that was used has notes next to the exe
async function pack(root, prefix, name) {
  const zip = new JSZip(); let n = 0;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (d === dir && PRIVATE.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else { zip.file(prefix + path.relative(root, p).split(path.sep).join('/'), fs.readFileSync(p)); n++; }
    }
  })(root);
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, name), buf);
  console.log(`${name}  ${n} files  ${Math.round(buf.length / 1048576)} MB  sha256:${crypto.createHash('sha256').update(buf).digest('hex')}`);
}
(async () => {
  await pack(APP, '', `N0t3b00k-${pkg.version}-app-electron${pkg.electron}.zip`);
  await pack(dir, 'N0t3b00k/', `N0t3b00k-${pkg.version}-win64.zip`);
})();
