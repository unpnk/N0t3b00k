// Pure logic tests: spreadsheet formulas and the iPhone sync planner. node tests/logic.js
const assert = require('assert');
const F = require('../src/js/formula.js');
const Ios = require('../lib/ios-sync.js');

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message.split('\n').slice(0, 4).join('\n       ')); } };

console.log('formulas');
const g = [['10', '20', '=A1+B1'], ['1,5', '2', '=СУММ(A1:B2)'], ['abc', '', '=A3&"!"']];
const c = (f) => F.calc(f, g);
t('arithmetic and precedence', () => { assert.strictEqual(c('=A1*2+B1/4'), '25'); assert.strictEqual(c('=(1+2)*3'), '9'); assert.strictEqual(c('=2^3^2'), '64'); assert.strictEqual(c('=-2^2'), '4'); assert.strictEqual(c('=50%*A1'), '5'); });
t('ranges and aggregates (en + ru names)', () => { assert.strictEqual(c('=SUM(A1:B2)'), '33,5'); assert.strictEqual(c('=СУММ(A1:B2)'), '33,5'); assert.strictEqual(c('=СРЗНАЧ(A1:A2)'), '5,75'); assert.strictEqual(c('=MAX(A1:C2)'), '33,5'); assert.strictEqual(c('=COUNT(A1:C3)'), '6'); assert.strictEqual(c('=COUNTA(A1:C3)'), '8'); });
t('formulas referencing formulas', () => { assert.strictEqual(c('=C1*2'), '60'); assert.strictEqual(c('=C2-C1'), '3,5'); });
t('IF / logic / text', () => { assert.strictEqual(c('=IF(A1>5;"big";"small")'), 'big'); assert.strictEqual(c('=ЕСЛИ(A1<5;1;0)'), '0'); assert.strictEqual(c('=A1=10'), 'ИСТИНА'); assert.strictEqual(c('=A3&" "&B1'), 'abc 20'); assert.strictEqual(c('=LEN(A3)'), '3'); assert.strictEqual(c('=AND(A1>1;B1>1)'), 'ИСТИНА'); });
t('decimal comma in ru style', () => { assert.strictEqual(c('=1,5+1'), '2,5'); assert.strictEqual(c('=ROUND(2,555;2)'), '2,56'); assert.strictEqual(c('=ROUND(2.555,2)'), '2,56'); });
t('conditional aggregates', () => { assert.strictEqual(c('=COUNTIF(A1:B2,">5")'), '2'); assert.strictEqual(c('=SUMIF(A1:A2;">2";B1:B2)'), '20'); });
t('errors like Excel', () => { assert.strictEqual(c('=1/0'), '#ДЕЛ/0!'); assert.strictEqual(c('=FOO(1)'), '#ИМЯ?'); assert.strictEqual(c('=A3+1'), '#ЗНАЧ!'); assert.strictEqual(c('=IFERROR(1/0;"x")'), 'x'); assert.strictEqual(c('=SUM(1'), '#ИМЯ?'); });
t('cycles are detected', () => { const v = F.computeGrid([[{ f: '=B1' }, { f: '=A1+1' }]]); assert.strictEqual(F.show(v[0][0]), '#ЦИКЛ!'); });
t('literals: spaces, comma, percent', () => { assert.strictEqual(F.literal('1 234,5'), 1234.5); assert.strictEqual(F.literal('12%'), 0.12); assert.strictEqual(F.literal('текст'), 'текст'); assert.strictEqual(F.ref(27, 9), 'AB10'); });

console.log('iphone sync planner');
const note = (id, title, html, extra = {}) => ({ id, title, html, updated: 1, deleted: false, ...extra });
const mapOf = (id, uuid, uid, n) => ({ [id]: { uuid, uid, hash: Ios.hashNote(n) } });
let k = 0; const newId = () => `new-${++k}`;
t('new phone note -> created locally', () => {
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 5, title: 'Купить', html: '<div>Купить</div>' }], local: [], map: {}, newId });
  assert.strictEqual(p.create.length, 1); assert.strictEqual(p.map[p.create[0].id].uuid, 'U1');
});
t('new local note in the folder -> pushed', () => {
  const p = Ios.planSync({ remote: [], local: [note('L1', 'Из ПК', '<p>x</p>')], map: {}, newId });
  assert.strictEqual(p.push.length, 1); assert.strictEqual(p.push[0].id, 'L1');
});
t('edited on the phone only -> local update', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 9, title: 'A2', html: 'x' }], local: [n], map: mapOf('L1', 'U1', 5, n), newId });
  assert.strictEqual(p.update.length, 1); assert.strictEqual(p.replace.length, 0);
});
t('edited locally only -> replace on the phone', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 5, title: 'A', html: null }], local: [{ ...n, html: '<p>b</p>' }], map: mapOf('L1', 'U1', 5, n), newId });
  assert.strictEqual(p.replace.length, 1); assert.strictEqual(p.update.length, 0);
});
t('edited on both sides -> conflict copy, nothing lost', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 7, title: 'A', html: 'phone' }], local: [{ ...n, html: '<p>pc</p>' }], map: mapOf('L1', 'U1', 5, n), newId });
  assert.strictEqual(p.conflicts.length, 1); assert.strictEqual(p.replace.length, 1); assert.ok(p.conflicts[0].title.includes('iPhone'));
});
t('deleted on the phone -> local goes to trash (recoverable)', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [], local: [n], map: mapOf('L1', 'U1', 5, n), newId });
  assert.deepStrictEqual(p.trash, ['L1']);
});
t('trashed locally -> removed from the phone', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 5 }], local: [{ ...n, deleted: true }], map: mapOf('L1', 'U1', 5, n), newId });
  assert.strictEqual(p.removeRemote.length, 1); assert.ok(!p.map.L1);
});
t('unchanged -> nothing to do', () => {
  const n = note('L1', 'A', '<p>a</p>');
  const p = Ios.planSync({ remote: [{ uuid: 'U1', uid: 5 }], local: [n], map: mapOf('L1', 'U1', 5, n), newId });
  assert.strictEqual(p.create.length + p.update.length + p.push.length + p.replace.length + p.trash.length + p.removeRemote.length + p.conflicts.length, 0);
  assert.ok(p.map.L1);
});
t('apple message format round trip', () => {
  const raw = Ios.toRaw({ email: 'me@gmail.com', uuid: 'ABC-1', title: 'Заголовок <x>', appleHtml: '<div>строка</div>' });
  assert.ok(/X-Uniform-Type-Identifier: com\.apple\.mail-note/.test(raw) && /X-Universally-Unique-Identifier: ABC-1/.test(raw));
  assert.strictEqual(Ios.headerOf(raw, 'x-universally-unique-identifier'), 'ABC-1');
  const body = Buffer.from(raw.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert.ok(body.includes('<div>Заголовок &lt;x&gt;</div><div>строка</div>'), body);
  assert.strictEqual(Ios.fromApple(body, 'Заголовок <x>'), '<div>строка</div>');
  assert.strictEqual(Ios.fromApple('<html><body><div>T</div><div>a</div><img src="cid:1"></body></html>', 'T'), '<div>a</div><p>[вложение с iPhone]</p>');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
