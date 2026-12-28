// First-run guide ("you just logged into a hacker hub") and the 7-clicks-on-the-ape easter egg. Pure ASCII.
'use strict';
const Hub = (() => {
  const pick = (s) => s[(Math.random() * s.length) | 0];
  const W = 38, H = 13;
  const T = (ru, en) => (typeof I18N !== 'undefined' && I18N.lang === 'en' ? en : ru);
  const blank = () => Array.from({ length: H }, () => new Array(W).fill(' '));
  const put = (g, x, y, s) => { [...s].forEach((c, i) => { const X = x + i; if (y >= 0 && y < H && X >= 0 && X < W && c !== '\u0000') g[y][X] = c; }); };
  const box = (g, x, y, w, h, title = '') => {
    put(g, x, y, '┌' + '─'.repeat(w - 2) + '┐');
    for (let i = 1; i < h - 1; i++) { put(g, x, y + i, '│'); put(g, x + w - 1, y + i, '│'); }
    put(g, x, y + h - 1, '└' + '─'.repeat(w - 2) + '┘');
    if (title) put(g, x + 2, y, ` ${title} `);
  };

  // ---------- animated illustrations, one per module (t = seconds) ----------
  const ART = {
    notes(t) {
      const g = blank(); box(g, 0, 0, W, H, 'note.md');
      const lines = T(['# Идеи на неделю', '* созвон в 10:00', '- [x] макет главной', '- [ ] письмо клиенту', '/таблица ▸ ▦ 3×3'],
        ['# Ideas for the week', '* call at 10:00', '- [x] home page mockup', '- [ ] email the client', '/table ▸ ▦ 3×3']);
      const done = T(['▌ИДЕИ НА НЕДЕЛЮ', '• созвон в 10:00', '[x] макет главной', '[ ] письмо клиенту'], ['▌IDEAS FOR THE WEEK', '• call at 10:00', '[x] home page mockup', '[ ] email the client']);
      const typed = Math.floor(t * 18);
      let left = typed;
      lines.forEach((l, i) => {
        const n = Math.max(0, Math.min(l.length, left)); left -= l.length + 4;
        let s = l.slice(0, n);
        if (n === l.length && done[i]) s = done[i];
        put(g, 3, 2 + i * 2, s + (n < l.length && n > 0 ? (t * 4 % 1 < 0.5 ? '█' : ' ') : ''));
      });
      if (typed > 120) put(g, 3, 11, T('[ сохранено локально ✓ ]', '[ saved locally ✓ ]'));
      return g;
    },
    board(t) {
      const g = blank();
      const nodes = [[1, 1, 'IDEA'], [15, 0, 'MCP'], [27, 4, 'BOARD'], [3, 8, 'TEXT'], [18, 9, 'VIDEO']];
      const shown = Math.min(nodes.length, Math.floor(t * 2.2));
      nodes.slice(0, shown).forEach(([x, y, s]) => { box(g, x, y, s.length + 4, 3); put(g, x + 2, y + 1, s); });
      const links = [[0, 1], [1, 2], [0, 3], [3, 4], [4, 2]];
      links.forEach(([a, b], i) => {
        if (i + 2 > shown) return;
        const A = nodes[a], B = nodes[b];
        const ax = A[0] + A[2].length + 4, ay = A[1] + 1, bx = B[0], by = B[1] + 1;
        const steps = 22;
        for (let k = 1; k < steps; k++) {
          const x = Math.round(ax + ((bx - ax) * k) / steps), y = Math.round(ay + ((by - ay) * k) / steps);
          if (g[y] && g[y][x] === ' ') g[y][x] = '·';
        }
        const k = (t * 0.9 + i * 0.2) % 1, px = Math.round(ax + (bx - ax) * k), py = Math.round(ay + (by - ay) * k);
        if (g[py] && g[py][px] !== undefined && /[ ·]/.test(g[py][px])) g[py][px] = '◆';
      });
      return g;
    },
    search(t) {
      const g = blank(); box(g, 0, 0, W, H, 'CTRL+K');
      put(g, 2, 1, T('⌕> стрел', '⌕> arrow') + (t * 3 % 1 < 0.5 ? '█' : ' '));
      const rows = T(['Тестовая заметка', 'План запуска', 'Доска: стрелки', 'Рецепт борща', 'Схема стрелок', 'Список покупок', 'Идеи'],
        ['Test note', 'Launch plan', 'Board: arrows', 'Pancake recipe', 'Arrow diagram', 'Shopping list', 'Ideas']);
      const hits = [0, 2, 4];
      const scan = Math.floor(t * 6) % rows.length;
      rows.forEach((r, i) => {
        const hit = hits.includes(i) && Math.floor(t * 6) >= i;
        put(g, 2, 3 + i, (i === scan ? '▶ ' : '  ') + r.padEnd(22).slice(0, 22) + (hit ? ' ◆ HIT' : i === scan ? ' ░░░░' : ''));
      });
      put(g, 2, 11, `${hits.filter((h) => Math.floor(t * 6) >= h).length} / 7 · <1 MS`);
      return g;
    },
    vault(t) {
      const g = blank();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x * 7 + y * 13 + Math.floor(t * 12)) % 11 === 0) g[y][x] = pick('01░');
      const closed = t % 4 > 1.6;
      const lock = closed
        ? ['   ▄▀▀▀▀▄   ', '   █    █   ', ' ▄████████▄ ', ' ██  ▄▄  ██ ', ' ██  ██  ██ ', ' ██████████ ']
        : ['   ▄▀▀▀▀▄   ', '   █    ▀   ', ' ▄████████▄ ', ' ██  ▄▄  ██ ', ' ██  ██  ██ ', ' ██████████ '];
      lock.forEach((l, i) => put(g, 13, 3 + i, l));
      put(g, 9, 11, closed ? T('[ AES-256 · ЗАКРЫТО ]', '[ AES-256 · LOCKED  ]') : T('[ ВВОД ПАРОЛЯ...   ]', '[ ENTER PASSWORD... ]'));
      return g;
    },
    quick(t) {
      const g = blank();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) if (y % 3 === 0) g[y][x] = '·';
      put(g, 1, 0, T('▔▔ браузер ▔▔▔▔▔ мессенджер ▔▔▔▔', '▔▔ browser ▔▔▔▔▔ messenger ▔▔▔▔▔'));
      const up = Math.min(1, t * 1.6);
      const y0 = Math.round(12 - up * 9);
      box(g, 6, y0, 26, 7, 'Ctrl+Alt+N');
      const msg = T('купить кофе', 'buy coffee').slice(0, Math.max(0, Math.floor((t - 0.8) * 10)));
      put(g, 8, y0 + 2, msg + (t * 3 % 1 < 0.5 ? '█' : ''));
      if (t > 2.2) put(g, 8, y0 + 4, T('[1] РАБОТА  [2] ИДЕИ', '[1] WORK  [2] IDEAS'));
      return g;
    },
    sheet(t) {
      const g = blank();
      put(g, 1, 0, '     A        B        C');
      const vals = [[120, 340], [75, 410], [230, 95]];
      vals.forEach((r, i) => { put(g, 1, 2 + i * 2, `${i + 1}  │ ${String(r[0]).padStart(5)}  │ ${String(r[1]).padStart(5)}  │`); });
      const k = Math.min(1, Math.max(0, (t - 0.8) / 1.4));
      const total = Math.round((120 + 340 + 75 + 410 + 230 + 95) * k);
      vals.forEach((r, i) => put(g, 24, 2 + i * 2, String(Math.round((r[0] + r[1]) * k)).padStart(5)));
      put(g, 1, 9, T('4  │ =СУММ(A1:B3)', '4  │ =SUM(A1:B3)'));
      put(g, 1, 11, `   → ${k < 1 ? String(total).padStart(5) + ' ' + pick('▓▒░') : String(total).padStart(5) + ' OK'}`);
      return g;
    },
    link(t) {
      const g = blank();
      box(g, 0, 3, 10, 6, 'N0T3'); put(g, 2, 5, '▓▓▓▓▓▓'); put(g, 2, 6, '▓▓▓ ▓▓');
      box(g, 28, 1, 10, 5, 'CLAUDE'); put(g, 31, 3, '◉ ◉');
      box(g, 28, 7, 10, 6, 'iPhone'); put(g, 31, 9, '▭▭▭'); put(g, 31, 10, '▭▭');
      for (let x = 11; x < 27; x++) {
        const a = Math.sin(x * 0.7 - t * 6), b = Math.sin(x * 0.7 + t * 6);
        g[4][x] = a > 0.5 ? '~' : a > -0.3 ? '-' : ' ';
        g[9][x] = b > 0.5 ? '~' : b > -0.3 ? '-' : ' ';
      }
      put(g, 11, 2, T('MCP · кнопка CLAUDE', 'MCP · CLAUDE button')); put(g, 12, 11, T('Gmail · ваш аккаунт', 'Gmail · your account'));
      return g;
    },
  };

  const SLIDES = [
    { art: 'notes', en: 'NOTES', title: ['ЗАМЕТКИ', 'NOTES'], keys: ['Ctrl+N', '/'],
      text: ['Пишите как в Apple Notes. Markdown на лету: # заголовок, * точки, - дефисы, [] задачи. Наберите / — меню блоков. Правый клик по тексту — панель формата.',
        'Write like in Apple Notes. Markdown on the fly: # heading, * bullets, - dashes, [] tasks. Type / for the block menu. Right-click text for the format bar.'] },
    { art: 'board', en: 'BOARD', title: ['ДОСКА', 'BOARD'], keys: ['Ctrl+E', 'F', 'Shift'],
      text: ['У каждой заметки есть доска: стикеры, фигуры, стрелки, картинки, видео. ТЕКСТ / РЯДОМ / ДОСКА — сверху справа. F — показать всё, Shift — ровные фигуры.',
        'Every note has a board: stickies, shapes, arrows, images, video. TEXT / SPLIT / BOARD — top right. F shows everything, Shift draws perfect shapes.'] },
    { art: 'search', en: 'SEARCH', title: ['ПОИСК', 'SEARCH'], keys: ['Ctrl+K'],
      text: ['Мгновенный поиск по тексту всех заметок и по доскам. Совпадение подсвечивается прямо в заметке.', 'Instant search through the text of every note and every board. The match lights up inside the note.'] },
    { art: 'vault', en: 'VAULT', title: ['ЛИЧНЫЕ', 'PRIVATE'], keys: ['Ctrl+Shift+L'],
      text: ['Раздел под паролем: заметки шифруются на диске. Кодовая фраза или контрольный вопрос помогут, если забудете пароль.', 'A password-protected section: notes are encrypted on disk. A code phrase or a security question helps if you forget the password.'] },
    { art: 'quick', en: 'QUICK NOTE', title: ['БЫСТРАЯ ЗАМЕТКА', 'QUICK NOTE'], keys: ['Ctrl+Alt+N', 'F11'],
      text: ['Из любой программы: хоткей → пишете → СОХРАНИТЬ → цифра папки. Программа может жить в трее.', 'From any app: hotkey → write → SAVE → folder number. The app can live in the tray.'] },
    { art: 'sheet', en: 'TABLES', title: ['ТАБЛИЦЫ', 'TABLES'], keys: ['Tab', '='],
      text: ['Таблицы считают как Excel: =СУММ(A1:A3), =A1*2, =ЕСЛИ(B2>0;"да";"нет"). Буквы столбцов и номера строк видны, когда курсор в таблице.', 'Tables calculate like Excel: =SUM(A1:A3), =A1*2, =IF(B2>0,"yes","no"). Column letters and row numbers show while the caret is in a table.'] },
    { art: 'link', en: 'LINKS', title: ['СВЯЗИ', 'LINKS'], keys: ['C0NF1G'],
      text: ['Claude Code читает только заметки с кнопкой CLAUDE. iPhone синхронизируется через ВАШ Gmail — C0NF1G → iPHONE.', 'Claude Code reads only notes with the CLAUDE button on. The iPhone syncs through YOUR Gmail — C0NF1G → iPHONE.'] },
  ];
  const BOOT = ['N0T3B00K//OS v1.2 .............. BOOT', '[ OK ] mount vault ............. ./vault', '[ OK ] module :: editor', '[ OK ] module :: board', '[ OK ] module :: crypt  aes-256-gcm',
    '[ OK ] module :: search  index ready', '[ OK ] bridge :: claude-code (mcp)', '[ ** ] handshake ........... operator'];
  const tr = (pair) => (typeof I18N !== 'undefined' && I18N.lang === 'en' ? pair[1] : pair[0]);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * The hub. intro: language → boot log → "access keys issued", nickname → "wake up, <nick>" → modules.
   * Without intro it shows the modules only. Resolves { nick, lang }.
   */
  function guide(opts = {}) {
    const intro = !!opts.intro;
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.id = 'hub';
      el.innerHTML = `<div class="hub-scan"></div><pre class="hub-boot"></pre>
        <div class="hub-term" hidden><pre class="hub-lines"></pre><label class="hub-ask"><span class="hub-ps"></span><input class="hub-user" maxlength="24" spellcheck="false" autocomplete="off"><i class="lk-caret">█</i></label></div>
        <div class="hub-main" hidden>
          <div class="hub-head"><span class="hub-tag"></span><span class="hub-word"></span><span class="hub-step"></span></div>
          <div class="hub-body"><pre class="hub-art"></pre><div class="hub-text"><div class="hub-title"></div><p></p><div class="hub-keys"></div></div></div>
          <div class="hub-foot"><span class="hub-bar"></span><span class="hub-help"></span><button class="hub-next"></button></div>
        </div>`;
      document.body.append(el);
      const $h = (s) => el.querySelector(s);
      let i = -1, t0 = 0, raf = 0, closed = false, phase = intro ? 'lang' : 'slides', nick = opts.nick || '';
      const close = () => {
        if (closed) return; closed = true;
        cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true);
        el.classList.add('out'); setTimeout(() => el.remove(), 380);
        resolve({ nick, lang: typeof I18N !== 'undefined' ? I18N.lang : 'ru' });
      };
      // ---- terminal part of the intro: text is typed out, like an old terminal ----
      const lines = $h('.hub-lines');
      const typeLine = async (text, cls = '', speed = 22) => {
        const row = document.createElement('div'); if (cls) row.className = cls; lines.append(row);
        for (let k = 1; k <= text.length; k++) { if (closed) return; row.textContent = text.slice(0, k); await sleep(speed); }
      };
      const askLang = () => {
        $h('.hub-boot').hidden = true; $h('.hub-term').hidden = false; $h('.hub-ask').hidden = true;
        lines.innerHTML = `<div class="hub-big-sm">${dotText('SELECT LANGUAGE', 18)}</div><div class="hub-opts"><span><b>[1]</b> РУССКИЙ</span><span><b>[2]</b> ENGLISH</span></div><div class="dim">1 / 2 · ← →</div>`;
      };
      const chooseLang = async (l) => {
        phase = 'boot';
        if (opts.onLang) opts.onLang(l);
        lines.innerHTML = ''; $h('.hub-term').hidden = true;
        await bootLog();
        await askNick();
      };
      const bootLog = async () => {
        const boot = $h('.hub-boot'); boot.hidden = false;
        for (let n = 1; n <= BOOT.length + 2 && !closed; n++) {
          boot.textContent = BOOT.slice(0, n).join('\n') + (n < BOOT.length ? '\n' + Array.from({ length: 18 }, () => pick('░▒▓')).join('') : '');
          await sleep(120);
        }
        await sleep(250); boot.hidden = true;
      };
      const askNick = async () => {
        phase = 'nick';
        $h('.hub-term').hidden = false; lines.innerHTML = '';
        await typeLine(tr(['> Ключи доступа для пользователя $US3R выданы.', '> Access keys for user $US3R have been issued.']), 'ok');
        await typeLine(tr(['> Пожалуйста, введи свой никнейм:', '> Please enter your nickname:']));
        $h('.hub-ps').textContent = '$US3R=';
        $h('.hub-ask').hidden = false;
        const inp = $h('.hub-user'); inp.value = ''; setTimeout(() => inp.focus(), 30);
      };
      const takeNick = async () => {
        const inp = $h('.hub-user');
        nick = (inp.value.trim().replace(/\s+/g, '_') || 'OPERATOR').slice(0, 24);
        $h('.hub-ask').hidden = true;
        await typeLine(`> ${tr(['Оператор', 'Operator'])} ${nick} ${tr(['принят. Загружаю модули…', 'accepted. Loading modules…'])}`, 'ok', 16);
        await sleep(500);
        if (closed) return;
        $h('.hub-term').hidden = true;
        show(0);
      };
      // ---- modules ----
      const show = (k) => {
        if (k >= SLIDES.length) return finale();
        phase = 'slides';
        i = Math.max(0, k); t0 = performance.now();
        const s = SLIDES[i];
        $h('.hub-main').hidden = false; $h('.hub-boot').hidden = true;
        ASCII.scramble($h('.hub-tag'), `MODULE ${String(i + 1).padStart(2, '0')}`, 260);
        $h('.hub-word').innerHTML = dotText(s.en, 22);
        ASCII.scramble($h('.hub-title'), tr(s.title), 300);
        $h('.hub-text p').textContent = tr(s.text);
        $h('.hub-keys').innerHTML = s.keys.map((k2) => `<kbd>${esc(k2)}</kbd>`).join('');
        $h('.hub-step').textContent = `${String(i + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`;
        $h('.hub-bar').textContent = '[' + SLIDES.map((_, j) => (j <= i ? '■' : '□')).join('') + ']';
        $h('.hub-help').textContent = tr(['← → ЛИСТАТЬ · ENTER ДАЛЕЕ · ESC ПРОПУСТИТЬ', '← → BROWSE · ENTER NEXT · ESC SKIP']);
        $h('.hub-next').textContent = i === SLIDES.length - 1 ? tr(['ВОЙТИ →', 'ENTER →']) : tr(['ДАЛЕЕ →', 'NEXT →']);
      };
      const finale = async () => {
        if (phase === 'wake' || phase === 'final') return;
        i = SLIDES.length; phase = 'wake';
        $h('.hub-main').hidden = true; $h('.hub-boot').hidden = true;
        $h('.hub-term').hidden = false; $h('.hub-ask').hidden = true;
        lines.innerHTML = ''; lines.classList.add('wake');
        await sleep(350);
        await typeLine(`Wake up, ${nick || 'OPERATOR'}...`, 'wake-line', 95);
        await sleep(1300);
        phase = 'final';
        close();
      };
      const loop = (now) => {
        if (phase === 'slides' && i >= 0 && i < SLIDES.length) $h('.hub-art').textContent = ART[SLIDES[i].art](Math.max(0, (now - t0) / 1000)).map((r) => r.join('')).join('\n');
        raf = requestAnimationFrame(loop);
      };
      const onKey = (e) => {
        if (phase === 'nick') { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); phase = 'nick-done'; takeNick(); } else e.stopPropagation(); return; }
        e.stopPropagation();
        if (phase === 'lang') {
          if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); chooseLang('ru'); }
          else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); chooseLang('en'); }
          return;
        }
        if (e.key === 'Escape') { e.preventDefault(); if (phase === 'slides') finale(); else if (phase === 'wake') close(); return; }
        if (phase !== 'slides') return;
        if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); if (i > 0) show(i - 1); }
      };
      window.addEventListener('keydown', onKey, true);
      $h('.hub-next').onclick = () => show(i + 1);
      el.addEventListener('click', (e) => { const o = e.target.closest('.hub-opts span'); if (o && phase === 'lang') chooseLang(o.textContent.includes('ENGLISH') ? 'en' : 'ru'); });
      raf = requestAnimationFrame(loop);
      if (intro) askLang(); else show(0);
      window.__hub = { next: () => show(i + 1), close, lang: chooseLang, nick: (v) => { $h('.hub-user').value = v; phase = 'nick-done'; takeNick(); }, get step() { return i; }, get phase() { return phase; } };
    });
  }

  // ---------- easter egg: the ape wrecks a tiny level right where the logo is ----------
  const APE = [
    [' ▄█▄ ', '█▀█▀█', '▀▀ ▀▀'], // arms down
    ['▄ █ ▄', '▀███▀', ' ▀ ▀ '], // arms up, beating its chest
  ];
  function rampage(host) {
    if (!host || host.querySelector('.kong')) return;
    window.dispatchEvent(new CustomEvent('nb:rampage'));
    const CW = 36, CH = 15;
    const el = document.createElement('div');
    el.className = 'kong';
    el.innerHTML = '<pre class="kong-screen"></pre>';
    host.append(el);
    const scr = el.querySelector('.kong-screen');
    scr.style.fontSize = Math.max(5, Math.min(el.clientWidth / (CW * 0.6), el.clientHeight / (CH * 1.02))) + 'px';
    // three tilted girders with ladders, the ape on top
    const girders = [0, 1, 2].map((k) => {
      const y = 5 + k * 3, dir = k % 2 ? -1 : 1, cells = [];
      for (let x = 2; x < CW - 2; x++) cells.push([x, y + (Math.round(((x - 2) / (CW - 4)) * dir) + (dir < 0 ? 1 : 0)), x % 2 ? '=' : '#']);
      return { cells, dir };
    });
    const gy = (k, x) => { const c = girders[Math.min(k, 2)].cells.find((q) => q[0] === Math.round(x)); return c ? c[1] : 5 + k * 3; };
    const ladders = [[8, 0], [27, 1], [14, 1]];
    const top = { x: 3, y: 1 }, heap = new Array(CW).fill(0);
    let parts = null, barrels = [], frame = 0, phase = 'taunt', shake = 0, raf = 0, apeY = top.y, apeVy = 0, t0 = performance.now(), msg = '';
    const grid = () => Array.from({ length: CH }, () => new Array(CW).fill(' '));
    const put = (g, x, y, s) => [...s].forEach((c, i) => { const X = Math.round(x) + i, Y = Math.round(y); if (Y >= 0 && Y < CH && X >= 0 && X < CW && c !== ' ') g[Y][X] = c; });
    const close = () => { cancelAnimationFrame(raf); el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    el.addEventListener('click', (e) => { e.stopPropagation(); close(); });
    const loop = (now) => {
      const t = Math.max(0, (now - t0) / 1000);
      frame++;
      const g = grid();
      if (!parts) {
        for (const gd of girders) for (const [x, y, c] of gd.cells) put(g, x, y, c);
        for (const [x, k] of ladders) for (let y = gy(k, x) + 1; y < gy(k + 1, x); y++) put(g, x, y, 'H');
      }
      if (phase === 'taunt' || phase === 'rage') {
        const ay = phase === 'rage' ? top.y - Math.round(Math.abs(Math.sin(t * 9))) : top.y;
        APE[Math.floor(t * (phase === 'rage' ? 9 : 3)) % 2].forEach((l, i) => put(g, top.x, ay + i, l));
      } else {
        // dropped onto the rubble, still beating its chest
        apeVy += 0.1; apeY += apeVy;
        let floor = CH;
        for (let j = 0; j < 5; j++) floor = Math.min(floor, CH - 1 - heap[top.x + j]);
        if (apeY + 3 > floor + 1) { apeY = floor - 2; apeVy = 0; }
        APE[Math.floor(t * 5) % 2].forEach((l, i) => put(g, top.x, apeY + i, l));
      }
      if (phase === 'taunt' && frame % 34 === 0) barrels.push({ k: 0, x: top.x + 6, vx: 0.35, y: 0 });
      for (const b of barrels) {
        if (b.fall) { b.y += 0.4; if (b.k + 1 > 2 || b.y >= gy(b.k + 1, b.x) - 1) { b.fall = false; b.k += 1; if (b.k <= 2) b.vx = girders[b.k].dir * 0.35; } }
        else { b.x += b.vx; b.y = gy(b.k, b.x) - 1; if (b.x < 3 || b.x > CW - 4) { b.fall = true; b.x = Math.max(3, Math.min(CW - 4, b.x)); } }
        if (b.k <= 2) put(g, b.x, b.y, frame % 8 < 4 ? '@' : 'o');
      }
      barrels = barrels.filter((b) => b.k <= 2);
      if (phase === 'taunt' && t > 3.4) { phase = 'rage'; msg = '!RAGE!'; }
      if (phase === 'rage' && t > 4.6) {
        phase = 'smash'; shake = 1; msg = ''; barrels = [];
        apeY = top.y; apeVy = -1.2;
        parts = [];
        for (const gd of girders) for (const [x, y, c] of gd.cells) parts.push({ x, y, vx: (Math.random() - 0.5) * 1.2, vy: -Math.random(), c: pick('=#/\\_.,`') });
        for (const [x, k] of ladders) for (let y = gy(k, x) + 1; y < gy(k + 1, x); y++) parts.push({ x, y, vx: Math.random() - 0.5, vy: -Math.random(), c: pick('H|:') });
      }
      if (parts) {
        for (const p of parts) { // debris piles up column by column
          if (!p.rest) {
            p.vy += 0.08; p.x += p.vx; p.y += p.vy;
            if (p.x < 0 || p.x > CW - 1) { p.vx *= -1; p.x = Math.max(0, Math.min(CW - 1, p.x)); }
            let col = Math.max(0, Math.min(CW - 1, Math.round(p.x)));
            if (p.y >= CH - 1 - heap[col]) {
              // a piece slides off a taller stack, so the rubble settles into a mound
              for (let k = 0; k < CW; k++) {
                const l = col > 0 ? heap[col - 1] : 99, r = col < CW - 1 ? heap[col + 1] : 99;
                if (heap[col] - Math.min(l, r) < 2) break;
                col += l <= r ? -1 : 1;
              }
              heap[col] = Math.min(CH - 3, heap[col] + 1);
              p.y = CH - heap[col]; p.x = col; p.rest = true;
            }
          }
          put(g, p.x, p.y, p.c);
        }
      }
      if (phase === 'smash' && t > 7.4) { phase = 'over'; msg = 'LEVEL DESTROYED'; }
      if (phase === 'over' && t > 10.5) { close(); return; }
      if (msg) put(g, Math.round((CW - msg.length) / 2), phase === 'over' ? 1 : 0, msg);
      if (shake > 0) { shake *= 0.92; scr.style.transform = `translate(${(Math.random() - 0.5) * 6 * shake}px, ${(Math.random() - 0.5) * 5 * shake}px)`; if (shake < 0.03) { shake = 0; scr.style.transform = ''; } }
      scr.textContent = g.map((r) => r.join('')).join('\n');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.__kong = { close, get phase() { return phase; } };
  }

  /** Counts quick clicks on the logo; the 7th one starts the rampage inside the logo block. */
  function watchApe(el) {
    let clicks = [];
    el.addEventListener('click', () => {
      const now = performance.now();
      clicks = clicks.filter((c) => now - c < 3000);
      clicks.push(now);
      el.classList.remove('poked'); void el.offsetWidth; el.classList.add('poked');
      if (clicks.length >= 7) { clicks = []; rampage(el.closest('.logo-block') || el.parentElement); }
    });
  }
  return { guide, rampage, watchApe };
})();
