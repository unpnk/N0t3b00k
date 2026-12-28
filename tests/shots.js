// Pictures for the README, taken in the real app with a demo vault: node tests/ui.js shots.js --size 1440x900
(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const out = (o) => ({ errors: errs.splice(0), ...o });
  const ID = (n) => `d0000000-0000-4000-8000-00000000000${n}`;
  const theme = (t) => { $('#btn-settings').click(); $('.cfg-tabs [data-tab="look"]').click(); const b = $(`[data-theme-k="${t}"]`); if (b) b.click(); else errs.push('no theme ' + t); $('#settings').hidden = true; };
  const open = (n) => document.querySelector(`.note-item[data-id="${ID(n)}"]`).click();
  // halftone storyboard frames, drawn right here
  async function frame(name, light) {
    const W = 960, H = 540, S = 10, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#EDECE6'; g.fillRect(0, 0, W, H); g.fillStyle = '#0B0B0B';
    for (let y = S / 2; y < H; y += S) for (let x = S / 2; x < W; x += S) { const v = Math.min(1, Math.max(0, light(x / W, y / H))); const r = Math.sqrt(1 - v) * S * 0.62; if (r > 0.7) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return nb.saveAsset({ id: ID(1), name: name + '.png', data: await blob.arrayBuffer() });
  }
  const dist = (x, y, a, b) => Math.hypot((x - a) * 1.78, y - b);
  const roofs = (x) => 0.74 + 0.12 * Math.sin(Math.floor(x * 11) * 2.7);
  const mast = (x, y, a, top) => (y > top && Math.abs(x - a) < 0.006) || [0.06, 0.13, 0.2].some((d, i) => Math.abs(y - top - d) < 0.011 && Math.abs(x - a) < 0.075 - i * 0.018);
  const steps = [
    async () => {
      const roof = await frame('roof', (x, y) => (mast(x, y, 0.66, 0.2) ? 0 : y > roofs(x) ? 0.04 : dist(x, y, 0.27, 0.3) < 0.17 ? 1 : 0.62 - y * 0.35 + 0.25 * Math.exp(-dist(x, y, 0.27, 0.3) * 4)));
      const radio = await frame('radio', (x, y) => { const box = x > 0.24 && x < 0.76 && y > 0.32 && y < 0.8, d = dist(x, y, 0.38, 0.56); return box ? (d < 0.15 ? 0.25 + 0.6 * (Math.sin(d * 130) > 0) : x > 0.53 && x < 0.71 && y > 0.4 && y < 0.5 ? 1 : 0.12) : Math.abs(x - 0.7 - (0.32 - y) * 0.25) < 0.005 && y < 0.32 && y > 0.06 ? 0 : 0.88 - y * 0.35; });
      const eye = await frame('eye', (x, y) => { const lid = Math.abs(y - 0.5) < 0.3 * (1 - ((x - 0.5) / 0.44) ** 2), d = dist(x, y, 0.5, 0.5); return !lid ? 0.42 - Math.abs(y - 0.5) * 0.4 : dist(x, y, 0.54, 0.43) < 0.045 ? 1 : d < 0.11 ? 0 : d < 0.27 ? 0.35 + 0.25 * Math.sin(Math.atan2(y - 0.5, (x - 0.5) * 1.78) * 26) : 0.95; });
      const walk = await frame('walk', (x, y) => { const head = dist(x, y, 0.5, 0.36) < 0.055, body = y > 0.41 && y < 0.78 && Math.abs(x - 0.5) < 0.022 + (y - 0.41) * 0.09; return head || body ? 0 : y > 0.78 ? 0.3 - Math.abs(x - 0.5) * 0.3 : 0.98 - Math.abs(x - 0.5) * 1.5 - (0.78 - y) * 0.25; });
      const im = (id, src, x, y, w = 384) => ({ id, type: 'image', src, x, y, w, h: w * 9 / 16 }), tx = (id, x, y, text, o) => ({ id, type: 'text', x, y, w: 384, h: 30, text, color: 'ink', ...o });
      const items = [
        tx('t0000001', 0, -96, 'ANTENNA', { fs: 48, w: 420, h: 68 }),
        im('i0000001', roof, 0, 0), im('i0000002', radio, 474, 0), im('i0000003', eye, 948, 0), im('i0000004', walk, 948, 354),
        tx('t0000002', 0, 224, '1. Roof, wide. Wind only.'), tx('t0000003', 474, 224, '2. The radio wakes up by itself.'), tx('t0000004', 948, 224, '3. He heard his own name.'), tx('t0000005', 948, 578, '4. Leaves. We never see where.'),
        { id: 's0000001', type: 'sticky', x: 0, y: 354, w: 200, h: 200, text: 'No music until shot 3.\n\nHiss, then silence. Silence is scarier.', color: 'yellow' },
        { id: 's0000002', type: 'sticky', x: 222, y: 354, w: 200, h: 200, text: 'Coat: grey or black?\nLena says grey, the moon will do the rest', color: 'blue' },
        { id: 'r0000001', type: 'rect', x: 520, y: 384, w: 290, h: 130, text: 'Same take, no cut.\nCamera on the shoulder', color: 'accent', fs: 17 },
        ...[['i0000001', 'i0000002'], ['i0000002', 'i0000003'], ['t0000004', 'i0000004']].map(([from, to], i) => ({ id: 'a000000' + i, type: 'arrow', from, to, pts: [[0, 0], [1, 1]], color: 'ink', sw: 3 })),
        { id: 'a0000009', type: 'arrow', from: 'r0000001', to: 'i0000004', pts: [[0, 0], [1, 1]], color: 'accent', sw: 3 },
      ];
      open(1); await sleep(300); const n = window.__nb.S.notes.get(ID(1)); n.board = { items, view: { x: 0, y: 0, z: 0.6 } }; Board.load(n.board); window.__nb.setMode('board'); await sleep(900); Board.fit(); await sleep(200); document.querySelector('.nav-item[data-type="pinned"]').click(); await sleep(100); document.querySelector('.nav-item[data-type="all"]').click(); return out({ wait: 900 });
    },
    () => out({ shot: 'board' }),
    async () => { window.__nb.setMode('split'); await sleep(900); Board.fit(); document.activeElement.blur(); return out({ shot: 'split', wait: 900 }); },
    async () => { window.__nb.setMode('board'); open(2); await sleep(500); document.activeElement.blur(); return out({ shot: 'text', wait: 500 }); },
    async () => { open(1); await sleep(900); Board.fit(); await sleep(400); Board.select(['s0000001', 's0000002', 'r0000001']); return out({ shot: 'align', wait: 500 }); },
    async () => { Board.select([]); theme('phosphor'); await sleep(500); return out({ shot: 'phosphor', wait: 900 }); },
    async () => { theme('ink'); open(2); await sleep(600); window.__nb.Search.open(); $('#find-q').value = 'roof'; $('#find-q').dispatchEvent(new Event('input', { bubbles: true })); return out({ shot: 'search', wait: 700 }); },
    async () => { window.__nb.Search.close(); theme('paper'); window.__nb.unlock(); return out({ shot: 'lock', wait: 1500 }); },
    () => out({ done: true }),
  ];
  window.__step = async (i) => { try { return await steps[i](); } catch (e) { return { done: true, errors: [...errs, 'THROW ' + e.message + ' ' + (e.stack || '').split('\n')[1]] }; } };
})();
