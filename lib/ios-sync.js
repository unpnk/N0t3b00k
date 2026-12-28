// iPhone Notes <-> [N0t3b00k] through the user's own Gmail account (IMAP "Notes" mailbox).
// On the iPhone: Settings → Notes → Accounts → Gmail → Notes ON. Notes kept in that Gmail account appear in IMAP
// as messages with "X-Uniform-Type-Identifier: com.apple.mail-note"; editing a note replaces its message (new UID,
// same X-Universally-Unique-Identifier). We pull those into one N0t3b00k folder and push that folder back.
'use strict';
const crypto = require('crypto');

const sha1 = (s) => crypto.createHash('sha1').update(String(s)).digest('hex');
const hashNote = (n) => sha1(`${n.title || ''}\n${n.html || ''}`);
const headerOf = (raw, name) => { const m = new RegExp(`^${name}:\\s*(.+)$`, 'im').exec(String(raw || '')); return m ? m[1].trim() : ''; };

/**
 * Decides what to do. Pure: no network, no disk.
 * remote: [{ uuid, uid, title, html, date }]
 * local:  [{ id, title, html, updated, deleted }]   (notes of the sync folder, trash included)
 * map:    { [noteId]: { uuid, uid, hash } }          (what we knew after the last sync)
 */
function planSync({ remote, local, map, newId = () => crypto.randomUUID() }) {
  const plan = { create: [], update: [], conflicts: [], trash: [], push: [], replace: [], removeRemote: [], map: {} };
  const byUuid = new Map(remote.map((r) => [r.uuid, r]));
  const localById = new Map(local.map((n) => [n.id, n]));
  const seen = new Set();
  for (const [id, m] of Object.entries(map || {})) {
    const L = localById.get(id), R = byUuid.get(m.uuid);
    if (!L) continue; // note destroyed locally for good: forget it, leave the iPhone note alone
    seen.add(id);
    if (!R) { // deleted on the phone
      if (!L.deleted) plan.trash.push(id);
      continue;
    }
    byUuid.delete(m.uuid);
    if (L.deleted) { plan.removeRemote.push({ uid: R.uid, uuid: R.uuid }); continue; }
    const remoteChanged = String(R.uid) !== String(m.uid);
    const localChanged = hashNote(L) !== m.hash;
    if (remoteChanged && localChanged) { // both sides edited: keep both, the phone version lands next to it as a copy
      plan.conflicts.push({ id: newId(), title: `${R.title} (iPhone)`, html: R.html, date: R.date });
      plan.replace.push({ id, uid: R.uid, uuid: R.uuid });
    } else if (remoteChanged) {
      plan.update.push({ id, title: R.title, html: R.html, date: R.date });
      plan.map[id] = { uuid: R.uuid, uid: R.uid, hash: null }; // hash is set after the app stores its sanitized html
    } else if (localChanged) plan.replace.push({ id, uid: R.uid, uuid: R.uuid });
    else plan.map[id] = m;
  }
  for (const R of byUuid.values()) { // new on the phone
    const id = newId();
    plan.create.push({ id, title: R.title, html: R.html, date: R.date });
    plan.map[id] = { uuid: R.uuid, uid: R.uid, hash: null };
  }
  for (const L of local) if (!seen.has(L.id) && !L.deleted) plan.push.push({ id: L.id, uuid: crypto.randomUUID().toUpperCase() });
  return plan;
}

// ---------- message format ----------
const b64 = (s) => Buffer.from(String(s), 'utf8').toString('base64');
const wrap76 = (s) => s.replace(/.{1,76}/g, '$&\r\n');
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Builds the RFC 822 message the iPhone understands as a note. */
function toRaw({ email, uuid, title, appleHtml, created }) {
  const date = new Date(created || Date.now()).toUTCString().replace('GMT', '+0000');
  const html = `<html><head></head><body><div>${escHtml(title || 'Без названия')}</div>${appleHtml || ''}</body></html>`;
  return [
    `From: ${email}`, `Date: ${date}`, `Subject: =?utf-8?B?${b64(title || 'Без названия')}?=`,
    'X-Uniform-Type-Identifier: com.apple.mail-note', `X-Universally-Unique-Identifier: ${uuid}`, `X-Mail-Created-Date: ${date}`,
    `Message-Id: <${uuid}@n0t3b00k.local>`, 'Mime-Version: 1.0 (N0t3b00k)', 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '',
    wrap76(b64(html)),
  ].join('\r\n');
}
/** Apple note html -> body html without the first line (it duplicates the title). */
function fromApple(html, title) {
  let body = String(html || '');
  const m = /<body[^>]*>([\s\S]*)<\/body>/i.exec(body);
  if (m) body = m[1];
  body = body.replace(/<object[\s\S]*?<\/object>|<img[^>]*>/gi, '<p>[вложение с iPhone]</p>');
  const first = /^\s*<div[^>]*>([\s\S]*?)<\/div>/i.exec(body);
  const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
  if (first && strip(first[1]) === String(title || '').trim()) body = body.slice(first[0].length);
  return body.trim() || '<p><br></p>';
}

