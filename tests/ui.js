// UI self-test runner.
//   node tests/ui.js [script.js ...] [--keep] [--size 1920x1080] [--exe path\to\N0t3b00k.exe]
// Each script runs in Electron against a throwaway vault (.tools/tmp/ui-vault). With several scripts and --keep they
// share one vault, so the second run sees what the first one left (restart scenarios). tests/<name>.prep.js, if present,
// fills the vault before the first run. Fixtures for imports come from tests/run.js (run it first).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const T = path.join(ROOT, '.tools', 'tmp');
const argv = process.argv.slice(2);
const keep = argv.includes('--keep');
const exeAt = argv.indexOf('--exe');
const exe = exeAt >= 0 ? path.resolve(argv[exeAt + 1]) : path.join(ROOT, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
const sizeAt = argv.indexOf('--size'); // --size 1920x1080: window size; may be wider than the monitor it stands on
const scripts = argv.filter((a, i) => a.endsWith('.js') && !(exeAt >= 0 && i === exeAt + 1));
if (!scripts.length) scripts.push('selftest.js');

const slotAt = argv.indexOf('--slot'), SLOT = slotAt >= 0 ? '-s' + argv[slotAt + 1] : ''; // --slot N: own vault and profile, so several runners can work at once
const V = path.join(T, 'ui-vault' + SLOT);
const fresh = () => {
  fs.rmSync(V, { recursive: true, force: true });
  fs.mkdirSync(path.join(V, 'claude', 'inbox'), { recursive: true });
  fs.writeFileSync(path.join(V, 'claude', 'inbox', 'from-claude.md'), '# Заметка от Claude\n\nПривет из inbox.\n');
};
let bad = 0;
scripts.forEach((script, n) => {
  if (n === 0 || !keep) {
    fresh();
    const prep = path.join(__dirname, script.replace(/\.js$/, '.prep.js'));
    if (fs.existsSync(prep)) require(prep)(V);
  }
  const OUT = path.join(T, 'ui-' + path.basename(script, '.js') + SLOT);
  fs.rmSync(OUT, { recursive: true, force: true });
  const isExe = exeAt >= 0;
  spawnSync(exe, isExe ? [] : ['.'], { cwd: isExe ? path.dirname(exe) : ROOT, stdio: 'inherit', timeout: 400000,
    env: { ...process.env, NB_SELFTEST: path.join(__dirname, script), NB_SELFTEST_OUT: OUT, NB_SELFTEST_SLOT: SLOT, NOTEBOOK_VAULT: V, NB_SELFTEST_SIZE: sizeAt >= 0 ? argv[sizeAt + 1] : '' } });
  const log = fs.existsSync(path.join(OUT, 'log.txt')) ? fs.readFileSync(path.join(OUT, 'log.txt'), 'utf8') : 'NO LOG';
  const errs = log.split('\n').filter((l) => /"errors":\["|ERROR|THROW|console:|render gone|capture failed/.test(l));
  const notes = log.split('\n').filter((l) => /^(metric|window shown|encrypted)/.test(l));
  console.log(`\n=== ${script} ${errs.length ? `— ${errs.length} step(s) with errors` : '— all steps clean'} · ${OUT}`);
  for (const l of notes) console.log('   ' + l);
  for (const l of errs) console.log('   ' + l.slice(0, 600));
  if (log === 'NO LOG') { console.log('   NO LOG'); bad++; }
  bad += errs.length;
});
process.exitCode = bad ? 1 : 0;
