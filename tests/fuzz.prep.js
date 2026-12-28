// A vault full of damaged notes and wrong settings: the app must start, list and open whatever can be opened.
const fs = require('fs'); const path = require('path');
module.exports = (V) => {
  const id = (n) => `f0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const raw = (n, text) => { fs.mkdirSync(path.join(V, 'notes', id(n)), { recursive: true }); fs.writeFileSync(path.join(V, 'notes', id(n), 'note.json'), text); };
  const note = (n, o) => raw(n, JSON.stringify({ id: id(n), title: 'bad ' + n, folder: '', created: 1, updated: 1000 + n, mode: 'text', html: '<p>x</p>', board: { items: [] }, ...o }));
  raw(1, ''); raw(2, '{"id":"' + id(2) + '","title":"cut of'); raw(3, 'null'); raw(4, '[]'); raw(5, '"text"');
  fs.mkdirSync(path.join(V, 'notes', id(6)), { recursive: true }); // no note.json at all
  fs.mkdirSync(path.join(V, 'notes', 'not-an-id !'), { recursive: true });
  note(10, { html: null, board: null }); note(11, { title: null, html: undefined, board: undefined, mode: undefined }); note(12, { title: 42, html: 7, folder: 5 });
  note(13, { mode: 'board', board: { items: 'nope' } }); note(14, { mode: 'nonsense', updated: 'yesterday', created: null });
  note(15, { mode: 'board', board: { items: [null, 1, 'x', {}, { id: 'q1' }, { id: 'q2', type: 'alien', x: 0, y: 0, w: 10, h: 10 }, { id: 'q3', type: 'sticky' }, { id: 'q4', type: 'rect', x: 'a', y: null, w: -5, h: 0, text: 5 }], view: { x: 'a', z: 0 } } });
  note(16, { mode: 'board', board: { items: [{ id: 'p1', type: 'pen' }, { id: 'p2', type: 'pen', pts: [] }, { id: 'p3', type: 'arrow', pts: [[0, 0]] }, { id: 'p4', type: 'arrow', pts: [[null, 'x'], [1, 2]] }, { id: 'p5', type: 'arrow', from: 'p5', to: 'p5', pts: [[0, 0], [9, 9]] }, { id: 'p6', type: 'arrow', from: 'gone', to: 'gone2' }] } });
  note(17, { mode: 'split', board: { items: [{ id: 'd1', type: 'sticky', x: 0, y: 0, w: 100, h: 100, text: 'a' }, { id: 'd1', type: 'sticky', x: 200, y: 0, w: 100, h: 100, text: 'same id' }], view: { x: 0, y: 0, z: -3 } } });
  note(18, { title: 'Т'.repeat(5000), html: '<p>' + 'длинноеслово'.repeat(4000) + '</p>' });
  note(19, { html: '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script><a href="javascript:window.__pwned=3">k</a><iframe src="https://example.com"></iframe><svg onload="window.__pwned=4"></svg><p style="position:fixed;inset:0" onclick="window.__pwned=5">t</p><table><tr><td>1<td>2</table><ul><li><ul><li>deep</ul></ul>' });
  note(20, { title: '<img src=x onerror="window.__pwned=6">', folder: '"><img src=x onerror="window.__pwned=7">', html: '<p>ok</p>', mode: 'board', board: { items: [{ id: 'x1', type: 'image', src: 'x" onerror="window.__pwned=8', x: 0, y: 0, w: 50, h: 50 }, { id: 'x2', type: 'sticky', x: 0, y: 90, w: 90, h: 90, text: '<img src=x onerror="window.__pwned=9">', color: '"><b>' }] } });
  note(21, { private: true, enc: 'garbage' }); note(22, { title: 'good note', html: '<p>healthy</p>' });
  fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ onboarded: true, folders: ['Работа', null, 5, 'Работа'], claude: 'yes', keys: { 'board.fit': 'F', 'app.new': 7 }, theme: 'no-such', font: 'no-such', size: 'big', width: 9, field: 'zzz', layout: { side: 'x', list: -5, text: 'half' }, mouse: null, boardLines: 'thin', autoTheme: null, claudeFolders: 'all', achievements: [], user: null, lang: 'xx' }));
};