// ---------- IMAP ----------
async function withMailbox(account, fn) {
  const { ImapFlow } = require('imapflow');
  const client = new ImapFlow({ host: account.host || 'imap.gmail.com', port: 993, secure: true, auth: { user: account.email, pass: account.pass }, logger: false, emitLogs: false });
  await client.connect();
  try {
    const boxes = await client.list();
    let box = boxes.find((b) => b.path === 'Notes') || boxes.find((b) => /(^|[/.])Notes$/i.test(b.path));
    if (!box) { await client.mailboxCreate('Notes'); box = { path: 'Notes' }; }
    const lock = await client.getMailboxLock(box.path);
    try { return await fn(client, box.path); } finally { lock.release(); }
  } finally { await client.logout().catch(() => {}); }
}
async function testLogin(account) { return withMailbox(account, async (_c, path) => ({ mailbox: path })); }

async function readRemote(client, known) {
  const { simpleParser } = require('mailparser');
  const heads = [];
  for await (const msg of client.fetch('1:*', { uid: true, internalDate: true, headers: ['x-universally-unique-identifier', 'x-uniform-type-identifier', 'subject'] })) {
    const h = msg.headers ? msg.headers.toString('utf8') : '';
    if (!/com\.apple\.mail-note/i.test(h)) continue;
    heads.push({ uid: msg.uid, uuid: headerOf(h, 'x-universally-unique-identifier') || `uid-${msg.uid}`, date: msg.internalDate });
  }
  // full bodies only for messages we have not seen in this exact version
  const need = heads.filter((x) => !known.has(`${x.uuid}:${x.uid}`)).map((x) => x.uid);
  const bodies = new Map();
  if (need.length) {
    for await (const msg of client.fetch(need.join(','), { uid: true, source: true }, { uid: true })) {
      const p = await simpleParser(msg.source);
      bodies.set(msg.uid, { title: (p.subject || '').trim() || 'Без названия', html: p.html || p.textAsHtml || '' });
    }
  }
  return heads.map((x) => ({ ...x, ...(bodies.get(x.uid) || { title: null, html: null }) }));
}

/** Full round trip. local items carry appleHtml for pushing. Returns the plan plus the new map. */
async function sync(account, local, map) {
  return withMailbox(account, async (client, path) => {
    const known = new Set(Object.values(map || {}).map((m) => `${m.uuid}:${m.uid}`));
    const remote = await readRemote(client, known);
    const plan = planSync({ remote, local, map });
    const byId = new Map(local.map((n) => [n.id, n]));
    const doAppend = async (n, uuid) => {
      const r = await client.append(path, toRaw({ email: account.email, uuid, title: n.title, appleHtml: n.appleHtml, created: n.created }), ['\\Seen']);
      return r && r.uid;
    };
    for (const p of plan.push) { const n = byId.get(p.id); const uid = await doAppend(n, p.uuid); plan.map[p.id] = { uuid: p.uuid, uid, hash: hashNote(n) }; }
    for (const p of plan.replace) {
      const n = byId.get(p.id);
      const uid = await doAppend(n, p.uuid);
      await client.messageDelete(String(p.uid), { uid: true });
      plan.map[p.id] = { uuid: p.uuid, uid, hash: hashNote(n) };
    }
    for (const p of plan.removeRemote) await client.messageDelete(String(p.uid), { uid: true });
    return plan;
  });
}

module.exports = { planSync, toRaw, fromApple, hashNote, testLogin, sync, headerOf };
