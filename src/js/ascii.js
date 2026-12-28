// ASCII motion for the chrome of the app (menu, logo, transitions, labels). Never used inside the text editor.
'use strict';
const ASCII = (() => {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GL = '░▒▓▚▞/\\|-_=+*#<>[]{}01';
  const pick = (s) => s[(Math.random() * s.length) | 0];

  /** Decodes text into place: random glyphs settle left to right. */
  function scramble(el, text, ms = 300) {
    if (!el) return;
    text = typeof I18N !== 'undefined' ? I18N.t(String(text)) : String(text);
    cancelAnimationFrame(el._scr);
    if (reduce() || !text) { el.textContent = text; return; }
    const t0 = performance.now();
    const f = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const n = Math.floor(text.length * k);
      let s = text.slice(0, n);
      for (let i = n; i < text.length; i++) s += text[i] === ' ' ? ' ' : (i - n < 3 ? pick(GL) : pick('·.:'));
      el.textContent = s;
      if (k < 1) el._scr = requestAnimationFrame(f); else el.textContent = text;
    };
    el._scr = requestAnimationFrame(f);
  }

  // ---------- side-menu fields ----------
  const COLS = 34, ROWS = 9;
  const grid = () => Array.from({ length: ROWS }, () => new Array(COLS).fill(' '));
  const FIELDS = {
    // flow: a turbulent vector field drawn with direction glyphs, like wind on a weather map
    flow: () => {
      const DIR = ['─', '╲', '│', '╱'];
      return (t) => {
        const g = grid();
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const a = Math.sin(x * 0.21 + t * 1.3) + Math.cos(y * 0.55 - t * 0.9) + Math.sin((x + y) * 0.13 + t * 0.6) * 1.4;
          const m = Math.sin(x * 0.11 - t * 0.7) * Math.cos(y * 0.4 + t * 0.5) + Math.sin((x - y * 2) * 0.09 + t * 1.1);
          if (m > 0.55) g[y][x] = DIR[(((Math.round(a * 2) % 4) + 4) % 4)];
          else if (m > 0.05) g[y][x] = m > 0.3 ? '·' : '.';
        }
        return g;
      };
    },
    // orbit: a dotted globe spinning around a tilted axis, depth shaded
    orbit: () => {
      const pts = [];
      for (let la = -80; la <= 80; la += 20) for (let lo = 0; lo < 360; lo += 12) pts.push([la, lo]);
      for (let lo = 0; lo < 360; lo += 45) for (let la = -90; la <= 90; la += 7) pts.push([la, lo]);
      const RAMP = '.·:+*#';
      return (t) => {
        const g = grid(), zb = grid().map((r) => r.map(() => -9));
        const rot = t * 0.9, tilt = 0.42;
        for (const [la, lo] of pts) {
          const a = (la * Math.PI) / 180, b = (lo * Math.PI) / 180 + rot;
          let x = Math.cos(a) * Math.cos(b), y = Math.sin(a), z = Math.cos(a) * Math.sin(b);
          const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
          const cx = Math.round(COLS / 2 + x * 8.6 * 1.9), cy = Math.round(ROWS / 2 + y2 * 4.1);
          if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || z2 < zb[cy][cx]) continue;
          zb[cy][cx] = z2;
          g[cy][cx] = z2 < -0.15 ? '.' : RAMP[Math.min(RAMP.length - 1, Math.floor(((z2 + 1) / 2) * RAMP.length))];
        }
        // a satellite on a wide orbit
        const s = t * 1.7, sx = Math.round(COLS / 2 + Math.cos(s) * 15.5), sy = Math.round(ROWS / 2 + Math.sin(s) * 3.6);
        if (sx >= 0 && sx < COLS && sy >= 0 && sy < ROWS && (Math.sin(s) > -0.2 || g[sy][sx] === ' ')) g[sy][sx] = '◆';
        return g;
      };
    },
    // life: Conway's game of life with fading trails; reseeds itself when it gets quiet
    life: () => {
      let cells = grid().map((r) => r.map(() => (Math.random() < 0.28 ? 1 : 0)));
      let age = grid().map((r) => r.map(() => 9)), last = 0, still = 0;
      const TRAIL = ['█', '▓', '▒', '░', '·', '.'];
      return (t) => {
        if (t - last > 0.11) {
          last = t;
          const nx = grid().map((r) => r.map(() => 0));
          let alive = 0, changed = 0;
          for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            let n = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += cells[(y + dy + ROWS) % ROWS][(x + dx + COLS) % COLS];
            const v = n === 3 || (n === 2 && cells[y][x]) ? 1 : 0;
            nx[y][x] = v; alive += v; if (v !== cells[y][x]) changed++;
            age[y][x] = v ? 0 : age[y][x] + 1;
          }
          cells = nx;
          still = changed < 3 ? still + 1 : 0;
          if (alive < 10 || still > 6) for (let k = 0; k < 40; k++) cells[(Math.random() * ROWS) | 0][(Math.random() * COLS) | 0] = 1;
        }
        return age.map((r) => r.map((a) => (a < TRAIL.length ? TRAIL[a] : ' ')));
      };
    },
    // signal: falling streams of glyphs with soft tails
    signal: () => {
      const drops = Array.from({ length: COLS }, () => ({ y: Math.random() * -ROWS * 2, v: 0.25 + Math.random() * 0.55, s: pick('01░▒/\\') }));
      return () => {
        const g = grid();
        for (let x = 0; x < COLS; x++) {
          const d = drops[x];
          d.y += d.v;
          if (d.y - 6 > ROWS) { d.y = Math.random() * -6; d.v = 0.25 + Math.random() * 0.55; }
          for (let k = 0; k < 6; k++) {
            const y = Math.floor(d.y) - k;
            if (y >= 0 && y < ROWS && x % 2 === 0) g[y][x] = k === 0 ? pick('01▓█') : k < 2 ? pick('01') : k < 4 ? '·' : '.';
          }
        }
        return g;
      };
    },
  };
  // exfil (secret, reward for 999+ notes): a hex dump scrolls up while a transfer bar fills
  FIELDS.exfil = () => {
    const H = '0123456789ABCDEF', row = () => Array.from({ length: COLS }, (_, x) => (x % 3 === 2 ? ' ' : pick(H)));
    let rows = Array.from({ length: ROWS - 1 }, row), acc = 0, k = 0;
    return () => {
      acc += 1; if (acc % 2 === 0) { rows.shift(); rows.push(row()); }
      k = (k + 0.6) % (COLS - 2);
      const bar = '[' + Array.from({ length: COLS - 2 }, (_, x) => (x < k ? '█' : '░')).join('') + ']';
      return [...rows.map((r, y) => r.map((c) => (Math.random() < 0.04 ? ' ' : y < 2 ? (c === ' ' ? ' ' : '·') : c))), [...bar]];
    };
  };
  // radar (secret): a sweeping beam over rings, targets light up when the beam passes and fade
  FIELDS.radar = () => {
    const cx = (COLS - 1) / 2, cy = (ROWS - 1) / 2, R = ROWS / 2 - 0.3;
    const targets = Array.from({ length: 5 }, () => ({ a: Math.random() * Math.PI * 2, r: 0.3 + Math.random() * 0.65, life: 0 }));
    let a = 0;
    return () => {
      a = (a + 0.09) % (Math.PI * 2);
      const g = grid();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const dx = (x - cx) / 2, dy = y - cy, d = Math.hypot(dx, dy) / R;
        if (d > 1.02) continue;
        let ang = Math.atan2(dy, dx); if (ang < 0) ang += Math.PI * 2;
        const behind = (a - ang + Math.PI * 2) % (Math.PI * 2);
        if (Math.abs(d - 1) < 0.07 || Math.abs(d - 0.5) < 0.06) g[y][x] = '·';
        if (behind < 0.12) g[y][x] = d < 0.95 ? '/' : '·';
        else if (behind < 0.5 && d < 0.95) g[y][x] = g[y][x] === ' ' ? '.' : g[y][x];
      }
      g[Math.round(cy)][Math.round(cx)] = 'o';
      for (const t of targets) {
        const behind = (a - t.a + Math.PI * 2) % (Math.PI * 2);
        if (behind < 0.12) t.life = 1; else t.life *= 0.96;
        if (t.life > 0.15) { const x = Math.round(cx + Math.cos(t.a) * t.r * R * 2), y = Math.round(cy + Math.sin(t.a) * t.r * R); if (g[y] && x >= 0 && x < COLS) g[y][x] = t.life > 0.6 ? '×' : t.life > 0.3 ? '+' : '·'; }
        if (Math.random() < 0.002) { t.a = Math.random() * Math.PI * 2; t.r = 0.3 + Math.random() * 0.65; }
      }
      return g;
    };
  };
  // maze (secret): a maze is carved by a random walk, then a runner finds the way through it; repeat
  FIELDS.maze = () => {
    const W = Math.floor((COLS - 1) / 2), H = Math.floor((ROWS - 1) / 2);
    let cells, stack, path, phase, pos, wait;
    const reset = () => {
      cells = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (x < W * 2 + 1 && y < H * 2 + 1 ? '█' : ' ')));
      stack = [[0, 0]]; cells[1][1] = ' '; path = []; phase = 'carve'; pos = 0; wait = 0;
    };
    reset();
    const seen = new Set(['0,0']);
    return () => {
      if (phase === 'carve') {
        for (let k = 0; k < 2 && stack.length; k++) {
          const [x, y] = stack[stack.length - 1];
          const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < W && ny < H && !seen.has(nx + ',' + ny));
          if (!n.length) { stack.pop(); continue; }
          const [nx, ny, dx, dy] = n[(Math.random() * n.length) | 0];
          cells[y * 2 + 1 + dy][x * 2 + 1 + dx] = ' '; cells[ny * 2 + 1][nx * 2 + 1] = ' ';
          seen.add(nx + ',' + ny); stack.push([nx, ny]);
          if (nx === W - 1 && ny === H - 1) path = stack.map(([px, py]) => [px * 2 + 1, py * 2 + 1]);
        }
        if (!stack.length) phase = 'run';
      } else if (phase === 'run') {
        if (pos < path.length) { const [px, py] = path[pos++]; cells[py][px] = pos === path.length ? '@' : '·'; } else { phase = 'rest'; }
      } else if (++wait > 40) { seen.clear(); seen.add('0,0'); reset(); }
      return cells.map((r) => r.map((c) => (c === '█' ? '▓' : c)));
    };
  };
  // fire (secret): the classic cellular fire, hot at the bottom, cooling upwards
  FIELDS.fire = () => {
    const heat = Array.from({ length: ROWS + 1 }, () => new Array(COLS).fill(0)), RAMP = ' .:-=+*#%@';
    return () => {
      for (let x = 0; x < COLS; x++) heat[ROWS][x] = Math.random() < 0.6 ? 1 : 0.2;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const b = heat[y + 1], v = (b[x] + b[(x + 1) % COLS] + b[(x + COLS - 1) % COLS] + (heat[y + 2] ? heat[y + 2][x] : b[x])) / 4.05;
        heat[y][x] = Math.max(0, v - 0.035);
      }
      return heat.slice(0, ROWS).map((r) => r.map((v) => RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length * 1.1))]));
    };
  };
  const FIELD_SECRET = { exfil: 'EXFIL', radar: 'RADAR', maze: 'MAZE', fire: 'FIRE' };
  const FIELD_NAMES = { flow: 'VORTEX', orbit: 'GLOBE', life: 'CONWAY', signal: 'BITRAIN', off: 'NULL' };
  const FIELD_DESC = { flow: ['Вихревое поле, как ветер на карте', 'A swirling field, like wind on a map'], orbit: ['Глобус из точек вращается', 'A spinning globe of dots'],
    life: ['Игра «Жизнь» Конвея', "Conway's Game of Life"], signal: ['Падающие потоки символов', 'Falling streams of glyphs'], off: ['Без анимации', 'No animation'],
    exfil: ['Поток выкачиваемых данных · награда', 'A stream of exfiltrated data · reward'], radar: ['Радар с целями · награда', 'A radar with targets · reward'],
    maze: ['Лабиринт строится и проходится · награда', 'A maze builds and solves itself · reward'], fire: ['ASCII-пламя · награда', 'ASCII fire · reward'] };
  // Another program is in front (a render, a game): decorative animation stops until the notebook is used again.
  const away = () => document.hidden || !document.hasFocus();
  const syncAway = () => document.body.classList.toggle('away', away());
  for (const ev of ['focus', 'blur']) window.addEventListener(ev, () => setTimeout(syncAway, 60));
  document.addEventListener('visibilitychange', syncAway);
  let fieldTimer = null;
  function field(el, kind) {
    clearInterval(fieldTimer);
    if (!FIELDS[kind]) { el.textContent = ''; el.hidden = true; return; }
    el.hidden = false;
    const step = FIELDS[kind]();
    let t = Math.random() * 50;
    el.textContent = ' '; const node = el.firstChild; // one text node, only its data changes
    const draw = () => { node.data = step(t).map((r) => r.join('')).join('\n'); };
    draw();
    if (reduce()) return;
    let prev = performance.now();
    fieldTimer = setInterval(() => {
      const now = performance.now(); t += Math.min(0.12, (now - prev) / 1000); prev = now;
      if (document.body.classList.contains('away') || document.hidden || !el.offsetParent || document.querySelector('#board.moving')) return; // the board gets the frame while it moves
      draw();
    }, 66);
  }

  // ---------- logo: assembles from noise, ripples under the pointer, a scanline passes now and then ----------
  const RAMP = ' .·:-=+*#%@';
  function logo(el, lines) {
    const base = lines.map((l) => l.split(''));
    const H = base.length, W = Math.max(...base.map((r) => r.length));
    let ripples = [], scan = -99, born = performance.now(), raf = 0, nextScan = performance.now() + 2500;
    const boost = (y, x, now) => {
      let b = 0;
      for (const r of ripples) { const d = Math.hypot((x - r.x) * 0.5, y - r.y), rad = (now - r.t) * 0.045; b += Math.exp(-((d - rad) ** 2) / 3) * Math.max(0, 1 - (now - r.t) / 900); }
      if (Math.abs(y - scan) < 2) b += 1 - Math.abs(y - scan) / 2;
      return b;
    };
    const render = (now) => {
      const age = now - born;
      const out = base.map((row, y) => row.map((c, x) => {
        if (c === ' ') return ' ';
        if (age < 650 && (x / W) * 650 > age - 120 + Math.sin(y) * 60) return Math.random() < 0.5 ? pick('░▒') : ' ';
        const b = boost(y, x, now);
        if (b > 0.85) return pick('▓█#@');
        if (b > 0.25) return RAMP[Math.min(RAMP.length - 1, RAMP.indexOf(c) + 2 + Math.round(b * 2))] || c;
        return c;
      }).join(''));
      el.textContent = out.join('\n');
    };
    const loop = (now) => {
      ripples = ripples.filter((r) => now - r.t < 900);
      if (now > nextScan && scan < -10) { scan = -2; nextScan = now + 7000 + Math.random() * 4000; }
      if (scan > -10) { scan += 0.6; if (scan > H + 2) scan = -99; }
      render(now);
      raf = now - born < 700 || ripples.length || scan > -10 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf && !reduce()) raf = requestAnimationFrame(loop); };
    el.textContent = lines.join('\n');
    if (reduce()) return;
    kick();
    let lastR = 0;
    el.addEventListener('pointermove', (e) => {
      const now = performance.now(); if (now - lastR < 140) return; lastR = now;
      const r = el.getBoundingClientRect();
      ripples.push({ x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, t: now });
      if (ripples.length > 5) ripples.shift();
      kick();
    });
    setInterval(() => { if (!away() && el.offsetParent && performance.now() > nextScan) kick(); }, 1000);
  }

  // ---------- wipe: a fast band of glyphs sweeps across a pane (board only) ----------
  function wipe(host) {
    if (reduce() || !host || host.hidden) return;
    const pre = document.createElement('pre');
    pre.className = 'ascii-wipe';
    host.append(pre);
    const cw = 7.2, lh = 13;
    const cols = Math.ceil(host.clientWidth / cw) + 2, rows = Math.ceil(host.clientHeight / lh) + 1;
    const t0 = performance.now(), D = 420;
    const f = (now) => {
      const k = (now - t0) / D;
      if (k >= 1) { pre.remove(); return; }
      const head = k * (cols + 24);
      let s = '';
      for (let y = 0; y < rows; y++) {
        let line = '';
        const off = Math.sin(y * 0.7) * 3;
        for (let x = 0; x < cols; x++) {
          const d = head - x + off;
          line += d < 0 ? ' ' : d < 2 ? '█' : d < 5 ? pick('▓▒') : d < 10 ? pick('░/\\|') : d < 16 ? (Math.random() < 0.3 ? '·' : ' ') : ' ';
        }
        s += line + '\n';
      }
      pre.textContent = s;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }

  // Watch Dogs 2 style: a dithered black screen with rings pulsing from the centre, a boot log typing in the corner,
  // a green prompt with a block cursor; then the interface breaks through the raster cell by cell from the centre,
  // with a few horizontal slices sliding. Drawn at 1/3 resolution and scaled up, so it stays light.
  function assemble(regions, done) {
    if (reduce()) { if (done) done(); return; }
    const W = innerWidth, H = innerHeight, S = 3, w = Math.ceil(W / S), h = Math.ceil(H / S);
    const cv = document.createElement('canvas');
    cv.className = 'ascii-build'; cv.width = w; cv.height = h;
    Object.assign(cv.style, { position: 'fixed', inset: '0', width: W + 'px', height: H + 'px', zIndex: 96, imageRendering: 'pixelated', pointerEvents: 'none' });
    const tx = document.createElement('canvas'); // text layer at full resolution
    tx.width = W; tx.height = H; Object.assign(tx.style, { position: 'fixed', inset: '0', zIndex: 97, pointerEvents: 'none' });
    document.body.append(cv, tx);
    const g = cv.getContext('2d'), t2 = tx.getContext('2d');
    const img = g.createImageData(w, h), px = img.data;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
    const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
    const CELL = 6;                                     // reveal cells (in low-res pixels)
    const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
    const reveal = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const d = Math.hypot(x * CELL + CELL / 2 - cx, (y * CELL + CELL / 2 - cy) * 1.4) / maxD;
      reveal[y * cols + x] = 1150 + d * 950 + Math.random() * 380;
    }
    const BOOT = ['Loading preliminary keymap.', 'Mounting Local and Kernel File Systems...', 'Starting N0T3B00K//OS 1.3 ...', '[ OK ] vault mounted', '[ OK ] crypt :: aes-256-gcm', '[ OK ] bridge :: claude-code', '[ OK ] operator session'];
    const PROMPT = 'N0T3B00K';
    const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#9BE7A9';
    const t0 = performance.now(), END = 3000;
    const slices = Array.from({ length: 5 }, () => ({ y: Math.random() * H, h: 8 + Math.random() * 40, at: 900 + Math.random() * 1500, dx: (Math.random() - 0.5) * 120 }));
    const frame = (now) => {
      const t = now - t0;
      // dither field: concentric rings + a slow swirl, ordered dither, punched out where the UI is revealed
      for (let y = 0; y < h; y++) {
        const ry = Math.floor(y / CELL) * cols;
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4, cell = reveal[ry + Math.floor(x / CELL)];
          if (t > cell) { px[i + 3] = 0; continue; }
          const dx = x - cx, dy = (y - cy) * 1.25, d = Math.hypot(dx, dy);
          const v = 0.5 + 0.5 * Math.sin(d * 0.16 - t * 0.011 + Math.atan2(dy, dx) * 0.5);
          const fade = Math.min(1, t / 400) * (0.55 + 0.45 * Math.max(0, 1 - d / maxD));
          const on = v * fade * 0.85 > BAYER[(y & 3) * 4 + (x & 3)];
          const edge = t > cell - 90;                    // the cell flashes just before it opens
          const c = edge ? 235 : on ? 150 : 8;
          px[i] = px[i + 1] = px[i + 2] = c; px[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      // text layer: boot log, centre prompt, sliding slices
      t2.clearRect(0, 0, W, H);
      t2.font = '600 13px "Cascadia Mono", Consolas, monospace'; t2.textBaseline = 'top';
      const typed = Math.floor(t / 22);
      let left = typed;
      BOOT.forEach((l, k) => { const n = Math.max(0, Math.min(l.length, left)); left -= l.length + 3; if (n && t < 2300) { t2.fillStyle = l.startsWith('[ OK ]') ? 'rgba(155,231,169,.95)' : 'rgba(230,230,226,.9)'; t2.fillText(l.slice(0, n), 24, 22 + k * 19); } });
      if (t > 350 && t < 2400) {
        const n = Math.min(PROMPT.length, Math.floor((t - 350) / 70));
        t2.font = '700 40px "Cascadia Mono", Consolas, monospace';
        const tw = t2.measureText(PROMPT).width, x0 = W / 2 - tw / 2, y0 = H / 2 - 24;
        t2.fillStyle = 'rgba(0,0,0,.6)'; t2.fillRect(x0 - 16, y0 - 10, tw + 56, 64);
        t2.fillStyle = accent; t2.fillText(PROMPT.slice(0, n), x0, y0);
        if (Math.floor(t / 260) % 2 === 0) t2.fillRect(x0 + t2.measureText(PROMPT.slice(0, n)).width + 4, y0 + 2, 22, 38);
      }
      for (const s of slices) if (t > s.at && t < s.at + 140) { t2.drawImage(cv, 0, s.y / S, w, s.h / S, s.dx, s.y, W, s.h); }
      if (t < END) requestAnimationFrame(frame);
      else { cv.remove(); tx.remove(); if (done) done(); }
    };
    requestAnimationFrame(frame);
  }

  /** Small looping glyph spinner inside an element; returns a stop function. */
  function spinner(el, kind = 'bar') {
    let i = 0;
    const F = kind === 'bar' ? null : ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    const id = setInterval(() => { i++; el.textContent = F ? F[i % F.length] : Array.from({ length: 8 }, (_, k) => ((k + i) % 8 < 3 ? '█' : '░')).join(''); }, 70);
    return () => clearInterval(id);
  }

  return { scramble, field, FIELD_NAMES, FIELD_SECRET, FIELD_DESC, FIELDS: Object.keys(FIELDS), logo, wipe, spinner, assemble, GL, pick };
})();
