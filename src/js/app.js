// App shell: state, sidebar, note list, settings, import/export, Claude bridge.
'use strict';
(async () => {
  const APP = '[N0t3b00k]';
  // theme ids stay stable (saved in settings); names are hacker crews
  const THEMES = [['paper', 'ANONYMOUS', 'Anonymous'], ['fog', 'EQUATION', 'Equation Group'], ['bone', 'DEADCOW', 'Cult of the Dead Cow'], ['ink', 'LAZARUS', 'Lazarus Group'], ['phosphor', 'LULZSEC', 'LulzSec'], ['shadow', 'SHADOW', 'The Shadow Brokers']];
  const FONTS = {
    sans: ['Segoe UI', '"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif'], arial: ['Arial', 'Arial,Helvetica,sans-serif'],
    calibri: ['Calibri', 'Calibri,"Segoe UI",sans-serif'], verdana: ['Verdana', 'Verdana,Geneva,sans-serif'],
    georgia: ['Georgia', 'Georgia,"Times New Roman",serif'], times: ['Times New Roman', '"Times New Roman",Times,serif'],
    mono: ['Cascadia Mono', '"Cascadia Mono","Cascadia Code",Consolas,monospace'], courier: ['Courier New', '"Courier New",Courier,monospace'],
  };
  const DEFAULTS = { theme: 'paper', font: 'sans', size: 16, width: 'normal', folders: ['Личное', 'Работа', 'Идеи'], claude: true, lastNote: null, keys: {},
    claudeFolders: [], field: 'flow', searchPrivate: false, closeToTray: false, iosFolder: 'iPhone', iosAuto: true,
    autoTheme: { on: false, day: 'paper', night: 'ink', dayAt: '08:00', nightAt: '21:00' }, mouse: { middle: 'pan', x1: 'undo', x2: 'redo', wheelX: 'pan' } };
  // [id, label, default binding, supports hold/press modes]
  const KEY_DEFS = [
    { cap: 'ПРИЛОЖЕНИЕ' },
    ['app.find', 'Поиск по всем заметкам', { code: 'KeyK', ctrl: true }], ['app.new', 'Новая заметка', { code: 'KeyN', ctrl: true }],
    ['app.findIn', 'Поиск в открытой заметке', { code: 'KeyF', ctrl: true }], ['app.search', 'Фильтр списка', { code: 'KeyF', ctrl: true, shift: true }],
    ['app.import', 'Импорт файла', { code: 'KeyO', ctrl: true }], ['app.mode', 'Текст ↔ доска', { code: 'KeyE', ctrl: true }],
    ['app.split', 'Текст и доска рядом', { code: 'KeyE', ctrl: true, shift: true }], ['app.toBoard', 'Текст → схема', { code: 'KeyB', ctrl: true, shift: true }],
    ['app.pin', 'Поверх всех окон', { code: 'KeyP', ctrl: true, shift: true }], ['app.panels', 'Скрыть панели (кнопка ≡)', { code: 'Backslash', ctrl: true }],
    ['app.full', 'Во весь экран: только заметка', { code: 'F11' }],
    ['app.toList', 'Узкое окно: список заметок', { code: 'Digit1', alt: true }], ['app.toNav', 'Узкое окно: папки', { code: 'Digit2', alt: true }],
    ['app.lock', 'Закрыть личные заметки', { code: 'KeyL', ctrl: true, shift: true }], ['app.config', 'Настройки C0NF1G', { code: 'Comma', ctrl: true }],
    { cap: 'ГЛОБАЛЬНО · ИЗ ЛЮБОЙ ПРОГРАММЫ' },
    ['global.quick', 'Быстрая заметка', { code: 'KeyN', ctrl: true, alt: true }],
    { cap: 'ДОСКА · УДЕРЖАНИЕ ИЛИ НАЖАТИЕ' },
    ['board.pan', 'Панорама', { code: 'Space', mode: 'hold' }, true], ['board.resize', 'Размер выделенного', { code: 'KeyS', mode: 'hold' }, true],
    ['board.move', 'Перемещение выделенного', { code: 'KeyG', mode: 'hold' }, true], ['board.zoom', 'Масштаб холста', { code: 'KeyZ', mode: 'hold' }, true],
    { cap: 'ДОСКА · ИНСТРУМЕНТЫ' },
    ['board.fit', 'Показать всё (фокус)', { code: 'KeyF' }], ['board.shot', 'Скриншот области доски', { code: 'KeyS', ctrl: true, shift: true }],
    ['tool.select', 'Выбор', { code: 'KeyV' }], ['tool.hand', 'Рука', { code: 'KeyH' }], ['tool.sticky', 'Стикер', { code: 'KeyN' }],
    ['tool.text', 'Текст', { code: 'KeyT' }], ['tool.rect', 'Прямоугольник', { code: 'KeyR' }], ['tool.ellipse', 'Эллипс', { code: 'KeyO' }],
    ['tool.arrow', 'Стрелка', { code: 'KeyA' }], ['tool.pen', 'Карандаш', { code: 'KeyP' }], ['tool.image', 'Изображение', { code: 'KeyI' }],
  ];
  const KEY_ROWS = KEY_DEFS.filter((d) => Array.isArray(d));
  const scopeOf = (id) => (id.startsWith('app.') ? 'app' : id.startsWith('global.') ? 'global' : 'board');
  // KeyboardEvent.code binding -> Electron accelerator for the global shortcut
  const accel = (b) => {
    if (!b || !b.code) return '';
    let k = b.code.replace(/^Key/, '').replace(/^Digit/, '');
    const M = { Space: 'Space', Backslash: '\\', Slash: '/', Period: '.', Comma: ',', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Enter: 'Enter' };
    if (M[k]) k = M[k]; else if (k.startsWith('Arrow')) k = k.slice(5); else if (k.startsWith('Numpad')) k = 'num' + k.slice(6).toLowerCase(); else if (!/^([A-Z0-9]|F\d{1,2})$/.test(k)) return '';
    return [b.ctrl && 'Control', b.alt && 'Alt', b.shift && 'Shift', k].filter(Boolean).join('+');
  };
  const keyLabel = (b) => {
    if (!b || !b.code) return '—';
    const k = b.code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num').replace('Backslash', '\\').replace('Space', I18N.L('Пробел', 'Space')).replace('Slash', '/')
      .replace('Period', '.').replace('Comma', ',').replace('Minus', '-').replace('Equal', '=').replace('BracketLeft', '[').replace('BracketRight', ']').replace('Semicolon', ';').replace('Quote', "'");
    return [b.ctrl && 'Ctrl', b.shift && 'Shift', b.alt && 'Alt', k].filter(Boolean).join('+');
  };
  const keyMatch = (b, e) => b && b.code === e.code && !!b.ctrl === (e.ctrlKey || e.metaKey) && !!b.shift === e.shiftKey && !!b.alt === e.altKey;

  const boot = await nb.load();
  const S = { boot, settings: NBShared.healSettings(boot.settings, DEFAULTS), notes: new Map(), cur: null, view: { type: 'all' }, query: '', boardLoaded: false,
    lock: boot.lock || { set: false, open: false }, privateCount: boot.privateCount || 0 };
  if (!Array.isArray(S.settings.folders)) S.settings.folders = [];
  if (!S.settings.keys || typeof S.settings.keys !== 'object') S.settings.keys = {};
  const keys = () => {
    const out = {};
    for (const [id, , def] of KEY_ROWS) out[id] = id in S.settings.keys ? S.settings.keys[id] : def;
    return out;
  };
  for (const n of boot.notes) S.notes.set(n.id, n);
  const cur = () => (S.cur ? S.notes.get(S.cur) : null);
  const saveSettings = debounce(() => nb.saveSettings(S.settings), 300);

  // ---------- persistence ----------
  const dirty = new Set();
  // Claude sees a note when its own button is on or its whole folder is shared (never private notes)
  const claudeOn = (n) => !!n && !n.private && !n.deleted && (!!n.claude || (!!n.folder && (S.settings.claudeFolders || []).includes(n.folder)));
  // pixel Claude Code mascot used on the note button and on shared folders
  const CLAUDE_SVG = '<svg class="claude-mark" viewBox="0 0 9 9">' + ['.........', '.#######.', '.#.###.#.', '#########', '#########', '.#######.', '.#.#.#.#.', '.#.#.#.#.', '.........']
    .map((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')).join('') + '</svg>';
  // Codex mark: an original pixel terminal prompt ">_" in a frame
  const CODEX_SVG = '<svg class="claude-mark codex-mark" viewBox="0 0 9 9">' + ['.#######.', '#.......#', '#.#.....#', '#..#....#', '#...#...#', '#..#....#', '#.#..##.#', '#.......#', '.#######.']
    .map((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')).join('') + '</svg>';
  const AIS = { claude: ['CLAUDE', 'Claude Code'], codex: ['CODEX', 'Codex'] };
  const aiId = () => (S.settings.ai === 'codex' ? 'codex' : 'claude');
  const aiName = () => AIS[aiId()][0];
  const aiSvg = () => (aiId() === 'codex' ? CODEX_SVG : CLAUDE_SVG);
  // messages are written with CLAUDE; with Codex chosen they say CODEX
  const aiText = (t) => (aiId() === 'codex' ? String(t).replace(/CLAUDE CODE/g, 'CODEX').replace(/Claude Code/g, 'Codex').replace(/CLAUDE/g, 'CODEX').replace(/Claude/g, 'Codex') : t);
  const clean = (n) => ({ id: n.id, title: n.title, folder: n.folder || '', pinned: !!n.pinned, deleted: n.deleted || null, claude: !!n.claude && !n.private, ...(n.private ? { private: true } : {}),
    created: n.created, updated: n.updated, mode: ['board', 'split'].includes(n.mode) ? n.mode : 'text', html: n.html || '', board: n.board || { items: [] }, md: mdFor(n) });
  async function flushNow() {
    saveSoon.cancel();
    const ids = [...dirty]; dirty.clear();
    for (const id of ids) { const n = S.notes.get(id); if (n) { try { await nb.saveNote(clean(n)); } catch (e) { dirty.add(id); toast('НЕ УДАЛОСЬ СОХРАНИТЬ'); } } }
  }
  const saveSoon = debounce(() => flushNow().then(claudeSoon), 500);
  function touch(n, quiet) { if (!quiet) { n.updated = Date.now(); n._text = null; if (new Date().getHours() === 3 && !S.boot.selftest && typeof unlockAch === 'function') unlockAch('nightowl'); /* self-tests must not depend on the clock */ } dirty.add(n.id); saveSoon(); }
  const mdFor = (n) => {
    if (n._mdAt !== n.updated) { n._md = [htmlToMd(n.html), boardToMd(n.board)].filter(Boolean).join('\n\n'); n._mdAt = n.updated; }
    return n._md;
  };
  let lastSync = '';
  async function claudeSync() {
    const list = [...S.notes.values()].filter(claudeOn).map((n) => ({ id: n.id, title: n.title, folder: n.folder, mode: n.mode, created: n.created, updated: n.updated, md: mdFor(n) }));
    const key = JSON.stringify([S.settings.claude, S.settings.claudeFolders, list.map((l) => [l.id, l.updated, l.title, l.folder, l.mode])]);
    if (key === lastSync) return;
    try { await nb.claudeSync({ enabled: !!S.settings.claude, notes: list }); lastSync = key; } catch {}
  }
  const claudeSoon = debounce(claudeSync, 1200);

  // ---------- small UI kit ----------
  const toastEl = $('#toast'); let toastT;
  // toast: signal rings spread from the centre inside the toast frame and thin out into dots before its edge,
  // then the message lights up on a plate in the theme's accent colour
  let toastRaf = 0;
  // only plain ASCII glyphs while decoding: they are exactly one cell wide in the mono font, so nothing jumps out of the plate
  const GLY = '#@%&$*+=?';
  const decode = (msg, k) => { const n = Math.floor(msg.length * k); return msg.slice(0, n) + [...msg.slice(n)].map((c) => (c === ' ' ? ' ' : ASCII.pick(GLY))).join(''); };
  // four styles (C0NF1G -> look): PING (sonar rings), DEDSEC (bracket plate), SHELL (console line), DITHER (raster plate).
  // Every message sits on a solid plate, so it reads on light and dark themes alike.
  const TOASTS = [['rings', 'PING', 'Сонар: кольца расходятся от сообщения', 'Sonar: rings spread out from the message'],
    ['frame', 'DEDSEC', 'Плашка в уголках, текст расшифровывается', 'A bracketed plate, the text decodes'],
    ['term', 'SHELL', 'Строка консоли с курсором', 'A console line with a cursor'],
    ['raster', 'DITHER', 'Плашка проявляется растром', 'The plate develops out of a dither'],
    ['morse', 'MORSE', 'Текст простукивается азбукой Морзе · награда', 'Tapped out in Morse code · reward']];
  const MORSE = { A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·', G: '−−·', H: '····', I: '··', J: '·−−−', K: '−·−', L: '·−··', M: '−−', N: '−·', O: '−−−', P: '·−−·', Q: '−−·−', R: '·−·', S: '···', T: '−', U: '··−', V: '···−', W: '·−−', X: '−··−', Y: '−·−−', Z: '−−··',
    А: '·−', Б: '−···', В: '·−−', Г: '−−·', Д: '−··', Е: '·', Ж: '···−', З: '−−··', И: '··', Й: '·−−−', К: '−·−', Л: '·−··', М: '−−', Н: '−·', О: '−−−', П: '·−−·', Р: '·−·', С: '···', Т: '−', У: '··−', Ф: '··−·', Х: '····', Ц: '−·−·', Ч: '−−−·', Ш: '−−−−', Щ: '−−·−', Ы: '−·−−', Ь: '−··−', Э: '··−··', Ю: '··−−', Я: '·−·−' };
  function toast(msg) {
    msg = aiText(I18N.t(String(msg)));
    cancelAnimationFrame(toastRaf); clearTimeout(toastT);
    const style = TOASTS.some((t) => t[0] === S.settings.toastStyle) ? S.settings.toastStyle : 'rings';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    toastEl.className = 'ts-' + style;
    toastEl.innerHTML = '<pre class="ts-rings"></pre><span class="ts-text"><b></b></span>';
    const pre = toastEl.firstChild, wrap = toastEl.querySelector('.ts-text'), txt = wrap.firstChild;
    toastEl.hidden = false; void toastEl.offsetWidth; toastEl.classList.add('show');
    const t0 = performance.now();
    let len = 900;
    let draw;
    if (style === 'rings') {
      // odd sizes: the centre falls exactly on a character cell, which is where the message plate sits
      let cols = Math.max(29, Math.min(91, msg.length + 18)); if (cols % 2 === 0) cols++;
      const rows = 5, cx = (cols - 1) / 2, cy = (rows - 1) / 2, maxR = cols * 0.5 * 0.92, waves = [0, 260, 520], RING = 780;
      len = waves[waves.length - 1] + RING + 40;
      draw = (t) => {
        let out = '';
        for (let y = 0; y < rows; y++) {
          let line = '';
          for (let x = 0; x < cols; x++) {
            const d = Math.hypot(x - cx, (y - cy) * 2.4);
            let ch = ' ';
            for (const w of waves) { const r = ((t - w) / RING) * maxR; if (r > 0 && r <= maxR && Math.abs(d - r) < 0.75) { const k = r / maxR; ch = k < 0.3 ? 'o' : k < 0.6 ? '*' : k < 0.82 ? '·' : '.'; } }
            line += ch;
          }
          out += line + (y < rows - 1 ? '\n' : '');
        }
        pre.textContent = t < len ? out : '';
        if (t > 420) { txt.textContent = decode(msg, Math.min(1, (t - 420) / 320)); wrap.classList.add('on'); }
      };
    } else if (style === 'frame') {
      // DedSec: the plate opens from the middle between two corner brackets (drawn with CSS, not glyphs), then the text decodes
      len = 760;
      draw = (t) => {
        wrap.classList.add('on');
        toastEl.style.setProperty('--open', Math.min(1, t / 240).toFixed(3));
        txt.textContent = t < 240 ? ' '.repeat(msg.length) : decode(msg, Math.min(1, (t - 240) / 420));
        toastEl.classList.toggle('lit', t >= 240);
      };
    } else if (style === 'morse') {
      // each letter is tapped as dots and dashes, then flips to the letter; the plate is a solid card
      const per = Math.max(18, Math.min(45, 900 / Math.max(1, msg.length)));
      len = msg.length * per + 200;
      draw = (t) => {
        wrap.classList.add('on');
        const n = Math.min(msg.length, Math.floor(t / per));
        const ch = msg[n], tap = ch ? (MORSE[ch.toUpperCase()] || '') : '';
        txt.innerHTML = `${esc(msg.slice(0, n))}<em>${esc(tap)}</em>`;
      };
    } else if (style === 'term') {
      // a console line typed out with a block cursor
      len = Math.min(900, 40 + msg.length * 22);
      draw = (t) => { const n = Math.min(msg.length, Math.floor((t / len) * msg.length)); txt.innerHTML = `<em>&gt; </em>${esc(msg.slice(0, n))}<u></u>`; wrap.classList.add('on'); };
    } else {
      // dither: the plate comes out of a dot pattern that thickens (constant width), then the text settles
      len = 640;
      draw = (t) => {
        wrap.classList.add('on');
        toastEl.dataset.lvl = Math.min(4, Math.floor(t / 80));
        txt.textContent = t < 320 ? ' '.repeat(msg.length) : decode(msg, Math.min(1, (t - 320) / 300));
      };
    }
    const frame = (now) => { const t = now - t0; draw(t); if (t < len + 30) toastRaf = requestAnimationFrame(frame); else if (style === 'term') txt.innerHTML = `<em>&gt; </em>${esc(msg)}<u class="blink"></u>`; };
    if (reduce) { draw(len + 1000); if (style === 'term') txt.innerHTML = `<em>&gt; </em>${esc(msg)}`; } else toastRaf = requestAnimationFrame(frame);
    toastT = setTimeout(() => { toastEl.classList.add('out'); toastT = setTimeout(() => { toastEl.hidden = true; }, 260); }, 2700);
  }



  const modal = $('#modal'), mInput = $('#modal-input'), mText = $('#modal-text');
  let modalDone = null;
  function openModal({ label, value, text, ok = 'OK' }) {
    return new Promise((res) => {
      if (modalDone) modalDone(null);
      $('#modal-label').textContent = label; $('#modal-ok').textContent = ok;
      mInput.hidden = value === undefined; mText.hidden = !text; mText.textContent = text || '';
      modal.hidden = false;
      if (value !== undefined) { mInput.value = value; mInput.focus(); mInput.select(); } else $('#modal-ok').focus();
      modalDone = (v) => { modalDone = null; modal.hidden = true; res(v); };
    });
  }
  $('#modal-ok').onclick = () => modalDone && modalDone(mInput.hidden ? true : mInput.value);
  $('#modal-cancel').onclick = () => modalDone && modalDone(null);
  modal.addEventListener('mousedown', (e) => { if (e.target === modal && modalDone) modalDone(null); });
  modal.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#modal-ok').click(); } else if (e.key === 'Escape') { e.preventDefault(); $('#modal-cancel').click(); } e.stopPropagation(); });
  const ask = (label, value = '') => openModal({ label, value });
  const confirmBox = (label, text, ok) => openModal({ label, text, ok }).then(Boolean);

  const menu = $('#menu');
  function showMenu(x, y, items) {
    menu.innerHTML = items.map((it, i) => (it === null ? '<hr>' : it.cap ? `<div class="menu-cap">${esc(it.cap)}</div>` :
      `<button data-i="${i}" class="${it.danger ? 'danger' : ''}"><span>${it.on ? '● ' : ''}${esc(it.label)}</span>${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ''}</button>`)).join('');
    menu.hidden = false;
    // the whole menu must fit the window: first tighter rows, then two columns; scrolling only as the last resort
    menu.classList.remove('dense', 'cols');
    if (menu.scrollHeight > innerHeight - 16) menu.classList.add('dense');
    if (menu.scrollHeight > innerHeight - 16) menu.classList.add('cols');
    menu.style.overflowY = menu.scrollHeight > menu.clientHeight + 2 ? 'auto' : 'hidden'; // no idle scrollbar when it all fits
    menu.style.left = clamp(x, 8, innerWidth - menu.offsetWidth - 8) + 'px';
    menu.style.top = clamp(y, 8, innerHeight - menu.offsetHeight - 8) + 'px';
    menu.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; menu.hidden = true; items[+b.dataset.i].run(); };
  }
  document.addEventListener('mousedown', (e) => {
    if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true;
    const st = $('#settings');
    if (!st.hidden && !st.contains(e.target) && !e.target.closest('#btn-settings, #btn-cfg-tb, #me')) st.hidden = true;
  }, true);
  window.addEventListener('blur', () => { menu.hidden = true; });

  // ---------- appearance ----------
  // ---------- themes: manual pick, automatic day / night, quick switcher in the title bar ----------
  const isNight = (a) => { const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), t = (x) => { const [h, mm] = String(x).split(':').map(Number); return (h || 0) * 60 + (mm || 0); };
    const d = t(a.dayAt), n = t(a.nightAt); return d < n ? m < d || m >= n : m >= n && m < d; };
  function autoTheme(force) {
    const a = S.settings.autoTheme; if (!a || !a.on) return;
    const want = isNight(a) ? a.night : a.day;
    if (force || S.settings.theme !== want) { if (S.settings.theme !== want) { S.settings.theme = want; applyLook(); saveSettings(); if (!force) toast(isNight(a) ? '☾ НОЧНАЯ ТЕМА' : '☀ ДНЕВНАЯ ТЕМА'); } }
  }
  function pickTheme(k) {
    const a = S.settings.autoTheme;
    if (k !== S.settings.theme) S.settings.themePair = [S.settings.theme, k];
    S.settings.theme = k;
    if (a && a.on) a[isNight(a) ? 'night' : 'day'] = k; // with auto on, a manual pick sets the current slot
    applyLook(); saveSettings();
  }
  // the header theme icon, two-tone: left outline in the theme's ink, right half in its accent
  const themeIcon = () => `<svg class="px" viewBox="0 0 9 9">${PIX.theme.map((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${x >= 5 ? 'var(--sw-acc)' : 'var(--sw-ink)'}"/>` : '')).join('')).join('')}</svg>`;
  function themePop() {
    const pop = $('#theme-pop'), s = S.settings;
    pop.innerHTML = `<div class="tp-cap">${I18N.L('ТЕМА', 'THEME')}${s.autoTheme.on ? `<span>${I18N.L('АВТО', 'AUTO')} · ${isNight(s.autoTheme) ? '☾' : '☀'}</span>` : ''}</div>` +
      THEMES.map(([k, n, full]) => `<button data-tp="${k}" class="${s.theme === k ? 'on' : ''}"><i class="tp-ico" data-theme="${k}">${themeIcon()}</i><span class="tp-name">${n}</span><span class="tp-full">${full}</span><b class="tp-on">${s.theme === k ? '●' : ''}</b></button>`).join('');
    const r = $('#btn-theme').getBoundingClientRect();
    pop.hidden = false;
    pop.style.top = r.bottom + 8 + 'px'; pop.style.left = Math.min(innerWidth - pop.offsetWidth - 8, r.left - pop.offsetWidth / 2 + r.width / 2) + 'px';
  }
  // middle click on the theme icon: flip between the two themes picked last
  $('#btn-theme').addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  $('#btn-theme').addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    e.preventDefault();
    const s = S.settings, pair = (s.themePair || []).filter((k) => THEMES.some((t) => t[0] === k));
    const next = pair.length === 2 ? (pair[0] === s.theme ? pair[1] : pair[0]) : null;
    if (!next) { toast('ВЫБЕРИТЕ ДВЕ ТЕМЫ ПОДРЯД — КОЛЁСИКО БУДЕТ ПЕРЕКЛЮЧАТЬ МЕЖДУ НИМИ'); return; }
    const keep = [...pair]; pickTheme(next); s.themePair = keep; saveSettings();
    toast(`ТЕМА: ${THEMES.find((t) => t[0] === next)[1]}`);
    if (!$('#theme-pop').hidden) themePop();
  });
  $('#btn-theme').onclick = (e) => { e.stopPropagation(); if ($('#theme-pop').hidden) themePop(); else $('#theme-pop').hidden = true; };
  $('#theme-pop').addEventListener('click', (e) => { const b = e.target.closest('[data-tp]'); if (!b) return; pickTheme(b.dataset.tp); themePop(); if (!$('#settings').hidden) renderSettings(); });
  document.addEventListener('mousedown', (e) => { const p = $('#theme-pop'); if (!p.hidden && !p.contains(e.target) && !e.target.closest('#btn-theme')) p.hidden = true; }, true);
  setInterval(() => autoTheme(false), 30 * 1000);

  // note text settings sit in the editor toolbar (right side): font, size, line width, spelling
  const WIDTHS = [['narrow', 'УЗКО'], ['normal', 'НОРМА'], ['full', 'ШИРОКО']];
  // line width as a picture: three text lines in a page frame, short to long
  const WIDTH_ICON = { narrow: [6, 10], normal: [4, 12], full: [1.5, 14.5] };
  const widthIcon = (w) => { const [a, b] = WIDTH_ICON[w] || WIDTH_ICON.normal; return `<svg class="tl-wico" viewBox="0 0 16 12" width="16" height="12"><path d="M.5 .5v11M15.5 .5v11" class="fr"/><path d="M${a} 3H${b}M${a} 6H${b}M${a} 9H${a + (b - a) * 0.6}"/></svg>`; };
  const tlPop = document.createElement('div'); tlPop.id = 'tl-pop'; tlPop.className = 'popover'; tlPop.hidden = true; document.body.append(tlPop);
  const closeTlPop = () => { tlPop.hidden = true; };
  document.addEventListener('mousedown', (e) => { if (!tlPop.hidden && !tlPop.contains(e.target) && !e.target.closest('[data-tl]')) closeTlPop(); }, true);
  function openTlPop(anchor, html) {
    tlPop.innerHTML = html; tlPop.hidden = false;
    const r = anchor.getBoundingClientRect();
    tlPop.style.left = clamp(r.right - tlPop.offsetWidth, 8, innerWidth - tlPop.offsetWidth - 8) + 'px'; tlPop.style.top = r.bottom + 6 + 'px';
  }
  function tlPopFor(k, anchor) {
    const s = S.settings;
    if (k === 'width') openTlPop(anchor, `<div class="menu-cap">${I18N.L('ШИРИНА СТРОКИ', 'LINE WIDTH')}</div><div class="tl-wseg">${WIDTHS.map(([id, n]) => `<button data-tw="${id}" class="${s.width === id ? 'on' : ''}" title="${I18N.t(n)}">${widthIcon(id)}</button>`).join('')}</div>`);
    if (k === 'spell') {
      const on = s.spell !== false, lines = on && s.spellLines !== false, a = clamp(+s.spellAlpha || 75, 10, 100);
      openTlPop(anchor, `<div class="menu-cap">${I18N.L('ОРФОГРАФИЯ', 'SPELLING')}</div>
        <button class="tl-row${on ? ' on' : ''}" data-ts="spell"><span>${I18N.L('Проверять слова', 'Check words')}</span><b>${on ? '[1]' : '[0]'}</b></button>
        <button class="tl-row${lines ? ' on' : ''}" data-ts="lines"><span>${I18N.L('Подчёркивать ошибки', 'Underline mistakes')}</span><b>${lines ? '[1]' : '[0]'}</b></button>
        <label class="tl-alpha${lines ? '' : ' off'}"><span>${I18N.L('Яркость волны', 'Wave strength')}</span><input type="range" id="tl-alpha" min="10" max="100" step="5" value="${a}"><b id="tl-alpha-v">${a}%</b></label>
        <div class="tl-sample"><span>${I18N.L('пример', 'sample')}</span> <u>${I18N.L('ошибкка', 'mistakke')}</u></div>`);
    }
  }
  tlPop.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  tlPop.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const s = S.settings;
    if (b.dataset.tw) { s.width = b.dataset.tw; closeTlPop(); }
    else if (b.dataset.ts === 'spell') s.spell = s.spell === false;
    else if (b.dataset.ts === 'lines') { s.spellLines = s.spellLines === false; if (s.spellLines) s.spell = true; }
    applyLook(); saveSettings();
    if (!tlPop.hidden) tlPopFor('spell', $('#tb-look [data-tl="spell"]'));
  });
  tlPop.addEventListener('input', (e) => {
    if (e.target.id !== 'tl-alpha') return;
    S.settings.spellAlpha = +e.target.value; $('#tl-alpha-v').textContent = e.target.value + '%';
    applyLook(); saveSettings();
  });
  function renderTbLook() {
    const box = $('#tb-look'); if (!box) return;
    const s = S.settings, spell = s.spell !== false;
    box.innerHTML = `<button data-tl="font" class="tl-font" title="${I18N.L('Шрифт текста заметок', 'Note text font')}"><span style='font-family:${FONTS[s.font][1]}'>Aa</span>${esc(FONTS[s.font][0])}<i>▾</i></button>` +
      `<span class="tl-size"><button data-tl="smaller" title="${I18N.L('Меньше текст', 'Smaller text')}">−</button><b title="${I18N.L('Размер текста', 'Text size')}">${clamp(+s.size || 16, 12, 24)}</b><button data-tl="bigger" title="${I18N.L('Крупнее текст', 'Bigger text')}">+</button></span>` +
      `<button data-tl="width" class="tl-width" title="${I18N.L('Ширина строки', 'Line width')}">${widthIcon(s.width)}<i>▾</i></button>` +
      `<button data-tl="spell" class="tl-spell${spell ? ' is-on' : ''}" title="${spell ? I18N.L('Орфография включена · правый клик по слову — варианты', 'Spelling is on · right-click a word for suggestions') : I18N.L('Орфография выключена', 'Spelling is off')}"><span class="tl-abc">ABC</span><b class="tl-mark">${spell ? '✓' : '×'}</b><i>▾</i></button>`;
  }
  $('#toolbar').addEventListener('mousedown', (e) => {
    const b = e.target.closest('[data-tl]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const s = S.settings, r = b.getBoundingClientRect(), done = () => { applyLook(); saveSettings(); };
    const k = b.dataset.tl;
    if (k === 'smaller' || k === 'bigger') { s.size = clamp((+s.size || 16) + (k === 'bigger' ? 1 : -1), 12, 24); done(); return; }
    if (k === 'font') showMenu(r.left, r.bottom + 6, [{ cap: I18N.L('ШРИФТ ЗАМЕТОК', 'NOTE FONT') }, ...Object.entries(FONTS).map(([id, [n]]) => ({ label: n, on: s.font === id, run: () => { s.font = id; done(); } }))]);
    if (k === 'width' || k === 'spell') { if (!tlPop.hidden && tlPop.dataset.k === k) closeTlPop(); else { tlPop.dataset.k = k; tlPopFor(k, b); } }
  }, true);
  function applyLook() {
    const s = S.settings;
    if (!THEMES.some((t) => t[0] === s.theme)) s.theme = 'paper';
    if (!FONTS[s.font]) s.font = 'sans';
    document.body.dataset.theme = s.theme;
    document.body.dataset.width = s.width;
    $('#ed').spellcheck = s.spell !== false;
    document.body.classList.toggle('no-spell-lines', s.spellLines === false);
    document.documentElement.style.setProperty('--spell-a', clamp(+s.spellAlpha || 75, 10, 100) + '%');
    document.documentElement.style.setProperty('--note-font', FONTS[s.font][1]);
    document.documentElement.style.setProperty('--note-size', clamp(+s.size || 16, 12, 24) + 'px');
    renderTbLook();
  }
  // ---------- C0NF1G: settings in tabs, each row = what it is + a short hint + the control ----------
  S.cfgTab = 'account';
  const VER = String(boot.version || '1.5.0').split('.').slice(0, 2).join('.');
  $('#tb-tag').textContent = 'V' + VER;
  const CFG_TABS = [['account', 'АККАУНТ'], ['look', 'ВИД И ЯЗЫК'], ['keys', 'КЛАВИШИ'], ['private', 'ЛИЧНОЕ'],
    ['iphone', 'iPHONE'], ['claude', 'ИИ · AI'], ['window', 'ОКНО'], ['about', 'О ПРОГРАММЕ']];
  const cfgRow = (label, hint, control, cls = '') => `<div class="cfg-row ${cls}"><div class="cfg-l"><b>${label}</b>${hint ? `<span>${hint}</span>` : ''}</div><div class="cfg-c">${control}</div></div>`;
  const cfgSwitch = (id, on) => `<button id="${id}" class="bit${on ? ' on' : ''}${S.flipped === id ? (on ? ' flip-on' : ' flip-off') : ''}" role="switch" aria-checked="${!!on}"><span class="bit-blk"></span><span class="bit-d d0">0</span><i class="bit-sep"></i><span class="bit-d d1">1</span></button>`;
  // the flip: block jumps with a smear, the digit decodes through glyphs, a few bits fly off. ~0.4 s, only on click.
  function playFlip() {
    const id = S.flipped; S.flipped = null;
    const b = id && document.getElementById(id); if (!b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const on = b.classList.contains('on'), d = b.querySelector(on ? '.d1' : '.d0'), final = on ? '1' : '0';
    const seq = ['▓', '▒', '░', on ? '0' : '1', '#', final]; let k = 0;
    const iv = setInterval(() => { d.textContent = seq[k++]; if (k >= seq.length) clearInterval(iv); }, 40);
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i'); p.className = 'bit-px'; p.textContent = Math.random() < 0.5 ? '0' : '1';
      p.style.setProperty('--dx', `${(on ? 1 : -1) * (10 + Math.random() * 26)}px`); p.style.setProperty('--dy', `${(Math.random() - 0.5) * 34}px`);
      p.style.setProperty('--d', `${Math.random() * 90}ms`); p.style.left = on ? '75%' : '25%';
      b.append(p); setTimeout(() => p.remove(), 620);
    }
    setTimeout(() => b.classList.remove('flip-on', 'flip-off'), 520);
  }
  const cfgGroup = (title, html) => `<div class="cfg-group"><div class="cfg-cap">${title}</div>${html}</div>`;
  const me = () => { const u = S.settings.user || (S.settings.user = {}); if (!u.avatar) u.avatar = 'glider'; return u; };
  function renderMe() {
    const u = me();
    $('#me').innerHTML = `<pre class="me-ava">${esc(AVATARS.small(u.avatar))}</pre><span class="me-nick">${esc(u.nick ? '@' + u.nick : '@OPERATOR')}</span>`;
  }
  function renderSettings() {
    const s = S.settings, u = me();
    const old = $('.cfg-panels'), sc = old ? old.scrollTop : 0;
    const panel = (id, html) => `<section class="cfg-panel" data-tab="${id}"${S.cfgTab === id ? '' : ' hidden'}>${html}</section>`;
    const lockState = !S.lock.set ? 'ПАРОЛЬ ЕЩЁ НЕ ЗАДАН' : S.lock.open ? 'ОТКРЫТЫ ДО ЗАКРЫТИЯ ИЛИ ПЕРЕЗАПУСКА' : 'ЗАКРЫТЫ';
    $('#settings').innerHTML = `
      <div class="cfg-head"><span class="cfg-logo">${dotText('C0NF1G', 15)}</span><span class="cfg-path">~/n0t3b00k/config/${S.cfgTab}</span><span class="tb-space"></span><button class="cfg-x" id="cfg-close" title="Закрыть (Esc)">✕</button></div>
      <div class="cfg-body">
        <nav class="cfg-tabs">${CFG_TABS.map(([id, l], i) => `<button data-tab="${id}" class="${S.cfgTab === id ? 'on' : ''}"><i>${String(i + 1).padStart(2, '0')}</i><span>${l}</span></button>`).join('')}<div class="cfg-tabs-foot">${dotText('V' + VER, 9)}</div></nav>
        <div class="cfg-panels">
          ${panel('account', cfgGroup('ОПЕРАТОР', `
            <div class="acc-card"><pre class="acc-ava">${esc(AVATARS.text(u.avatar))}</pre>
              <div class="acc-id"><label class="cfg-cap" for="nick-input">НИКНЕЙМ</label><input id="nick-input" class="field" maxlength="24" spellcheck="false" placeholder="OPERATOR" value="${esc(u.nick || '')}">
              <span class="cfg-hint">${esc(I18N.L(AVATARS.get(u.avatar).ru, AVATARS.get(u.avatar).en))}</span></div></div>`) +
            cfgGroup('АЧИВКИ', cfgRow(`${Achieve.ACH.filter((a) => ach()[a.id]).length} / ${Achieve.ACH.length}`, `${Achieve.ACH.filter((a) => ach()[a.id]).map((a) => a.name).join(' · ') || I18N.L('пока ни одной — ищите пасхалки', 'none yet, look for easter eggs')}${owned().length ? ' · ' + I18N.L('награды: ', 'rewards: ') + owned().map(rewardName).join(', ') : ''}`,
              '<button class="pill" id="ach-room">TROPHY.EXE</button>')) +
            cfgGroup('АВАТАР', `<div class="ava-grid">${AVATARS.list.filter((a) => !a.secret || unlocked(a.id)).map((a) => `<button data-avatar="${a.id}" class="${u.avatar === a.id ? 'on' : ''}" title="${esc(I18N.L(a.ru, a.en))}"><pre>${esc(a.art.join('\n'))}</pre><span>${a.name}</span></button>`).join('')}</div>`))}
          ${panel('look', cfgGroup('ИНТЕРФЕЙС', cfgRow('ЯЗЫК', 'Ваши заметки не переводятся', `<span data-noi18n>${segHtml('lang', [['ru', 'RU'], ['en', 'EN']], s.lang || 'ru')}</span>`) +
              cfgRow('ТЕМА', 'Ещё быстрее — значок в шапке окна', ddHtml('theme-k', THEMES.map(([k, n, full]) => [k, n, full, `<i class="dd-sw" data-theme="${k}"></i>`]), s.theme)) +
              cfgRow('АВТО: ДЕНЬ И НОЧЬ', 'Тема сама меняется по времени', cfgSwitch('auto-theme', s.autoTheme.on)) +
              (s.autoTheme.on ? `<div class="auto-theme">
                <div class="at-slot"><span class="at-cap">☀ ДЕНЬ С</span><input type="time" id="at-day" value="${s.autoTheme.dayAt}"><div class="at-sw">${THEMES.map(([k, n]) => `<button data-at-day="${k}" title="${n}" class="${s.autoTheme.day === k ? 'on' : ''}"><i data-theme="${k}"></i></button>`).join('')}</div></div>
                <div class="at-slot"><span class="at-cap">☾ НОЧЬ С</span><input type="time" id="at-night" value="${s.autoTheme.nightAt}"><div class="at-sw">${THEMES.map(([k, n]) => `<button data-at-night="${k}" title="${n}" class="${s.autoTheme.night === k ? 'on' : ''}"><i data-theme="${k}"></i></button>`).join('')}</div></div>
              </div>` : '')) +
            cfgGroup('СКРИНШОТ ДОСКИ', cfgRow('КУДА', 'Камера в панели доски или Ctrl+Shift+S: выделили область — готово', segHtml('shot-to', [['clip', 'БУФЕР'], ['disk', 'ДИСК'], ['both', 'ОБА']], (s.shot || {}).to || 'clip')) +
              cfgRow('КАЧЕСТВО', 'Во сколько раз чётче, чем на экране', segHtml('shot-q', [['1', '1×'], ['2', '2×'], ['4', '4×']], String((s.shot || {}).q || 2))) +
              cfgRow('ФОРМАТ', 'PNG — без потерь, JPG — легче', segHtml('shot-f', [['png', 'PNG'], ['jpg', 'JPG']], (s.shot || {}).format || 'png')) +
              (((s.shot || {}).to || 'clip') !== 'clip' ? cfgRow('ПАПКА', `<span class="cfg-path-s" data-noi18n>${esc((s.shot || {}).dir || S.shotDefault || '')}</span>`, '<button class="pill" id="shot-dir">ВЫБРАТЬ</button>') : '')) +
            cfgGroup('ЭФФЕКТЫ', cfgRow('УВЕДОМЛЕНИЯ', 'Выбор сразу покажет пример', ddHtml('toast', TOASTS.filter((t) => t[0] !== 'morse' || unlocked('morse')).map(([k, n, ru, en]) => [k, n, I18N.L(ru, en)]), s.toastStyle || 'rings')) +
              (unlocked('saver') ? cfgRow('ЗАСТАВКА', 'ASCII-скринсейвер при простое · награда', ddHtml('saver', [['0', I18N.L('ВЫКЛ', 'OFF')], ['2', '2 MIN'], ['5', '5 MIN'], ['10', '10 MIN']], String(+s.saver || 0))) : '') +
              cfgRow('АНИМАЦИЯ В МЕНЮ', 'Клик по самой анимации тоже переключает', ddHtml('field', Object.entries({ ...ASCII.FIELD_NAMES, ...Object.fromEntries(Object.entries(ASCII.FIELD_SECRET).filter(([k]) => unlocked(k))) }).map(([k, n]) => [k, n, I18N.L(...ASCII.FIELD_DESC[k])]), s.field))))}
          ${panel('keys', cfgGroup('ГОРЯЧИЕ КЛАВИШИ', `<div class="cfg-hint">Клик по клавише — назначить новую. У действий доски: УДЕРЖ — работает, пока клавиша зажата; НАЖ — включается и ждёт клика.</div>
            <div class="hk-list">${KEY_DEFS.map((d) => {
              if (!Array.isArray(d)) return `<div class="hk-cap">${d.cap}</div>`;
              const [id, label, , modal] = d; const k = keys()[id];
              return `<div class="hk-row"><span>${label}</span>${modal ? `<button class="hk-mode" data-hk-mode="${id}" title="Удержание или нажатие">${k && k.mode === 'press' ? 'НАЖ' : 'УДЕРЖ'}</button>` : ''}<button class="hk-key" data-hk="${id}">${esc(keyLabel(k))}</button></div>`;
            }).join('')}</div>
            <div class="row-btns"><button class="pill" id="hk-reset">СБРОСИТЬ ВСЕ КЛАВИШИ</button></div>`) +
            cfgGroup('МЫШЬ НА ДОСКЕ', mouseRow('middle', 'СРЕДНЯЯ КНОПКА', 'Зажать и вести — двигать доску, как с пробелом', ['pan', 'fit', 'hand', 'none']) +
              mouseRow('x1', 'БОКОВАЯ «НАЗАД»', 'Нижняя кнопка под большим пальцем', ['undo', 'redo', 'fit', 'zoomOut', 'zoomIn', 'hand', 'videos', 'none']) +
              mouseRow('x2', 'БОКОВАЯ «ВПЕРЁД»', 'Верхняя кнопка под большим пальцем', ['redo', 'undo', 'fit', 'zoomIn', 'zoomOut', 'hand', 'videos', 'none']) +
              mouseRow('wheelX', 'ГОРИЗОНТАЛЬНОЕ КОЛЕСО', 'Колесо под большим пальцем (MX Master) или Shift + колесо', ['pan', 'zoom', 'none'])))}
          ${panel('private', cfgGroup('ЛИЧНЫЕ ЗАМЕТКИ', cfgRow('СОСТОЯНИЕ', `${lockState} · ${S.privateCount} шт. Шифрование AES-256, ключ — ваш пароль.`,
              `<button class="pill" id="lock-btn">${!S.lock.set ? 'ЗАДАТЬ ПАРОЛЬ' : S.lock.open ? 'ЗАКРЫТЬ СЕЙЧАС' : 'ОТКРЫТЬ'}</button>`) +
            (S.lock.set && S.lock.phrase ? cfgRow('СМЕНИТЬ ПАРОЛЬ', S.lock.q != null ? 'Старый пароль или ответ на контрольный вопрос' : 'Старый пароль или кодовая фраза', '<button class="pill" id="lock-change">СМЕНИТЬ</button>') : '') +
            (S.lock.set && !S.lock.open && S.lock.phrase ? cfgRow('ЗАБЫЛИ ПАРОЛЬ?', S.lock.q != null ? 'Ответьте на контрольный вопрос и задайте новый' : 'Введите кодовую фразу и задайте новый', '<button class="pill" id="lock-reset">ВОССТАНОВИТЬ</button>') : '') +
            cfgRow('ПОИСК ПО ЛИЧНЫМ', 'Ctrl+K ищет и в них, когда они открыты паролем', cfgSwitch('search-private', s.searchPrivate))))}
          ${panel('iphone', cfgGroup('iPHONE · ЧЕРЕЗ ВАШ GMAIL', iosHtml()))}
          ${panel('claude', cfgGroup('ИИ-АССИСТЕНТ', cfgRow('ПРЕДПОЧТИТЕЛЬНЫЙ ИИ', 'Чей значок и команда подключения показываются в программе. MCP-сервер один, работает с обоими', `<div class="seg ai-seg" style="--n:2;--k:${aiId() === 'codex' ? 1 : 0}"><button data-ai="claude" class="${aiId() === 'claude' ? 'on' : ''}">${CLAUDE_SVG}CLAUDE</button><button data-ai="codex" class="${aiId() === 'codex' ? 'on' : ''}">${CODEX_SVG}CODEX</button></div>`) +
            cfgRow(`ДОСТУП ${aiName()}`, `Только к заметкам с кнопкой ${aiName()} в шапке и к открытым папкам`, cfgSwitch('claude-global', s.claude)) +
            cfgRow('ПОДКЛЮЧИТЬ MCP', `<span class="cfg-path-s" data-noi18n>${esc(boot.mcp.args[0])}</span>`, '<button class="pill" id="mcp-copy">⧉ КОПИРОВАТЬ</button>') +
            cfgRow('ПАПКИ', esc(boot.paths.claude), '<button class="pill" data-reveal="claude">AI</button><button class="pill" data-reveal="vault">ХРАНИЛИЩЕ</button>')))}
          ${panel('window', cfgGroup('ОКНО', cfgRow('КРЕСТИК ПРЯЧЕТ В ТРЕЙ', 'Программа остаётся в трее, хоткей быстрой заметки работает', cfgSwitch('close-tray', s.closeToTray)) +
            cfgRow('БЫСТРАЯ ЗАМЕТКА', `Из любой программы: ${esc(keyLabel(keys()['global.quick']))}`, '<button class="pill" id="quick-btn">ОТКРЫТЬ</button>') +
            cfgRow('АВТОЗАПУСК С WINDOWS', 'При входе в Windows программа тихо стартует в трее: окно откроется по клику на значок', cfgSwitch('autostart', !!S.boot.autostart)) +
            cfgRow('ВО ВЕСЬ ЭКРАН', `Только заметка: ${esc(keyLabel(keys()['app.full']))} · панели: ${esc(keyLabel(keys()['app.panels']))}`, '') +
            cfgRow('ПОВЕРХ ВСЕХ ОКОН', esc(keyLabel(keys()['app.pin'])), '')))}
          ${panel('about', `<div class="about-big"><pre class="about-logo">${esc(NB_LOGO.small.join('\n'))}</pre><div><div class="dots">${dotText(APP, 14)}</div>
              <p>V${VER} · ЛОКАЛЬНЫЙ БЛОКНОТ С ДОСКОЙ<br>UNPNK <b>×</b> CLAUDE CODE</p></div></div>` +
            cfgGroup('ОБНОВЛЕНИЯ', updRow() + cfgRow('ПРОВЕРЯТЬ РАЗ В ДЕНЬ', 'Программа спрашивает у GitHub номер последней версии. Больше ничего не отправляет', cfgSwitch('auto-update', s.autoUpdate !== false))) +
            cfgGroup('БЭКАП НАСТРОЕК', cfgRow('ЭКСПОРТ И ИМПОРТ', 'Тема, язык, клавиши, мышь, вид, папки, ник и аватар — одним файлом .n0t3cfg. Заметки, пароли и почта в него не попадают.',
              '<button class="pill" id="cfg-export">⇩ ЭКСПОРТ</button><button class="pill" id="cfg-import">⇧ ИМПОРТ</button>')) +
            cfgGroup('ПОМОЩЬ', cfgRow('ГАЙД ПО ФУНКЦИЯМ', 'Короткий тур по модулям', '<button class="pill" id="guide-btn">ПОКАЗАТЬ</button>')))}
        </div>
      </div>`;
    const np = $('.cfg-panels'); if (np) np.scrollTop = sc;
    playFlip();
  }
  // ---------- updates: a new release on GitHub -> the version tag in the title bar lights up -> one button installs it ----------
  S.upd = { state: '' };
  function updRow() {
    const u = S.upd, v = esc(u.version || '');
    const [label, hint, btn] = u.state === 'found' ? [`ВЫШЛА ВЕРСИЯ ${v}`, u.full ? 'Её нужно скачать целиком: откроется страница на GitHub' : 'Скачается и перезапустит программу. Заметки не трогает', u.full ? 'ОТКРЫТЬ' : 'ОБНОВИТЬ']
      : u.state === 'load' ? [`ВЫШЛА ВЕРСИЯ ${v}`, `<span class="upd-bar">${updBar(u.p || 0)}</span>`, '']
      : u.state === 'done' ? [`ВЫШЛА ВЕРСИЯ ${v}`, 'Готово, перезапускаюсь', '']
      : [`ВЕРСИЯ ${esc(boot.version || '')}`, { latest: 'Новее пока нет', offline: 'GitHub не ответил, попробуйте позже', off: 'Эта копия обновляется вручную', check: 'Спрашиваю у GitHub' }[u.state] || '', u.state === 'check' ? '' : 'ПРОВЕРИТЬ'];
    return cfgRow(label, hint, btn ? `<button class="pill" id="upd-btn">${btn}</button>` : '');
  }
  const updBar = (p) => { const n = Math.round(p * 24); return `[${'█'.repeat(n)}${'░'.repeat(24 - n)}] ${String(Math.round(p * 100)).padStart(3)}%`; };
  function showUpd() {
    const on = ['found', 'load', 'done'].includes(S.upd.state), t = $('#tb-tag');
    t.textContent = on ? `↑ V${S.upd.version}` : 'V' + VER; t.classList.toggle('upd', on); t.title = on ? 'Вышла новая версия' : '';
    if (!$('#settings').hidden && S.cfgTab === 'about') renderSettings();
  }
  async function checkUpdate(silent) {
    if (['check', 'load', 'done'].includes(S.upd.state)) return;
    const was = S.upd; if (!silent) { S.upd = { state: 'check' }; showUpd(); }
    const r = await nb.updateCheck().catch(() => ({ state: 'offline' }));
    if (silent && r.state !== 'found') return;
    S.upd = r; showUpd();
    if (silent && was.version !== r.version) toast(`ВЫШЛА ВЕРСИЯ ${r.version}`);
  }
  async function installUpdate() {
    const u = S.upd; if (u.full) { await nb.updateInstall(); return; }
    S.upd = { ...u, state: 'load', p: 0 }; showUpd();
    const r = await nb.updateInstall().catch(() => ({ ok: false }));
    S.upd = { ...u, state: r.ok ? 'done' : 'found' }; showUpd();
    if (!r.ok) toast('ОБНОВИТЬ НЕ ВЫШЛО · ПРОГРАММА ОСТАЛАСЬ ПРЕЖНЕЙ');
  }
  nb.on('update:progress', (p) => { S.upd.p = p; const b = $('.upd-bar'); if (b) b.textContent = updBar(p); });
  $('#tb-tag').onclick = () => { if (!$('#tb-tag').classList.contains('upd')) return; S.cfgTab = 'about'; const st = $('#settings'); if (st.hidden) $('#btn-settings').click(); else renderSettings(); };
  if (boot.packaged && !boot.selftest) {
    const auto = () => { if (S.settings.autoUpdate !== false) checkUpdate(true); };
    setTimeout(auto, 20000); setInterval(auto, 24 * 3600 * 1000);
  }
  // ---------- iPhone sync (each person links their own Gmail; the account never leaves this computer) ----------
  S.ios = { connected: false };
  const refreshIos = async () => { S.ios = await nb.iosStatus().catch(() => ({ connected: false })); };
  function iosHtml() {
    const s = S.settings, i = S.ios;
    if (i.connected) {
      const when = i.lastSync ? `${fmtDate(i.lastSync)} ${fmtTime(i.lastSync)}` : 'ЕЩЁ НЕ БЫЛО';
      return `<div class="ios-on"><i class="led"></i><span>${esc(i.email)}</span></div>
        <div class="path">ПАПКА «${esc(s.iosFolder)}» · ${i.count} ЗАМЕТ. · СИНХР.: ${when}</div>
        <button id="ios-auto" class="row-toggle${s.iosAuto ? ' on' : ''}"><span>АВТОМАТИЧЕСКИ КАЖДЫЕ 5 МИН</span><i class="switch"></i></button>
        <div class="row-btns"><button class="pill" id="ios-sync"><span class="ico">⇅</span>СИНХРОНИЗИРОВАТЬ</button><button class="pill" id="ios-off">ОТКЛЮЧИТЬ</button></div>`;
    }
    return `<div class="ios-help" data-noi18n>${I18N.L(`
        <b>1.</b> iPhone: Настройки → Приложения → Заметки → Учётные записи → Gmail → включить «Заметки». Пишите заметки в папке Gmail.<br>
        <b>2.</b> Google: включите двухэтапную аутентификацию и создайте «пароль приложения».<br>
        <b>3.</b> Введите их здесь. Пароль хранится только на этом компьютере (шифрование Windows) и не попадает в экспорт и общие папки — у каждого свой аккаунт.`, `
        <b>1.</b> iPhone: Settings → Apps → Notes → Accounts → Gmail → turn on “Notes”. Write notes in the Gmail folder.<br>
        <b>2.</b> Google: turn on 2-step verification and create an “app password”.<br>
        <b>3.</b> Enter both here. The password stays on this computer only (Windows encryption) and never goes into exports or shared folders — everyone links their own account.`)}</div>
      <input id="ios-email" class="field" type="email" placeholder="you@gmail.com" spellcheck="false" autocomplete="off">
      <input id="ios-pass" class="field" type="password" placeholder="ПАРОЛЬ ПРИЛОЖЕНИЯ · 16 БУКВ" autocomplete="off">
      <div class="row-btns"><button class="pill" id="ios-connect">ПОДКЛЮЧИТЬ</button><button class="pill" id="ios-help">ГДЕ ВЗЯТЬ ПАРОЛЬ ↗</button></div>
      <div class="path" id="ios-msg"></div>`;
  }
  // our html -> what Apple Notes shows well: divs, bold, lists; checklists become ☐/☑, images become a marker
  function toApple(n) {
    const box = document.createElement('template');
    box.innerHTML = sanitize(n.html || '');
    const root = box.content;
    root.querySelectorAll('img').forEach((im) => im.replaceWith('[изображение в N0t3b00k]'));
    root.querySelectorAll('ul.todo > li').forEach((li) => li.prepend(li.dataset.checked === 'true' ? '☑ ' : '☐ '));
    root.querySelectorAll('td[data-f], th[data-f]').forEach((td) => td.removeAttribute('data-f'));
    const d = document.createElement('div'); d.append(root);
    let html = d.innerHTML.replace(/<p>/g, '<div>').replace(/<\/p>/g, '</div>').replace(/<h[1-3]>/g, '<div><b>').replace(/<\/h[1-3]>/g, '</b></div>');
    const items = ((n.board && n.board.items) || []).filter((i) => i.text);
    if (items.length) html += '<div><br></div><div><b>Доска</b></div>' + items.map((i) => `<div>· ${esc(i.text)}</div>`).join('');
    return html;
  }
  let iosRunning = false;
  async function iosSync(quiet) {
    if (iosRunning || !S.ios.connected) return;
    iosRunning = true;
    const folder = S.settings.iosFolder || 'iPhone';
    try {
      Board.flush(); await flushNow();
      const local = [...S.notes.values()].filter((n) => !n.private && n.folder === folder)
        .map((n) => ({ id: n.id, title: n.title || 'Без названия', html: n.html || '', created: n.created, updated: n.updated, deleted: !!n.deleted, appleHtml: toApple(n) }));
      if (!quiet) toast('iPHONE · СИНХРОНИЗАЦИЯ…');
      const r = await nb.iosSync({ notes: local });
      if (!r || !r.ok) { if (!quiet) toast(`iPHONE: ${(r && r.error) || 'ОШИБКА'}`); return; }
      if (!S.settings.folders.includes(folder)) { S.settings.folders.push(folder); saveSettings(); }
      const marks = [];
      const at = (x) => { const t = Date.parse(x.date); return Number.isFinite(t) ? t : Date.now(); };
      for (const c of r.create) marks.push(createNote({ id: c.id, title: c.title, html: sanitize(c.html), folder, created: at(c), updated: at(c) }));
      for (const u of r.update) {
        const n = S.notes.get(u.id); if (!n) continue;
        n.title = u.title; n.html = sanitize(u.html); touch(n); marks.push(n);
        if (S.cur === n.id) { const k = n.id; S.cur = null; openNote(k); }
      }
      const cf = `${folder} · конфликты`;
      for (const c of r.conflicts) createNote({ id: c.id, title: c.title, html: sanitize(c.html), folder: cf });
      if (r.conflicts.length && !S.settings.folders.includes(cf)) { S.settings.folders.push(cf); saveSettings(); }
      for (const id of r.trash) { const n = S.notes.get(id); if (n) { n.deleted = Date.now(); touch(n, true); } }
      await flushNow();
      if (marks.length) await nb.iosMark(marks.map((n) => ({ id: n.id, title: n.title, html: n.html })));
      await refreshIos(); renderAll();
      const total = r.create.length + r.update.length + r.pushed + r.trash.length + r.removed + r.conflicts.length;
      if (!quiet || total) toast(total ? `iPHONE ⇅ +${r.create.length} НОВЫХ · ${r.update.length} ОБНОВЛ. · ${r.pushed} ОТПРАВЛ.${r.conflicts.length ? ` · ${r.conflicts.length} КОНФЛИКТ` : ''}` : 'iPHONE · ВСЁ СОВПАДАЕТ');
    } finally { iosRunning = false; }
  }
  const MOUSE_NAMES = { pan: 'ДВИГАТЬ ДОСКУ', undo: 'ОТМЕНИТЬ', redo: 'ПОВТОРИТЬ', fit: 'ПОКАЗАТЬ ВСЁ', zoomIn: 'ПРИБЛИЗИТЬ', zoomOut: 'ОТДАЛИТЬ', hand: 'РУКА ВКЛ / ВЫКЛ', videos: 'ПАУЗА ВИДЕО', zoom: 'МАСШТАБ', none: 'НИЧЕГО' };
  const mouseRow = (slot, label, hint, acts) => cfgRow(label, hint, ddHtml('mouse', acts.map((a) => [`${slot}:${a}`, MOUSE_NAMES[a]]), `${slot}:${(S.settings.mouse || {})[slot] || acts[0]}`));
  // dropdown: [value, label, sub, icon html, inline style]; options reuse the same data-* handlers as the segmented controls
  function ddHtml(key, opts, val) {
    const cur = opts.find((o) => o[0] === val) || opts[0];
    const item = (o, tag) => `${o[3] || ''}<span class="dd-l"${o[4] ? ` style='${o[4]}'` : ''}>${o[1]}</span>${o[2] ? `<small>${o[2]}</small>` : ''}`;
    return `<div class="dd"><button class="dd-btn" data-dd>${item(cur)}<i class="dd-arr">▾</i></button><div class="dd-list" hidden>${opts.map((o) => `<button data-${key}="${o[0]}" class="${o[0] === val ? 'on' : ''}">${item(o)}</button>`).join('')}</div></div>`;
  }
  function segHtml(key, opts, val) {
    const k = Math.max(0, opts.findIndex((o) => o[0] === val));
    return `<div class="seg" style="--n:${opts.length};--k:${k}">${opts.map(([v, l]) => `<button data-${key}="${v}" class="${v === val ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }
  $('#settings').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const s = S.settings;
    if (b.id === 'cfg-close') { $('#settings').hidden = true; return; }
    if (b.hasAttribute('data-dd')) {
      const l = b.nextElementSibling, was = l.hidden;
      $$('#settings .dd-list').forEach((x) => { x.hidden = true; x.parentElement.classList.remove('open'); });
      l.hidden = !was; b.parentElement.classList.toggle('open', was);
      if (was) l.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); // the whole list is on screen at once
      return;
    }
    if (b.id === 'mcp-copy') { await nb.clipWrite(mcpText()); toast('MCP СКОПИРОВАН · ВСТАВЬТЕ В ЧАТ С CLAUDE'); return; }
    if (b.dataset.ai) { s.ai = b.dataset.ai; saveSettings(); renderAll(); if (cur()) renderHead(); $('#note-claude').innerHTML = aiSvg(); renderSettings(); toast(`ИИ: ${aiName()}`); return; }
    if (b.id === 'ach-room') { $('#settings').hidden = true; trophy(); return; }
    if (b.id === 'upd-btn') { if (S.upd.state === 'found') await installUpdate(); else await checkUpdate(); return; }
    if (b.id === 'cfg-export') { await exportSettings(); return; }
    if (b.id === 'cfg-import') { await importSettings(); return; }
    if (b.id === 'lock-change') { $('#settings').hidden = true; await changePassword(); return; }
    if (b.dataset.tab) { S.cfgTab = b.dataset.tab; renderSettings(); $('.cfg-panels').scrollTop = 0; return; }
    if (b.classList.contains('bit')) S.flipped = b.id;
    if (b.dataset.avatar) { me().avatar = b.dataset.avatar; renderMe(); }
    else if (b.id === 'autostart') { S.boot.autostart = await nb.setAutostart({ on: !S.boot.autostart, hidden: true }); toast(S.boot.autostart ? 'АВТОЗАПУСК ВКЛЮЧЁН' : 'АВТОЗАПУСК ВЫКЛЮЧЕН'); }
    else if (b.id === 'auto-update') { s.autoUpdate = s.autoUpdate === false; }
    else if (b.dataset.saver !== undefined) { s.saver = +b.dataset.saver; }
    else if (b.dataset.shotTo) { s.shot = { ...(s.shot || {}), to: b.dataset.shotTo }; if (!S.shotDefault) S.shotDefault = await nb.shotDefaultDir(); }
    else if (b.dataset.shotQ) { s.shot = { ...(s.shot || {}), q: +b.dataset.shotQ }; }
    else if (b.dataset.shotF) { s.shot = { ...(s.shot || {}), format: b.dataset.shotF }; }
    else if (b.id === 'shot-dir') { const d = await nb.shotPickDir(); if (d) s.shot = { ...(s.shot || {}), dir: d }; }
    else if (b.dataset.mouse) { const [k, v] = b.dataset.mouse.split(':'); s.mouse = { ...(s.mouse || {}), [k]: v }; Board.setMouse(s.mouse); }
    else if (b.dataset.toast) { s.toastStyle = b.dataset.toast; setTimeout(() => toast('ПРИМЕР УВЕДОМЛЕНИЯ'), 30); }
    else if (b.id === 'auto-theme') { s.autoTheme.on = !s.autoTheme.on; if (s.autoTheme.on) autoTheme(true); }
    else if (b.dataset.atDay) { s.autoTheme.day = b.dataset.atDay; autoTheme(true); }
    else if (b.dataset.atNight) { s.autoTheme.night = b.dataset.atNight; autoTheme(true); }
    else if (b.dataset.lang) { setLang(b.dataset.lang); }
    else if (b.dataset.themeK) pickTheme(b.dataset.themeK);
    else if (b.dataset.font) s.font = b.dataset.font;
    else if (b.dataset.width) s.width = b.dataset.width;
    else if (b.dataset.field) { s.field = b.dataset.field; startField(); }
    else if (b.id === 'search-private') s.searchPrivate = !s.searchPrivate;
    else if (b.id === 'close-tray') { s.closeToTray = !s.closeToTray; pushPrefs(); }
    else if (b.id === 'quick-btn') { nb.quickOpen(); return; }
    else if (b.id === 'ios-help') { nb.openExternal('https://myaccount.google.com/apppasswords'); return; }
    else if (b.id === 'ios-connect') {
      const email = $('#ios-email').value, pass = $('#ios-pass').value, msg = $('#ios-msg');
      const stop = ASCII.spinner(msg);
      b.disabled = true;
      const r = await nb.iosConnect({ email, pass }).catch(() => ({ ok: false, error: 'ОШИБКА' }));
      stop(); b.disabled = false;
      if (!r.ok) { msg.textContent = r.error; return; }
      await refreshIos(); toast(`iPHONE ПОДКЛЮЧЁН · ЯЩИК ${r.mailbox}`); iosSync();
    }
    else if (b.id === 'ios-off') { if (await confirmBox('ОТКЛЮЧИТЬ iPHONE', 'Пароль приложения будет удалён с этого компьютера. Заметки останутся и в программе, и на iPhone.', 'ОТКЛЮЧИТЬ')) { await nb.iosDisconnect(); await refreshIos(); } }
    else if (b.id === 'ios-sync') { $('#settings').hidden = true; iosSync(); return; }
    else if (b.id === 'ios-auto') s.iosAuto = !s.iosAuto;
    else if (b.id === 'guide-btn') { $('#settings').hidden = true; Hub.guide({ nick: me().nick }); return; }
    else if (b.id === 'lock-reset') { $('#settings').hidden = true; await unlock('reset'); return; }
    else if (b.id === 'lock-btn') { $('#settings').hidden = true; if (S.lock.open) await lockNow(); else await unlock(); return; }
    else if (b.id === 'claude-global') { s.claude = !s.claude; claudeSoon(); renderHead(); }
    else if (b.dataset.reveal) { nb.reveal(b.dataset.reveal); return; }
    else if (b.dataset.hk) { captureKey(b.dataset.hk); return; }
    else if (b.dataset.hkMode) { const id = b.dataset.hkMode; const cur = keys()[id]; if (cur) { s.keys[id] = { ...cur, mode: cur.mode === 'press' ? 'hold' : 'press' }; applyKeys(); } }
    else if (b.id === 'hk-reset') { s.keys = {}; applyKeys(); toast('КЛАВИШИ СБРОШЕНЫ'); }
    applyLook(); saveSettings(); renderSettings();
  });
  $('#settings').addEventListener('mousedown', (e) => { if (!e.target.closest('.dd')) $$('#settings .dd-list').forEach((x) => { x.hidden = true; x.parentElement.classList.remove('open'); }); });
  // a ready-to-paste message for a chat with Claude Code: one command that registers our MCP server
  // ---------- settings backup (.n0t3cfg): everything in C0NF1G, nothing secret ----------
  const CFG_SKIP = new Set(['lastNote', 'onboarded', 'layout', 'achievements']);
  async function exportSettings() {
    const settings = Object.fromEntries(Object.entries(S.settings).filter(([k]) => !CFG_SKIP.has(k)));
    const p = await nb.exportFile({ name: 'n0t3b00k-settings', ext: 'n0t3cfg', content: JSON.stringify({ format: 'n0t3b00k-settings', version: 1, exported: new Date().toISOString(), settings }, null, 2) }).catch(() => null);
    if (p) toast('НАСТРОЙКИ СОХРАНЕНЫ В ФАЙЛ');
  }
  async function importSettings() {
    const r = await nb.importSettings().catch(() => null);
    if (!r) return;
    let data = null; try { data = JSON.parse(r.text); } catch {}
    if (data && data.settings) data.settings = Object.fromEntries(Object.entries(NBShared.healSettings(data.settings, DEFAULTS)).filter(([k]) => k in data.settings));
    if (!data || data.format !== 'n0t3b00k-settings' || !data.settings || typeof data.settings !== 'object') { toast('ЭТО НЕ ФАЙЛ НАСТРОЕК N0T3B00K'); return; }
    const inc = data.settings, s = S.settings;
    for (const [k, v] of Object.entries(inc)) {
      if (CFG_SKIP.has(k) || !(k in DEFAULTS || ['lang', 'user', 'toastStyle', 'spell', 'spellLines', 'spellAlpha', 'mouse', 'boardLines'].includes(k))) continue;
      if (v === null || typeof v !== typeof (s[k] ?? DEFAULTS[k] ?? v)) continue;
      if (k === 'folders') { for (const f of v) if (typeof f === 'string' && f.trim() && !s.folders.includes(f)) s.folders.push(f.slice(0, 40)); continue; }
      s[k] = Array.isArray(v) ? [...v] : typeof v === 'object' ? { ...(s[k] || {}), ...v } : v;
    }
    setLang(s.lang); applyLook(); applyKeys(); Board.setMouse(s.mouse); Board.setPrefs(s.boardLines); startField(); renderMe(); renderAll(); saveSettings();
    if (!$('#settings').hidden) renderSettings();
    toast('НАСТРОЙКИ ЗАГРУЖЕНЫ');
  }
  function mcpText() {
    const m = boot.mcp, q = (x) => `"${x}"`;
    if (aiId() === 'codex') {
      const envC = Object.entries(m.env).map(([k, v]) => `--env ${k}=${q(v)}`).join(' ');
      const lit = (x) => `'${x}'`; // TOML literal strings: backslashes stay as they are
      return `${I18N.L('Подключи MCP-сервер N0t3b00k (мои заметки) к Codex командой:', 'Connect the N0t3b00k MCP server (my notes) to Codex with:')}\n` +
        `codex mcp add n0t3b00k ${envC} -- ${q(m.command)} ${m.args.map(q).join(' ')}\n\n` +
        `${I18N.L('Или добавь в ~/.codex/config.toml:', 'Or add to ~/.codex/config.toml:')}\n[mcp_servers.n0t3b00k]\ncommand = ${lit(m.command)}\nargs = [${m.args.map(lit).join(', ')}]\n` +
        `env = { ${Object.entries(m.env).map(([k, v]) => `${k} = ${lit(v)}`).join(', ')} }`;
    }
    const env = Object.entries(m.env).map(([k, v]) => `-e ${k}=${q(v)}`).join(' ');
    return `${I18N.L('Подключи MCP-сервер N0t3b00k (мои заметки) командой:', 'Connect the N0t3b00k MCP server (my notes) with this command:')}\n` +
      `claude mcp add n0t3b00k --scope user ${env} -- ${q(m.command)} ${m.args.map(q).join(' ')}\n\n` +
      `${I18N.L('Сервер:', 'Server:')} ${m.args[0]}`;
  }
  $('#settings').addEventListener('change', (e) => {
    if (e.target.id === 'at-day' || e.target.id === 'at-night') { S.settings.autoTheme[e.target.id === 'at-day' ? 'dayAt' : 'nightAt'] = e.target.value || '00:00'; autoTheme(true); saveSettings(); return; }
    if (e.target.id !== 'nick-input') return;
    me().nick = e.target.value.trim().replace(/\s+/g, '_').slice(0, 24); saveSettings(); renderMe();
  });
  $('#settings').addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.target.closest('input')) { e.stopPropagation(); $('#settings').hidden = true; } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#settings').hidden && $('#hk-capture').hidden && $('#modal').hidden) $('#settings').hidden = true; });

  $('#btn-cfg-tb').onclick = (e) => { e.stopPropagation(); $('#btn-settings').click(); };
  $('#btn-settings').onclick = () => {
    const st = $('#settings'); st.hidden = !st.hidden;
    if (!st.hidden) {
      const was = JSON.stringify(S.ios);
      refreshOnline();
      refreshIos().then(() => { if (!st.hidden && JSON.stringify(S.ios) !== was && !st.contains(document.activeElement)) renderSettings(); });
      renderSettings(); $$('#settings .cfg-cap, #settings .cfg-tabs span').forEach((c, i) => setTimeout(() => ASCII.scramble(c, c.textContent, 220), i * 18)); }
  };

  // ---------- hotkey capture ----------
  const pushPrefs = async () => {
    const ok = await nb.setPrefs({ closeToTray: !!S.settings.closeToTray, quickKey: accel(keys()['global.quick']), lang: S.settings.lang || 'ru' }).catch(() => false);
    if (!ok && keys()['global.quick']) toast('ХОТКЕЙ БЫСТРОЙ ЗАМЕТКИ ЗАНЯТ ДРУГОЙ ПРОГРАММОЙ');
  };
  function applyKeys() { Board.setKeys(keys()); pushPrefs(); $('#btn-find').title = `${I18N.L('Поиск по всем заметкам', 'Search all notes')} (${keyLabel(keys()['app.find'])})`; $('#btn-side').title = `Скрыть / показать панели (${keyLabel(keys()['app.panels'])}) · во весь экран — ${keyLabel(keys()['app.full'])}`; saveSettings(); if (!$('#settings').hidden) renderSettings(); }
  function captureKey(id) {
    const box = $('#hk-capture'), def = KEY_ROWS.find((r) => r[0] === id);
    $('#hk-label').textContent = `НАЖМИТЕ КЛАВИШУ · ${def[1].toUpperCase()}`;
    $('#hk-keys').textContent = keyLabel(keys()[id]);
    box.hidden = false;
    const done = () => { box.hidden = true; window.removeEventListener('keydown', onKey, true); box.removeEventListener('mousedown', onClick); };
    const onClick = (e) => { if (e.target === box) done(); };
    const onKey = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) {
        $('#hk-keys').textContent = [e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt'].filter(Boolean).join('+') + '+…'; return;
      }
      if (e.code === 'Escape') { done(); return; }
      const prev = keys()[id];
      if (e.code === 'Backspace' && !e.ctrlKey && !e.shiftKey && !e.altKey) { S.settings.keys[id] = null; done(); applyKeys(); return; }
      const b = { code: e.code, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey };
      if (def[3]) b.mode = (prev && prev.mode) || 'hold';
      if (scopeOf(id) === 'board' && (b.ctrl || b.alt) && def[3] && b.mode === 'hold') { toast('ДЛЯ УДЕРЖАНИЯ ВЫБЕРИТЕ КЛАВИШУ БЕЗ CTRL/ALT'); return; }
      if (scopeOf(id) === 'global' && (!(b.ctrl || b.alt) || !accel(b))) { toast('ГЛОБАЛЬНОЙ КЛАВИШЕ НУЖЕН CTRL ИЛИ ALT'); return; }
      const all = keys();
      for (const [other] of KEY_ROWS) {
        if (other !== id && scopeOf(other) === scopeOf(id) && all[other] && all[other].code === b.code && !!all[other].ctrl === b.ctrl && !!all[other].shift === b.shift && !!all[other].alt === b.alt) {
          S.settings.keys[other] = prev || null;
          toast(`${keyLabel(b)} БЫЛА У «${KEY_ROWS.find((r) => r[0] === other)[1].toUpperCase()}» — ПОМЕНЯЛИ МЕСТАМИ`);
        }
      }
      S.settings.keys[id] = b;
      done(); applyKeys();
    };
    window.addEventListener('keydown', onKey, true);
    box.addEventListener('mousedown', onClick);
  }

  // ---------- sidebar ----------
  const alive = () => [...S.notes.values()].filter((n) => !n.deleted && !n.private);
  const privates = () => [...S.notes.values()].filter((n) => !n.deleted && n.private);
  function renderNav() {
    const a = alive();
    const row = (view, label, count, extra = '') => {
      const on = S.view.type === view.type && (S.view.folder || '') === (view.folder || '');
      const shared = view.type === 'folder' && (S.settings.claudeFolders || []).includes(view.folder);
      return `<button class="nav-item${on ? ' on' : ''}${view.type === 'folder' && S.fpick.has(view.folder) ? ' picked' : ''}${shared ? ' shared' : ''}" data-type="${view.type}" data-folder="${esc(view.folder || '')}" ${extra}>${shared ? `<span class="nav-claude" title="${aiText('Открыта для Claude')}">${aiSvg()}</span>` : '<span class="nav-mark"></span>'}<span class="nav-name" data-label="${esc(label)}">${esc(label)}</span><span class="nav-n">${String(count).padStart(2, '0')}</span></button>`;
    };
    S.privateCount = S.lock.open ? privates().length : S.privateCount;
    const lockMark = `<span class="nav-lock ${S.lock.open ? 'open' : ''}" title="${S.lock.open ? 'Открыто' : 'Под паролем'}">${S.lock.open ? '◇' : '◆'}</span>`;
    $('#nav').innerHTML =
      row({ type: 'all' }, 'ВСЕ ЗАМЕТКИ', a.length) + row({ type: 'pinned' }, 'ЗАКРЕПЛЁННЫЕ', a.filter((n) => n.pinned).length) +
      row({ type: 'boards' }, 'ДОСКИ', a.filter((n) => n.mode !== 'text').length) + row({ type: 'claude' }, aiName(), a.filter(claudeOn).length) +
      '<div class="nav-cap"><span>ПАПКИ</span><button id="add-folder" title="Новая папка">+</button></div>' +
      S.settings.folders.map((f) => row({ type: 'folder', folder: f }, f.toUpperCase(), a.filter((n) => n.folder === f).length)).join('') +
      `<div class="nav-cap"><span>ЗАЩИЩЕНО</span>${S.lock.open ? '<button id="nav-lock" title="Закрыть личные (Ctrl+Shift+L)">◇</button>' : ''}</div>` +
      row({ type: 'private' }, 'ЛИЧНЫЕ', S.privateCount).replace('<span class="nav-n">', lockMark + '<span class="nav-n">') +
      '<div class="nav-cap"><span>СИСТЕМА</span></div>' + row({ type: 'trash' }, 'КОРЗИНА', [...S.notes.values()].filter((n) => n.deleted).length);
    $('#stat-count').innerHTML = dotText(a.length > 999 ? '999+' : String(a.length).padStart(3, '0'), 16);
    requestAnimationFrame(fitNav);
    checkBigData(a.length);
  }
  // labels never get cut to "…" (on a monitor with another scale the ellipsis looked like a broken glyph): tighten instead
  function fitNav() {
    for (const el of $$('#nav .nav-name')) {
      el.classList.remove('tight', 'tighter');
      if (el.scrollWidth > el.clientWidth + 1) el.classList.add('tight');
      if (el.scrollWidth > el.clientWidth + 1) el.classList.add('tighter');
    }
  }
  addEventListener('resize', () => requestAnimationFrame(fitNav));
  { let mq = null; const onDpr = () => { requestAnimationFrame(fitNav); watchDpr(); };
    const watchDpr = () => { if (mq) mq.removeEventListener('change', onDpr); mq = matchMedia(`(resolution: ${devicePixelRatio}dppx)`); mq.addEventListener('change', onDpr); };
    watchDpr(); }
  $('#nav').addEventListener('click', async (e) => {
    if (e.target.closest('#add-folder')) {
      const name = ((await ask('НОВАЯ ПАПКА')) || '').trim().slice(0, 40);
      if (!name) return;
      if (S.settings.folders.some((f) => f.toLowerCase() === name.toLowerCase())) return toast('ТАКАЯ ПАПКА УЖЕ ЕСТЬ');
      S.settings.folders.push(name); saveSettings(); setView({ type: 'folder', folder: name });
      return;
    }
    if (e.target.closest('#nav-lock')) { lockNow(); return; }
    const b = e.target.closest('.nav-item'); if (!b) return;
    if (b.dataset.type === 'folder' && (e.shiftKey || e.ctrlKey || e.metaKey)) {
      const f = b.dataset.folder;
      if (e.shiftKey && S.fpick.size) {
        const fs = S.settings.folders, last = fs.indexOf([...S.fpick].pop()), k = fs.indexOf(f);
        fs.slice(Math.min(last, k), Math.max(last, k) + 1).forEach((x) => S.fpick.add(x));
      } else if (S.fpick.has(f)) S.fpick.delete(f); else S.fpick.add(f);
      renderNav(); return;
    }
    if (S.fpick.size) { S.fpick.clear(); }
    if (b.dataset.type === 'private' && !S.lock.open) { if (await unlock()) setView({ type: 'private' }); return; }
    setView(b.dataset.type === 'folder' ? { type: 'folder', folder: b.dataset.folder } : { type: b.dataset.type });
  });
  // labels decode quickly under the pointer
  $('#nav').addEventListener('mouseover', (e) => {
    const b = e.target.closest('.nav-item'); if (!b || b === e.relatedTarget?.closest?.('.nav-item')) return;
    const n = $('.nav-name', b); ASCII.scramble(n, n.dataset.label, 200);
  });
  $('#nav').addEventListener('contextmenu', (e) => {
    if (e.target.closest('.nav-item[data-type="trash"]')) { // right click on the trash: empty it
      e.preventDefault();
      const dead = [...S.notes.values()].filter((n) => n.deleted);
      showMenu(e.clientX, e.clientY, [{ cap: `КОРЗИНА · ${dead.length}` }, { label: 'Очистить корзину', kbd: dead.length ? '' : '—', danger: true, run: async () => {
        if (!dead.length) return toast('КОРЗИНА ПУСТА');
        if (await confirmBox('ОЧИСТИТЬ КОРЗИНУ', `Заметок: ${dead.length}. Их нельзя будет восстановить.`, 'ОЧИСТИТЬ')) { await destroy(dead); toast(`КОРЗИНА ОЧИЩЕНА · ${dead.length}`); if (dead.length >= 50) unlockAch('cleanslate'); }
      } }]);
      return;
    }
    const b = e.target.closest('.nav-item[data-type="folder"]'); if (!b) return;
    e.preventDefault();
    const f = b.dataset.folder;
    showMenu(e.clientX, e.clientY, [
      { label: 'Переименовать', run: async () => {
        const name = ((await ask('ИМЯ ПАПКИ', f)) || '').trim().slice(0, 40);
        if (!name || name === f) return;
        if (S.settings.folders.some((x) => x !== f && x.toLowerCase() === name.toLowerCase())) return toast('ТАКАЯ ПАПКА УЖЕ ЕСТЬ');
        S.settings.folders = S.settings.folders.map((x) => (x === f ? name : x));
        S.settings.claudeFolders = (S.settings.claudeFolders || []).map((x) => (x === f ? name : x));
        for (const n of S.notes.values()) if (n.folder === f) { n.folder = name; touch(n, true); }
        if (S.view.folder === f) S.view.folder = name;
        saveSettings(); renderAll();
      } },
      { label: (S.settings.claudeFolders || []).includes(f) ? 'Закрыть папку для Claude' : 'Открыть папку для Claude', on: (S.settings.claudeFolders || []).includes(f), run: () => toggleFolderClaude(f) },
      { label: 'Экспорт папки (.n0t3)', run: () => exportBundle(alive().filter((n) => n.folder === f), f) },
      { label: S.fpick.size > 1 && S.fpick.has(f) ? `Удалить выбранные папки (${S.fpick.size})` : 'Удалить папку', kbd: 'Del', danger: true,
        run: () => deleteFolders(S.fpick.size > 1 && S.fpick.has(f) ? [...S.fpick] : [f]) },
    ]);
  });

  // ---------- note list ----------
  const noteText = (n) => { if (n._text == null) n._text = htmlToText(n.html) + ' ' + ((n.board && n.board.items) || []).map((i) => i.text || '').join(' '); return n._text; };
  const snippet = (n) => {
    const t = htmlToText(n.html).split('\n').map((l) => l.trim()).find(Boolean);
    if (n.mode !== 'text') return `${n.mode === 'split' ? I18N.L('ТЕКСТ + ДОСКА', 'TEXT + BOARD') : I18N.L('ДОСКА', 'BOARD')} · ${((n.board && n.board.items) || []).length} ${I18N.L('ЭЛ.', 'ITEMS')}` + (t ? ` · ${t}` : '');
    return t || I18N.L('Пустая заметка', 'Empty note');
  };
  function visible() {
    const v = S.view, q = S.query.trim().toLowerCase();
    let list = [...S.notes.values()].filter((n) => (v.type === 'trash' ? !!n.deleted : !n.deleted && (v.type === 'private') === !!n.private));
    if (v.type === 'pinned') list = list.filter((n) => n.pinned);
    else if (v.type === 'boards') list = list.filter((n) => n.mode !== 'text');
    else if (v.type === 'claude') list = list.filter(claudeOn);
    else if (v.type === 'folder') list = list.filter((n) => n.folder === v.folder);
    if (q) list = list.filter((n) => (n.title || '').toLowerCase().includes(q) || noteText(n).toLowerCase().includes(q));
    return list.sort((a, b) => (v.type !== 'trash' && !!b.pinned - !!a.pinned) || b.updated - a.updated);
  }
  const itemHtml = (n) => `<div class="ni-top"><span class="ni-title">${esc(n.title || 'Без названия')}</span><span class="ni-date">${fmtSmart(n.updated)}</span></div>
    <div class="ni-snip">${esc(snippet(n).slice(0, 120))}</div>
    <div class="ni-tags">${n.private ? '<b class="acc">◆ ЛИЧНОЕ</b>' : ''}${n.pinned ? '<b>PIN</b>' : ''}${n.mode === 'board' ? '<b>BOARD</b>' : n.mode === 'split' ? '<b>TEXT+BOARD</b>' : ''}${claudeOn(n) ? `<b class="cl" title="${aiName()}">${aiSvg()}</b>` : ''}${n.folder ? `<b class="ghost">${esc(n.folder.toUpperCase())}</b>` : ''}</div>`;
  function renderList(animate) {
    const list = visible(), v = S.view;
    const names = { all: 'ВСЕ ЗАМЕТКИ', pinned: 'ЗАКРЕПЛЁННЫЕ', boards: 'ДОСКИ', claude: 'ДОСТУПНО CLAUDE', trash: 'КОРЗИНА', private: 'ЛИЧНЫЕ · ЗАШИФРОВАНО' };
    const lt = v.type === 'folder' ? v.folder.toUpperCase() : names[v.type];
    if (animate) ASCII.scramble($('#list-title'), lt, 280); else $('#list-title').textContent = lt;
    const sharedNow = v.type === 'folder' && (S.settings.claudeFolders || []).includes(v.folder);
    let lm = $('#list-ai'); if (!lm) { lm = document.createElement('span'); lm.id = 'list-ai'; $('#list-title').after(lm); }
    lm.innerHTML = sharedNow ? aiSvg() : ''; lm.title = sharedNow ? aiText('Папка открыта для Claude') : '';
    $('#btn-new').textContent = v.type === 'trash' ? '✕ ОЧИСТИТЬ' : '+ НОВАЯ';
    const box = $('#notes');
    box.classList.toggle('fresh', !!animate);
    for (const id of [...S.pick]) if (!list.some((n) => n.id === id)) S.pick.delete(id);
    box.innerHTML = list.length ? list.map((n, i) => `<div class="note-item${n.id === S.cur ? ' on' : ''}${S.pick.has(n.id) ? ' picked' : ''}" data-id="${n.id}" draggable="true" style="--i:${Math.min(i, 14)}">${itemHtml(n)}</div>`).join('')
      : `<div class="list-empty label dim">${S.query ? 'НИЧЕГО НЕ НАЙДЕНО' : v.type === 'trash' ? 'КОРЗИНА ПУСТА' : 'ЗДЕСЬ ПОКА ПУСТО'}</div>`;
    renderPickbar();
  }
  function refreshItem(n) { const el = $(`.note-item[data-id="${n.id}"]`); if (el) el.innerHTML = itemHtml(n); }
  const renderAll = (animate) => { renderNav(); renderList(animate); };
  function setView(v) { S.view = v; renderAll(true); }
  // ---------- several notes at once: Shift = range, Ctrl = add/remove; Delete, drag to a folder, bulk menu ----------
  S.pick = new Set(); S.fpick = new Set(); S.zone = null;
  let pickAnchor = null;
  const markPicks = () => { $$('.note-item').forEach((el) => el.classList.toggle('picked', S.pick.has(el.dataset.id))); renderPickbar(); };
  function renderPickbar() {
    const bar = $('#pickbar'), n = S.pick.size;
    bar.hidden = n < 2;
    if (n < 2) return;
    const trash = S.view.type === 'trash';
    bar.innerHTML = `<span class="pb-n">${String(n).padStart(2, '0')}</span><span class="pb-l">ВЫБРАНО</span><span class="tb-space"></span>` +
      (trash ? '<button data-pb="restore">ВОССТАНОВИТЬ</button><button data-pb="destroy" class="danger">УДАЛИТЬ НАВСЕГДА</button>'
        : '<button data-pb="move">В ПАПКУ</button><button data-pb="trash" class="danger">В КОРЗИНУ</button>') + '<button data-pb="clear" title="Снять выделение (Esc)">✕</button>';
  }
  const picked = () => [...S.pick].map((id) => S.notes.get(id)).filter(Boolean);
  async function bulkTrash() {
    const ns = picked(); if (!ns.length) return;
    if (S.view.type === 'trash') {
      if (await confirmBox('УДАЛИТЬ НАВСЕГДА', `Заметок: ${ns.length}. Их нельзя будет восстановить.`, 'УДАЛИТЬ')) { S.pick.clear(); destroy(ns); }
      return;
    }
    syncOpen(ns);
    for (const n of ns) { n.deleted = Date.now(); touch(n, true); if (S.cur === n.id) openNote(null); }
    flushNow(); S.pick.clear(); renderAll(); toast(`В КОРЗИНУ: ${ns.length}`);
  }
  function bulkMove(x, y) {
    const ns = picked();
    showMenu(x, y, [{ cap: `ПАПКА ДЛЯ ${ns.length} ЗАМЕТ.` }, { label: 'Без папки', run: () => moveTo(ns, '') }, ...S.settings.folders.map((f) => ({ label: f, run: () => moveTo(ns, f) }))]);
  }
  function moveTo(ns, f) { for (const n of ns) { n.folder = f; touch(n, true); } S.pick.clear(); renderAll(); toast(`ПЕРЕНЕСЕНО: ${ns.length} → ${(f || 'БЕЗ ПАПКИ').toUpperCase()}`); if (cur()) renderHead(); }
  $('#pickbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.pb;
    if (a === 'clear') { S.pick.clear(); markPicks(); }
    else if (a === 'trash' || a === 'destroy') bulkTrash();
    else if (a === 'move') { const r = b.getBoundingClientRect(); bulkMove(r.left, r.top - 8 - Math.min(340, 40 + S.settings.folders.length * 32)); }
    else if (a === 'restore') restorePicked();
  });
  function restorePicked() { const ns = picked(); for (const n of ns) { n.deleted = null; touch(n, true); } S.pick.clear(); renderAll(); toast(`ВОССТАНОВЛЕНО: ${ns.length}`); }
  $('#notes').addEventListener('click', (e) => {
    const it = e.target.closest('.note-item'); if (!it) return;
    const id = it.dataset.id;
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (!S.pick.size && S.cur) S.pick.add(S.cur);
      if (e.shiftKey && pickAnchor) {
        const ids = visible().map((n) => n.id), a = ids.indexOf(pickAnchor), b = ids.indexOf(id);
        if (a >= 0 && b >= 0) { if (!e.ctrlKey) S.pick.clear(); ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => S.pick.add(x)); }
      } else if (S.pick.has(id)) S.pick.delete(id); else S.pick.add(id);
      if (!e.shiftKey) pickAnchor = id;
      markPicks(); return;
    }
    S.pick.clear(); pickAnchor = id; markPicks();
    openNote(id);
  });
  $('#notes').addEventListener('contextmenu', (e) => {
    const it = e.target.closest('.note-item'); if (!it) return; e.preventDefault();
    if (S.pick.size > 1 && S.pick.has(it.dataset.id)) {
      const trash = S.view.type === 'trash';
      return showMenu(e.clientX, e.clientY, [{ cap: `ВЫБРАНО: ${S.pick.size}` },
        ...(trash ? [{ label: 'Восстановить выбранные', run: restorePicked }] : [{ label: 'В папку…', run: () => bulkMove(e.clientX, e.clientY) },
          { label: '[N0t3b00k] — экспорт выбранных', kbd: '.n0t3', run: () => exportBundle(picked(), null) }]),
        null, { label: trash ? 'Удалить навсегда' : 'В корзину', kbd: 'Del', danger: true, run: bulkTrash }]);
    }
    noteMenu(S.notes.get(it.dataset.id), e.clientX, e.clientY);
  });
  // drag notes onto a folder in the side menu
  $('#notes').addEventListener('dragstart', (e) => {
    const it = e.target.closest('.note-item'); if (!it) return;
    if (!S.pick.has(it.dataset.id)) { S.pick.clear(); S.pick.add(it.dataset.id); markPicks(); }
    e.dataTransfer.setData('application/x-n0t3-notes', [...S.pick].join(','));
    e.dataTransfer.effectAllowed = 'move';
  });
  $('#nav').addEventListener('dragover', (e) => {
    const b = e.target.closest('.nav-item[data-type="folder"], .nav-item[data-type="all"]');
    if (!b || ![...e.dataTransfer.types].includes('application/x-n0t3-notes')) return;
    e.preventDefault(); $$('.nav-item.drop').forEach((x) => x !== b && x.classList.remove('drop')); b.classList.add('drop');
  });
  $('#nav').addEventListener('dragleave', (e) => { const b = e.target.closest('.nav-item'); if (b && !b.contains(e.relatedTarget)) b.classList.remove('drop'); });
  $('#nav').addEventListener('drop', (e) => {
    const b = e.target.closest('.nav-item'); const ids = e.dataTransfer.getData('application/x-n0t3-notes');
    $$('.nav-item.drop').forEach((x) => x.classList.remove('drop'));
    if (!b || !ids) return;
    e.preventDefault(); e.stopPropagation();
    moveTo(ids.split(',').map((id) => S.notes.get(id)).filter(Boolean), b.dataset.type === 'folder' ? b.dataset.folder : '');
  });
  // where the user works decides what Delete removes
  // pointerdown, not mousedown: the board cancels mouse events, so a click on it never reset the zone (Delete then removed the whole note)
  const zoneOf = (t) => (t.closest('#notes, #pickbar') ? 'list' : t.closest('#nav') ? 'nav' : t.closest('#board-view') ? 'board' : t.closest('#text-view') ? 'editor' : null);
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu, #modal')) S.zone = zoneOf(e.target); }, true);
  // keys work only in the zone under the pointer
  S.hover = null;
  document.addEventListener('pointermove', (e) => { S.hover = zoneOf(e.target); }, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => {
    const a = document.activeElement;
    if ((a && (a.isContentEditable || /INPUT|TEXTAREA/.test(a.tagName))) || !$('#modal').hidden) return;
    if (e.key === 'Escape' && (S.pick.size || S.fpick.size)) { S.pick.clear(); S.fpick.clear(); markPicks(); renderNav(); return; }
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    const at = (z) => S.zone === z && (S.hover === z || S.hover === null);
    if (at('list') && S.pick.size) { e.preventDefault(); bulkTrash(); }
    else if (at('list') && S.cur && !S.pick.size && e.key === 'Delete') { e.preventDefault(); S.pick.add(S.cur); bulkTrash(); }
    else if (at('nav') && S.fpick.size) { e.preventDefault(); deleteFolders([...S.fpick]); }
  });
  async function deleteFolders(fs) {
    const list = fs.map((f) => `«${f}»`).join(', ');
    if (!(await confirmBox(fs.length > 1 ? 'УДАЛИТЬ ПАПКИ' : 'УДАЛИТЬ ПАПКУ', `${list} — заметки останутся без папки.`, 'УДАЛИТЬ'))) return;
    S.settings.folders = S.settings.folders.filter((x) => !fs.includes(x));
    S.settings.claudeFolders = (S.settings.claudeFolders || []).filter((x) => !fs.includes(x));
    for (const n of S.notes.values()) if (fs.includes(n.folder)) { n.folder = ''; touch(n, true); }
    if (fs.includes(S.view.folder)) S.view = { type: 'all' };
    S.fpick.clear(); saveSettings(); renderAll();
  }
  $('#search').addEventListener('input', (e) => { S.query = e.target.value; renderList(); });

  // ---------- note actions ----------
  function createNote(props = {}) {
    const now = Date.now();
    const n = { id: uid(), title: '', folder: S.view.type === 'folder' ? S.view.folder : '', pinned: false, deleted: null, claude: false, created: now, updated: now, mode: 'text', html: '', board: { items: [] }, ...props };
    S.notes.set(n.id, n); dirty.add(n.id); saveSoon();
    return n;
  }
  function newNote() {
    if (S.view.type === 'trash' || S.view.type === 'pinned') S.view = { type: 'all' };
    const n = createNote({ mode: S.view.type === 'boards' ? 'board' : 'text', claude: S.view.type === 'claude', ...(S.view.type === 'private' && S.lock.open ? { private: true } : {}) });
    S.query = ''; $('#search').value = '';
    renderAll(); openNote(n.id); $('#title').focus();
  }
  // the open note is synced from the editor and board first, so the trash keeps the latest version, not the last saved one
  function syncOpen(ns) {
    if (!S.cur || !ns.some((n) => n.id === S.cur)) return;
    const n = cur(); Board.flush();
    n.html = Editor.html();
    if (S.boardLoaded && n.mode !== 'text') n.board = Board.data();
    n.updated = Date.now(); n._text = null;
  }
  async function trash(n) { syncOpen([n]); n.deleted = Date.now(); touch(n, true); flushNow(); if (S.cur === n.id) openNote(null); renderAll(); toast('ПЕРЕМЕЩЕНО В КОРЗИНУ'); }
  async function destroy(ns) {
    for (const n of ns) { S.notes.delete(n.id); dirty.delete(n.id); if (S.cur === n.id) openNote(null); await nb.removeNote(n.id); }
    renderAll(); claudeSoon();
  }
  function duplicate(n) {
    const c = createNote({ ...clean(n), id: uid(), title: (n.title || 'Без названия') + ' — копия', pinned: false, created: Date.now(), updated: Date.now() });
    renderAll(); openNote(c.id);
  }
  async function exportBundle(notes, folder) {
    if (!notes.length) return toast('НЕЧЕГО ЭКСПОРТИРОВАТЬ');
    await flushNow();
    const name = folder || notes[0].title || 'Без названия';
    const p = await nb.exportBundle({ name, folder: folder || null, notes: notes.map(clean) }).catch((e) => { toast('ОШИБКА ЭКСПОРТА'); return null; });
    if (p) toast(notes.length > 1 ? `ЭКСПОРТИРОВАНО ЗАМЕТОК: ${notes.length}` : 'ЭКСПОРТИРОВАНО В .N0T3');
  }
  async function exportNote(n, ext) {
    const title = n.title || 'Без названия';
    const body = mdFor(n);
    const content = ext === 'md' ? `# ${title}\n\n${body}\n`
      : ext === 'txt' ? `${title}\n\n${htmlToText(n.html)}\n`
      : `<!doctype html><html lang="ru"><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:16px/1.6 "Segoe UI",sans-serif;max-width:760px;margin:48px auto;padding:0 24px;color:#111}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}pre{background:#f3f3f1;padding:12px;overflow:auto}img{max-width:100%}blockquote{border-left:2px solid #111;margin-left:0;padding-left:16px}</style><h1>${esc(title)}</h1>${sanitize(n.html)}</html>`;
    const p = await nb.exportFile({ name: title, ext, content });
    if (p) toast('ЭКСПОРТИРОВАНО');
  }
  function folderMenu(n, x, y) {
    showMenu(x, y, [{ cap: 'ПАПКА' }, { label: 'Без папки', on: !n.folder, run: () => setFolder(n, '') },
      ...S.settings.folders.map((f) => ({ label: f, on: n.folder === f, run: () => setFolder(n, f) }))]);
  }
  function setFolder(n, f) { n.folder = f; touch(n, true); renderAll(); if (S.cur === n.id) renderHead(); }
  // ---------- private notes ----------
  async function unlock(mode) {
    if (S.lock.open) return true;
    const r = await LockUI.open(mode || (S.lock.set ? 'unlock' : 'setup'));
    if (!r) return false;
    S.lock = { set: true, open: true, phrase: true };
    for (const n of r.notes) S.notes.set(n.id, n);
    renderAll();
    if (r.reset) unlockAch('backdoor');
    return true;
  }
  // ---------- achievements & secret rewards (data and scenes: achieve.js) ----------
  const ach = () => S.settings.achievements || (S.settings.achievements = {});
  const LEGACY = { theme: 'mainframe', avatar: 'datacenter', field: 'exfil' }; // reward ids of v1.4
  { const bd = ach().bigdata; if (bd && bd.rewards) bd.rewards = bd.rewards.map((r) => LEGACY[r] || r); }
  const owned = () => [...new Set(Object.values(ach()).flatMap((x) => (x && x.rewards) || []))];
  const unlocked = (r) => owned().includes(LEGACY[r] || r);
  const SECRET_THEMES = { mainframe: ['MAINFRAME', 'Mainframe · DATA HOARDER'], rootkit: ['ROOTKIT', 'Rootkit · secret'], neonghost: ['NEON GHOST', 'Neon Ghost · secret'], greyhat: ['GREYHAT', 'Greyhat · secret'] };
  function applyUnlocks() {
    for (const [k, [n, full]] of Object.entries(SECRET_THEMES)) if (unlocked(k) && !THEMES.some((t) => t[0] === k)) THEMES.push([k, n, full]);
  }
  const rewardName = (id) => { const r = Achieve.reward(LEGACY[id] || id); return r ? r[2] : id; };
  const FIELD_PREVIEW = { exfil: '3F A0 9C 11 7E\nB2 04 E8 5D C1\n[████████░░░░]', radar: '   ·   ·  \n ·  ╲ │   \n·────o─ ×', maze: '█▀▀▀█▀▀▀█\n█ █ ▀ █ █\n█▄█▄▄▄█▄█', fire: ' ( )  ( \n)(*)(*)(\n▓▒░▓▒░▓▒' };
  function rewardPreview(id) {
    const r = Achieve.reward(id), kind = r ? r[1] : '';
    if (kind === 'theme') return `<i class="rw-sw" data-theme="${id}"><b></b><b></b><b></b></i>`;
    if (kind === 'avatar') return `<pre>${esc(AVATARS.small(id))}</pre>`;
    if (kind === 'field') return `<pre class="rw-field">${esc(FIELD_PREVIEW[id] || '')}</pre>`;
    if (kind === 'toast') return '<pre class="rw-field">·−− ·−· −−\n[ MORSE ]</pre>';
    return '<pre class="rw-field">┌────────┐\n│  zZz.. │\n└────────┘</pre>';
  }
  function grantReward(achId, r) {
    if (r === undefined) { r = achId; achId = 'bigdata'; } // grantReward(rewardId) from older tests
    r = LEGACY[r] || r;
    const a = ach()[achId] || (ach()[achId] = { at: Date.now(), rewards: [] });
    if (!a.rewards.includes(r)) a.rewards.push(r);
    applyUnlocks();
    const kind = (Achieve.reward(r) || [])[1];
    if (kind === 'theme') pickTheme(r);
    if (kind === 'avatar') { me().avatar = r; renderMe(); }
    if (kind === 'field') { S.settings.field = r; startField(); }
    if (kind === 'toast') S.settings.toastStyle = r;
    if (kind === 'saver') S.settings.saver = S.settings.saver || 5;
    saveSettings(); applyLook();
    toast(`НАГРАДА: ${rewardName(r)}`);
    if (!$('#settings').hidden) renderSettings();
  }
  // scenes run one at a time; an achievement is earned once
  const sceneQueue = []; let sceneBusy = false;
  function unlockAch(id) {
    if (ach()[id] || !Achieve.get(id) || $('#hub') || document.body.classList.contains('pre-build')) return false;
    ach()[id] = { at: Date.now(), rewards: [] }; saveSettings();
    sceneQueue.push(id); runScenes();
    return true;
  }
  async function runScenes() {
    if (sceneBusy || !sceneQueue.length) return;
    sceneBusy = true;
    const id = sceneQueue.shift();
    await new Promise((r) => setTimeout(r, id === 'bigdata' ? 1200 : id === 'rampage' ? 4200 : 350));
    // never on top of the password screen, a dialog, the key capture or another overlay: wait until they close
    const busy = () => (($('#lock') && !$('#lock').hidden) || !$('#modal').hidden || !$('#hk-capture').hidden || !$('#html-view').hidden || $('#trophy') || $('#ach') || $('#hub'));
    while (busy()) await new Promise((r) => setTimeout(r, 400));
    const offers = Achieve.offersFor(id, owned());
    const r = await Achieve.play({ id, nick: me().nick, count: alive().length, offers, preview: rewardPreview });
    sceneBusy = false;
    if (r) grantReward(id, r);
    runScenes();
  }
  // the trophy room replays any scene: earned without a reward = a real pick, otherwise a demo that grants nothing
  async function playFromRoom(id) {
    const st = ach()[id], real = !!(st && !st.rewards.length);
    const offers = real ? Achieve.offersFor(id, owned()) : Achieve.get(id).offers;
    const r = await Achieve.play({ id, nick: me().nick, count: alive().length, offers, preview: rewardPreview, demo: !real });
    if (r && real) grantReward(id, r);
    else if (r) toast(st ? 'ЭТА НАГРАДА УЖЕ ВЫБРАНА · ЭТО ПОВТОР' : 'ДЕМО · НАГРАДА ОТКРОЕТСЯ С АЧИВКОЙ');
  }
  const trophy = () => Achieve.room({ state: ach(), rewardName, onPlay: playFromRoom });
  const checkBigData = (n) => { if (n >= 1000) unlockAch('bigdata'); };
  // secret commands in Ctrl+K
  $('#find-q').addEventListener('input', (e) => {
    const v = e.target.value.trim().toLowerCase();
    const run = (f) => { e.target.value = ''; Search.close(); f(); };
    if (v === 'trophy.exe') run(trophy);
    else if (v === 'breach.exe') run(() => playFromRoom('bigdata'));
    else if (v === 'sudo' || v === 'sudo su') run(() => { if (!unlockAch('rootaccess')) toast('# ВЫ И ТАК ROOT'); });
  });
  // KONAMI: ↑↑↓↓←→←→BA anywhere (by key position, so any keyboard layout works)
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  let konamiAt = 0;
  document.addEventListener('keydown', (e) => {
    konamiAt = e.code === KONAMI[konamiAt] ? konamiAt + 1 : e.code === KONAMI[0] ? 1 : 0;
    if (konamiAt === KONAMI.length) { konamiAt = 0; unlockAch('konami'); }
  }, true);
  // THE ONE: a minute of BITRAIN without touching anything, window in front
  let lastInput = Date.now();
  for (const ev of ['keydown', 'mousedown', 'mousemove', 'wheel']) addEventListener(ev, () => { lastInput = Date.now(); }, { capture: true, passive: true });
  setInterval(() => {
    if (S.settings.field === 'signal' && !document.hidden && document.hasFocus() && Date.now() - lastInput > 60000) unlockAch('theone');
  }, 5000);
  window.addEventListener('nb:rampage', () => unlockAch('rampage'));
  // ---------- screensaver (a reward): ASCII saver after N idle minutes ----------
  let saverEl = null;
  function saverOn() {
    if (saverEl) return;
    saverEl = document.createElement('div'); saverEl.id = 'saver';
    saverEl.innerHTML = `<pre class="sv-logo">${esc(NB_LOGO.small.join('\n'))}</pre><div class="sv-clock"></div>`;
    document.body.append(saverEl);
    const logo = saverEl.querySelector('.sv-logo'), clock = saverEl.querySelector('.sv-clock');
    let x = 40, y = 40, dx = 1.4, dy = 1.1;
    const tick = () => {
      if (!saverEl) return;
      const w = innerWidth - logo.offsetWidth, h = innerHeight - logo.offsetHeight - 40;
      x += dx; y += dy; if (x < 0 || x > w) dx = -dx; if (y < 0 || y > h) dy = -dy;
      logo.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      clock.textContent = `${new Date().toTimeString().slice(0, 8)} · [N0T3B00K] · ${alive().length} REC`;
      saverEl._raf = requestAnimationFrame(tick);
    };
    tick();
    const off = () => { if (!saverEl) return; cancelAnimationFrame(saverEl._raf); saverEl.remove(); saverEl = null; lastInput = Date.now(); };
    for (const ev of ['keydown', 'mousedown', 'mousemove', 'wheel']) addEventListener(ev, off, { once: true, capture: true });
  }
  setInterval(() => {
    const m = +S.settings.saver || 0;
    if (m && unlocked('saver') && !document.hidden && Date.now() - lastInput > m * 60000) saverOn();
  }, 5000);
  async function changePassword() {
    const r = await LockUI.open('change');
    if (!r) return false;
    S.lock = { ...S.lock, set: true, open: true, phrase: true };
    for (const n of r.notes) S.notes.set(n.id, n);
    renderAll(); toast('ПАРОЛЬ ИЗМЕНЁН');
    return true;
  }
  async function lockNow() {
    aiGrant = 0;
    if (!S.lock.open) return;
    Board.flush(); await flushNow();
    const ps = [...S.notes.values()].filter((n) => n.private);
    S.privateCount = ps.filter((n) => !n.deleted).length;
    for (const n of ps) { S.notes.delete(n.id); dirty.delete(n.id); }
    if (S.cur && !S.notes.has(S.cur)) openNote(null);
    await nb.lockLock();
    S.lock.open = false;
    if (S.view.type === 'private') S.view = { type: 'all' };
    renderAll(true); toast('ЛИЧНЫЕ ЗАМЕТКИ ЗАКРЫТЫ');
  }
  async function togglePrivate(n) {
    if (!n.private) {
      if (!(await unlock())) return;
      n.private = true; n.claude = false;
      toast('ЗАШИФРОВАНО · ЗАМЕТКА В «ЛИЧНЫХ»');
      if (privates().length >= 13) unlockAch('ghostprotocol');
    } else { n.private = false; toast('ЗАМЕТКА БОЛЬШЕ НЕ ЛИЧНАЯ'); }
    touch(n, true); renderAll(); if (S.cur === n.id) renderHead(); claudeSoon();
  }
  S.claudeOnline = false;
  const refreshOnline = async () => { S.claudeOnline = !!(await nb.claudeOnline().catch(() => false)); if (cur()) renderHead(); return S.claudeOnline; };
  nb.on('claude:online', (o) => { S.claudeOnline = !!o; if (cur()) renderHead(); });
  // may Claude be granted access right now? explains why not
  async function canGrant() {
    if (!S.settings.claude) { toast('ДОСТУП CLAUDE ВЫКЛЮЧЕН · C0NF1G → CLAUDE'); return false; }
    if (!(await refreshOnline())) { toast('CLAUDE НЕ ПОДКЛЮЧЁН · ЗАПУСТИТЕ CLAUDE CODE С MCP N0T3B00K'); return false; }
    return true;
  }
  async function toggleClaude(n) {
    if (n.private) { toast('ЛИЧНЫЕ ЗАМЕТКИ CLAUDE НЕ ВИДИТ'); return; }
    if (!n.claude && claudeOn(n)) { toast('ЗАМЕТКА ОТКРЫТА ЧЕРЕЗ ПАПКУ · ЗАКРОЙТЕ ПАПКУ В МЕНЮ'); return; }
    if (!n.claude && !(await canGrant())) return;
    n.claude = !n.claude; touch(n, true);
    await flushNow(); claudeSync(); // Claude sees the change at once, not after a delay
    renderAll(); if (S.cur === n.id) renderHead();
    toast(n.claude ? 'CLAUDE МОЖЕТ ЧИТАТЬ ЭТУ ЗАМЕТКУ' : 'ДОСТУП CLAUDE ЗАКРЫТ');
  }
  async function toggleFolderClaude(f) {
    const list = S.settings.claudeFolders || (S.settings.claudeFolders = []);
    if (list.includes(f)) { S.settings.claudeFolders = list.filter((x) => x !== f); toast(`ПАПКА «${f.toUpperCase()}» ЗАКРЫТА ДЛЯ CLAUDE`); }
    else { if (!(await canGrant())) return; list.push(f); toast(`CLAUDE ВИДИТ ПАПКУ «${f.toUpperCase()}»`); }
    await nb.saveSettings(S.settings); claudeSync(); renderAll(); if (cur()) renderHead();
  }
  // Notion turns pasted Markdown into its own blocks: headings, lists, to-dos, tables, quotes, code, links.
  // Things Notion has no Markdown for are simplified: highlights become plain text, callouts become a 💡 quote,
  // local pictures (nb://) are left out, board items become a list.
  function notionMd(n) {
    let md = htmlToMd(n.html || '')
      .replace(/==([^=\n]+)==/g, '$1')
      .replace(/\[([^\]]*)\]\(nb-(?:note|html):[^)]*\)/g, '$1')
      .replace(/^> \[!NOTE\]\n> /gm, '> 💡 ')
      .replace(/!\[[^\]]*\]\(nb:[^)]*\)\n?/g, '');
    const items = ((n.board && n.board.items) || []).filter((i) => i.text && i.text.trim());
    if (items.length) md += '\n\n## ' + I18N.L('Доска', 'Board') + '\n\n' + items.map((i) => '- ' + i.text.trim().replace(/\n+/g, ' ')).join('\n');
    return '# ' + (n.title || I18N.L('Без названия', 'Untitled')) + '\n\n' + md.trim() + '\n';
  }
  async function copyNotion(n) {
    if (n.id === S.cur) { Board.flush(); n.html = Editor.html(); }
    await nb.clipWrite(notionMd(n)).catch(() => {});
    toast('СКОПИРОВАНО ДЛЯ NOTION · ВСТАВЬТЕ CTRL+V');
  }
  function noteMenu(n, x, y) {
    if (!n) return;
    if (n.deleted) return showMenu(x, y, [
      { label: 'Восстановить', run: () => { n.deleted = null; touch(n, true); renderAll(); } },
      { label: 'Удалить навсегда', danger: true, run: async () => { if (await confirmBox('УДАЛИТЬ НАВСЕГДА', `«${n.title || 'Без названия'}» нельзя будет восстановить.`, 'УДАЛИТЬ')) destroy([n]); } },
    ]);
    showMenu(x, y, [
      { label: n.pinned ? 'Открепить' : 'Закрепить', run: () => { n.pinned = !n.pinned; touch(n, true); renderAll(); } },
      { label: 'В папку…', run: () => folderMenu(n, x, y) },
      { label: 'Дублировать', run: () => duplicate(n) },
      { label: 'Доступ Claude', on: n.claude, run: () => toggleClaude(n) },
      { label: n.private ? 'Убрать из личных' : 'Сделать личной (пароль)', on: !!n.private, run: () => togglePrivate(n) },
      null, { cap: 'ЭКСПОРТ' },
      { label: 'Копировать ссылку на заметку', kbd: '[[', run: async () => { S.linkClip = n.id; await nb.clipWrite(`[[${n.title || ''}]]`); toast('ССЫЛКА СКОПИРОВАНА · ВСТАВЬТЕ В ДРУГУЮ ЗАМЕТКУ'); } },
      ...(S.cur === n.id ? [{ label: 'Найти в заметке', kbd: keyLabel(keys()['app.findIn']), run: () => NoteFind.open() }] : []),
      { label: 'Копировать для Notion', kbd: '⧉', run: () => copyNotion(n) },
      { label: '[N0t3b00k] — текст и доска', kbd: '.n0t3', run: () => exportBundle([n]) },
      { label: 'Markdown', kbd: '.md', run: () => exportNote(n, 'md') }, { label: 'HTML', kbd: '.html', run: () => exportNote(n, 'html') }, { label: 'Текст', kbd: '.txt', run: () => exportNote(n, 'txt') },
      null, { label: 'В корзину', danger: true, run: () => trash(n) },
    ]);
  }
  $('#btn-new').onclick = async () => {
    if (S.view.type !== 'trash') return newNote();
    const dead = [...S.notes.values()].filter((n) => n.deleted);
    if (dead.length && (await confirmBox('ОЧИСТИТЬ КОРЗИНУ', `Заметок: ${dead.length}. Их нельзя будет восстановить.`, 'ОЧИСТИТЬ'))) destroy(dead);
  };

  // ---------- open note / head ----------
  function renderHead() {
    const n = cur(); if (!n) return;
    $('#note-folder').textContent = n.private ? I18N.L('◆ ЛИЧНОЕ', '◆ PRIVATE') + (n.folder ? ` · ${n.folder.toUpperCase()}` : '') : n.folder ? `▪ ${n.folder.toUpperCase()}` : I18N.L('▫ БЕЗ ПАПКИ', '▫ NO FOLDER');
    $('#note-claude').hidden = !!n.private;
    $('#note-date').textContent = `${fmtDate(n.updated)} ${fmtTime(n.updated)}`;
    const cb = $('#note-claude'), on = claudeOn(n) && !!S.settings.claude;
    cb.classList.toggle('on', on);
    cb.classList.toggle('offline', on && !S.claudeOnline);
    cb.title = !S.settings.claude ? I18N.L('Доступ Claude выключен в C0NF1G', 'Claude access is off in C0NF1G')
      : on ? (S.claudeOnline ? I18N.L('Claude читает эту заметку · клик — закрыть', 'Claude can read this note · click to revoke') : I18N.L('Открыто для Claude · Claude Code сейчас не подключён', 'Shared with Claude · Claude Code is not connected now'))
      : (S.claudeOnline ? I18N.L('Открыть заметку для Claude', 'Share this note with Claude') : I18N.L('Claude не подключён', 'Claude is not connected'));
    $('#mode-seg').dataset.v = n.mode;
    $$('#mode-seg button').forEach((b) => { b.classList.toggle('on', b.dataset.v === n.mode); b.setAttribute('aria-selected', b.dataset.v === n.mode); });
    renderCount();
  }
  function renderCount() {
    const n = cur(); if (!n) return;
    if (n.mode === 'board') { $('#note-count').textContent = `${String(((n.board && n.board.items) || []).length).padStart(3, '0')} ЭЛ.`; return; }
    const t = Editor.text().trim();
    $('#note-count').textContent = `${String(t ? t.split(/\s+/).length : 0).padStart(3, '0')} СЛ. · ${t.length} ЗН.`;
  }
  function showMode(n) {
    const board = n.mode !== 'text', text = n.mode !== 'board';
    $('#text-view').hidden = !text; $('#board-view').hidden = !board;
    document.body.classList.toggle('split', n.mode === 'split');
    if (board && !S.boardLoaded) { Board.load(n.board); S.boardLoaded = true; }
  }
  function setMode(mode) {
    const n = cur(); if (!n || n.mode === mode) return;
    const was = n.mode;
    Board.flush(); n.mode = mode; touch(n, true); showMode(n); renderHead(); renderAll();
    if (mode !== 'text') requestAnimationFrame(() => { if (!(n.board && n.board.view)) Board.fit(); });
    if (mode !== 'text' && was === 'text') ASCII.wipe($('#board-view')); // the glyph sweep plays over the board only, never over text
  }
  function textToBoard() {
    const n = cur(); if (!n) return;
    const md = htmlToMd(Editor.html());
    const tree = NBShared.mdOutline(md, n.title || 'Без названия');
    if (!tree.children.length) { toast('НЕТ ПУНКТОВ: ДОБАВЬТЕ ЗАГОЛОВКИ ИЛИ СПИСКИ'); return; }
    const items = NBShared.treeToItems(tree, 0, 0, uid);
    if (n.mode === 'text') setMode('split');
    if (!S.boardLoaded) { Board.load(n.board); S.boardLoaded = true; }
    requestAnimationFrame(() => { Board.addItems(items); toast(`НА ДОСКЕ: ${items.filter((i) => i.type !== 'arrow').length} УЗЛОВ`); });
  }
  function openNote(id) {
    Board.flush();
    const n = id ? S.notes.get(id) : null;
    S.cur = n ? n.id : null; S.boardLoaded = false;
    document.body.classList.toggle('has-note', !!n);
    document.body.classList.remove('drawer'); if (n) peek('');
    $('#empty').hidden = !!n; $('#note').hidden = !n;
    $$('.note-item').forEach((el) => el.classList.toggle('on', el.dataset.id === S.cur));
    S.settings.lastNote = S.cur; saveSettings();
    if (!n) return;
    $('#title').value = n.title || '';
    Editor.load(n.html);
    showMode(n); renderHead();
    const pane = $('#note'); pane.classList.remove('swap'); void pane.offsetWidth; pane.classList.add('swap');
  }
  $('#title').addEventListener('input', (e) => { const n = cur(); if (!n) return; n.title = e.target.value; touch(n); refreshItem(n); });
  $('#title').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); const n = cur(); if (n && n.mode === 'text') Editor.focus(); } });
  $('#mode-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); });
  Editor.onSchema = textToBoard;
  // ---------- the AI asks for private notes (MCP nb_private): the password is typed here, in the app, never in a chat ----------
  let aiGrant = 0;
  nb.on('ai:req', async ({ rid, op, args, client }) => {
    const reply = (result, error) => nb.aiReply({ rid, result, error });
    try {
      if (!['list', 'read', 'write'].includes(op)) return reply(null, 'неизвестное действие');
      if (!S.lock.set) return reply(null, 'Пароль для личных заметок ещё не задан.');
      if (Date.now() > aiGrant) {
        const who = /codex/i.test(client) ? 'CODEX' : /claude/i.test(client) ? 'CLAUDE' : aiName();
        nb.winShow && nb.winShow();
        const ok = await confirmBox(`${who} ПРОСИТ ДОСТУП К ЛИЧНЫМ ЗАМЕТКАМ`, I18N.L('Чтобы разрешить на 15 минут, введите пароль в следующем окне. Пароль не уходит в чат.', 'To allow it for 15 minutes, type your password in the next window. The password never goes to the chat.'), I18N.L('ВВЕСТИ ПАРОЛЬ', 'ENTER PASSWORD'));
        if (!ok) return reply(null, 'Пользователь отказал в доступе к личным заметкам.');
        const r = await LockUI.open('unlock');
        if (!r) return reply(null, 'Пароль не введён — доступа нет.');
        if (!S.lock.open) { S.lock = { ...S.lock, set: true, open: true }; for (const n of r.notes) S.notes.set(n.id, n); renderAll(); }
        aiGrant = Date.now() + 15 * 60 * 1000;
        toast(`${who}: ДОСТУП К ЛИЧНЫМ НА 15 МИН`);
      }
      const ps = privates();
      if (op === 'list') return reply(ps.length ? ps.map((n) => `${n.id.slice(0, 8)} · ${n.title || 'Без названия'} · ${n.folder || '—'}`).join('\n') : 'Личных заметок нет.');
      const k = String(args.id || '').replace(/-/g, '').toLowerCase();
      const hit = ps.filter((n) => (k.length >= 6 && n.id.replace(/-/g, '').startsWith(k)) || (n.title || '').toLowerCase() === String(args.id || '').toLowerCase());
      if (hit.length !== 1) return reply(null, hit.length ? 'неоднозначно' : 'личная заметка не найдена');
      const n = hit[0];
      if (op === 'read') return reply(`# ${n.title || 'Без названия'}\n\n${htmlToMd(n.html || '')}${n.board && n.board.items && n.board.items.length ? '\n\n```nb-board\n' + NBShared.boardCompact(n.board) + '\n```' : ''}`);
      const add = String(args.markdown || '');
      n.html = args.replace ? sanitize(mdToHtml(add)) : (n.html || '') + sanitize(mdToHtml(add));
      touch(n); renderAll(); if (S.cur === n.id) { const id = n.id; S.cur = null; openNote(id); }
      return reply(`Записано в личную заметку «${n.title}».`);
    } catch (e) { reply(null, String(e && e.message || e)); }
  });
  // ---------- pictures and videos: copy, save as a file, show in the folder ----------
  async function copyMedia(it) {
    if (it.type !== 'image') return;
    const ok = String(it.src).startsWith('nb:') ? await nb.copyImage(it.src).catch(() => false) : false;
    toast(ok ? 'КАРТИНКА СКОПИРОВАНА В БУФЕР' : 'ЭТУ КАРТИНКУ НЕЛЬЗЯ СКОПИРОВАТЬ');
  }
  function mediaMenu(it, x, y, act) {
    if (act === 'copy') { copyMedia(it); return; }
    const local = String(it.src || '').startsWith('nb:'), img = it.type === 'image';
    showMenu(x, y, [{ cap: img ? I18N.L('КАРТИНКА', 'PICTURE') : I18N.L('ВИДЕО', 'VIDEO') },
      ...(img ? [{ label: 'Копировать картинку', kbd: 'Ctrl+C', run: () => copyMedia(it) }] : []),
      ...(local ? [{ label: 'Сохранить как…', run: async () => { const p = await nb.saveAssetAs({ url: it.src }).catch(() => null); if (p) toast('ФАЙЛ СОХРАНЁН'); } },
        { label: 'Показать в папке', run: () => nb.assetReveal(it.src) }] : [])]);
  }
  Board.onMediaMenu = mediaMenu; Editor.onMediaMenu = mediaMenu;
  // ---------- board screenshot: drag a frame, the shot goes where C0NF1G says (clipboard / disk), no dialogs ----------
  const Shot = (() => {
    let layer = null;
    const cfg = () => ({ to: 'clip', q: 2, format: 'png', dir: '', ...(S.settings.shot || {}) });
    const frames = (n = 2) => new Promise((r) => { const f = () => (n-- <= 0 ? setTimeout(r, 60) : requestAnimationFrame(f)); f(); });
    function start() {
      const n = cur(); if (!n || n.mode === 'text' || layer) return;
      const host = $('#board-view');
      layer = document.createElement('div'); layer.id = 'shot-layer';
      layer.innerHTML = `<div class="sh-hint">${I18N.L('ВЫДЕЛИТЕ ОБЛАСТЬ · ENTER — ВСЯ ДОСКА · ESC — ОТМЕНА', 'DRAG A FRAME · ENTER — WHOLE BOARD · ESC — CANCEL')}<b>${cfgLabel()}</b></div><div class="sh-rect" hidden><i></i></div>`;
      host.append(layer);
      const rect = layer.querySelector('.sh-rect'), lab = rect.querySelector('i');
      let a = null;
      const local = (e) => { const r = host.getBoundingClientRect(); return { x: clamp(e.clientX - r.left, 0, r.width), y: clamp(e.clientY - r.top, 0, r.height) }; };
      layer.onpointerdown = (e) => { if (e.button !== 0) { stop(); return; } a = local(e); layer.setPointerCapture(e.pointerId); rect.hidden = false; draw(a, a); };
      layer.onpointermove = (e) => { if (a) draw(a, local(e)); };
      layer.onpointerup = (e) => { if (!a) return; const b = local(e); const r = box(a, b); a = null; if (r.w < 6 || r.h < 6) { rect.hidden = true; return; } shoot(screenToWorld(r)); };
      const draw = (p, q) => { const r = box(p, q); Object.assign(rect.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); const k = cfg().q * devicePixelRatio; lab.textContent = `${Math.round(r.w * k)}×${Math.round(r.h * k)}`; };
      document.addEventListener('keydown', onKey, true);
    }
    const box = (p, q) => ({ x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) });
    const screenToWorld = (r) => { const v = Board.getView(); return { x: (r.x - v.x) / v.z, y: (r.y - v.y) / v.z, w: r.w / v.z, h: r.h / v.z, z: v.z }; };
    const cfgLabel = () => { const c = cfg(); return ` · ${c.to === 'clip' ? I18N.L('В БУФЕР', 'CLIPBOARD') : c.to === 'disk' ? I18N.L('НА ДИСК', 'DISK') : I18N.L('БУФЕР + ДИСК', 'CLIPBOARD + DISK')} · ${c.q}× · ${c.format.toUpperCase()}`; };
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const b = Board.bounds(); if (!b) { stop(); toast('ДОСКА ПУСТАЯ'); return; } const pad = 24; shoot({ x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2, z: 1 }); }
    }
    function stop() { document.removeEventListener('keydown', onKey, true); if (layer) layer.remove(); layer = null; }
    // the world rect is rendered at zoom (screen zoom × quality) in tiles of the board's size, then stitched on a canvas
    async function shoot(w) {
      const c = cfg(), host = $('#board'), hr = host.getBoundingClientRect();
      stop();
      let z = w.z * c.q;
      const MAXPX = 12000 / devicePixelRatio;
      z = Math.min(z, MAXPX / w.w, MAXPX / w.h);
      const outW = Math.ceil(w.w * z), outH = Math.ceil(w.h * z);
      const tw = Math.floor(hr.width), th = Math.floor(hr.height);
      const saved = Board.getView();
      document.body.classList.add('shooting');
      const canvas = document.createElement('canvas'), dpr = devicePixelRatio;
      canvas.width = Math.ceil(outW * dpr); canvas.height = Math.ceil(outH * dpr);
      const g = canvas.getContext('2d');
      g.fillStyle = getComputedStyle(host).backgroundColor || '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
      try {
        for (let ty = 0; ty < outH; ty += th) for (let tx = 0; tx < outW; tx += tw) {
          Board.setView({ z, x: -w.x * z - tx, y: -w.y * z - ty });
          await frames(2);
          const cw = Math.min(tw, outW - tx), ch = Math.min(th, outH - ty);
          const url = await nb.capture({ x: hr.left, y: hr.top, w: cw, h: ch });
          const im = new Image(); im.src = url; await im.decode();
          g.drawImage(im, Math.round(tx * dpr), Math.round(ty * dpr));
        }
      } finally { Board.setView(saved); document.body.classList.remove('shooting'); }
      const data = c.format === 'jpg' ? canvas.toDataURL('image/jpeg', 0.92) : canvas.toDataURL('image/png');
      const r = await nb.shotDeliver({ data, to: c.to, format: c.format, dir: c.dir }).catch(() => null);
      if (!r || !r.ok) { toast('СКРИНШОТ НЕ ПОЛУЧИЛСЯ'); return null; }
      S.lastShot = { w: canvas.width, h: canvas.height, file: r.file || null };
      toast(`СКРИНШОТ ${canvas.width}×${canvas.height} → ${c.to === 'clip' ? 'БУФЕР' : c.to === 'disk' ? 'ДИСК' : 'БУФЕР + ДИСК'}`);
      return S.lastShot;
    }
    return { start, stop, shoot };
  })();
  Board.onShot = () => Shot.start();
  // ---------- HTML / playable attachments ----------
  // the file lives in the note's assets; the text holds a card <a href="nb-html:<note>/<file>">; click opens the viewer
  async function attachHtml(file, name) {
    const n = cur(); if (!n || n.deleted) return;
    if (n.private) { toast('В ЛИЧНЫЕ ЗАМЕТКИ HTML НЕ ВКЛАДЫВАЕТСЯ'); return; }
    let url; try { url = await nb.copyAsset({ id: n.id, file }); } catch { toast('НЕ УДАЛОСЬ ВЛОЖИТЬ HTML'); return; }
    const fname = decodeURIComponent(url.split('/').pop());
    if (n.mode === 'board') setMode('split');
    Editor.insertHtmlCard(`${n.id}/${fname}`, name || fname.replace(/^[0-9a-f]{6}-/, ''));
    toast('HTML ВЛОЖЕН · КЛИК ПО КАРТОЧКЕ — ОТКРЫТЬ');
  }
  Editor.onHtml = async () => { const p = await nb.htmlPick(); if (p) attachHtml(p, p.split(/[\\/]/).pop()); };
  Editor.onOpenHtml = (ref, name) => HtmlView.open(ref, name);
  const HtmlView = (() => {
    const DEVICES = [['9:16', 360, 640], ['iPhone', 393, 852], ['Android', 412, 915], ['iPad', 820, 1180], ['1:1', 600, 600], ['16:9', 640, 360]];
    const box = document.createElement('div'); box.id = 'html-view'; box.hidden = true; document.body.append(box);
    let st = null, poll = 0;
    const urlOf = (ref) => { const [id, f] = ref.split('/'); return `nb://vault/notes/${id}/assets/${encodeURIComponent(f)}`; };
    function frameSrc() { return urlOf(st.ref) + (st.mode === 'playable' ? '?pl=1&t=' : '?t=') + Date.now(); }
    function render() {
      const s = st, [dn, dw0, dh0] = DEVICES.find((d) => d[0] === s.device) || DEVICES[0];
      const dw = s.rot ? dh0 : dw0, dh = s.rot ? dw0 : dh0;
      box.innerHTML = `<div class="hv-bar">
          <span class="hv-name" data-noi18n>&lt;/&gt; ${esc(s.name)}</span>
          <div class="seg hv-mode" style="--n:2;--k:${s.mode === 'playable' ? 1 : 0}"><button data-hv="html" class="${s.mode === 'html' ? 'on' : ''}">HTML</button><button data-hv="playable" class="${s.mode === 'playable' ? 'on' : ''}">PLAYABLE</button></div>
          ${s.mode === 'playable' ? `<span class="hv-devs">${DEVICES.map(([n, w, h]) => `<button data-dev="${n}" class="${n === dn ? 'on' : ''}" title="${w}×${h}">${n}</button>`).join('')}</span>
            <button data-hv="rot" title="${I18N.L('Повернуть', 'Rotate')}">⟲</button><span class="hv-size">${dw}×${dh}</span>` : ''}
          <span class="tb-space"></span>
          <button data-hv="reload" title="${I18N.L('Перезапустить', 'Restart')}">↻</button>
          <button data-hv="reveal" title="${I18N.L('Показать файл в папке', 'Show the file in its folder')}">⇱</button>
          <button data-hv="close" title="Esc">✕</button></div>
        <div class="hv-stage${s.mode === 'playable' ? ' pl' : ''}"><div class="hv-dev" style="--w:${dw}px;--h:${dh}px"><iframe sandbox="allow-scripts allow-pointer-lock allow-forms" referrerpolicy="no-referrer"></iframe></div></div>
        <div class="hv-log" data-noi18n>${s.log.map((l) => `<div class="${l[0]}">${esc(l[1])}</div>`).join('')}</div>`;
      box.querySelector('iframe').src = frameSrc();
      fit();
    }
    function fit() {
      if (!st) return;
      const stage = box.querySelector('.hv-stage'), dev = box.querySelector('.hv-dev'); if (!stage || !dev) return;
      if (st.mode !== 'playable') { dev.style.transform = ''; return; }
      const w = parseFloat(dev.style.getPropertyValue('--w')), h = parseFloat(dev.style.getPropertyValue('--h'));
      const k = Math.min(1, (stage.clientWidth - 48) / (w + 24), (stage.clientHeight - 48) / (h + 24));
      dev.style.transform = `scale(${Math.max(0.2, k)})`;
    }
    addEventListener('resize', fit);
    function log(kind, text) { if (!st) return; st.log.push([kind, `${fmtTime(Date.now())} ${text}`]); st.log = st.log.slice(-6); const el = box.querySelector('.hv-log'); if (el) el.innerHTML = st.log.map((l) => `<div class="${l[0]}">${esc(l[1])}</div>`).join(''); }
    addEventListener('message', (e) => {
      if (!st || !e.data || e.data.__nb !== 1) return;
      const f = box.querySelector('iframe'); if (!f || e.source !== f.contentWindow) return;
      if (e.data.t === 'cta') { log('cta', `CTA → ${e.data.d || '(без ссылки)'}`); toast(`CTA → ${String(e.data.d || '').slice(0, 60) || 'КЛИК'}`); }
      else if (e.data.t === 'error') log('err', `JS: ${e.data.d}`);
      else if (e.data.t === 'close') log('cta', 'mraid.close()');
    });
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b || !st) return;
      if (b.dataset.dev) { st.device = b.dataset.dev; render(); }
      else if (b.dataset.hv === 'html' || b.dataset.hv === 'playable') { st.mode = b.dataset.hv; S.settings.htmlView = { mode: st.mode, device: st.device, rot: st.rot }; saveSettings(); render(); }
      else if (b.dataset.hv === 'rot') { st.rot = !st.rot; render(); }
      else if (b.dataset.hv === 'reload') { box.querySelector('iframe').src = frameSrc(); }
      else if (b.dataset.hv === 'reveal') nb.assetReveal(urlOf(st.ref));
      else if (b.dataset.hv === 'close') close();
      if (st) { S.settings.htmlView = { mode: st.mode, device: st.device, rot: st.rot }; saveSettings(); }
    });
    document.addEventListener('keydown', (e) => { if (st && e.key === 'Escape' && $('#modal').hidden) { e.preventDefault(); close(); } });
    async function open(ref, name) {
      const v = S.settings.htmlView || {};
      st = { ref, name: name || ref.split('/').pop(), mode: v.mode === 'playable' ? 'playable' : 'html', device: v.device || '9:16', rot: !!v.rot, log: [], mtime: await nb.assetMtime(urlOf(ref)) };
      if (!st.mtime) { st = null; toast('HTML-ФАЙЛ НЕ НАЙДЕН'); return; }
      box.hidden = false; render();
      clearInterval(poll);
      // the file changed on disk (Claude edited it, or you saved it in another editor): reload by itself
      poll = setInterval(async () => { if (!st) return; const m = await nb.assetMtime(urlOf(st.ref)); if (m && m !== st.mtime) { st.mtime = m; box.querySelector('iframe').src = frameSrc(); log('ok', I18N.L('файл изменён — перезагружено', 'file changed — reloaded')); } }, 1000);
    }
    function close() { st = null; clearInterval(poll); box.hidden = true; box.innerHTML = ''; }
    return { open, close, get state() { return st; } };
  })();
  // links between your own notes: [[ in the text, the note menu "copy link", a click opens the note
  Editor.onNotes = () => alive().filter((n) => n.id !== S.cur).sort((a, b) => b.updated - a.updated);
  Editor.onOpenNote = (id) => {
    const n = S.notes.get(id);
    if (!n || (n.private && !S.lock.open)) { toast(n ? 'ЗАМЕТКА ПОД ПАРОЛЕМ' : 'ЗАМЕТКА НЕ НАЙДЕНА'); return; }
    if (n.deleted) { toast('ЗАМЕТКА В КОРЗИНЕ'); return; }
    openNote(id);
  };
  $('#note-folder').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); folderMenu(cur(), r.left, r.bottom + 6); };
  $('#note-claude').onclick = () => toggleClaude(cur());
  $('#note-more').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); noteMenu(cur(), r.right - 200, r.bottom + 6); };

  const saveImage = async (file) => {
    const n = cur(); if (!n) return null;
    if (file.size > 60 * 1024 * 1024) { toast('ИЗОБРАЖЕНИЕ СЛИШКОМ БОЛЬШОЕ'); return null; }
    try { return await nb.saveAsset({ id: n.id, name: file.name || 'image.png', data: await file.arrayBuffer() }); } catch { toast('НЕ УДАЛОСЬ ДОБАВИТЬ ИЗОБРАЖЕНИЕ'); return null; }
  };
  const saveVideo = async (file) => {
    const n = cur(); if (!n) return null;
    const p = nb.pathFor(file);
    if (!p) { toast('ВИДЕО: НЕ УДАЛОСЬ ПРОЧИТАТЬ ФАЙЛ'); return null; }
    if (file.size > 800 * 1024 * 1024) { toast('ВИДЕО СЛИШКОМ БОЛЬШОЕ (> 800 МБ)'); return null; }
    try { return await nb.copyAsset({ id: n.id, file: p }); } catch { toast('ФОРМАТ ВИДЕО: MP4, WEBM, MOV'); return null; }
  };
  Editor.onImage = saveImage; Board.onImage = saveImage; Board.onVideo = saveVideo; Editor.onAsk = ask;
  Editor.onChange = () => { const n = cur(); if (!n) return; n.html = Editor.html(); touch(n); refreshItem(n); renderCount(); $('#note-date').textContent = `${fmtDate(n.updated)} ${fmtTime(n.updated)}`; };
  Board.onChange = (quiet) => { const n = cur(); if (!n || n.mode === 'text' || !S.boardLoaded) return; n.board = Board.data(); touch(n, quiet); if (!quiet && n.board.items.length >= 100) unlockAch('architect'); if (!quiet) { refreshItem(n); renderCount(); } };

  // ---------- import ----------
  function noteFromImport(r) {
    const base = { id: r.id, title: r.title || 'Импорт' };
    if (r.kind === 'text') return { ...base, html: textToHtml(r.text) };
    if (r.kind === 'md') return { ...base, html: sanitize(mdToHtml(r.text)) };
    if (r.kind === 'html') return { ...base, html: sanitize(r.html) };
    if (r.kind === 'code') return { ...base, html: `<pre>${esc(r.text)}</pre>` };
    if (r.kind === 'pages') return { ...base, html: r.pages.map((p, i) => (r.pages.length > 1 ? `<h3>Страница ${i + 1}</h3>` : '') + textToHtml(p)).join('') };
    if (r.kind === 'tables') return { ...base, html: r.sheets.map((s) => (r.sheets.length > 1 ? `<h3>${esc(s.name)}</h3>` : '') + tableHtml(s.rows)).join('') };
    if (r.kind === 'image') return { ...base, html: `<p><img src="${esc(r.url)}"></p>` };
    if (r.kind === 'video') return { ...base, mode: 'board', board: { items: [{ id: uid(), type: 'video', src: r.url, x: -320, y: -180, w: 640, h: 360 }] } };
    if (r.kind === 'board') {
      const items = [];
      const placedImgs = new Set();
      for (const p of r.placed || []) {
        const im = r.images[p.image]; if (!im) continue;
        placedImgs.add(p.image);
        const it = { id: uid(), type: 'image', src: im.url, x: p.x, y: p.y, w: p.w, h: p.h };
        if (p.rot) it.rot = p.rot; if (p.flip) it.flip = true; if (p.crop) it.crop = p.crop;
        items.push(it);
      }
      for (const t of r.texts || []) items.push({ id: uid(), type: 'text', x: t.x, y: t.y, w: Math.max(240, t.text.length * 9) * t.scale, h: 30, text: t.text, color: 'ink', fs: 15 * t.scale });
      // images that are not placed on the PureRef canvas (or a 1.x file): a tidy grid below
      const rest = r.images.map((im, i) => [im, i]).filter(([, i]) => !placedImgs.has(i));
      if (rest.length) {
        const bs = items.filter((i) => i.type === 'image');
        const scale = bs.length ? Math.max(1, bs.reduce((a, b) => a + b.h, 0) / bs.length / 260) : 1;
        const H = 260 * scale, GAP = 24 * scale, MAXW = 1800 * scale;
        let x = bs.length ? Math.min(...bs.map((b) => b.x)) : 0, x0 = x, y = bs.length ? Math.max(...bs.map((b) => b.y + b.h)) + GAP * 4 : 0;
        for (const [im] of rest) {
          const w = Math.round((im.w * H) / (im.h || 1)) || H;
          if (x > x0 && x + w > x0 + MAXW) { x = x0; y += H + GAP; }
          items.push({ id: uid(), type: 'image', src: im.url, x, y, w, h: H });
          x += w + GAP;
        }
      }
      return { ...base, mode: 'board', board: { items } };
    }
    return null;
  }
  async function handleImports(results) {
    let last = null, bad = 0;
    for (const r of results) {
      if (r.kind === 'bundle' && !r.error) {
        if (r.folder && !S.settings.folders.includes(r.folder)) { S.settings.folders.push(r.folder); saveSettings(); }
        for (const n of r.notes) last = createNote({ ...n, folder: r.folder || n.folder || '', pinned: !!n.pinned, deleted: null });
        continue;
      }
      const props = r.error ? null : noteFromImport(r);
      if (!props) { bad++; if (r.error) toast(`${(r.title || '').toUpperCase()}: ${r.error.toUpperCase()}`); continue; }
      last = createNote(props);
    }
    if (last) {
      if (!['all', 'folder'].includes(S.view.type)) S.view = { type: 'all' };
      renderAll(true); openNote(last.id);
      const count = results.reduce((a, r) => a + (r.kind === 'bundle' ? r.notes.length : r.error ? 0 : 1), 0);
      if (!bad) toast(count > 1 ? `ИМПОРТИРОВАНО: ${count}` : 'ИМПОРТИРОВАНО');
    }
  }
  const pickImport = async () => handleImports(await nb.pickFiles());
  window.__nbImportPaths = async (paths) => handleImports(await nb.importFiles(paths)); // used by tests/selftest.js
  $('#btn-import').onclick = pickImport;

  // drag & drop
  const drop = $('#drop'); let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; dragDepth++; drop.hidden = false; });
  window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; drop.hidden = true; } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; drop.hidden = true;
    const files = [...e.dataTransfer.files];
    const n = cur();
    const imgs = n && !n.deleted ? files.filter((f) => /^image\/(png|jpeg|gif|webp|bmp)$/.test(f.type)) : [];
    const vids = n && !n.deleted ? files.filter((f) => Board.isVideo(f)) : [];
    const htmls = n && !n.deleted && e.target.closest && e.target.closest('#pane') ? files.filter((f) => /\.html?$/i.test(f.name)) : [];
    for (const f of htmls) { const p = nb.pathFor(f); if (p) await attachHtml(p, f.name); }
    const rest = files.filter((f) => !imgs.includes(f) && !vids.includes(f) && !htmls.includes(f));
    const onBoard = n && (n.mode === 'board' || (n.mode === 'split' && e.target.closest && e.target.closest('#board')));
    if (imgs.length) { if (onBoard) await Board.addImages(imgs, Board.toWorld(e)); else await Editor.insertImages(imgs); }
    if (vids.length) { // videos always live on the board
      if (n.mode === 'text') { setMode('split'); await new Promise((r) => requestAnimationFrame(r)); }
      await Board.addImages(vids, onBoard ? Board.toWorld(e) : undefined);
    }
    const paths = rest.map((f) => nb.pathFor(f)).filter(Boolean);
    if (paths.length) handleImports(await nb.importFiles(paths));
  });
  document.addEventListener('paste', (e) => {
    const n = cur();
    if (!n || n.mode === 'text' || (n.mode === 'split' && !$('#board').matches(':hover')) || Board.editing || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) return;
    const imgs = [...(e.clipboardData ? e.clipboardData.files : [])].filter((f) => f.type.startsWith('image/'));
    if (imgs.length) { e.preventDefault(); Board.addImages(imgs); }
  });

  // ---------- Claude inbox ----------
  async function scanInbox() {
    const items = await nb.inboxScan().catch(() => []);
    if (!items.length) return;
    if (!S.settings.folders.includes('Claude')) { S.settings.folders.push('Claude'); saveSettings(); }
    let last;
    for (const it of items) {
      let text = it.text.replace(/^﻿/, '').replace(/^---\n[\s\S]*?\n---\n/, ''), title = it.name;
      const m = /^\s*#\s+(.+)\n?/.exec(text);
      if (m) { title = m[1].trim(); text = text.slice(m[0].length); }
      last = createNote({ title, html: sanitize(mdToHtml(text)), folder: 'Claude', claude: true });
    }
    renderAll(true); toast(items.length > 1 ? `CLAUDE ДОБАВИЛ ЗАМЕТОК: ${items.length}` : 'CLAUDE ДОБАВИЛ ЗАМЕТКУ');
    if (!cur() && last) openNote(last.id);
  }
  nb.on('inbox:changed', scanInbox);

  // ---------- title bar / window ----------
  let pinned = false;
  const setPin = (on) => { pinned = on; $('#btn-pin').classList.toggle('on', on); document.body.classList.toggle('pinned', on); if ($('#btn-pin svg')) $('#btn-pin').innerHTML = px(on ? 'lockOn' : 'lockOff'); };
  const togglePin = async () => { setPin(await nb.winPin(!pinned)); toast(pinned ? 'ОКНО ПОВЕРХ ВСЕХ ОКОН' : 'ОКНО В ОБЫЧНОМ РЕЖИМЕ'); };
  $('#btn-pin').onclick = togglePin;
  // window actions: a short CRT animation first (close = the screen collapses into a line, minimise = it drops away)
  const crt = (cls, ms) => new Promise((r) => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return r(); document.body.classList.add(cls); setTimeout(r, ms); });
  const crtReset = () => document.body.classList.remove('crt-off', 'crt-min');
  window.addEventListener('focus', crtReset); document.addEventListener('visibilitychange', () => { if (!document.hidden) crtReset(); });
  $('#win-min').onclick = async () => { await crt('crt-min', 230); nb.winMin(); setTimeout(crtReset, 600); };
  $('#btn-find').onclick = () => Search.open();
  $('#win-max').onclick = () => nb.winMax();
  $('#win-close').onclick = async () => { await crt('crt-off', 340); nb.winClose(); setTimeout(crtReset, 900); };
  $('#titlebar').addEventListener('dblclick', (e) => { if (e.target.id === 'titlebar' || e.target.classList.contains('tb-space')) nb.winMax(); });
  nb.on('win:state', (s) => setMaxIcon(s.maximized));
  // narrow window: only the note is shown. Alt+1 slides in the notes of the folder, Alt+2 the folders as well;
  // the same key, Esc, a click on the note or picking a note goes back to the note alone.
  const NARROW = 1000;
  const isNarrow = () => innerWidth <= NARROW;
  function peek(level) { document.body.dataset.peek = level || ''; try { syncSideIcon(); } catch {} }
  const togglePeek = (level) => { if (!isNarrow()) { document.body.classList.remove('compact'); syncSideIcon(); if (level === 'list') $('#search').focus(); return; } peek(document.body.dataset.peek === level ? '' : level); };
  const syncNarrow = () => { const n = isNarrow(); if (document.body.classList.contains('narrow') !== n) { document.body.classList.toggle('narrow', n); peek(''); } };
  addEventListener('resize', syncNarrow);
  const togglePanels = () => {
    if (isNarrow()) { const p = document.body.dataset.peek; peek(p === '' || !p ? 'list' : p === 'list' ? 'nav' : ''); return; }
    document.body.classList.toggle('compact'); syncSideIcon();
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.dataset.peek && $('#modal').hidden && $('#settings').hidden && !(Search && Search.isOpen)) { peek(''); } });
  $('#nav').addEventListener('click', (e) => { if (isNarrow() && e.target.closest('.nav-item')) peek('list'); });
  $('#btn-side').onclick = togglePanels;
  // ---------- resizable panels ----------
  const LAYOUT = { side: [216, 170, 360], list: [288, 220, 560] };
  const applyLayout = () => {
    const l = S.settings.layout || {};
    for (const k of Object.keys(LAYOUT)) document.documentElement.style.setProperty(`--${k}-w`, `${clamp(+l[k] || LAYOUT[k][0], LAYOUT[k][1], LAYOUT[k][2])}px`);
  };
  applyLayout();
  // text | board: kept as a share of the pane, so it survives window resizes
  const applySplit = () => { const t = +(S.settings.layout || {}).text; if (t > 0) document.documentElement.style.setProperty('--text-w', `${clamp(t, 0.15, 0.85) * 100}%`); else document.documentElement.style.removeProperty('--text-w'); };
  applySplit();
  {
    const h = $('.split-h[data-split="text"]');
    h.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      const box = $('#views').getBoundingClientRect(), off = e.clientX - $('#board-view').getBoundingClientRect().left;
      document.body.classList.add('resizing'); h.classList.add('drag');
      const move = (ev) => { const lo = Math.min(220, box.width / 2); (S.settings.layout || (S.settings.layout = {})).text = +(clamp(ev.clientX - off - box.left, lo, box.width - lo) / box.width).toFixed(4); applySplit(); };
      const up = () => { for (const t of ['pointerup', 'pointercancel']) h.removeEventListener(t, up); h.removeEventListener('pointermove', move); document.body.classList.remove('resizing'); h.classList.remove('drag'); saveSettings(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', () => { if (S.settings.layout) delete S.settings.layout.text; applySplit(); saveSettings(); });
  }
  for (const h of $$('.split-h:not([data-split="text"])')) {
    const k = h.dataset.split, target = k === 'side' ? $('#sidebar') : $('#list');
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      const x0 = e.clientX, w0 = target.getBoundingClientRect().width;
      document.body.classList.add('resizing'); h.classList.add('drag');
      const move = (ev) => { (S.settings.layout || (S.settings.layout = {}))[k] = Math.round(clamp(w0 + ev.clientX - x0, LAYOUT[k][1], LAYOUT[k][2])); applyLayout(); };
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); h.classList.remove('drag'); saveSettings(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
    });
    h.addEventListener('dblclick', () => { if (S.settings.layout) delete S.settings.layout[k]; applyLayout(); saveSettings(); });
  }
  // full screen: the note alone, panels hidden; the same key (or Esc) brings everything back
  let full = false;
  async function toggleFull() {
    full = await nb.winFull(!full);
    document.body.classList.toggle('compact', full);
    document.body.classList.toggle('fullscreen', full);
    toast(full ? `ВО ВЕСЬ ЭКРАН · ${keyLabel(keys()['app.full']).toUpperCase()} ИЛИ ESC — ВЫЙТИ` : 'ОБЫЧНЫЙ РЕЖИМ');
  }
  document.addEventListener('keydown', (e) => { if (full && e.key === 'Escape' && Search && !Search.isOpen && $('#modal').hidden && $('#fmt-pop').hidden) toggleFull(); });
  $('#pane').addEventListener('mousedown', () => { document.body.classList.remove('drawer'); if (document.body.dataset.peek) peek(''); });
  nb.on('app:flush', async () => { try { Board.flush(); await flushNow(); await claudeSync(); nb.saveSettings(S.settings); } finally { nb.flushed(); } });

  const APP_ACTIONS = {
    'app.new': newNote,
    'app.import': pickImport,
    'app.findIn': () => { if (cur() && !Search.isOpen) NoteFind.open(); },
    'app.search': () => { document.body.classList.remove('compact'); $('#search').focus(); $('#search').select(); },
    'app.pin': togglePin,
    'app.panels': togglePanels,
    'app.mode': () => { const n = cur(); if (n) setMode(n.mode === 'text' ? 'board' : 'text'); },
    'app.split': () => { const n = cur(); if (n) setMode(n.mode === 'split' ? 'text' : 'split'); },
    'app.toBoard': textToBoard,
    'app.find': () => (Search.isOpen ? Search.close() : Search.open()),
    'app.lock': () => lockNow(),
    'app.config': () => $('#btn-settings').click(),
    'app.full': toggleFull,
    'app.toList': () => togglePeek('list'),
    'app.toNav': () => togglePeek('nav'),
  };
  document.addEventListener('keydown', (e) => {
    if (!modal.hidden || !$('#hk-capture').hidden || ($('#lock') && !$('#lock').hidden)) return;
    const k = keys();
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    const a = document.activeElement;
    const typingNow = a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
    for (const id of Object.keys(APP_ACTIONS)) {
      if (keyMatch(k[id], e)) {
        if (plain && typingNow && !/^F\d+$/.test(e.code)) return; // single-key app shortcuts never steal typing (F-keys are fine)
        e.preventDefault(); APP_ACTIONS[id](); return;
      }
    }
  });

  // ---------- ASCII in the side menu ----------
  const FIELD_ORDER = ['flow', 'orbit', 'life', 'signal'];
  function startField() {
    const k = S.settings.field in ASCII.FIELD_NAMES || (S.settings.field in ASCII.FIELD_SECRET && unlocked(S.settings.field)) ? S.settings.field : 'flow';
    ASCII.field($('#ascii-field'), k);
    $('.field-block').classList.toggle('off', k === 'off');
  }
  $('#ascii-field').addEventListener('click', () => {
    const order = [...FIELD_ORDER, ...Object.keys(ASCII.FIELD_SECRET).filter(unlocked)];
    S.settings.field = order[(order.indexOf(S.settings.field) + 1) % order.length]; saveSettings(); startField();
  });

  // ---------- first run ----------
  function welcomeContent(lang) {
    const en = lang === 'en';
    const html = en ? `<p>A minimal notebook with a board. Everything is stored locally, next to the app.</p>
<h2>Quick start</h2>
<ul class="todo"><li data-checked="true">Open ${esc(APP)}</li><li data-checked="false">Type <code>/</code> on an empty line — the block menu appears</li><li data-checked="false">Switch this note to <b>BOARD</b> (Ctrl+E)</li><li data-checked="false">Press <b>▲ ON TOP</b> to keep the window above the others</li><li data-checked="false">Drop a file on the window: docx, pdf, md, txt, rtf, csv, xlsx, html, .pur, video</li></ul>
<h2>Hotkeys</h2>
<table><tbody><tr><td>Action</td><td>Keys</td></tr><tr><td>Search all notes</td><td>Ctrl+K</td></tr><tr><td>Quick note from any app</td><td>Ctrl+Alt+N</td></tr><tr><td>New note</td><td>Ctrl+N</td></tr><tr><td>Find in this note</td><td>Ctrl+F</td></tr><tr><td>Filter the list</td><td>Ctrl+Shift+F</td></tr><tr><td>Text ↔ board</td><td>Ctrl+E</td></tr><tr><td>Always on top</td><td>Ctrl+Shift+P</td></tr><tr><td>Full screen</td><td>F11</td></tr><tr><td>Board: show everything</td><td>F</td></tr><tr><td>Board: resize / move / zoom</td><td>hold S / G / Z and move the mouse</td></tr></tbody></table>
<p>Every key can be changed in <b>C0NF1G → KEYS</b>.</p>
<h2>Markdown on the fly</h2>
<p>At the start of a line: <code>#</code> heading, <code>*</code> bullets, <code>-</code> dashes, <code>[]</code> checklist, <code>&gt;</code> quote, <code>1.</code> numbers. Tables count like Excel: <code>=SUM(A1:A3)</code>.</p>
<div class="callout"><p><b>Claude Code.</b> The CLAUDE button in the note header lets Claude read that note. Claude never sees the others.</p></div>
<p><br></p>` : `<p>Минималистичный блокнот с режимом доски. Всё хранится локально, рядом с программой.</p>
<h2>Быстрый старт</h2>
<ul class="todo"><li data-checked="true">Открыть ${esc(APP)}</li><li data-checked="false">Набрать <code>/</code> в пустой строке — появится меню блоков</li><li data-checked="false">Переключить эту заметку в режим <b>ДОСКА</b> (Ctrl+E)</li><li data-checked="false">Нажать <b>▲ ПОВЕРХ</b>, чтобы окно держалось над остальными</li><li data-checked="false">Перетащить в окно файл: docx, pdf, md, txt, rtf, csv, xlsx, html, .pur, видео</li></ul>
<h2>Горячие клавиши</h2>
<table><tbody><tr><td>Действие</td><td>Клавиши</td></tr><tr><td>Поиск по всем заметкам</td><td>Ctrl+K</td></tr><tr><td>Быстрая заметка из любой программы</td><td>Ctrl+Alt+N</td></tr><tr><td>Новая заметка</td><td>Ctrl+N</td></tr><tr><td>Поиск в открытой заметке</td><td>Ctrl+F</td></tr><tr><td>Фильтр списка</td><td>Ctrl+Shift+F</td></tr><tr><td>Текст ↔ доска</td><td>Ctrl+E</td></tr><tr><td>Поверх всех окон</td><td>Ctrl+Shift+P</td></tr><tr><td>Во весь экран</td><td>F11</td></tr><tr><td>Доска: показать всё</td><td>F</td></tr><tr><td>Доска: размер / перемещение / масштаб</td><td>зажать S / G / Z и вести мышь</td></tr></tbody></table>
<p>Все клавиши меняются в <b>C0NF1G → КЛАВИШИ</b>.</p>
<h2>Разметка на лету</h2>
<p>В начале строки: <code>#</code> заголовок, <code>*</code> список с точками, <code>-</code> с дефисами, <code>[]</code> чек-лист, <code>&gt;</code> цитата, <code>1.</code> нумерация. Таблицы считают как Excel: <code>=СУММ(A1:A3)</code>.</p>
<div class="callout"><p><b>Claude Code.</b> Кнопка CLAUDE в шапке заметки открывает её для чтения. Остальные заметки Claude не видит.</p></div>
<p><br></p>`;
    const board = { items: [
      { id: uid(), type: 'sticky', x: -330, y: -120, w: 180, h: 180, text: en ? 'This is the board.\nDouble click — edit' : 'Это доска.\nДвойной клик — редактировать', color: 'yellow' },
      { id: uid(), type: 'sticky', x: -110, y: -120, w: 180, h: 180, text: en ? 'N — sticky\nT — text\nR / O — shapes\nF — show all' : 'N — стикер\nT — текст\nR / O — фигуры\nF — показать всё', color: 'paper' },
      { id: uid(), type: 'sticky', x: 110, y: -120, w: 180, h: 180, text: en ? 'Drop images, videos or a PureRef file here' : 'Перетащите сюда картинки, видео или файл PureRef', color: 'ink' },
      { id: uid(), type: 'arrow', pts: [[-240, 90], [200, 90]], color: 'accent' },
      { id: uid(), type: 'text', x: -330, y: 112, w: 420, h: 30, text: en ? 'WHEEL — ZOOM · SPACE — PAN' : 'КОЛЕСО — МАСШТАБ · ПРОБЕЛ — ПЕРЕМЕЩЕНИЕ', color: 'ink' },
    ] };
    return { title: en ? `Welcome to ${APP}` : `Добро пожаловать в ${APP}`, html, board };
  }
  function welcome() {
    const now = Date.now();
    const c = welcomeContent(S.settings.lang);
    const n = createNote({ ...c, pinned: true, created: now, updated: now });
    n._welcome = true;
    return n;
  }
  // ---------- language ----------
  function setLang(l) {
    const s = S.settings;
    s.lang = l === 'en' ? 'en' : 'ru';
    I18N.set(s.lang); Formula.setLang(s.lang);
    // a welcome note nobody touched yet follows the language
    for (const n of S.notes.values()) if (n._welcome && n.updated === n.created) { const c = welcomeContent(s.lang); Object.assign(n, c, { updated: n.created }); dirty.add(n.id); if (S.cur === n.id) { const k = n.id; S.cur = null; openNote(k); } }
    // default folders follow the language while they are still empty
    const RU = ['Личное', 'Работа', 'Идеи'], EN = ['Personal', 'Work', 'Ideas'];
    const from = s.lang === 'en' ? RU : EN, to = s.lang === 'en' ? EN : RU;
    s.folders = s.folders.map((f) => { const k = from.indexOf(f); return k >= 0 && !s.folders.includes(to[k]) && ![...S.notes.values()].some((n) => n.folder === f) ? to[k] : f; });
    saveSettings(); pushPrefs(); renderAll(); renderMe();
    if (cur()) { renderHead(); const ed = $('#ed'); Editor.load(Editor.html()); void ed; }
    Board.setKeys(keys());
    tick();
  }

  // ---------- pixel icons for the title bar (9×9 grids, crisp) ----------
  const PIX = {
    sideOpen: ['#########', '##.#....#', '##.#..#.#', '##.#.#..#', '##.##...#', '##.#.#..#', '##.#..#.#', '##.#....#', '#########'],
    sideShut: ['#########', '#..#....#', '#..#.#..#', '#..#..#.#', '#..#...##', '#..#..#.#', '#..#.#..#', '#..#....#', '#########'],
    search: ['.####....', '#....#...', '#....#...', '#....#...', '#....#...', '.####....', '.....##..', '......##.', '.......##'],
    import: ['....#....', '....#....', '....#....', '..#.#.#..', '...###...', '....#....', '.........', '#.......#', '#########'],
    lockOn: ['..#####..', '.#.....#.', '.#.....#.', '#########', '#########', '####.####', '####.####', '#########', '#########'],
    lockOff: ['..#####..', '.#.....#.', '.#.......', '.#.......', '#########', '####.####', '####.####', '#########', '#########'],
    gear: ['....#....', '.#.###.#.', '..#####..', '.##...##.', '###...###', '.##...##.', '..#####..', '.#.###.#.', '....#....'],
    min: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.#######.', '.#######.'],
    max: ['#########', '#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
    restore: ['..#######', '..#######', '..#.....#', '#######.#', '#######.#', '#.....#.#', '#.....###', '#.....#..', '#######..'],
    close: ['##.....##', '.##...##.', '..##.##..', '...###...', '....#....', '...###...', '..##.##..', '.##...##.', '##.....##'],
    theme: ['...###...', '.##..###.', '.#...###.', '#....####', '#....####', '#....####', '.#...###.', '.##..###.', '...###...'],
  };
  // every pixel carries its scan order (--i): on hover the icon is redrawn by a sweeping scan, no glitch
  const px = (k) => `<svg class="px" viewBox="0 0 9 9" fill="currentColor">${PIX[k].map((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1" style="--i:${x + y}"/>` : '')).join('')).join('')}</svg>`;
  syncNarrow(); $('#btn-side').innerHTML = px('sideOpen'); $('#win-min').innerHTML = px('min');
  $('#win-max').innerHTML = px('max'); $('#win-close').innerHTML = px('close'); $('#btn-theme').innerHTML = px('theme');
  $$('.s-ico').forEach((el) => { el.innerHTML = px('search'); }); // the same pixel magnifier as in the title bar
  $('#btn-find').innerHTML = px('search'); $('#btn-import').innerHTML = px('import'); $('#btn-pin').innerHTML = px('lockOff');
  $('#btn-settings').innerHTML = px('gear'); $('#btn-cfg-tb').innerHTML = px('gear');
  const syncSideIcon = () => { $('#btn-side').innerHTML = px(document.body.classList.contains('compact') || (document.body.classList.contains('narrow') && !document.body.dataset.peek) ? 'sideShut' : 'sideOpen'); };
  const setMaxIcon = (m) => { $('#win-max').innerHTML = px(m ? 'restore' : 'max'); };

  // ---------- boot ----------
  I18N.set(S.settings.lang || 'ru'); Formula.setLang(S.settings.lang || 'ru');
  S.settings.autoTheme = { ...DEFAULTS.autoTheme, ...(S.settings.autoTheme || {}) };
  autoTheme(true);
  applyUnlocks();
  // spelling warm-up: Windows loads its dictionaries on the first check (~1 s, the first typo underlined late).
  // An invisible editable gets two words once at start; focus goes back to where it was.
  function warmSpell() {
    if (S.settings.spell === false) return;
    const prev = document.activeElement;
    const w = document.createElement('div'); w.contentEditable = 'true'; w.spellcheck = true; w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:fixed;left:-9999px;top:0;width:200px;opacity:0;pointer-events:none';
    document.body.append(w); w.focus(); document.execCommand('insertText', false, 'превет helo ');
    if (prev && prev !== document.body && prev.focus) prev.focus(); else w.blur();
    setTimeout(() => w.remove(), 3000);
  }
  setTimeout(warmSpell, 300);
  applyLook();
  $('#note-claude').innerHTML = aiSvg();
  $('#wordmark').innerHTML = dotText(APP, 11);
  $('#empty-word').innerHTML = dotText(APP, 30);
  $('#drop-word').innerHTML = dotText('IMPORT', 26);
  ASCII.logo($('#logo'), NB_LOGO.small);
  Hub.watchApe($('#logo')); // 7 quick clicks on the ape: easter egg
  renderMe();
  $('#me').onclick = () => { S.cfgTab = 'account'; const st = $('#settings'); if (st.hidden) $('#btn-settings').click(); else renderSettings(); };
  ASCII.logo($('#empty-logo'), NB_LOGO.large);
  $('#btn-find').title = `${I18N.L('Поиск по всем заметкам', 'Search all notes')} (${keyLabel(keys()['app.find'])})`; $('#btn-side').title = `Скрыть / показать панели (${keyLabel(keys()['app.panels'])}) · во весь экран — ${keyLabel(keys()['app.full'])}`;
  pushPrefs();
  const tick = () => {
    const d = new Date();
    const M = I18N.L(['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'], ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']);
    $('#stat-date').textContent = `${pad2(d.getDate())} ${M[d.getMonth()]} ${d.getFullYear()}`;
  };
  tick(); setInterval(tick, 60000);
  startField();
  Board.setPrefs(S.settings.boardLines); Board.onPrefs = (p) => { S.settings.boardLines = p; saveSettings(); };
  Board.setKeys(keys()); Board.setMouse(S.settings.mouse);

  // ---------- search ----------
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');
  let foundT = null;
  function highlightInEditor(term) {
    if (!window.CSS || !CSS.highlights) return false;
    const ed = $('#ed'), walk = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const at = norm(node.nodeValue).indexOf(term);
      if (at < 0) continue;
      const r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + term.length);
      CSS.highlights.set('nb-found', new Highlight(r));
      const sc = $('#ed-scroll'), rr = r.getBoundingClientRect(), sr = sc.getBoundingClientRect();
      sc.scrollTop += rr.top - sr.top - sr.height / 3;
      clearTimeout(foundT); foundT = setTimeout(() => CSS.highlights.delete('nb-found'), 4000);
      return true;
    }
    return false;
  }
  function openFound(n, q) {
    const inView = visible().includes(n);
    if (!inView) S.view = n.private ? { type: 'private' } : n.deleted ? { type: 'trash' } : { type: 'all' };
    S.query = ''; $('#search').value = '';
    renderAll(!inView); openNote(n.id);
    const term = norm(q).split(/\s+/).filter(Boolean)[0];
    if (!term) return;
    requestAnimationFrame(() => {
      if (n.mode !== 'board' && highlightInEditor(term)) return;
      if (n.mode !== 'text') { const it = ((n.board && n.board.items) || []).find((i) => i.text && norm(i.text).includes(term)); if (it) Board.reveal(it.id); }
    });
  }
  Search.setSource({
    notes: () => [...S.notes.values()].filter((n) => !n.deleted && (!n.private || S.settings.searchPrivate)),
    text: (n) => noteText(n),
    privateState: () => ({ include: !!S.settings.searchPrivate, locked: !S.lock.open && S.privateCount > 0 }),
    unlock: () => unlock(),
    open: openFound,
  });
  window.__toast = toast;
  window.__nb = { Shot, mediaMenu, copyMedia, HtmlView, attachHtml, checkBigData, grantReward, unlockAch, trophy, playFromRoom, saverOn, ach, S, unlock, lockNow, togglePrivate, openFound, setMode, Search, toApple, notionMd, changePassword, mcpText, peek }; // used by tests/selftest.js

  // ---------- quick note saved from the global hotkey window ----------
  nb.on('note:quick', (note) => {
    if (!note || !note.id || S.notes.has(note.id)) return;
    S.notes.set(note.id, note);
    if (note.folder && !S.settings.folders.includes(note.folder)) { S.settings.folders.push(note.folder); saveSettings(); }
    renderAll();
    toast(`БЫСТРАЯ ЗАМЕТКА → ${(note.folder || 'БЕЗ ПАПКИ').toUpperCase()}`);
  });

  // ---------- notes changed outside the app (MCP / Claude) ----------
  nb.on('note:external', (note) => {
    note = NBShared.healNote(note);
    if (!note || !note.id) return;
    const prev = S.notes.get(note.id);
    if (prev && prev.updated >= note.updated && JSON.stringify(clean(prev).board) === JSON.stringify(note.board) && prev.html === note.html) return;
    const n = { ...(prev || {}), ...note, _text: null, _md: null, _mdAt: null };
    S.notes.set(n.id, n);
    dirty.delete(n.id);
    if (n.folder && !S.settings.folders.includes(n.folder)) { S.settings.folders.push(n.folder); saveSettings(); }
    renderAll();
    if (S.cur === n.id) { const keep = S.cur; S.cur = null; openNote(keep); }
    toast(prev ? `CLAUDE ОБНОВИЛ: ${(n.title || '').toUpperCase().slice(0, 40)}` : `CLAUDE СОЗДАЛ: ${(n.title || '').toUpperCase().slice(0, 40)}`);
    claudeSoon();
  });
  nb.winInfo().then((i) => { setPin(i.pinned); setMaxIcon(i.maximized); });

  if (boot.damaged) setTimeout(() => toast(`ПОВРЕЖДЁННЫХ ФАЙЛОВ ЗАМЕТОК: ${boot.damaged} · ОНИ ОСТАЛИСЬ НА ДИСКЕ`), 2500);
  let first = null;
  if (!S.notes.size) first = welcome();
  renderAll(true);
  const start = first || (S.settings.lastNote && S.notes.get(S.settings.lastNote));
  if (start && !start.deleted) openNote(start.id);
  await scanInbox();
  claudeSoon();
  document.body.classList.add('ready');
  refreshIos().then(() => { if (S.ios.connected && S.settings.iosAuto) setTimeout(() => iosSync(true), 4000); });
  setInterval(() => { if (S.ios.connected && S.settings.iosAuto && !document.hidden) iosSync(true); }, 5 * 60 * 1000);
  // first run: the hub (language, nickname, "wake up"), then the interface assembles itself from code
  if (!S.settings.onboarded) {
    S.settings.onboarded = true; saveSettings();
    document.body.classList.add('pre-build');
    Hub.guide({ intro: true, onLang: (l) => setLang(l) }).then(({ nick }) => {
      if (nick) { me().nick = nick; saveSettings(); renderMe(); }
      document.body.classList.remove('pre-build');
      ASCII.assemble([$('#titlebar'), $('#sidebar'), $('#list'), $('#pane')]);
    });
  }
})();
