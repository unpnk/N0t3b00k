// The whole regression in one go: node tests/all.js [--exe path\to\N0t3b00k.exe] [--quick]
// Independent scenarios run at the same time, each in its own throwaway vault and profile. Scenarios that use the
// clipboard go one after another (there is only one clipboard); speed and load are measured alone at the end.
// Windows open on the second monitor when there is one; the main scenarios are repeated in wide windows.
const path = require('path');
const { spawn } = require('child_process');
const argv = process.argv.slice(2), at = argv.indexOf('--exe'), exe = at >= 0 ? ['--exe', argv[at + 1]] : [];
const LANES = 4, t0 = Date.now();
let slot = 0, bad = 0, total = 0;
const run = (file, args = []) => new Promise((done) => {
  const own = file === 'ui.js' ? ['--slot', String(++slot), ...exe] : [], t = Date.now();
  const p = spawn(process.execPath, [path.join(__dirname, file), ...args, ...own]); let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => {
    total++; if (code) bad++;
    const lines = out.split('\n').filter((l) => (file === 'ui.js' ? /^ +(step|NO LOG|console|metric|ERROR|THROW)/.test(l) : /fail|passed/i.test(l)));
    console.log(`${code ? 'FAILED' : 'ok    '} ${Math.round((Date.now() - t) / 1000)}s  ${file} ${args.join(' ')}`);
    if (code || /perf|load|fuzz/.test(args[0] || '')) console.log(lines.map((l) => '    ' + l.trim().slice(0, 500)).join('\n'));
    done();
  });
});
const pool = async (jobs, n) => { const q = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()(); })); };
const ui = (...a) => () => run('ui.js', a);
const seq = (jobs) => async () => { for (const j of jobs) await j(); };
(async () => {
  await run('run.js'); // prepares the files the UI scenarios import
  const quick = argv.includes('--quick'), W = ['--size', '1920x1080'], U = ['--size', '2560x1080'];
  await pool([
    seq([ui('selftest.js'), ui('v14.js'), ui('v17.js'), ...(quick ? [] : [ui('selftest.js', ...W), ui('v14.js', ...W), ui('v17.js', ...W), ui('selftest.js', ...U)])]), // the clipboard lane
    ...(quick ? [] : [ui('fuzz.js')]), ui('formats.js'), ui('v18.js'), ui('v16.js'), ui('v15.js'), ui('en-first.js'), ui('upgrade.js'), ui('persist1.js', 'persist2.js', '--keep'),
    ...(quick ? [] : [ui('v18.js', ...W), ui('v16.js', ...W), ui('v18.js', ...U)]), () => run('mcp.js'), () => run('logic.js'), () => run('update.js', exe.length ? [argv[at + 1]] : []),
  ], LANES);
  await ui('perf.js')(); if (!quick) await ui('load.js')();
  console.log(`${bad ? `${bad} of ${total} FAILED` : `ALL CLEAN: ${total} runs`} in ${Math.round((Date.now() - t0) / 1000)}s`);
  process.exitCode = bad ? 1 : 0;
})();
