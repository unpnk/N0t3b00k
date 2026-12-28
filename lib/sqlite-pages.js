// Minimal read-only SQLite b-tree reader that works even when the database header is replaced
// (PureRef 2.x stores its scene as SQLite pages behind its own header).
'use strict';

function varint(b, i) {
  let v = 0n;
  for (let k = 0; k < 8; k++) {
    const c = b[i + k];
    v = (v << 7n) | BigInt(c & 0x7f);
    if (!(c & 0x80)) return [v, i + k + 1];
  }
  v = (v << 8n) | BigInt(b[i + 8]);
  return [v, i + 9];
}
const vnum = (b, i) => { const [v, j] = varint(b, i); return [Number(v), j]; };

function decodeRecord(p, rawText = false) {
  const [hs, h0] = vnum(p, 0);
  const types = [];
  let i = h0;
  while (i < hs) { const [t, j] = vnum(p, i); types.push(t); i = j; }
  let o = hs;
  const vals = [];
  for (const t of types) {
    if (t === 0) vals.push(null);
    else if (t >= 1 && t <= 6) {
      const n = [0, 1, 2, 3, 4, 6, 8][t];
      let v = 0n;
      for (let k = 0; k < n; k++) v = (v << 8n) | BigInt(p[o + k]);
      const bits = BigInt(n * 8);
      if (n && (v >> (bits - 1n)) & 1n) v -= 1n << bits;
      vals.push(Number(v)); o += n;
    } else if (t === 7) { vals.push(Buffer.from(p.subarray(o, o + 8)).readDoubleBE(0)); o += 8; }
    else if (t === 8) vals.push(0);
    else if (t === 9) vals.push(1);
    else if (t >= 12 && t % 2 === 0) { const n = (t - 12) / 2; vals.push(Buffer.from(p.subarray(o, o + n))); o += n; }
    else if (t >= 13) { const n = (t - 13) / 2; const raw = Buffer.from(p.subarray(o, o + n)); vals.push(rawText ? { text: raw } : raw.toString('utf8')); o += n; }
    else vals.push(undefined);
  }
  return vals;
}

/**
 * Walks every table-leaf page and returns rows {page, rowid, values}.
 * @param {Buffer} buf  whole file
 * @param {number} pageSize
 * @param {number} reserved  reserved bytes at the end of each page
 */
function readLeafRows(buf, pageSize = 4096, reserved = 0, rawText = false) {
  const U = pageSize - reserved;
  const pages = Math.ceil(buf.length / pageSize);
  const page = (n) => buf.subarray((n - 1) * pageSize, n * pageSize); // 1-based like SQLite
  const rows = [];
  for (let n = 2; n <= pages; n++) {
    const pg = page(n);
    if (pg[0] !== 0x0d) continue;
    const cells = pg.readUInt16BE(3);
    const content = pg.readUInt16BE(5) || 65536;
    if (!cells || cells > (pageSize - 8) / 2 || content > pageSize || content < 8 + cells * 2) continue;
    for (let c = 0; c < cells; c++) {
      try {
        let i = pg.readUInt16BE(8 + c * 2);
        if (i < 8 || i >= pageSize) continue;
        let P; [P, i] = vnum(pg, i);
        let rowid; [rowid, i] = vnum(pg, i);
        const X = U - 35;
        let local = P;
        if (P > X) {
          const M = Math.floor(((U - 12) * 32) / 255) - 23;
          const K = M + ((P - M) % (U - 4));
          local = K <= X ? K : M;
        }
        if (P > 400 * 1024 * 1024 || i + local > pageSize) continue;
        const parts = [pg.subarray(i, i + local)];
        let got = local;
        if (local < P) {
          let next = pg.readUInt32BE(i + local);
          let guard = 0;
          while (next && got < P && guard++ < 200000) {
            if (next > pages) throw new Error('bad overflow page');
            const op = page(next);
            const take = Math.min(U - 4, P - got);
            parts.push(op.subarray(4, 4 + take));
            got += take;
            next = op.readUInt32BE(0);
          }
          if (got < P) throw new Error('short overflow chain');
        }
        rows.push({ page: n, rowid, values: decodeRecord(Buffer.concat(parts, P), rawText) });
      } catch { /* damaged cell: skip */ }
    }
  }
  return rows;
}

module.exports = { readLeafRows, decodeRecord, varint };
