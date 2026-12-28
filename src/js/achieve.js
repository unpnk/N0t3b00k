// Achievements: ten hacker easter eggs. Each one plays a short ASCII scene and lets the user pick one secret reward
// out of three (rewards already owned are swapped for locked ones). The trophy room (trophy.exe in Ctrl+K) lists them
// all and replays any scene; a scene of a locked achievement is a demo and grants nothing. Nothing is sent anywhere.
'use strict';
const Achieve = (() => {
  const L = (ru, en) => I18N.L(ru, en);
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = (n) => Array.from({ length: n }, () => '0123456789ABCDEF'[(Math.random() * 16) | 0]).join('');
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduce() ? 0 : ms));

  // ---------- rewards: [id, kind, NAME, [ru, en]] ----------
  const REWARDS = [
    ['mainframe', 'theme', 'MAINFRAME', ['Тема: янтарный терминал старого мейнфрейма', 'Theme: the amber screen of an old mainframe']],
    ['rootkit', 'theme', 'ROOTKIT', ['Тема: красный на чёрном, тревожный терминал', 'Theme: red on black, an alarm terminal']],
    ['neonghost', 'theme', 'NEON GHOST', ['Тема: кибер-неон, маджента и циан', 'Theme: cyber neon, magenta and cyan']],
    ['greyhat', 'theme', 'GREYHAT', ['Тема: строгий серый монохром', 'Theme: strict grey monochrome']],
    ['datacenter', 'avatar', 'DATACENTER', ['Аватар: стойка серверов', 'Avatar: a server rack']],
    ['owl', 'avatar', 'OWL', ['Аватар: сова — ночной хакер', 'Avatar: the owl, a night hacker']],
    ['trojan', 'avatar', 'TROJAN', ['Аватар: троянский конь', 'Avatar: the trojan horse']],
    ['rootcrown', 'avatar', 'ROOT CROWN', ['Аватар: корона root с решёткой', 'Avatar: the root crown with a hash']],
    ['exfil', 'field', 'EXFIL', ['Анимация меню: поток выкачиваемых данных', 'Menu animation: a stream of exfiltrated data']],
    ['radar', 'field', 'RADAR', ['Анимация меню: радар с целями', 'Menu animation: a radar with targets']],
    ['maze', 'field', 'MAZE', ['Анимация меню: лабиринт строится и проходится', 'Menu animation: a maze builds and solves itself']],
    ['fire', 'field', 'FIRE', ['Анимация меню: ASCII-пламя', 'Menu animation: ASCII fire']],
    ['morse', 'toast', 'MORSE', ['Уведомления: текст простукивается азбукой Морзе', 'Notifications: tapped out in Morse code']],
    ['saver', 'saver', 'SCREENSAVER', ['Заставка: при простое окно уходит в ASCII-скринсейвер', 'Screensaver: an ASCII saver when idle']],
  ];
  const reward = (id) => REWARDS.find((r) => r[0] === id);

  // ---------- achievements: id, NAME, [what ru, en], [hint ru, en], preferred rewards, scene lines ----------
  const ACH = [
    { id: 'bigdata', name: 'DATA HOARDER', what: ['999+ заметок в хранилище', '999+ notes in the vault'], hint: ['накопи больше, чем влезает в три цифры', 'hoard more than three digits can hold'],
      offers: ['mainframe', 'datacenter', 'exfil'], scene: 'breach' },
    { id: 'backdoor', name: 'BACKDOOR', what: ['Сбросил пароль кодовой фразой или ответом', 'Reset the password with the phrase or answer'], hint: ['забудь ключ от собственного сейфа', 'forget the key to your own safe'],
      offers: ['rootkit', 'trojan', 'morse'],
      lines: ['> auth --user $NICK', 'PASSWORD: ********  [LOST]', '> exploit recovery.phrase', 'hash ' + '#'.repeat(8) + ' :: MATCH', 'rekey vault … OK', 'BACKDOOR OPEN :: you broke into your own vault'] },
    { id: 'rampage', name: 'RAMPAGE', what: ['Разозлил обезьяну-логотип', 'Made the logo ape angry'], hint: ['не тыкай в обезьяну слишком часто', 'do not poke the ape too often'],
      offers: ['fire', 'neonghost', 'rootcrown'],
      lines: ['> ape.exe --poke ×7', 'WARNING: primate stress 100%', 'SMASH SMASH SMASH', 'kernel panic: banana overflow', 'RAMPAGE :: the ape is free'] },
    { id: 'nightowl', name: 'NIGHT OWL', what: ['Писал заметку между 3:00 и 4:00 ночи', 'Wrote a note between 3:00 and 4:00 am'], hint: ['хакеры не спят', 'hackers never sleep'],
      offers: ['owl', 'neonghost', 'saver'],
      lines: ['> date', '$TIME :: the city is asleep', '> uptime', 'operator: still online', 'NIGHT OWL :: the night shift is yours'] },
    { id: 'rootaccess', name: 'ROOT ACCESS', what: ['Набрал sudo в поиске Ctrl+K', 'Typed sudo in Ctrl+K'], hint: ['попроси права суперпользователя', 'ask for superuser rights'],
      offers: ['rootcrown', 'rootkit', 'radar'],
      lines: ['$ sudo su', '[sudo] password for $NICK: ', 'Permission granted.', '# whoami', 'root', 'ROOT ACCESS :: with great power…'] },
    { id: 'konami', name: 'KONAMI', what: ['Ввёл ↑↑↓↓←→←→BA', 'Entered ↑↑↓↓←→←→BA'], hint: ['старый чит-код со стрелками', 'an old cheat code with arrows'],
      offers: ['fire', 'maze', 'morse'],
      lines: ['↑ ↑ ↓ ↓ ← → ← → B A', 'CHEAT CODE ACCEPTED', 'lives: ∞  ammo: ∞  sleep: 0', 'KONAMI :: old school never dies'] },
    { id: 'architect', name: 'ARCHITECT', what: ['Собрал доску из 100+ элементов', 'Built a board of 100+ items'], hint: ['построй большую сеть на доске', 'build a big network on a board'],
      offers: ['maze', 'greyhat', 'radar'],
      lines: ['> netmap --board', 'nodes: 100+  links: many', 'topology … mapped', 'ARCHITECT :: you designed a whole network'] },
    { id: 'cleanslate', name: 'CLEAN SLATE', what: ['Очистил корзину с 50+ заметками', 'Emptied a trash of 50+ notes'], hint: ['замети много следов разом', 'wipe a lot of traces at once'],
      offers: ['greyhat', 'saver', 'fire'], bar: 'SHREDDING',
      lines: ['> shred -u -z trash/*', '$BAR', 'logs … wiped', 'CLEAN SLATE :: no traces left'] },
    { id: 'ghostprotocol', name: 'GHOST PROTOCOL', what: ['Спрятал под пароль 13+ заметок', 'Hid 13+ notes under the password'], hint: ['спрячь чёртову дюжину', "hide a baker's dozen"],
      offers: ['neonghost', 'owl', 'morse'],
      lines: ['> hide --private 13', 'encrypting … AES-256', 'ghost mode: ON', 'GHOST PROTOCOL :: you are invisible'] },
    { id: 'theone', name: 'THE ONE', what: ['Минуту смотрел на BITRAIN, ничего не трогая', 'Watched BITRAIN for a minute without touching anything'], hint: ['просто смотри на падающий код', 'just watch the falling code'],
      offers: ['saver', 'radar', 'trojan'],
      lines: ['Wake up, $NICK…', 'you watched the code long enough', 'now the code is watching you', 'THE ONE :: you see the rain for what it is'] },
  ];
  const get = (id) => ACH.find((a) => a.id === id);

  /** Three offers for an achievement: its own first, owned rewards swapped for locked ones (same kind first). */
  function offersFor(id, owned) {
    const a = get(id), out = [];
    for (const r of a.offers) {
      if (!owned.includes(r)) { out.push(r); continue; }
      const kind = reward(r)[1];
      const alt = REWARDS.find((x) => !owned.includes(x[0]) && !out.includes(x[0]) && !a.offers.includes(x[0]) && x[1] === kind)
        || REWARDS.find((x) => !owned.includes(x[0]) && !out.includes(x[0]) && !a.offers.includes(x[0]));
      if (alt) out.push(alt[0]);
    }
    return out;
  }

  // ---------- the scene ----------
  /** Plays an achievement scene. Resolves with the picked reward id or null. `demo`: nothing is granted, the picks are disabled. */
  function play({ id, nick, count, offers, preview, demo, pickOnly }) {
    const a = get(id);
    return new Promise((resolve) => {
      const root = document.createElement('div'); root.id = 'ach';
      root.innerHTML = `<div class="ach-box"><div class="ach-head"><span>${a.id === 'bigdata' ? 'BREACH.EXE' : a.name.replace(/ /g, '_') + '.EXE'}</span><span>${demo ? 'DEMO' : 'LIVE'}</span></div><pre class="ach-log"></pre><div class="ach-big" hidden></div><div class="ach-pick" hidden></div><div class="ach-hint"></div></div>`;
      document.body.append(root);
      const log = root.querySelector('.ach-log'), big = root.querySelector('.ach-big'), pick = root.querySelector('.ach-pick'), hint = root.querySelector('.ach-hint');
      let done = false, choosing = false;
      const finish = (v) => { if (done) return; done = true; removeEventListener('keydown', onKey, true); root.classList.add('out'); setTimeout(() => root.remove(), 260); resolve(v); };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); return; }
        if (choosing && /^[1-3]$/.test(e.key) && offers[+e.key - 1]) { e.preventDefault(); e.stopPropagation(); finish(offers[+e.key - 1]); }
      };
      addEventListener('keydown', onKey, true);
      root.addEventListener('click', (e) => { const b = e.target.closest('[data-rw]'); if (b) finish(b.dataset.rw); else if (e.target === root && choosing) finish(null); });
      hint.textContent = demo ? L('ДЕМО · НАГРАДЫ ОТКРОЮТСЯ, КОГДА ПОЛУЧИШЬ АЧИВКУ · ESC — ЗАКРЫТЬ', 'DEMO · REWARDS UNLOCK WITH THE ACHIEVEMENT · ESC — CLOSE')
        : L('ESC — ВЫБРАТЬ ПОЗЖЕ В TROPHY.EXE', 'ESC — PICK LATER IN TROPHY.EXE');
      const lines = [];
      const push = (s, cls) => { lines.push(cls ? `<b class="${cls}">${esc(s)}</b>` : esc(s)); while (lines.length > 12) lines.shift(); log.innerHTML = lines.join('\n'); };
      const fill = (s) => s.replace(/\$NICK/g, nick || 'operator').replace(/\$TIME/g, new Date().toTimeString().slice(0, 5));
      const showPick = () => {
        choosing = true;
        big.hidden = false;
        big.innerHTML = `<div class="ach-tag">${demo ? L('ДЕМО-ПОКАЗ', 'DEMO') : L('АЧИВКА ПОЛУЧЕНА', 'ACHIEVEMENT UNLOCKED')}</div><div class="ach-title">${dotText(a.name, 22)}</div>
          <div class="ach-sub">${esc(L(a.what[0], a.what[1]))}</div>`;
        if (!offers.length) { pick.hidden = false; pick.innerHTML = `<div class="ach-cap">${L('ВСЕ НАГРАДЫ УЖЕ ОТКРЫТЫ — ТЫ ЗАБРАЛ ВСЁ', 'ALL REWARDS ARE ALREADY YOURS')}</div>`; return; }
        pick.hidden = false;
        pick.innerHTML = `<div class="ach-cap">${L('ВЫБЕРИТЕ НАГРАДУ · 1 / 2 / 3', 'PICK A REWARD · 1 / 2 / 3')}</div>` + offers.map((rid, i) => {
          const r = reward(rid);
          return `<button data-rw="${rid}"><i>[${i + 1}]</i><span class="rw-prev">${preview ? preview(rid) : ''}</span><b>${r[2]}</b><small>${esc(L(r[3][0], r[3][1]))}</small></button>`;
        }).join('');
      };
      (async () => {
        if (pickOnly) { log.hidden = true; showPick(); return; }
        if (a.scene === 'breach') {
          push('> vault.query --count --all', 'ok'); await sleep(260);
          push(`RECORDS FOUND: ${count}  ::  THRESHOLD 999 EXCEEDED`, 'warn'); await sleep(240);
          push('> exfil --target vault --mode bigdata', 'ok');
          for (let i = 0; i < 14; i++) { push(`${hex(8)}  ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)}  ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)}  ${hex(4)}`); await sleep(45); }
          for (let k = 0; k <= 20; k++) { if (k) lines.pop(); push(`EXFILTRATING [${'█'.repeat(k)}${'░'.repeat(20 - k)}] ${String(k * 5).padStart(3)}%`, k === 20 ? 'ok' : ''); await sleep(55); }
          push(L('BREACH COMPLETE :: ничего не ушло — всё осталось на вашем диске', 'BREACH COMPLETE :: nothing left — it all stays on your disk'), 'ok');
        } else {
          for (let i = 0; i < 4; i++) { push(`${hex(4)}:${hex(4)} ${a.id} ${hex(6)}`, 'dim'); await sleep(50); }
          for (const raw of a.lines) {
            if (raw === '$BAR') { for (let k = 0; k <= 20; k++) { if (k) lines.pop(); push(`${a.bar || 'WORKING'} [${'█'.repeat(k)}${'░'.repeat(20 - k)}] ${String(k * 5).padStart(3)}%`, k === 20 ? 'ok' : ''); await sleep(45); } continue; }
            const s = fill(raw), last = raw === a.lines[a.lines.length - 1];
            // typed out, then the next line
            for (let n = 1; n <= s.length; n += 2) { if (n > 1) lines.pop(); push(s.slice(0, n) + (n < s.length ? '█' : ''), last ? 'ok' : s.startsWith('>') || s.startsWith('$') || s.startsWith('#') ? 'ok' : ''); await sleep(14); }
            if (lines.length) { lines.pop(); push(s, last ? 'ok' : s.startsWith('>') || s.startsWith('$') || s.startsWith('#') ? 'ok' : ''); }
            await sleep(170);
          }
        }
        await sleep(420);
        if (!done) showPick();
      })();
    });
  }

  // ---------- trophy room ----------
  /** Lists all achievements. onPlay(id) replays a scene (the app decides: demo or real pick). */
  function room({ state, onPlay, rewardName }) {
    const old = document.getElementById('trophy'); if (old) old.remove();
    const root = document.createElement('div'); root.id = 'trophy';
    const got = ACH.filter((a) => state[a.id]).length;
    const owned = [...new Set(Object.values(state).flatMap((x) => (x && x.rewards) || []))];
    root.innerHTML = `<div class="ach-box tr-box"><div class="ach-head"><span>TROPHY.EXE</span><span>${got} / ${ACH.length} · ${L('НАГРАД', 'REWARDS')} ${owned.length} / ${REWARDS.length}</span></div>
      <div class="tr-grid">${ACH.map((a) => {
        const s = state[a.id];
        const r = s && s.rewards && s.rewards.length ? s.rewards.map(rewardName).join(', ') : '';
        return `<button class="tr-card${s ? ' got' : ''}" data-tr="${a.id}"><span class="tr-st">${s ? '[✓]' : '[ ]'}</span><b>${a.name}</b>
          <small>${esc(s ? L(a.what[0], a.what[1]) : '?? ' + L(a.hint[0], a.hint[1]))}</small>
          <em>${s ? (r ? L('награда: ', 'reward: ') + esc(r) : L('▶ выбрать награду', '▶ pick a reward')) : L('▶ демо-показ', '▶ demo')}</em></button>`;
      }).join('')}</div><div class="ach-hint">${L('КЛИК — ПОСМОТРЕТЬ СЦЕНУ · ESC — ЗАКРЫТЬ', 'CLICK TO WATCH THE SCENE · ESC — CLOSE')}</div></div>`;
    document.body.append(root);
    const close = () => { removeEventListener('keydown', onKey, true); root.remove(); };
    const onKey = (e) => { if (e.key === 'Escape' && !document.getElementById('ach')) { e.preventDefault(); e.stopPropagation(); close(); } };
    addEventListener('keydown', onKey, true);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-tr]'); if (b) { close(); onPlay(b.dataset.tr); } else if (e.target === root) close(); });
    return close;
  }
  return { ACH, REWARDS, get, reward, offersFor, play, room };
})();
