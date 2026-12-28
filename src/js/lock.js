// Password screen for private notes, styled as a (fake) intrusion terminal. The crypto itself lives in main.js.
// Flows: setup (password + code phrase), unlock (password; old vaults then add a phrase), reset (phrase -> new password).
'use strict';
const LockUI = (() => {
  const HEX = '0123456789ABCDEF';
  const hx = (n) => Array.from({ length: n }, () => HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0]).join(' ');
  const addr = () => '0x' + Array.from({ length: 6 }, () => HEX[(Math.random() * 16) | 0]).join('');
  const bar = (k, n = 12) => '▓'.repeat(Math.round(k * n)) + '░'.repeat(n - Math.round(k * n));
  const LINES = [
    () => `[${addr()}] handshake ${'.'.repeat(10)} OK`,
    () => `scan sector ${String((Math.random() * 16) | 0).padStart(2, '0')}/16 ${bar(Math.random())} ${(Math.random() * 99) | 0}%`,
    () => `inject :: ${hx(8)}`,
    () => `bypass ice layer ${1 + ((Math.random() * 4) | 0)} ${'.'.repeat(8)} [ OK ]`,
    () => `trace 10.0.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0} → vault ${(Math.random() * 40 + 2).toFixed(1)}ms`,
    () => `key-space 2^256 ${'.'.repeat(6)} probing ${addr()}`,
    () => `mem ${addr()}  ${hx(6)}  ${Array.from({ length: 6 }, () => ASCII.pick('.:#%@&$')).join('')}`,
    () => `daemon/n0t3 :: spawn pid ${1000 + ((Math.random() * 8999) | 0)}`,
    () => `checksum ${hx(4).replace(/ /g, '')} ${Math.random() < 0.85 ? 'match' : 'retry'}`,
  ];
  const MARQUEE = '*** N0T3B00K SECURE SHELL v1.2 *** AES-256-GCM *** SCRYPT N=32768 *** ЛИЧНЫЕ ЗАМЕТКИ ЗАШИФРОВАНЫ НА ДИСКЕ *** КЛЮЧ ЖИВЁТ ТОЛЬКО В ПАМЯТИ *** КОДОВАЯ ФРАЗА СБРАСЫВАЕТ ПАРОЛЬ *** UNPNK × CLAUDE CODE ';
  const MARQUEE_EN = '*** N0T3B00K SECURE SHELL v1.2 *** AES-256-GCM *** SCRYPT N=32768 *** PRIVATE NOTES ARE ENCRYPTED ON DISK *** THE KEY LIVES ONLY IN MEMORY *** RECOVERY RESETS A FORGOTTEN PASSWORD *** UNPNK × CLAUDE CODE ';
  // the key that gets "forged" while the code phrase is typed
  const KEY_ART = [
    '   ▄▄▄▄▄▄                                    ',
    ' ▄█▀    ▀█▄                                  ',
    '██   ◉◉   ██▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄ ',
    '██   ◉◉   ██▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀██▀▀██▀█▀▀█ ',
    ' ▀█▄    ▄█▀                     ██  ██ █  █ ',
    '   ▀▀▀▀▀▀                       ▀▀  ▀▀    ▀ ',
  ];
  const KEY_CELLS = KEY_ART.join('\n').split('').map((c, i) => [c, i]).filter(([c]) => c !== ' ' && c !== '\n');
  const WORDS = ('марс эхо кварц ворон пиксель туман лава шифр комета орбита вирус неон кобальт сигнал призрак гравий ' +
    'атлас дельта кедр маяк сапфир графит пульсар фрегат лис омега гранит ветер прилив зенит бархат титан коралл ' +
    'бетон радар астра дюна полюс тайга янтарь хром лотос мираж фокус пароль вектор архив модуль ').trim().split(/\s+/);
  // recovery can be a code phrase or the answer to a security question
  const QUESTIONS = [
    ['Как звали вашего первого питомца?', 'What was the name of your first pet?'],
    ['В каком городе вы родились?', 'In what city were you born?'],
    ['Как звали вашего лучшего друга детства?', 'What was the name of your childhood best friend?'],
    ['Ваш самый первый ник в интернете?', 'What was your very first internet nickname?'],
    ['Модель вашего первого телефона или компьютера?', 'What was the model of your first phone or computer?'],
    ['На какой улице вы выросли?', 'What street did you grow up on?'],
    ['Первая видеоигра, в которую вы играли?', 'What was the first video game you played?'],
    ['Любимый фильм из детства?', 'What was your favourite film as a child?'],
    ['Имя вашего первого учителя?', 'What was the name of your first teacher?'],
  ];
  const qText = (i) => { const q = QUESTIONS[i] || QUESTIONS[0]; return typeof I18N !== 'undefined' && I18N.lang === 'en' ? q[1] : q[0]; };
  const genPhrase = () => Array.from({ length: 5 }, () => WORDS[crypto.getRandomValues(new Uint32Array(1))[0] % WORDS.length]).join(' ');

  let root = null;
  function build() {
    root = document.createElement('div');
    root.id = 'lock';
    root.innerHTML = `<div class="lk-term">
      <div class="lk-top"><span class="lk-path">root@n0t3b00k:~/${I18N.L('личные', 'private')}</span><span class="lk-led"><i></i><i></i><i></i></span></div>
      <div class="lk-banner"></div>
      <pre class="lk-key" hidden></pre>
      <pre class="lk-log"></pre>
      <div class="lk-warn"></div>
      <label class="lk-prompt"><span class="lk-ps"></span><span class="lk-mask" title="Клик — скопировать"></span><i class="lk-caret">█</i><input class="lk-input" type="password" autocomplete="off" spellcheck="false" maxlength="200"><button class="lk-eye" type="button" title="Показать / скрыть ввод (F2)">◌ СКРЫТО</button></label>
      <div class="lk-status"></div>
      <div class="lk-hint"></div>
      <div class="lk-marquee"><div><span>${MARQUEE}</span><span>${MARQUEE}</span></div></div>
    </div>`;
    document.body.append(root);
  }

  /** mode: 'unlock' | 'setup' | 'reset' | 'change'. Resolves {notes} on success, null on cancel. */
  async function open(mode) {
    if (!root) build();
    const info = await nb.lockStatus().catch(() => ({ phrase: false }));
    const $r = (s) => root.querySelector(s);
    const log = $r('.lk-log'), mask = $r('.lk-mask'), input = $r('.lk-input'), status = $r('.lk-status'), ps = $r('.lk-ps'), term = $r('.lk-term');
    const keyEl = $r('.lk-key'), warn = $r('.lk-warn'), hint = $r('.lk-hint');
    root.querySelectorAll('.lk-marquee span').forEach((sp) => { sp.textContent = I18N.L(MARQUEE, MARQUEE_EN); });
    root.hidden = false; root.className = ''; log.textContent = ''; status.textContent = ''; mask.textContent = ''; input.value = '';
    let busy = false, step = null, data = {}, forged = 0, reveal = false, qi = 0;
    const eye = $r('.lk-eye');
    const setReveal = (v) => { reveal = v; eye.textContent = v ? '◉ ВИДНО' : '◌ СКРЫТО'; eye.classList.toggle('on', v); input.focus(); };
    setReveal(false);
    eye.onmousedown = (e) => { e.preventDefault(); setReveal(!reveal); };
    const copy = async (text, what) => { if (!text) return; await nb.clipWrite(text).catch(() => {}); status.innerHTML = `<b class="ok">${esc(what)} СКОПИРОВАН${what.endsWith('А') ? 'А' : 'О'} В БУФЕР</b>`; };
    $r('.lk-mask').onmousedown = (e) => { if (S[step] && S[step].kind === 'ph' && input.value) { e.preventDefault(); copy(input.value, 'ФРАЗА'); } };
    warn.onmousedown = (e) => { const c = e.target.closest('.lk-copy'); if (c) { e.preventDefault(); copy(c.dataset.copy, 'ФРАЗА'); } };
    const lines = [];
    const push = (s, cls) => { lines.push(cls ? `\u0000${cls}\u0000${s}` : s); while (lines.length > 11) lines.shift(); render(); };
    const render = () => { log.innerHTML = lines.map((l) => { const m = /^\u0000(\w+)\u0000([\s\S]*)$/.exec(l); return m ? `<b class="${m[1]}">${esc(m[2])}</b>` : esc(l); }).join('\n'); };
    const banner = (t) => { $r('.lk-banner').innerHTML = dotText(t, 26); };

    // ---- the flows: each step asks one secret ----
    const S = {
      pw: { ps: 'NEW PASSWORD>', kind: 'pw', warn: '! ПРИДУМАЙТЕ ПАРОЛЬ ОТ ЛИЧНЫХ ЗАМЕТОК. МИНИМУМ 4 СИМВОЛА.' },
      pw2: { ps: 'REPEAT>', kind: 'pw', warn: '! ПОВТОРИТЕ ПАРОЛЬ.' },
      ph: { ps: 'CODE PHRASE>', kind: 'ph', warn: '! КОДОВАЯ ФРАЗА СБРАСЫВАЕТ ЗАБЫТЫЙ ПАРОЛЬ. 2–5 СЛОВ, ЗАПИШИТЕ НА БУМАГЕ. TAB — ПРИДУМАТЬ ЗА ВАС.' },
      ph2: { ps: 'REPEAT PHRASE>', kind: 'ph', warn: '! ПОВТОРИТЕ ФРАЗУ. РЕГИСТР И ЗНАКИ НЕ ВАЖНЫ.' },
      login: { ps: 'PASSWORD>', kind: 'pw', warn: '' },
      old: { ps: 'OLD KEY>', kind: 'pw', warn: info.q != null ? `! СТАРЫЙ ПАРОЛЬ ИЛИ ОТВЕТ НА ВОПРОС «${qText(info.q)}».` : '! СТАРЫЙ ПАРОЛЬ ИЛИ КОДОВАЯ ФРАЗА.' },
      recover: info.q != null
        ? { ps: 'ANSWER>', kind: 'ph', warn: `? ${qText(info.q)} — ОТВЕТЬТЕ, ПОТОМ ЗАДАДИТЕ НОВЫЙ ПАРОЛЬ. ЗАМЕТКИ НЕ ПОСТРАДАЮТ.` }
        : { ps: 'CODE PHRASE>', kind: 'ph', warn: '! ВВЕДИТЕ КОДОВУЮ ФРАЗУ — ПОСЛЕ НЕЁ ЗАДАДИТЕ НОВЫЙ ПАРОЛЬ. ЗАМЕТКИ НЕ ПОСТРАДАЮТ.' },
      choose: { ps: 'RECOVERY>', kind: 'choose', warn: '! КАК ВОССТАНОВИТЬ ПАРОЛЬ, ЕСЛИ ЗАБУДЕТЕ? НАЖМИТЕ 1 ИЛИ 2.' },
      pickq: { ps: 'QUESTION>', kind: 'choose', warn: '! ВЫБЕРИТЕ ВОПРОС: ЦИФРА ИЛИ ↑↓ И ENTER.' },
      ans: { ps: 'ANSWER>', kind: 'ph', warn: '' },
      ans2: { ps: 'REPEAT ANSWER>', kind: 'ph', warn: '! ПОВТОРИТЕ ОТВЕТ. РЕГИСТР И ЗНАКИ НЕ ВАЖНЫ.' },
    };
    const go = (name) => {
      step = name; const st = S[name];
      ps.textContent = st.ps; warn.textContent = st.warn; input.value = ''; mask.textContent = ''; status.textContent = '';
      keyEl.hidden = st.kind !== 'ph'; forged = 0; drawKey(0);
      root.classList.toggle('phrase', st.kind === 'ph');
      root.classList.toggle('choosing', st.kind === 'choose');
      busy = st.kind === 'choose';
      if (name === 'choose') drawChoice();
      if (name === 'pickq') drawQuestions();
      if (name === 'ans' || name === 'ans2') warn.textContent = `? ${qText(qi)}` + (name === 'ans' ? ' — ОТВЕТ ЗАПОМНИТЕ, ОН СБРОСИТ ПАРОЛЬ.' : '');
      hint.textContent = name === 'login' && info.phrase ? `TAB — ЗАБЫЛИ ПАРОЛЬ? ВОССТАНОВИТЬ ${info.q != null ? 'ПО КОНТРОЛЬНОМУ ВОПРОСУ' : 'ПО КОДОВОЙ ФРАЗЕ'} · F2 — ПОКАЗАТЬ ВВОД · ESC — ВЫЙТИ` : 'F2 — ПОКАЗАТЬ ВВОД · ESC — ВЫЙТИ';
      setTimeout(() => input.focus(), 20);
    };
    function drawChoice() {
      log.innerHTML = I18N.L(`<b class="ok">RECOVERY METHOD</b>\n\n  <b class="opt">[1]</b> КОДОВАЯ ФРАЗА      2–5 слов, можно придумать за вас (Tab)\n  <b class="opt">[2]</b> КОНТРОЛЬНЫЙ ВОПРОС  например, «как звали первого питомца»\n\n  <span class="dim">выбор сохраняется вместе с паролем</span>`,
        `<b class="ok">RECOVERY METHOD</b>\n\n  <b class="opt">[1]</b> CODE PHRASE        2–5 words, we can make one up (Tab)\n  <b class="opt">[2]</b> SECURITY QUESTION  e.g. “your first pet's name”\n\n  <span class="dim">the choice is stored with the password</span>`);
    }
    function drawQuestions() {
      log.innerHTML = QUESTIONS.map((_, i) => `${i === qi ? '<b class="ok">▶' : ' '} [${i + 1}] ${esc(qText(i))}${i === qi ? '</b>' : ''}`).join('\n');
    }
    // key forge: cells solidify left to right with phrase length; the edge flickers
    function drawKey(k) {
      const n = KEY_CELLS.length, on = Math.floor(n * k);
      const chars = KEY_ART.join('\n').split('');
      KEY_CELLS.forEach(([c, i], j) => { chars[i] = j < on ? c : j < on + 6 ? ASCII.pick('░▒▓') : '·'; });
      keyEl.innerHTML = chars.join('').split('\n').map((l) => esc(l)).join('\n');
    }

    const tick = setInterval(() => { if (!busy) push(ASCII.pick(LINES)()); }, 120);
    const flick = setInterval(() => {
      const v = input.value;
      if (S[step] && S[step].kind === 'choose') { mask.textContent = ''; return; }
      if (reveal) { mask.textContent = v; if (S[step] && S[step].kind === 'ph') { forged += (Math.min(1, v.trim().length / 22) - forged) * 0.35; drawKey(forged); } return; }
      if (S[step] && S[step].kind === 'ph') {
        // words show up as blocks, so you can see how many words you typed but not what
        mask.textContent = v.split(/(\s+)/).map((w) => (/^\s+$/.test(w) ? ' ' : w.replace(/./g, () => ASCII.pick('▓▒█')))).join('');
        const target = Math.min(1, v.trim().length / 22);
        forged += (target - forged) * 0.35;
        drawKey(forged);
      } else mask.textContent = v.replace(/./g, () => ASCII.pick('▓▒░#%&@$'));
    }, 70);

    return new Promise((resolve) => {
      const done = (v) => {
        clearInterval(tick); clearInterval(flick);
        root.classList.add('out');
        setTimeout(() => { root.hidden = true; root.classList.remove('out'); }, v ? 520 : 160);
        input.onkeydown = null; input.oninput = null; root.onmousedown = null;
        resolve(v);
      };
      const deny = (msg) => {
        push('ACCESS DENIED', 'bad'); status.innerHTML = `<b class="bad">${esc(msg)}</b>`;
        term.classList.remove('shake'); void term.offsetWidth; term.classList.add('shake');
        input.value = ''; busy = false;
      };
      const grant = (res, title = 'ACCESS GRANTED', text = 'ДОСТУП ОТКРЫТ') => {
        push(title, 'ok'); banner(title);
        status.innerHTML = `<b class="ok">${esc(text)}</b>`;
        root.classList.add('granted');
        setTimeout(() => done(res), 750);
      };
      // a short "decrypting" progress over the real (slow on purpose) key derivation
      const crunch = async (label, job) => {
        busy = true;
        const t0 = performance.now();
        const anim = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 900); status.textContent = `${label} [${bar(k, 20)}] ${Math.round(k * 100)}%`; push(`brute ${addr()} ${hx(5)}`); }, 60);
        const r = await job().catch(() => null);
        await new Promise((ok) => setTimeout(ok, Math.max(0, 900 - (performance.now() - t0))));
        clearInterval(anim); busy = false;
        return r;
      };
      // the phrase gets "forged" into the key, then the key is welded to the vault
      const forge = async () => {
        busy = true;
        for (let i = 0; i <= 14; i++) { forged = 1; drawKey(1); keyEl.style.setProperty('--glow', String(i % 2)); push(`forge ${hx(6)} :: bind ${addr()}`, i === 14 ? 'ok' : ''); await new Promise((ok) => setTimeout(ok, 45)); }
        busy = false;
      };

      input.oninput = () => { if (input.value) push(`keystroke ▒ ${addr()} ${hx(2)}`); status.textContent = ''; };
      input.onkeydown = async (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); done(null); return; }
        if (e.key === 'F2') { e.preventDefault(); setReveal(!reveal); return; }
        if (step === 'choose') {
          e.preventDefault();
          if (e.key === '1') { data.q = null; go('ph'); push('recovery :: code phrase', 'ok'); }
          else if (e.key === '2') { qi = 0; go('pickq'); }
          return;
        }
        if (step === 'pickq') {
          e.preventDefault();
          if (/^[1-9]$/.test(e.key) && QUESTIONS[+e.key - 1]) { qi = +e.key - 1; drawQuestions(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { qi = (qi + (e.key === 'ArrowDown' ? 1 : -1) + QUESTIONS.length) % QUESTIONS.length; drawQuestions(); }
          else if (e.key === 'Enter') { data.q = qi; busy = false; push('recovery :: security question', 'ok'); go('ans'); }
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          if (step === 'login' && info.phrase) { mode = 'reset'; banner('RECOVERY'); push('recovery mode :: phrase required', 'ok'); go('recover'); }
          else if (step === 'ph') { const g = genPhrase(); input.value = g; warn.innerHTML = `! ВАША ФРАЗА: <span class="lk-copy" data-copy="${esc(g)}" title="Клик — скопировать">«${esc(g.toUpperCase())}» ⧉</span> — ЗАПИШИТЕ ИЛИ СКОПИРУЙТЕ И НАЖМИТЕ ENTER.`; push('phrase generated :: 5 words', 'ok'); }
          return;
        }
        if (e.key !== 'Enter' || busy) return;
        e.preventDefault();
        const v = input.value;
        if (!v.trim()) return;
        if (step === 'pw' || step === 'pw2') {
          if (step === 'pw') { if (v.length < 4) return deny('НУЖНО ХОТЯ БЫ 4 СИМВОЛА'); data.pw = v; push('password buffered :: confirm', 'ok'); go('pw2'); return; }
          if (v !== data.pw) { push('mismatch', 'bad'); go('pw'); return deny('ПАРОЛИ НЕ СОВПАЛИ — ЗАНОВО'); }
          if (mode === 'change') {
            const r = await crunch('REKEYING', () => nb.lockChange({ old: data.old, pw: data.pw }));
            return r && r.ok ? grant({ notes: r.notes || [] }, 'KEY CHANGED', 'НОВЫЙ ПАРОЛЬ ЗАДАН') : deny('НЕ УДАЛОСЬ СМЕНИТЬ ПАРОЛЬ');
          }
          if (mode === 'reset') {
            const r = await crunch('REKEYING', () => nb.lockReset({ phrase: data.phrase, pw: data.pw }));
            return r && r.ok ? grant({ notes: r.notes || [], reset: true }, 'KEY RESTORED', 'НОВЫЙ ПАРОЛЬ ЗАДАН · ЗАМЕТКИ ОТКРЫТЫ') : deny('НЕ УДАЛОСЬ СБРОСИТЬ ПАРОЛЬ');
          }
          push('password locked in :: choose a recovery method', 'ok'); go('choose');
          return;
        }
        if (step === 'ph' || step === 'ph2' || step === 'ans' || step === 'ans2') {
          const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
          const isQ = step === 'ans' || step === 'ans2';
          if (step === 'ph' || step === 'ans') {
            if (norm(v).length < (isQ ? 3 : 8)) return deny(isQ ? 'ОТВЕТ СЛИШКОМ КОРОТКИЙ — ХОТЯ БЫ 3 БУКВЫ' : 'ФРАЗА СЛИШКОМ КОРОТКАЯ — ХОТЯ БЫ 8 БУКВ');
            data.phrase = v; push(isQ ? 'answer buffered :: confirm' : 'phrase buffered :: confirm', 'ok'); go(isQ ? 'ans2' : 'ph2'); return;
          }
          if (norm(v) !== norm(data.phrase)) { go(isQ ? 'ans' : 'ph'); return deny(isQ ? 'ОТВЕТЫ НЕ СОВПАЛИ — ЗАНОВО' : 'ФРАЗЫ НЕ СОВПАЛИ — ЗАНОВО'); }
          await forge();
          if (mode === 'setup') {
            const r = await crunch('SEALING VAULT', () => nb.lockSetup({ pw: data.pw, phrase: data.phrase, q: data.q }));
            return r && r.ok ? grant({ notes: [] }, 'VAULT SEALED', 'ПАРОЛЬ И КОДОВАЯ ФРАЗА СОХРАНЕНЫ') : deny('НЕ УДАЛОСЬ СОЗДАТЬ ХРАНИЛИЩЕ');
          }
          const r = await crunch('BINDING PHRASE', () => nb.lockPhrase({ pw: data.pw, phrase: data.phrase, q: data.q }));
          return r && r.ok ? grant(data.res, 'PHRASE BOUND', 'КОДОВАЯ ФРАЗА ДОБАВЛЕНА') : deny('НЕ УДАЛОСЬ ДОБАВИТЬ ФРАЗУ');
        }
        if (step === 'login') {
          const r = await crunch('DECRYPTING', () => nb.lockUnlock(v));
          if (!r || !r.ok) return deny('НЕВЕРНЫЙ ПАРОЛЬ' + (info.phrase ? ' · TAB — ВОССТАНОВИТЬ' : ''));
          if (r.needPhrase) { // vault from v1.1: add a code phrase now
            data = { pw: v, res: { notes: r.notes || [] } };
            mode = 'upgrade'; banner('ADD RECOVERY'); push('legacy vault :: recovery missing', 'bad'); go('choose');
            return;
          }
          return grant({ notes: r.notes || [] });
        }
        if (step === 'old') {
          const ok = await crunch('VERIFYING KEY', () => nb.lockChange({ old: v }));
          if (!ok || !ok.ok) return deny('НЕ ПОДОШЛО: НИ ПАРОЛЬ, НИ ФРАЗА');
          data.old = v; push('identity confirmed :: set a new password', 'ok'); banner('NEW PASSWORD'); go('pw'); return;
        }
        if (step === 'recover') {
          const ok = await crunch('VERIFYING PHRASE', () => nb.lockCheckPhrase(v));
          if (!ok) return deny(info.q != null ? 'ОТВЕТ НЕ ПОДОШЁЛ' : 'КОДОВАЯ ФРАЗА НЕ ПОДОШЛА');
          data.phrase = v; await forge(); push('phrase accepted :: set a new password', 'ok'); banner('NEW PASSWORD'); go('pw');
        }
      };
      root.onmousedown = (e) => { if (e.target === root) done(null); else setTimeout(() => input.focus()); };
      for (let i = 0; i < 6; i++) push(ASCII.pick(LINES)());
      if (mode === 'setup') { banner('NEW VAULT'); push('vault not found :: init new vault', 'ok'); go('pw'); }
      else if (mode === 'change') { banner('CHANGE KEY'); push('rekey :: prove it is you', 'ok'); go('old'); }
      else if (mode === 'reset') { banner('RECOVERY'); push('recovery mode :: phrase required', 'ok'); go('recover'); }
      else { banner('SECURE VAULT'); push('vault locked :: awaiting credentials', 'ok'); go('login'); }
    });
  }
  return { open };
})();
