// Fills a vault the way v1.1 left it: lock.json v1 (key = scrypt(password)), one encrypted private note, onboarding done.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = (V) => {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync('old-pass', salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
  const seal = (text) => {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
    return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
  };
  fs.writeFileSync(path.join(V, 'lock.json'), JSON.stringify({ v: 1, kdf: 'scrypt', N: 1 << 15, salt: salt.toString('base64'), check: seal('n0t3b00k') }));
  const id = 'aaaaaaaa-1111-4111-8111-000000000001';
  const note = { id, title: 'Старый секрет', folder: '', pinned: false, deleted: null, claude: false, created: 1, updated: 2, mode: 'text', html: '<p>код от сейфа 4242</p>', board: { items: [] }, private: true };
  fs.mkdirSync(path.join(V, 'notes', id), { recursive: true });
  fs.writeFileSync(path.join(V, 'notes', id, 'note.json'), JSON.stringify({ id, private: true, enc: seal(JSON.stringify(note)) }));
  const open = { id: 'bbbbbbbb-1111-4111-8111-000000000002', title: 'Обычная', folder: 'Работа', pinned: false, deleted: null, claude: false, created: 1, updated: 3, mode: 'text', html: '<p>видна всем</p>', board: { items: [] } };
  fs.mkdirSync(path.join(V, 'notes', open.id), { recursive: true });
  fs.writeFileSync(path.join(V, 'notes', open.id, 'note.json'), JSON.stringify(open));
  fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ theme: 'ink', folders: ['Личное', 'Работа', 'Идеи'], claude: true, onboarded: true, keys: {} }));
};
