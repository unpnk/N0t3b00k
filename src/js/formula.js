// Spreadsheet formulas for editor tables, Excel style: =SUM(A1:B3), =A1*2, =IF(B2>0;"да";"нет"), Russian names too (СУММ, ЕСЛИ…).
// Shared by the app (window.Formula) and node tests (require).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Formula = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  class FErr { constructor(code) { this.code = code; } toString() { return this.code; } }
  const E = { div: new FErr('#ДЕЛ/0!'), name: new FErr('#ИМЯ?'), val: new FErr('#ЗНАЧ!'), ref: new FErr('#ССЫЛКА!'), cyc: new FErr('#ЦИКЛ!'), na: new FErr('#Н/Д') };
  const isErr = (v) => v instanceof FErr;
  let EN = false;
  const ERR_EN = { '#ДЕЛ/0!': '#DIV/0!', '#ИМЯ?': '#NAME?', '#ЗНАЧ!': '#VALUE!', '#ССЫЛКА!': '#REF!', '#ЦИКЛ!': '#CYCLE!', '#Н/Д': '#N/A' };

  const colName = (i) => { let s = ''; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
  const colIndex = (s) => [...s.toUpperCase()].reduce((a, c) => a * 26 + (c.charCodeAt(0) - 64), 0) - 1;
  const ref = (c, r) => colName(c) + (r + 1);

  /** Plain cell text -> number | string | '' (accepts "1 234,5", "12%", "-3.5"). */
  function literal(text) {
    const t = String(text == null ? '' : text).replace(/[  ]/g, ' ').trim();
    if (!t) return '';
    const m = /^([+-]?)\s*(\d[\d ]*(?:[.,]\d+)?|[.,]\d+)\s*(%?)$/.exec(t);
    if (m) { const n = parseFloat((m[1] + m[2]).replace(/ /g, '').replace(',', '.')); return m[3] ? n / 100 : n; }
    if (/^(true|истина)$/i.test(t)) return true;
    if (/^(false|ложь)$/i.test(t)) return false;
    return t;
  }

  // ---------- tokenizer ----------
  function tokenize(src) {
    const ru = src.includes(';') || !src.includes('('); // "1,5" is a decimal when ',' cannot be an argument separator
    const out = [];
    let i = 0;
    const re = {
      ws: /\s+/y, num: ru ? /\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?/y : /\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y, str: /"((?:[^"]|"")*)"/y,
      ref: /\$?([A-Za-z]{1,3})\$?(\d{1,5})(?![\p{L}\d_(])/uy, name: /[\p{L}_][\p{L}\d_.]*/uy, op: /<>|<=|>=|[-+*/^&=<>%(),;:]/y,
    };
    const take = (k) => { re[k].lastIndex = i; const m = re[k].exec(src); if (m) i = re[k].lastIndex; return m; };
    while (i < src.length) {
      let m;
      if (take('ws')) continue;
      if ((m = take('num'))) { out.push({ t: 'num', v: parseFloat(m[0].replace(',', '.')) }); continue; }
      if ((m = take('str'))) { out.push({ t: 'str', v: m[1].replace(/""/g, '"') }); continue; }
      if ((m = take('ref'))) { out.push({ t: 'ref', c: colIndex(m[1]), r: +m[2] - 1 }); continue; }
      if ((m = take('name'))) { out.push({ t: 'name', v: m[0].toUpperCase().replace(/Ё/g, 'Е') }); continue; }
      if ((m = take('op'))) { out.push({ t: 'op', v: m[0] === ';' ? ',' : m[0] }); continue; }
      throw E.name;
    }
    return out;
  }

  // ---------- parser (precedence climbing) ----------
  const BIN = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
  function parse(src) {
    const tk = tokenize(src);
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const expect = (v) => { const t = next(); if (!t || t.v !== v) throw E.name; };
    function primary() {
      const t = next();
      if (!t) throw E.name;
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === 'str') return { k: 'str', v: t.v };
      if (t.t === 'ref') {
        if (peek() && peek().v === ':') { next(); const b = next(); if (!b || b.t !== 'ref') throw E.ref; return { k: 'range', c1: Math.min(t.c, b.c), r1: Math.min(t.r, b.r), c2: Math.max(t.c, b.c), r2: Math.max(t.r, b.r) }; }
        return { k: 'ref', c: t.c, r: t.r };
      }
      if (t.t === 'name') {
        if (peek() && peek().v === '(') {
          next(); const args = [];
          if (peek() && peek().v === ')') next();
          else for (;;) { args.push(expr(0)); const s = next(); if (!s) throw E.name; if (s.v === ')') break; if (s.v !== ',') throw E.name; }
          return { k: 'call', name: t.v, args };
        }
        if (t.v === 'TRUE' || t.v === 'ИСТИНА') return { k: 'bool', v: true };
        if (t.v === 'FALSE' || t.v === 'ЛОЖЬ') return { k: 'bool', v: false };
        throw E.name;
      }
      if (t.v === '(') { const e = expr(0); expect(')'); return e; }
      if (t.v === '-') return { k: 'neg', a: unary() };
      if (t.v === '+') return unary();
      throw E.name;
    }
    function unary() { let e = primary(); while (peek() && peek().v === '%') { next(); e = { k: 'pct', a: e }; } return e; }
    function expr(min) {
      let a = unary();
      for (;;) {
        const t = peek();
        const pr = t && t.t === 'op' ? BIN[t.v] : 0;
        if (!pr || pr < min) break;
        next();
        const b = expr(pr + 1); // all left-associative, like Excel (2^3^2 = 64)
        a = { k: 'bin', op: t.v, a, b };
      }
      return a;
    }
    const ast = expr(0);
    if (p < tk.length) throw E.name;
    return ast;
  }

  // ---------- evaluation ----------
  const num = (v) => {
    if (isErr(v)) throw v;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === '') return 0;
    const l = literal(v);
    if (typeof l === 'number') return l;
    throw E.val;
  };
  const str = (v) => { if (isErr(v)) throw v; return typeof v === 'boolean' ? (v ? 'ИСТИНА' : 'ЛОЖЬ') : typeof v === 'number' ? fmtNum(v) : String(v); };
  const truthy = (v) => { if (isErr(v)) throw v; return typeof v === 'string' ? (v === '' ? false : !!num(v)) : !!v; };
  const flat = (args) => args.flat(Infinity);
  const nums = (args) => flat(args).filter((v) => { if (isErr(v)) throw v; return typeof v === 'number'; });
  const round = (x, d = 0) => { const f = 10 ** d; return Math.round((x + Math.sign(x) * Number.EPSILON) * f) / f; };
  function crit(c) {
    const m = /^(<>|<=|>=|<|>|=)?(.*)$/.exec(String(c));
    const op = m[1] || '=', rhs = literal(m[2]);
    return (v) => {
      if (isErr(v)) return false;
      const a = typeof rhs === 'number' ? (typeof v === 'number' ? v : typeof literal(v) === 'number' ? literal(v) : NaN) : String(v).toLowerCase();
      const b = typeof rhs === 'number' ? rhs : String(rhs).toLowerCase();
      if (typeof rhs === 'number' && Number.isNaN(a)) return op === '<>';
      return op === '=' ? a === b : op === '<>' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    };
  }
  const F = {
    SUM: (...a) => nums(a).reduce((x, y) => x + y, 0),
    AVERAGE: (...a) => { const n = nums(a); if (!n.length) throw E.div; return n.reduce((x, y) => x + y, 0) / n.length; },
    MIN: (...a) => { const n = nums(a); return n.length ? Math.min(...n) : 0; },
    MAX: (...a) => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
    COUNT: (...a) => flat(a).filter((v) => typeof v === 'number').length,
    COUNTA: (...a) => flat(a).filter((v) => v !== '').length,
    PRODUCT: (...a) => nums(a).reduce((x, y) => x * y, 1),
    MEDIAN: (...a) => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw E.val; const h = n.length >> 1; return n.length % 2 ? n[h] : (n[h - 1] + n[h]) / 2; },
    ROUND: (x, d = 0) => round(num(x), num(d)),
    ROUNDUP: (x, d = 0) => { const f = 10 ** num(d), v = num(x); return (Math.sign(v) * Math.ceil(Math.abs(v) * f - 1e-9)) / f; },
    ROUNDDOWN: (x, d = 0) => { const f = 10 ** num(d), v = num(x); return (Math.sign(v) * Math.floor(Math.abs(v) * f + 1e-9)) / f; },
    INT: (x) => Math.floor(num(x)),
    ABS: (x) => Math.abs(num(x)),
    SQRT: (x) => { const v = num(x); if (v < 0) throw E.val; return Math.sqrt(v); },
    POWER: (x, y) => num(x) ** num(y),
    MOD: (x, y) => { const d = num(y); if (!d) throw E.div; const v = num(x); return v - d * Math.floor(v / d); },
    PI: () => Math.PI,
    IF: (c, a = true, b = false) => (truthy(c) ? a : b),
    IFERROR: (v, alt) => (isErr(v) ? alt : v),
    AND: (...a) => flat(a).every(truthy),
    OR: (...a) => flat(a).some(truthy),
    NOT: (v) => !truthy(v),
    CONCAT: (...a) => flat(a).map(str).join(''),
    LEN: (s) => str(s).length,
    UPPER: (s) => str(s).toUpperCase(),
    LOWER: (s) => str(s).toLowerCase(),
    TRIM: (s) => str(s).trim().replace(/\s+/g, ' '),
    LEFT: (s, n = 1) => str(s).slice(0, num(n)),
    RIGHT: (s, n = 1) => { const k = num(n); return k ? str(s).slice(-k) : ''; },
    TODAY: () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; },
    NOW: () => { const d = new Date(); return `${F.TODAY()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; },
    SUMIF: (range, c, sumRange) => { const r = flat([range]), s = sumRange ? flat([sumRange]) : r, ok = crit(c); return r.reduce((a, v, i) => a + (ok(v) && typeof s[i] === 'number' ? s[i] : 0), 0); },
    COUNTIF: (range, c) => { const ok = crit(c); return flat([range]).filter(ok).length; },
    AVERAGEIF: (range, c, avgRange) => { const r = flat([range]), s = avgRange ? flat([avgRange]) : r, ok = crit(c); const v = r.map((x, i) => (ok(x) && typeof s[i] === 'number' ? s[i] : null)).filter((x) => x !== null); if (!v.length) throw E.div; return v.reduce((a, b) => a + b, 0) / v.length; },
  };
  const ALIAS = {
    СУММ: 'SUM', СРЗНАЧ: 'AVERAGE', МИН: 'MIN', МАКС: 'MAX', СЧЕТ: 'COUNT', СЧЕТЗ: 'COUNTA', ПРОИЗВЕД: 'PRODUCT', МЕДИАНА: 'MEDIAN',
    ОКРУГЛ: 'ROUND', ОКРУГЛВВЕРХ: 'ROUNDUP', ОКРУГЛВНИЗ: 'ROUNDDOWN', ЦЕЛОЕ: 'INT', КОРЕНЬ: 'SQRT', СТЕПЕНЬ: 'POWER', ОСТАТ: 'MOD', ПИ: 'PI',
    ЕСЛИ: 'IF', ЕСЛИОШИБКА: 'IFERROR', И: 'AND', ИЛИ: 'OR', НЕ: 'NOT', СЦЕП: 'CONCAT', СЦЕПИТЬ: 'CONCAT', CONCATENATE: 'CONCAT', ДЛСТР: 'LEN',
    ПРОПИСН: 'UPPER', СТРОЧН: 'LOWER', СЖПРОБЕЛЫ: 'TRIM', ЛЕВСИМВ: 'LEFT', ПРАВСИМВ: 'RIGHT', СЕГОДНЯ: 'TODAY', ТДАТА: 'NOW',
    СУММЕСЛИ: 'SUMIF', СЧЕТЕСЛИ: 'COUNTIF', СРЗНАЧЕСЛИ: 'AVERAGEIF',
  };
  const LAZY = new Set(['IF', 'IFERROR']);

  function evaluate(ast, get) {
    const ev = (n) => {
      switch (n.k) {
        case 'num': case 'str': case 'bool': return n.v;
        case 'ref': return get(n.c, n.r);
        case 'range': { const out = []; for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) out.push(get(c, r)); return out; }
        case 'neg': return -num(ev(n.a));
        case 'pct': return num(ev(n.a)) / 100;
        case 'call': {
          const fn = F[ALIAS[n.name] || n.name];
          if (!fn) throw E.name;
          const name = ALIAS[n.name] || n.name;
          if (LAZY.has(name)) {
            if (name === 'IF') { const c = truthy(ev(n.args[0])); return n.args.length > (c ? 1 : 2) ? ev(n.args[c ? 1 : 2]) : c; }
            let v; try { v = ev(n.args[0]); } catch (e) { if (isErr(e)) v = e; else throw e; }
            return isErr(v) ? (n.args[1] ? ev(n.args[1]) : '') : v;
          }
          return fn(...n.args.map(ev));
        }
        case 'bin': {
          const a = ev(n.a), b = ev(n.b);
          if (isErr(a)) throw a; if (isErr(b)) throw b;
          if (Array.isArray(a) || Array.isArray(b)) throw E.val;
          switch (n.op) {
            case '+': return num(a) + num(b);
            case '-': return num(a) - num(b);
            case '*': return num(a) * num(b);
            case '/': { const d = num(b); if (!d) throw E.div; return num(a) / d; }
            case '^': return num(a) ** num(b);
            case '&': return str(a) + str(b);
            default: {
              const both = typeof a === 'number' && typeof b === 'number';
              const x = both ? a : String(str(a)).toLowerCase(), y = both ? b : String(str(b)).toLowerCase();
              return n.op === '=' ? x === y : n.op === '<>' ? x !== y : n.op === '<' ? x < y : n.op === '>' ? x > y : n.op === '<=' ? x <= y : x >= y;
            }
          }
        }
      }
      throw E.val;
    };
    const v = ev(ast);
    if (Array.isArray(v)) return v.length === 1 ? v[0] : E.val;
    if (typeof v === 'number' && !Number.isFinite(v)) return E.div;
    return v;
  }

  const fmtNum = (v) => {
    const r = +v.toPrecision(12);
    return (Object.is(r, -0) ? 0 : r).toLocaleString(EN ? 'en-US' : 'ru-RU', { maximumFractionDigits: 10, useGrouping: false });
  };
  /** Value -> text shown in the cell. */
  const show = (v) => (isErr(v) ? (EN ? ERR_EN[v.code] || v.code : v.code) : typeof v === 'number' ? fmtNum(v) : typeof v === 'boolean' ? (EN ? (v ? 'TRUE' : 'FALSE') : (v ? 'ИСТИНА' : 'ЛОЖЬ')) : String(v));

  /**
   * Computes a grid. cells[r][c] = { f?: '=…', text: '…' }. Returns values[r][c] (FErr for errors).
   * Formulas may reference each other; cycles become #ЦИКЛ!.
   */
  function computeGrid(cells) {
    const memo = new Map(), busy = new Set();
    const get = (c, r) => {
      if (r < 0 || c < 0 || r >= cells.length || !cells[r] || c >= cells[r].length) return r >= 0 && c >= 0 && r < 10000 && c < 1000 ? '' : E.ref;
      const key = r * 1000 + c;
      if (memo.has(key)) return memo.get(key);
      const cell = cells[r][c];
      if (!cell || !cell.f) { const v = literal(cell ? cell.text : ''); memo.set(key, v); return v; }
      if (busy.has(key)) return E.cyc;
      busy.add(key);
      let v;
      try { v = evaluate(parse(cell.f.replace(/^=/, '')), get); } catch (e) { v = isErr(e) ? e : E.val; }
      busy.delete(key);
      memo.set(key, v);
      return v;
    };
    return cells.map((row, r) => row.map((_, c) => get(c, r)));
  }
  /** One-off: evaluate a formula against a grid of plain values (used by tests). */
  const calc = (formula, grid = []) => {
    const cells = grid.map((row) => row.map((t) => (typeof t === 'string' && t.startsWith('=') ? { f: t } : { text: String(t) })));
    cells.push([{ f: formula }]);
    return show(computeGrid(cells).pop()[0]);
  };

  return { computeGrid, show, literal, ref, colName, colIndex, calc, isErr, setLang: (l) => { EN = l === 'en'; } };
});
