// 1500 notes with realistic text, a few boards, folders. Onboarding done.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WORDS = ('проект клиент дизайн доска встреча задача идея бюджет релиз макет код сервер заметка отчёт план команда ' +
  'интерфейс логотип звонок договор сроки тест баг фича анимация шрифт цвет сетка сайт приложение сборка').split(' ');
const say = (n) => Array.from({ length: n }, () => WORDS[(Math.random() * WORDS.length) | 0]).join(' ');

module.exports = (V) => {
  const folders = ['Работа', 'Идеи', 'Личное', 'Клиенты', 'Архив'];
  for (let i = 0; i < 1500; i++) {
    const id = crypto.randomUUID();
    const paras = Array.from({ length: 4 + (i % 8) }, () => `<p>${say(18 + (i % 30))}</p>`).join('');
    const board = i % 25 === 0 ? { items: Array.from({ length: 30 }, (_, k) => ({ id: crypto.randomUUID(), type: 'sticky', x: (k % 6) * 200, y: Math.floor(k / 6) * 200, w: 180, h: 180, text: say(4), color: 'yellow' })) } : { items: [] };
    const html = i === 777 ? paras + '<p>уникальнаяфраза для поиска</p>' : paras;
    const n = { id, title: `${say(3)} #${i}`, folder: folders[i % folders.length], pinned: i < 3, deleted: null, claude: false, created: Date.now() - i * 60000, updated: Date.now() - i * 60000, mode: board.items.length ? 'split' : 'text', html, board };
    fs.mkdirSync(path.join(V, 'notes', id), { recursive: true });
    fs.writeFileSync(path.join(V, 'notes', id, 'note.json'), JSON.stringify(n));
  }
  // achievements pre-set: the 999+ scene has its own test (v15.js) and must not skew these timings
  fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ folders, claude: true, onboarded: true, keys: {}, achievements: { bigdata: { at: 1, rewards: [] } } }));
};
