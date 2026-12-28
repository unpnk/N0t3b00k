// Quick note window: global hotkey -> write -> save -> pick a folder. Lives without opening the main app.
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const text = $('#q-text'), spin = $('#q-spin');
  const GL = '░▒▓█▚▞/\\|-_=+*#<>';
  let folders = [], step = 'write', spinT = null;

  // tiny ASCII helpers (same spirit as the main window, kept local: this page loads alone)
  const scramble = (el, to, ms = 260) => {
    to = typeof I18N !== 'undefined' ? I18N.t(to) : to;
    const t0 = performance.now();
    const f = (now) => {
      const k = Math.min(1, (now - t0) / ms), n = Math.floor(to.length * k);
      el.textContent = to.slice(0, n) + [...to.slice(n)].map((c) => (c === ' ' ? ' ' : GL[(Math.random() * GL.length) | 0])).join('');
      if (k < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  };
  const spinner = (on) => {
    clearInterval(spinT);
    if (!on) { spin.textContent = '▮▮▮ ▮ ▮▮'; return; }
    let i = 0;
    spinT = setInterval(() => { i++; spin.textContent = Array.from({ length: 8 }, (_, k) => ((k + i) % 8 < 3 ? '█' : '░')).join(''); }, 60);
  };

  async function boot() {
    const info = await nb.quickInfo().catch(() => ({ theme: 'paper', folders: [] }));
    document.body.dataset.theme = info.theme || 'paper';
    if (typeof I18N !== 'undefined') I18N.set(info.lang || 'ru');
    folders = info.folders || [];
    show('write');
  }
  function show(s) {
    step = s;
    $('#q-write').hidden = s !== 'write'; $('#q-pick').hidden = s !== 'pick'; $('#q-done').hidden = s !== 'done';
    scramble($('#q-state'), s === 'write' ? 'БЫСТРАЯ ЗАМЕТКА' : s === 'pick' ? 'ВЫБОР ПАПКИ' : 'СОХРАНЕНО');
    if (s === 'write') { spinner(false); setTimeout(() => text.focus(), 30); }
    if (s === 'pick') renderFolders();
  }
  function renderFolders() {
    const box = $('#q-folders');
    box.innerHTML = '';
    const add = (label, value, n) => {
      const b = document.createElement('button');
      b.className = 'q-folder'; b.dataset.f = value;
      b.innerHTML = `<i>${n}</i><span></span>`; b.querySelector('span').textContent = label;
      box.append(b);
    };
    add('БЕЗ ПАПКИ', '', '↵');
    folders.slice(0, 9).forEach((f, i) => add(f.toUpperCase(), f, i + 1));
    const nb2 = document.createElement('button'); nb2.className = 'q-folder ghost'; nb2.id = 'q-add'; nb2.innerHTML = '<i>+</i><span>НОВАЯ ПАПКА</span>'; box.append(nb2);
    $('#q-new').hidden = true;
    [...box.children].forEach((b, i) => { b.style.setProperty('--i', i); });
    box.firstChild.focus();
  }
  async function save(folder) {
    show('done');
    spinner(true);
    $('#q-done-art').textContent = '';
    const art = $('#q-done-art');
    let k = 0;
    const bar = setInterval(() => { k++; art.textContent = '[' + '█'.repeat(Math.min(k, 16)) + '░'.repeat(Math.max(0, 16 - k)) + ']'; if (k >= 16) clearInterval(bar); }, 14);
    const r = await nb.quickSave({ text: text.value, folder }).catch(() => null);
    setTimeout(() => {
      clearInterval(bar); spinner(false);
      art.textContent = r ? '[████████████████]' : '[ ОШИБКА ]';
      scramble($('#q-done-text'), r ? `→ ${(r.folder || 'БЕЗ ПАПКИ').toUpperCase()}` : 'НЕ УДАЛОСЬ СОХРАНИТЬ');
      if (r) { text.value = ''; setTimeout(() => { nb.quickClose(); }, 900); }
      else setTimeout(() => show('write'), 1200);
    }, 260);
  }

  $('#q-save').onclick = () => { if (text.value.trim()) show('pick'); else { text.focus(); scramble($('#q-state'), 'ПУСТО — НАПИШИТЕ ЧТО-НИБУДЬ'); } };
  $('#q-del').onclick = () => { text.value = ''; nb.quickClose(); };
  $('#q-folders').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'q-add') { $('#q-new').hidden = false; $('#q-new-name').value = ''; $('#q-new-name').focus(); return; }
    save(b.dataset.f);
  });
  const newFolder = () => { const v = $('#q-new-name').value.trim().slice(0, 40); if (v) save(v); };
  $('#q-new-ok').onclick = newFolder;
  $('#q-new-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); newFolder(); } });

  document.addEventListener('keydown', (e) => {
    if (step === 'write') {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#q-save').click(); }
      else if (e.key === 'Escape') { e.preventDefault(); nb.quickClose(); }
    } else if (step === 'pick') {
      if (e.target.id === 'q-new-name') { if (e.key === 'Escape') { e.preventDefault(); $('#q-new').hidden = true; } return; }
      if (e.key === 'Escape') { e.preventDefault(); show('write'); }
      else if (e.key === 'Enter' && !e.target.closest('.q-folder')) { e.preventDefault(); save(''); }
      else if (/^Digit[1-9]$/.test(e.code)) { const f = folders[+e.code.slice(5) - 1]; if (f !== undefined) { e.preventDefault(); save(f); } }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        const list = [...document.querySelectorAll('.q-folder')]; const i = list.indexOf(document.activeElement);
        const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
        e.preventDefault(); list[(i + d + list.length) % list.length].focus();
      }
    }
  });
  nb.on('quick:reset', () => { boot(); });
  window.__quick = { save, show, get step() { return step; } }; // self-test hook
  boot();
})();
