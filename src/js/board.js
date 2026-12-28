// Board mode: infinite canvas with stickies, text, shapes, bound arrows, free drawing and images.
'use strict';
const Board = (() => {
  const view$ = $('#board-view'), root = $('#board'), world = $('#world'), marquee = $('#marquee');
  const toolsEl = $('#board-tools'), selbar = $('#board-selbar'), zoomLabel = $('#zoom-label'), modeTag = $('#board-mode');
  const NS = 'http://www.w3.org/2000/svg';
  const { linkPoints, COLORS } = NBShared;
  let items = [], view = { x: 0, y: 0, z: 1 }, selected = new Set(), tool = 'select', undo = [], redo = [];
  let drag = null, editing = null, lastDown = { id: null, t: 0 }, onChange = () => {}, onImage = async () => null, onVideo = async () => null;
  let mouse = { x: 0, y: 0, in: false }, hold = null;
  const els = new Map();
  const get = (id) => items.find((i) => i.id === id);
  const media = (it) => !!it && (it.type === 'image' || it.type === 'video');
  // videos play only while visible on screen and while the app is in front
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) { const v = en.target.querySelector('video'); if (!v) continue; if (en.isIntersecting && !document.hidden && !videosPaused) v.play().catch(() => {}); else v.pause(); }
  }, { root, rootMargin: '80px' });
  document.addEventListener('visibilitychange', () => {
    for (const v of world.querySelectorAll('video')) { if (document.hidden || videosPaused) v.pause(); else { const r = v.getBoundingClientRect(), b = root.getBoundingClientRect(); if (r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) v.play().catch(() => {}); } }
  });
  const active = () => !view$.hidden;
  const typing = () => { const a = document.activeElement; return a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };

  // ----- key bindings (set from settings) -----
  const TOOL_LIST = [['select', '↖', 'Выбор'], ['hand', '✥', 'Рука'], null, ['sticky', '▣', 'Стикер'], ['text', 'T', 'Текст'], ['rect', '▢', 'Прямоугольник'],
    ['ellipse', '◯', 'Эллипс'], ['arrow', '↗', 'Стрелка'], ['pen', '∿', 'Карандаш'], ['image', '▨', 'Изображение или видео']];
  let keys = {};
  const keyName = (k) => (k && k.code ? k.code.replace(/^Key|^Digit/, '').replace('Space', I18N.L('Пробел', 'Space')) : '');
  const match = (b, e) => b && b.code === e.code && !!b.ctrl === (e.ctrlKey || e.metaKey) && !!b.shift === e.shiftKey && !!b.alt === e.altKey;
  function renderTools() {
    toolsEl.innerHTML = TOOL_LIST.map((t) => (t ? `<button data-t="${t[0]}" title="${I18N.t(t[2])}${keys['tool.' + t[0]] ? ' (' + keyName(keys['tool.' + t[0]]) + ')' : ''}">${t[1]}</button>` : '<i></i>')).join('');
    $$('button', toolsEl).forEach((b) => b.classList.toggle('on', b.dataset.t === tool));
  }
  function setTool(t) {
    if (t === 'image') { $('#img-input').accept = 'image/*,video/mp4,video/webm,video/quicktime,.mov,.m4v'; $('#img-input').click(); t = 'select'; }
    tool = t; root.dataset.tool = t;
    $$('button', toolsEl).forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    renderSelbar();
  }
  toolsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTool(b.dataset.t); });

  // ----- geometry -----
  const toWorld = (e) => { const r = root.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z }; };
  const bbox = (it) => {
    if (it.pts) { const xs = it.pts.map((p) => p[0]), ys = it.pts.map((p) => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
    const el = els.get(it.id);
    return { x: it.x, y: it.y, w: it.w, h: it.type === 'text' && el && el.offsetHeight ? el.offsetHeight : it.h };
  };
  // While the view moves the world is one GPU layer (will-change), so zoom and pan only re-composite it instead of
  // re-rasterising every item each frame (that caused the lag and the blank patches). When the gesture stops the
  // layer is dropped once, so everything is redrawn sharp at the new scale. Saving the view waits for the stop too.
  let settleT = 0, viewRaf = 0, lastPx = 0;
  const settle = () => {
    root.classList.remove('moving');
    if (lastPx !== view.z) { lastPx = view.z; world.style.setProperty('--px', (1 / view.z) + 'px'); } // one screen pixel in world units
    onChange(true);
  };
  // Line weight: `sw` on an item is its width in world units, so lines zoom together with everything else on the board.
  const SW_DEF = { arrow: 2.2, pen: 2.2, rect: 1.5, ellipse: 1.5 };
  const SW_STEPS = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024];
  const lined = (it) => !!it && it.type in SW_DEF;
  const swOf = (it) => it.sw || SW_DEF[it.type];
  let prefs = { sw: 0 }, onPrefs = () => {};
  // a new line starts at the weight used last
  const newSw = (type) => { const w = prefs.sw || SW_DEF[type]; return w === SW_DEF[type] ? {} : { sw: w }; };
  function stepWeight(up) {
    const sel = items.filter((i) => selected.has(i.id) && lined(i));
    const now = sel.length ? swOf(sel[0]) : (prefs.sw || SW_DEF[tool] || 2.2);
    const next = up ? SW_STEPS.find((s) => s > now * 1.001) || SW_STEPS[SW_STEPS.length - 1] : [...SW_STEPS].reverse().find((s) => s < now * 0.999) || SW_STEPS[0];
    prefs.sw = next;
    onPrefs({ ...prefs });
    if (sel.length) mutate(() => sel.forEach((i) => { i.sw = next; })); else renderSelbar();
  }
  function paintView() {
    viewRaf = 0;
    world.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`;
    let g = 24 * view.z; while (g < 12) g *= 2;
    root.style.backgroundSize = `${g}px ${g}px`;
    root.style.backgroundPosition = `${view.x}px ${view.y}px`;
    zoomLabel.textContent = Math.round(view.z * 100) + '%';
  }
  function applyView(quiet, instant) {
    if (instant || quiet) { cancelAnimationFrame(viewRaf); paintView(); } else if (!viewRaf) viewRaf = requestAnimationFrame(paintView);
    if (quiet) { clearTimeout(settleT); root.classList.remove('moving'); lastPx = view.z; world.style.setProperty('--px', (1 / view.z) + 'px'); return; }
    root.classList.add('moving');
    clearTimeout(settleT); settleT = setTimeout(settle, 180);
  }
  function zoomAt(cx, cy, f) {
    const z = clamp(view.z * f, 0.005, 6);
    view.x = cx - (cx - view.x) * (z / view.z); view.y = cy - (cy - view.y) * (z / view.z); view.z = z;
    applyView();
  }
  function fit(list) {
    const src = list || items;
    if (!src.length) { view = { x: root.clientWidth / 2, y: root.clientHeight / 2, z: 1 }; return applyView(); }
    const bs = src.map(bbox);
    const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
    const W = root.clientWidth || 800, H = root.clientHeight || 600;
    const z = clamp(Math.min((W - 120) / Math.max(x1 - x0, 1), (H - 160) / Math.max(y1 - y0, 1)), 0.005, 1.5);
    view = { z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: (H - (y1 - y0) * z) / 2 - y0 * z };
    applyView();
  }
  $('#board-zoom').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'vid-toggle') { toggleVideos(); return; }
    if (b.dataset.z === 'focus') { focusAll(); return; }
    if (b.dataset.z === 'shot') { onShot(); return; }
    const cx = root.clientWidth / 2, cy = root.clientHeight / 2;
    if (b.dataset.z === 'in') zoomAt(cx, cy, 1.25); else if (b.dataset.z === 'out') zoomAt(cx, cy, 0.8);
    else if (b.dataset.z === 'fit') fit(); else zoomAt(cx, cy, 1 / view.z);
  });

  // ----- rendering -----
  const arrowPath = (p, w) => {
    const [a, b] = [p[0], p[p.length - 1]];
    // the head grows with the line but never takes more than half of a short arrow
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = Math.min(8 + 2.8 * w, Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.5));
    const h = (d) => `${b[0] - L * Math.cos(ang + d)} ${b[1] - L * Math.sin(ang + d)}`;
    return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${h(0.42)}L${b[0]} ${b[1]}L${h(-0.42)}`;
  };
  const penPath = (p) => (p.length < 2 ? '' : 'M' + p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L'));
  function resolveArrow(it) {
    if (it.type !== 'arrow' || !it.from || !it.to) return;
    const a = get(it.from), b = get(it.to);
    if (!a || !b) { delete it.from; delete it.to; return; }
    it.pts = linkPoints(bbox(a), a.type === 'ellipse', bbox(b), b.type === 'ellipse');
  }
  function build(it) {
    let el;
    if (it.pts) {
      el = document.createElementNS(NS, 'svg');
      el.innerHTML = '<path class="hit"/><path class="ink"/>';
    } else {
      el = document.createElement('div');
      if (it.type === 'image') { const im = document.createElement('img'); im.draggable = false; im.decoding = 'async'; im.src = it.src; el.append(im); }
      else if (it.type === 'video') { // muted loop like a gif; the corner button turns the sound on
        const v = document.createElement('video');
        Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'metadata', disablePictureInPicture: true, src: it.src });
        v.setAttribute('muted', ''); v.draggable = false;
        v.addEventListener('loadedmetadata', () => {
          const ar = v.videoHeight / v.videoWidth;
          if (ar && Math.abs(it.h / it.w - ar) > 0.01) { it.h = it.w * ar; update(it); updateLinked(new Set([it.id])); onChange(false); }
        });
        if (videosPaused) v.autoplay = false;
        const s = document.createElement('button'); s.className = 'bi-snd'; s.title = 'Звук вкл / выкл'; s.innerHTML = '<b>♪</b><span>×</span>';
        el.append(v, s); io.observe(el);
      }
      else { const t = document.createElement('div'); t.className = 'bi-text'; t.textContent = it.text || ''; el.append(t); }
    }
    el.dataset.id = it.id;
    els.set(it.id, el);
    update(it);
    return el;
  }
  function update(it) {
    const el = els.get(it.id); if (!el) return;
    if (it.pts) {
      resolveArrow(it);
      const d = it.type === 'arrow' ? arrowPath(it.pts, swOf(it)) : penPath(it.pts);
      if (it.sw) el.style.setProperty('--sw', it.sw); else el.style.removeProperty('--sw');
      el.children[0].setAttribute('d', d); el.children[1].setAttribute('d', d);
      el.setAttribute('class', `bi-svg c-${it.color || 'ink'}${selected.has(it.id) ? ' sel' : ''}${it.from ? ' linked' : ''}`);
      return;
    }
    el.className = `bi bi-${it.type === 'text' ? 'label' : it.type} c-${it.color || (it.type === 'sticky' ? 'yellow' : 'paper')}${selected.has(it.id) ? ' sel' : ''}`;
    el.dataset.align = it.align || (it.type === 'rect' || it.type === 'ellipse' ? 'center' : 'left');
    el.dataset.valign = it.valign || (it.type === 'rect' || it.type === 'ellipse' ? 'middle' : 'top');
    el.style.left = it.x + 'px'; el.style.top = it.y + 'px'; el.style.width = it.w + 'px';
    el.style.height = it.type === 'text' ? '' : it.h + 'px';
    if (it.sw && lined(it)) el.style.setProperty('--sw', it.sw); else el.style.removeProperty('--sw');
    el.style.transform = it.rot || it.flip ? `rotate(${it.rot || 0}deg)${it.flip ? ' scaleX(-1)' : ''}` : '';
    const t = el.firstElementChild;
    if (t && t.classList.contains('bi-text')) {
      t.style.fontSize = it.fs ? it.fs + 'px' : '';
      // padding follows a scaled text, otherwise a scaled group wraps its lines differently
      const k = it.fs ? it.fs / (it.type === 'text' ? 18 : 15) : 0;
      t.style.padding = !k ? '' : it.type === 'text' ? `${2 * k}px ${4 * k}px` : Math.min(14 * k, it.w * 0.0778) + 'px';
    }
    if (media(it) && t) {
      const c = it.crop;
      if (c) Object.assign(t.style, { position: 'absolute', width: 100 / c[2] + '%', height: 100 / c[3] + '%', left: (-c[0] / c[2]) * 100 + '%', top: (-c[1] / c[3]) * 100 + '%', objectFit: 'fill' });
      else Object.assign(t.style, { position: '', width: '', height: '', left: '', top: '', objectFit: '' });
    }
  }
  function updateLinked(ids) {
    for (const it of items) if (it.type === 'arrow' && it.from && (ids.has(it.from) || ids.has(it.to))) update(it);
  }
  function renderAll() {
    io.disconnect();
    world.textContent = ''; els.clear();
    const frag = document.createDocumentFragment();
    for (const it of items) if (!it.pts) frag.append(build(it));
    world.append(frag);
    for (const it of items) if (it.pts) world.append(build(it));  // arrows after their targets so sizes are known
    for (const it of items) if (!it.pts) world.append(els.get(it.id)); // restore z-order
    for (const it of items) if (it.pts) world.append(els.get(it.id));
    refreshSel();
  }
  function refreshSel() {
    syncVideoBtn();
    for (const id of [...selected]) if (!get(id)) selected.delete(id);
    $$('.handle', world).forEach((h) => h.remove());
    for (const it of items) update(it);
    if (selected.size === 1) {
      const it = get([...selected][0]);
      if (it && !it.pts) els.get(it.id).append(Object.assign(document.createElement('div'), { className: 'handle' }));
    }
    placeBox();
    renderSelbar();
  }
  // ----- several objects (or one free line) share a frame with four corner handles: drag = scale everything together -----
  const loose = (list) => list.filter((i) => !i.from); // arrows bound to items follow them by themselves
  const unionBox = (list) => {
    const bs = list.map(bbox), x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
  };
  let boxEl = null;
  function placeBox() {
    const list = loose(items.filter((i) => selected.has(i.id)));
    if (!(list.length > 1 || (list.length === 1 && list[0].pts))) { if (boxEl) boxEl.remove(); boxEl = null; return; }
    if (!boxEl) { boxEl = document.createElement('div'); boxEl.id = 'sel-box'; boxEl.innerHTML = ['nw', 'ne', 'sw', 'se'].map((h) => `<b class="gh" data-h="${h}"></b>`).join(''); }
    if (boxEl.parentNode !== world || world.lastChild !== boxEl) world.append(boxEl);
    const b = unionBox(list);
    Object.assign(boxEl.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  }
  const freeze = (list) => list.map((i) => ({ it: i, x: i.x, y: i.y, w: i.w, h: i.h, fs: i.fs, sw: i.sw, pts: i.pts && i.pts.map((q) => [...q]) }));
  /** Scales frozen items by s around (ox, oy): positions, sizes, text, and line widths unless they are automatic. */
  function scaleItems(orig, s, ox, oy) {
    const dims = orig.filter((o) => !o.pts).map((o) => Math.min(o.w, o.h || o.w));
    s = clamp(s, dims.length ? Math.min(1, 4 / Math.min(...dims)) : 0.01, 200);
    for (const o of orig) {
      const it = o.it;
      if (o.pts) { if (!it.from) it.pts = o.pts.map((q) => [ox + (q[0] - ox) * s, oy + (q[1] - oy) * s]); }
      else {
        it.x = ox + (o.x - ox) * s; it.y = oy + (o.y - oy) * s; it.w = o.w * s; it.h = o.h * s;
        if (!media(it)) it.fs = clamp((o.fs || baseFs({ type: it.type })) * s, 0.5, 20000);
      }
      if (lined(it)) it.sw = +((o.sw || SW_DEF[it.type]) * s).toPrecision(4); // significant digits: a tiny scale must not round to 0
      update(it);
    }
    return s;
  }
  // ----- align / distribute / stack, like in Figma -----
  function arrange(how) {
    const list = loose(items.filter((i) => selected.has(i.id)));
    if (list.length < 2 || (/^dist/.test(how) && list.length < 3)) return false;
    const B = unionBox(list), rows = list.map((it) => ({ it, b: bbox(it) }));
    const shift = (r, dx, dy) => { if (!dx && !dy) return; if (r.it.pts) r.it.pts = r.it.pts.map((q) => [q[0] + dx, q[1] + dy]); else { r.it.x += dx; r.it.y += dy; } };
    mutate(() => {
      if (how === 'left') rows.forEach((r) => shift(r, B.x - r.b.x, 0));
      else if (how === 'hcenter') rows.forEach((r) => shift(r, B.x + B.w / 2 - r.b.x - r.b.w / 2, 0));
      else if (how === 'right') rows.forEach((r) => shift(r, B.x + B.w - r.b.x - r.b.w, 0));
      else if (how === 'top') rows.forEach((r) => shift(r, 0, B.y - r.b.y));
      else if (how === 'vcenter') rows.forEach((r) => shift(r, 0, B.y + B.h / 2 - r.b.y - r.b.h / 2));
      else if (how === 'bottom') rows.forEach((r) => shift(r, 0, B.y + B.h - r.b.y - r.b.h));
      else {
        const H = how === 'disth' || how === 'row', p = H ? 'x' : 'y', d = H ? 'w' : 'h', q = H ? 'y' : 'x', e = H ? 'h' : 'w';
        rows.sort((a, b) => a.b[p] + a.b[d] / 2 - b.b[p] - b.b[d] / 2);
        const sum = rows.reduce((a, r) => a + r.b[d], 0), stack = how === 'row' || how === 'col';
        const gap = stack ? (sum / rows.length) * 0.08 : (B[d] - sum) / (rows.length - 1); // equal gaps between the outer two
        let at = B[p];
        for (const r of rows) {
          const main = at - r.b[p], cross = stack ? B[q] + B[e] / 2 - r.b[q] - r.b[e] / 2 : 0;
          shift(r, H ? main : cross, H ? cross : main); at += r.b[d] + gap;
        }
      }
    });
    return true;
  }
  const ico = (d) => `<svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor"><path d="${d}"/></svg>`;
  const ARRANGE = [
    ['left', 'M1 1h1.5v14H1zM4 3h10v4H4zM4 9h6v4H4z', 'Выровнять по левому краю (Alt+A)'], ['hcenter', 'M7.25 1h1.5v2H14v4H8.75v2H12v4H8.75v2h-1.5v-2H4V9h3.25V7H2V3h5.25z', 'Выровнять по центру по горизонтали (Alt+H)'],
    ['right', 'M13.5 1H15v14h-1.5zM2 3h10v4H2zM6 9h6v4H6z', 'Выровнять по правому краю (Alt+D)'], ['top', 'M1 1h14v1.5H1zM3 4h4v10H3zM9 4h4v6H9z', 'Выровнять по верхнему краю (Alt+W)'],
    ['vcenter', 'M1 7.25h2V2h4v5.25h2V4h4v3.25h2v1.5h-2V12H9V8.75H7V14H3V8.75H1z', 'Выровнять по центру по вертикали (Alt+V)'], ['bottom', 'M1 13.5h14V15H1zM3 2h4v10H3zM9 6h4v6H9z', 'Выровнять по нижнему краю (Alt+S)'], null,
    ['disth', 'M1 1h1.5v14H1zM13.5 1H15v14h-1.5zM6 4h4v8H6z', 'Равные промежутки по горизонтали (Alt+Shift+H)'], ['distv', 'M1 1h14v1.5H1zM1 13.5h14V15H1zM4 6h8v4H4z', 'Равные промежутки по вертикали (Alt+Shift+V)'], null,
    ['row', 'M1 4h3.5v8H1zM6.25 4h3.5v8h-3.5zM11.5 4H15v8h-3.5z', 'Собрать в ряд'], ['col', 'M4 1h8v3.5H4zM4 6.25h8v3.5H4zM4 11.5h8V15H4z', 'Собрать в столбец']];
  const ARR_KEYS = { KeyA: 'left', KeyH: 'hcenter', KeyD: 'right', KeyW: 'top', KeyV: 'vcenter', KeyS: 'bottom' };
  const weightHtml = (v) => `<button data-a="sw-" title="Тоньше линия">−</button><span class="sw-val" title="Толщина линии"><i style="height:${clamp(v, 1, 10)}px"></i>${v >= 10 ? Math.round(v) : +v.toFixed(1)}</span><button data-a="sw+" title="Толще линия">+</button>`;
  function renderSelbar() {
    const drawing = !selected.size && tool in SW_DEF; // a drawing tool is on: its line weight can be set beforehand
    selbar.hidden = !selected.size && !drawing;
    if (drawing) { selbar.innerHTML = weightHtml(prefs.sw || SW_DEF[tool]); return; }
    if (selected.size) {
      const sel = items.filter((i) => selected.has(i.id));
      const first = sel[0], line = sel.find(lined);
      const texty = sel.some((i) => !i.pts && !media(i));
      const al = first.align || (first.type === 'rect' || first.type === 'ellipse' ? 'center' : 'left');
      const va = first.valign || (first.type === 'rect' || first.type === 'ellipse' ? 'middle' : 'top');
      selbar.innerHTML = '<div class="sb-row">' + COLORS.map((c) => `<button class="sw c-${c}${first.color === c ? ' on' : ''}" data-color="${c}" title="Цвет"></button>`).join('') +
        (texty ? '<i></i>' + [['left', '⫷', 'По левому краю'], ['center', '≡', 'По центру'], ['right', '⫸', 'По правому краю']].map(([v, s, t]) => `<button data-align="${v}" class="${al === v ? 'on' : ''}" title="${t}">${s}</button>`).join('') +
          [['top', '⤒', 'Сверху'], ['middle', '↕', 'По середине'], ['bottom', '⤓', 'Снизу']].map(([v, s, t]) => `<button data-valign="${v}" class="${va === v ? 'on' : ''}" title="${t}">${s}</button>`).join('') +
          '<button data-a="fs-" title="Меньше текст">A−</button><button data-a="fs+" title="Больше текст">A+</button>' : '') +
        (line ? '<i></i>' + weightHtml(swOf(line)) : '') +
        '<i></i><button data-a="front" title="На передний план">↑</button><button data-a="back" title="На задний план">↓</button>' +
        '<button data-a="dup" title="Дублировать (Ctrl+D)">⧉</button><button data-a="del" title="Удалить (Del)">✕</button></div>' +
        (loose(sel).length > 1 ? '<div class="sb-row">' + ARRANGE.map((a) => (a ? `<button data-arr="${a[0]}" title="${a[2]}"${/^dist/.test(a[0]) && loose(sel).length < 3 ? ' disabled' : ''}>${ico(a[1])}</button>` : '<i></i>')).join('') + '</div>' : '');
    }
  }
  const baseFs = (it) => it.fs || (it.type === 'text' ? 18 : 15);
  selbar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const sel = () => items.filter((i) => selected.has(i.id));
    if (b.dataset.color) mutate(() => sel().forEach((i) => { i.color = b.dataset.color; }));
    else if (b.dataset.align) mutate(() => sel().forEach((i) => { if (!i.pts) i.align = b.dataset.align; }));
    else if (b.dataset.valign) mutate(() => sel().forEach((i) => { if (!i.pts) i.valign = b.dataset.valign; }));
    else if (b.dataset.arr) arrange(b.dataset.arr);
    else if (b.dataset.a === 'sw+' || b.dataset.a === 'sw-') stepWeight(b.dataset.a === 'sw+');
    else if (b.dataset.a === 'fs+' || b.dataset.a === 'fs-') mutate(() => sel().forEach((i) => { if (!i.pts && !media(i)) i.fs = clamp(Math.round(baseFs(i) * (b.dataset.a === 'fs+' ? 1.2 : 1 / 1.2)), 8, 4000); }));
    else if (b.dataset.a === 'del') removeSel();
    else if (b.dataset.a === 'dup') duplicate();
    else mutate(() => {
      const s = sel(), o = items.filter((i) => !selected.has(i.id));
      items = b.dataset.a === 'front' ? [...o, ...s] : [...s, ...o];
    }, true);
  });

  // ----- state changes -----
  const snap = () => JSON.stringify(items);
  const pushUndo = (s) => { undo.push(s); if (undo.length > 80) undo.shift(); redo = []; };
  const commit = (rerender) => { if (rerender) renderAll(); else refreshSel(); onChange(false); };
  const mutate = (fn, rerender) => { pushUndo(snap()); fn(); commit(rerender); };
  const restore = (from, to) => { if (!from.length) return; stopEdit(); to.push(snap()); items = JSON.parse(from.pop()); commit(true); }; // the selection stays on what still exists
  const removeSel = () => {
    if (!selected.size) return;
    mutate(() => { items = items.filter((i) => !selected.has(i.id) && !(i.type === 'arrow' && (selected.has(i.from) || selected.has(i.to)))); selected.clear(); }, true);
  };
  function duplicate() {
    if (!selected.size) return;
    mutate(() => {
      const map = new Map();
      const src = items.filter((i) => selected.has(i.id));
      const copies = src.map((i) => {
        const c = JSON.parse(JSON.stringify(i)); c.id = uid(); map.set(i.id, c.id);
        if (c.pts) c.pts = c.pts.map((p) => [p[0] + 24, p[1] + 24]); else { c.x += 24; c.y += 24; }
        return c;
      });
      for (const c of copies) if (c.from) { if (map.has(c.from) && map.has(c.to)) { c.from = map.get(c.from); c.to = map.get(c.to); } else { delete c.from; delete c.to; } }
      items.push(...copies); selected = new Set(copies.map((c) => c.id));
    }, true);
  }
  function add(it, edit) {
    pushUndo(snap());
    items.push(it); world.append(build(it));
    els.get(it.id).classList.add('pop');
    selected = new Set([it.id]); commit();
    if (edit) startEdit(it.id);
  }

  // ----- text editing -----
  function startEdit(id) {
    const it = get(id); const el = els.get(id);
    if (!it || it.pts || media(it)) return;
    stopEdit();
    const t = $('.bi-text', el);
    editing = { id, before: snap() };
    el.classList.add('editing');
    t.contentEditable = 'plaintext-only';
    t.focus();
    const r = document.createRange(); r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function stopEdit() {
    if (!editing) return;
    const { id, before } = editing; editing = null;
    const it = get(id), el = els.get(id); if (!it || !el) return;
    const t = $('.bi-text', el);
    t.contentEditable = 'false'; el.classList.remove('editing');
    const text = t.innerText.replace(/\n$/, '');
    getSelection().removeAllRanges();
    if (it.type === 'text' && !text.trim()) { pushUndo(before); items = items.filter((i) => i.id !== id && !(i.from === id || i.to === id)); selected.delete(id); commit(true); return; }
    if (text !== (it.text || '')) { pushUndo(before); it.text = text; commit(); updateLinked(new Set([id])); }
  }
  world.addEventListener('focusout', (e) => { if (editing && e.target.classList && e.target.classList.contains('bi-text')) setTimeout(stopEdit); });

  // ----- hold / press modal actions: pan, resize, move, zoom -----
  const MODAL = { pan: 'ПАНОРАМА', resize: 'РАЗМЕР', move: 'ПЕРЕМЕЩЕНИЕ', zoom: 'МАСШТАБ' };
  function startModal(kind, key, how) {
    if (hold) endModal(true);
    if ((kind === 'resize' || kind === 'move') && !selected.size) return;
    const sel = items.filter((i) => selected.has(i.id));
    const bs = sel.map(bbox);
    const box = bs.length ? { x: Math.min(...bs.map((b) => b.x)), y: Math.min(...bs.map((b) => b.y)), x2: Math.max(...bs.map((b) => b.x + b.w)), y2: Math.max(...bs.map((b) => b.y + b.h)) } : null;
    hold = { kind, key, how, sx: mouse.x, sy: mouse.y, vx: view.x, vy: view.y, z: view.z, before: snap(), box,
      orig: freeze(sel), changed: false };
    root.classList.add('modal-' + kind);
    modeTag.textContent = `${MODAL[kind]} · ${how === 'hold' ? 'ОТПУСТИТЕ КЛАВИШУ' : 'КЛИК — ГОТОВО, ESC — ОТМЕНА'}`;
    modeTag.hidden = false;
  }
  function modalMove(e) {
    if (!hold) return;
    const dx = e.clientX - hold.sx, dy = e.clientY - hold.sy;
    if (hold.kind === 'pan') { view.x = hold.vx + dx; view.y = hold.vy + dy; applyView(); return; }
    if (hold.kind === 'zoom') {
      const r = root.getBoundingClientRect();
      const f = Math.exp((dx - dy) * 0.006);
      const z = clamp(hold.z * f, 0.005, 6), cx = hold.sx - r.left, cy = hold.sy - r.top;
      view.x = cx - (cx - hold.vx) * (z / hold.z); view.y = cy - (cy - hold.vy) * (z / hold.z); view.z = z; applyView();
      return;
    }
    hold.changed = true;
    const ids = new Set(hold.orig.map((o) => o.it.id));
    if (hold.kind === 'move') {
      const wx = dx / view.z, wy = dy / view.z;
      for (const o of hold.orig) { if (o.pts) { if (!o.it.from) o.it.pts = o.pts.map((q) => [q[0] + wx, q[1] + wy]); } else { o.it.x = o.x + wx; o.it.y = o.y + wy; } update(o.it); }
    } else if (hold.kind === 'resize' && hold.box) {
      const s = clamp(Math.exp((dx + dy * 0.0) * 0.005), 0.05, 40);
      const cx = (hold.box.x + hold.box.x2) / 2, cy = (hold.box.y + hold.box.y2) / 2;
      scaleItems(hold.orig, s, cx, cy);
    }
    updateLinked(ids); placeBox();
  }
  function endModal(apply) {
    if (!hold) return;
    const h = hold; hold = null;
    root.classList.remove('modal-' + h.kind); modeTag.hidden = true;
    if (h.kind === 'pan' || h.kind === 'zoom') { onChange(true); return; }
    if (!apply) { items = JSON.parse(h.before); renderAll(); return; }
    if (h.changed) { pushUndo(h.before); commit(); }
  }

  // ----- pointer -----
  root.addEventListener('pointermove', (e) => {
    mouse = { x: e.clientX, y: e.clientY, in: true };
    if (hold) { modalMove(e); return; }
    if (!drag) return;
    const p = toWorld(e);
    const dx = p.x - (drag.start ? drag.start.x : 0), dy = p.y - (drag.start ? drag.start.y : 0);
    if (drag.type === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; applyView(); }
    else if (drag.type === 'move') {
      if (!drag.moved && Math.hypot(dx, dy) * view.z < 3) return;
      drag.moved = true;
      for (const o of drag.orig) { if (o.pts) { if (!o.it.from) o.it.pts = o.pts.map((q) => [q[0] + dx, q[1] + dy]); } else { o.it.x = o.x + dx; o.it.y = o.y + dy; } update(o.it); }
      updateLinked(drag.ids); placeBox();
    }
    else if (drag.type === 'scale') { // corner of the shared frame: the opposite corner stays, Alt = around the centre
      const o = e.altKey ? drag.mid : drag.far, vx = drag.corner.x - o.x, vy = drag.corner.y - o.y, len = vx * vx + vy * vy;
      if (len < 1e-9) return;
      scaleItems(drag.orig, ((drag.corner.x + dx - o.x) * vx + (drag.corner.y + dy - o.y) * vy) / len, o.x, o.y);
      drag.moved = true;
      updateLinked(drag.ids); placeBox();
    }
    else if (drag.type === 'resize') {
      const it = drag.it;
      it.w = Math.max(30, drag.w + dx);
      it.h = media(it) || e.shiftKey ? it.w * (drag.h / drag.w) : Math.max(24, drag.h + dy);
      update(it); updateLinked(new Set([it.id]));
    }
    else if (drag.type === 'draw') {
      const it = drag.it, s = drag.start;
      if (it.type === 'pen') { const l = it.pts[it.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) * view.z > 2) it.pts.push([p.x, p.y]); }
      else if (it.type === 'arrow') {
        let q = [p.x, p.y];
        if (e.shiftKey) { // Shift: snap the angle to 15° steps
          const a0 = it.pts[0], L = Math.hypot(p.x - a0[0], p.y - a0[1]), st = Math.PI / 12;
          const ang = Math.round(Math.atan2(p.y - a0[1], p.x - a0[0]) / st) * st;
          q = [a0[0] + L * Math.cos(ang), a0[1] + L * Math.sin(ang)];
        }
        it.pts[1] = q;
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        const tgt = hit && hit.closest && hit.closest('.bi');
        $$('.bi.target', world).forEach((x) => x.classList.remove('target'));
        drag.target = tgt && tgt.dataset.id !== drag.from ? tgt.dataset.id : null;
        if (tgt && drag.target) tgt.classList.add('target');
      }
      else { // Shift: perfect square / circle, like in any graphics editor
        let w = Math.abs(dx), h = Math.abs(dy);
        if (e.shiftKey) w = h = Math.max(w, h);
        it.x = dx < 0 ? s.x - w : s.x; it.y = dy < 0 ? s.y - h : s.y; it.w = w; it.h = h;
      }
      update(it);
    }
    else if (drag.type === 'marquee') {
      const x = Math.min(drag.start.x, p.x), y = Math.min(drag.start.y, p.y), w = Math.abs(dx), h = Math.abs(dy);
      marquee.hidden = false;
      Object.assign(marquee.style, { left: x * view.z + view.x + 'px', top: y * view.z + view.y + 'px', width: w * view.z + 'px', height: h * view.z + 'px' });
      selected = new Set(drag.base);
      for (const it of items) { const b = bbox(it); if (b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y) selected.add(it.id); }
      for (const it of items) update(it);
    }
  });
  root.addEventListener('pointerleave', () => { mouse.in = false; });

  // sound toggle on a video: only one video speaks at a time
  world.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.bi-snd'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const el = b.parentElement, v = el.querySelector('video'), on = v.muted;
    for (const x of world.querySelectorAll('.bi-video')) { x.querySelector('video').muted = true; x.classList.remove('sound'); }
    if (on) { v.muted = false; el.classList.add('sound'); v.play().catch(() => {}); }
  });
  let mouseCfg = { middle: 'pan', x1: 'undo', x2: 'redo', wheelX: 'pan' };
  const MOUSE_ACT = {
    undo: () => restore(undo, redo), redo: () => restore(redo, undo), fit: () => focusAll(),
    zoomIn: () => zoomAt(root.clientWidth / 2, root.clientHeight / 2, 1.25), zoomOut: () => zoomAt(root.clientWidth / 2, root.clientHeight / 2, 0.8),
    hand: () => setTool(tool === 'hand' ? 'select' : 'hand'), videos: () => toggleVideos(), none: () => {},
  };
  // the middle button must not start Windows autoscroll; side buttons must not navigate
  root.addEventListener('mousedown', (e) => { if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault(); });
  root.addEventListener('mouseup', (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); });
  root.addEventListener('auxclick', (e) => e.preventDefault());
  root.addEventListener('pointerdown', (e) => {
    if (hold) { e.preventDefault(); endModal(e.button !== 2); return; }
    if (e.button === 3 || e.button === 4) { e.preventDefault(); if (!editing) (MOUSE_ACT[mouseCfg[e.button === 3 ? 'x1' : 'x2']] || MOUSE_ACT.none)(); return; }
    if (e.button === 1 && mouseCfg.middle !== 'pan') { e.preventDefault(); if (!editing) (MOUSE_ACT[mouseCfg.middle] || MOUSE_ACT.none)(); return; }
    if (editing) { if (e.target.closest('.bi-text') === $('.bi-text', els.get(editing.id))) return; stopEdit(); }
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const p = toWorld(e);
    const hit = e.target.closest('[data-id]');
    const id = hit && hit.dataset.id;
    if (e.button === 1 || e.button === 2 || tool === 'hand') drag = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    else if (e.button !== 0) return;
    else if (e.target.classList.contains('gh')) {
      const list = loose(items.filter((i) => selected.has(i.id))), b = unionBox(list), h = e.target.dataset.h;
      const L = h[1] === 'w', T = h[0] === 'n';
      drag = { type: 'scale', start: p, before: snap(), orig: freeze(list), ids: new Set(list.map((i) => i.id)), moved: false,
        corner: { x: L ? b.x : b.x + b.w, y: T ? b.y : b.y + b.h }, far: { x: L ? b.x + b.w : b.x, y: T ? b.y + b.h : b.y }, mid: { x: b.x + b.w / 2, y: b.y + b.h / 2 } };
    }
    else if (e.target.classList.contains('handle')) { const it = get([...selected][0]); drag = { type: 'resize', it, start: p, w: it.w, h: it.h, before: snap() }; }
    else if (tool === 'select') {
      if (id) {
        const now = Date.now();
        if (lastDown.id === id && now - lastDown.t < 380) { lastDown = { id: null, t: 0 }; selected = new Set([id]); refreshSel(); startEdit(id); e.preventDefault(); return; }
        lastDown = { id, t: now };
        if (e.shiftKey) { if (selected.has(id)) selected.delete(id); else selected.add(id); }
        else if (!selected.has(id)) selected = new Set([id]);
        refreshSel();
        const orig = items.filter((i) => selected.has(i.id)).map((i) => ({ it: i, x: i.x, y: i.y, pts: i.pts && i.pts.map((q) => [...q]) }));
        drag = { type: 'move', start: p, before: snap(), orig, ids: new Set(orig.map((o) => o.it.id)), moved: false };
      } else {
        if (!e.shiftKey) { selected.clear(); refreshSel(); }
        drag = { type: 'marquee', start: p, base: new Set(selected) };
      }
    }
    else if (tool === 'sticky') { add({ id: uid(), type: 'sticky', x: p.x - 90, y: p.y - 90, w: 180, h: 180, text: '', color: 'yellow' }, true); setTool('select'); e.preventDefault(); return; }
    else if (tool === 'text') { add({ id: uid(), type: 'text', x: p.x, y: p.y - 14, w: 240, h: 30, text: '', color: 'ink' }, true); setTool('select'); e.preventDefault(); return; }
    else {
      const before = snap();
      const from = tool === 'arrow' && hit && hit.classList.contains('bi') ? id : null;
      const it = tool === 'pen' || tool === 'arrow'
        ? { id: uid(), type: tool, pts: [[p.x, p.y], [p.x, p.y]], color: 'ink', ...newSw(tool) }
        : { id: uid(), type: tool, x: p.x, y: p.y, w: 1, h: 1, text: '', color: 'paper', align: 'center', valign: 'middle', ...newSw(tool) };
      items.push(it); world.append(build(it));
      drag = { type: 'draw', it, start: p, before, from };
    }
    if (drag) { root.setPointerCapture(e.pointerId); root.classList.toggle('panning', drag.type === 'pan'); e.preventDefault(); }
  });

  const endDrag = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    root.classList.remove('panning');
    try { root.releasePointerCapture(e.pointerId); } catch {}
    if (d.type === 'pan') onChange(true);
    else if (d.type === 'move') { if (d.moved) { pushUndo(d.before); commit(); } }
    else if (d.type === 'resize') { pushUndo(d.before); commit(); }
    else if (d.type === 'scale') { if (d.moved) { pushUndo(d.before); commit(); } }
    else if (d.type === 'marquee') { marquee.hidden = true; refreshSel(); }
    else if (d.type === 'draw') {
      const it = d.it;
      $$('.bi.target', world).forEach((x) => x.classList.remove('target'));
      let ok = true;
      if (it.type === 'pen') ok = it.pts.length > 2;
      else if (it.type === 'arrow') {
        if (d.from && d.target) { it.from = d.from; it.to = d.target; }
        else ok = Math.hypot(it.pts[1][0] - it.pts[0][0], it.pts[1][1] - it.pts[0][1]) > 8;
      }
      else if (it.w < 8 || it.h < 8) { it.x = d.start.x - 80; it.y = d.start.y - 50; it.w = 160; it.h = 100; }
      if (!ok) { items = items.filter((i) => i !== it); els.get(it.id).remove(); els.delete(it.id); }
      else { pushUndo(d.before); selected = it.type === 'pen' ? new Set() : new Set([it.id]); commit(); }
      if (it.type !== 'pen') setTool('select');
    }
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  let rightAt = null, onMediaMenu = () => {}, onShot = () => {};
  root.addEventListener('pointerdown', (e) => { if (e.button === 2) rightAt = { x: e.clientX, y: e.clientY }; }, true);
  root.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const moved = rightAt ? Math.hypot(e.clientX - rightAt.x, e.clientY - rightAt.y) : 0; rightAt = null;
    const el = e.target.closest && e.target.closest('.bi-image, .bi-video');
    if (el && moved < 5) { const it = get(el.dataset.id); if (it) onMediaMenu(it, e.clientX, e.clientY); }
  });
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (editing) return;
    const r = root.getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? root.clientHeight : 1;
    let dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (e.shiftKey && !dx) { dx = dy; dy = 0; }
    if (Math.abs(dx) > Math.abs(dy)) {
      const act = mouseCfg.wheelX;
      if (act === 'pan') { view.x -= dx; applyView(); }
      else if (act === 'zoom') zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(dx * 0.0015));
      return;
    }
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
  }, { passive: false });

  // ----- keyboard -----
  let overBoard = false; // is the pointer over the board right now (tracked, so it also works for synthetic test events)
  for (const ev of ['pointermove', 'pointerdown']) document.addEventListener(ev, (e) => { overBoard = !!(e.target.closest && e.target.closest('#board-view')); }, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => {
    if (!active()) return;
    if (editing) { if (e.key === 'Escape') { e.preventDefault(); stopEdit(); } return; }
    if (typing() || !$('#modal').hidden || !$('#hk-capture').hidden) return;
    // board shortcuts work only while the pointer is over the board (any mode), so Delete never reaches the note list
    if (!hold && !overBoard && !e.ctrlKey && !e.metaKey) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (hold) {
      if (e.key === 'Escape') { e.preventDefault(); endModal(false); return; }
      if (e.repeat || (hold.how === 'press' && match(keys['board.' + hold.kind], e))) { e.preventDefault(); if (!e.repeat) endModal(true); return; }
      e.preventDefault(); return;
    }
    for (const kind of Object.keys(MODAL)) {
      const b = keys['board.' + kind];
      if (match(b, e)) { e.preventDefault(); if (!e.repeat) startModal(kind, e.code, b.mode === 'press' ? 'press' : 'hold'); return; }
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') { selected.clear(); refreshSel(); setTool('select'); }
    else if (e.key === 'Enter' && selected.size === 1) { e.preventDefault(); startEdit([...selected][0]); }
    else if (ctrl && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) restore(redo, undo); else restore(undo, redo); }
    else if (ctrl && e.code === 'KeyY') { e.preventDefault(); restore(redo, undo); }
    else if (ctrl && e.code === 'KeyD') { e.preventDefault(); duplicate(); }
    else if (ctrl && e.code === 'KeyC' && selected.size === 1 && get([...selected][0]).type === 'image') { e.preventDefault(); onMediaMenu(get([...selected][0]), 0, 0, 'copy'); }
    else if (ctrl && e.code === 'KeyA') { e.preventDefault(); selected = new Set(items.map((i) => i.id)); refreshSel(); }
    else if (e.altKey && !ctrl && selected.size > 1 && ARR_KEYS[e.code] && (!e.shiftKey || e.code === 'KeyH' || e.code === 'KeyV')) { e.preventDefault(); arrange(e.shiftKey ? (e.code === 'KeyH' ? 'disth' : 'distv') : ARR_KEYS[e.code]); }
    else if (match(keys['board.fit'], e)) { e.preventDefault(); focusAll(); }
    else if (match(keys['board.shot'], e)) { e.preventDefault(); onShot(); }
    else if (!ctrl && !e.altKey) {
      const t = TOOL_LIST.find((x) => x && match(keys['tool.' + x[0]], e));
      if (t) { e.preventDefault(); setTool(t[0]); }
      else if (e.key.startsWith('Arrow') && selected.size) {
        e.preventDefault();
        const s = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
        mutate(() => selected.forEach((id) => { const it = get(id); if (it.pts) { if (!it.from) it.pts = it.pts.map((q) => [q[0] + dx, q[1] + dy]); } else { it.x += dx; it.y += dy; } }));
      }
    }
  });
  document.addEventListener('keyup', (e) => { if (hold && hold.how === 'hold' && e.code === hold.key) endModal(true); });
  window.addEventListener('blur', () => { if (hold) endModal(hold.how === 'hold'); });

  // ----- images -----
  const videoSize = (url) => new Promise((res) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true;
    const t = setTimeout(() => res({ w: 640, h: 360 }), 4000);
    v.onloadedmetadata = () => { clearTimeout(t); res({ w: v.videoWidth || 640, h: v.videoHeight || 360 }); v.removeAttribute('src'); v.load(); };
    v.onerror = () => { clearTimeout(t); res({ w: 640, h: 360 }); };
    v.src = url;
  });
  const isVideo = (f) => (typeof f === 'string' ? /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(f) : /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name || ''));
  /** Adds images and videos (File objects or vault urls) at a point or in the middle of the view. */
  async function addImages(files, at) {
    let k = 0;
    for (const f of files) {
      const vid = isVideo(f);
      const url = typeof f === 'string' ? f : await (vid ? onVideo(f) : onImage(f));
      if (!url) continue;
      const { w, h } = await (vid ? videoSize(url) : imageSize(url));
      const s = Math.min(1, (vid ? 480 : 420) / w) / view.z;
      const c = at || { x: (root.clientWidth / 2 - view.x) / view.z, y: (root.clientHeight / 2 - view.y) / view.z };
      add({ id: uid(), type: vid ? 'video' : 'image', src: url, x: c.x - (w * s) / 2 + k * 28 / view.z, y: c.y - (h * s) / 2 + k * 28 / view.z, w: w * s, h: h * s });
      k++;
    }
  }
  // F / the crosshair button: frame everything, for when you got lost on the canvas
  function focusAll() {
    root.classList.remove('refocus'); void root.offsetWidth; root.classList.add('moving', 'refocus');
    fit(); clearTimeout(settleT); settleT = setTimeout(() => { root.classList.remove('refocus'); settle(); }, 480);
  }
  // pause / resume every video on this board
  let videosPaused = false;
  function toggleVideos(force) {
    videosPaused = typeof force === 'boolean' ? force : !videosPaused;
    for (const v of world.querySelectorAll('video')) { if (videosPaused) v.pause(); else { const r = v.getBoundingClientRect(), b = root.getBoundingClientRect(); if (r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) v.play().catch(() => {}); } }
    syncVideoBtn();
    return videosPaused;
  }
  function syncVideoBtn() {
    const b = $('#vid-toggle'); if (!b) return;
    b.hidden = !items.some((i) => i.type === 'video');
    b.classList.toggle('on', videosPaused);
    b.innerHTML = videosPaused ? '▶' : '❚❚';
    b.title = videosPaused ? 'Запустить все видео' : 'Остановить все видео';
  }
  /** Selects an item and frames it (used by search). */
  function reveal(id) {
    const it = get(id); if (!it) return false;
    selected = new Set([id]); refreshSel();
    const b = bbox(it), W = root.clientWidth || 800, H = root.clientHeight || 600;
    const z = clamp(Math.min(W * 0.6 / Math.max(b.w, 1), H * 0.6 / Math.max(b.h, 1)), 0.05, 1.2);
    view = { z, x: W / 2 - (b.x + b.w / 2) * z, y: H / 2 - (b.y + b.h / 2) * z };
    applyView();
    const el = els.get(id); if (el) { el.classList.remove('found'); void el.offsetWidth; el.classList.add('found'); }
    return true;
  }
  document.addEventListener('nb:board-images', (e) => { if (active()) addImages(e.detail); });

  /** Appends generated items (e.g. text -> board) to the right of existing content and frames them. */
  function addItems(newItems) {
    if (!newItems.length) return;
    pushUndo(snap());
    if (items.length) {
      const bs = items.map(bbox), nb = newItems.filter((i) => !i.pts).map(bbox);
      const right = Math.max(...bs.map((b) => b.x + b.w)) + 200, top = Math.min(...bs.map((b) => b.y));
      const nx = Math.min(...nb.map((b) => b.x)), ny = Math.min(...nb.map((b) => b.y));
      for (const it of newItems) { if (it.pts) it.pts = it.pts.map((p) => [p[0] - nx + right, p[1] - ny + top]); else { it.x += right - nx; it.y += top - ny; } }
    }
    items.push(...newItems);
    selected = new Set(newItems.filter((i) => !i.pts).map((i) => i.id));
    commit(true);
    requestAnimationFrame(() => fit(newItems));
  }

  return {
    load(board) {
      stopEdit(); if (hold) endModal(false);
      board = NBShared.healBoard(JSON.parse(JSON.stringify(board || {})));
      items = board.items;
      undo = []; redo = []; selected.clear(); drag = null;
      renderAll();
      if (board && board.view && isFinite(board.view.z)) { view = { ...board.view }; applyView(true); }
      else requestAnimationFrame(() => { fit(); });
    },
    data: () => ({ items: JSON.parse(JSON.stringify(items)), view: { ...view } }),
    flush: () => { stopEdit(); if (hold) endModal(true); },
    setKeys(k) { keys = k || {}; renderTools(); setTool(tool); },
    setMouse(m) { mouseCfg = { ...mouseCfg, ...(m || {}) }; },
    MOUSE_ACTIONS: Object.keys(MOUSE_ACT),
    addImages, addItems, fit, toWorld, reveal, isVideo, focusAll, toggleVideos,
    get videosPaused() { return videosPaused; },
    get editing() { return !!editing; },
    set onChange(f) { onChange = f; }, set onImage(f) { onImage = f; }, set onVideo(f) { onVideo = f; }, set onMediaMenu(f) { onMediaMenu = f; }, set onShot(f) { onShot = f; },
    /** For the screenshot tool: the view, a way to set it at once, and the bounds of everything in world units. */
    getView: () => ({ ...view }),
    setView(v) { view = { ...v }; applyView(true); },
    bounds() {
      if (!items.length) return null;
      const bs = items.map(bbox);
      const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
      return { x: x0, y: y0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0, h: Math.max(...bs.map((b) => b.y + b.h)) - y0 };
    },
    clearSelection() { selected.clear(); refreshSel(); },
    arrange,
    setPrefs(p) { prefs = { sw: (p && p.sw) || 0 }; },
    set onPrefs(f) { onPrefs = f; },
    select(ids) { selected = new Set(ids); refreshSel(); },
    get selection() { return [...selected]; },
  };
})();
