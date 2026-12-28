// A demo vault for the README pictures: invented notes, nothing personal.
const fs = require('fs'); const path = require('path');
module.exports = (V) => {
  fs.rmSync(path.join(V, 'claude', 'inbox'), { recursive: true, force: true });
  fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ onboarded: true, lang: 'en', folders: ['Film', 'Kitchen', 'Workshop'], claude: true, keys: {}, user: { avatar: 'glider', nick: 'OPERATOR' } }));
  const day = 864e5, now = Date.now(); let n = 0;
  const note = (id, o, ago) => { const d = path.join(V, 'notes', id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'note.json'), JSON.stringify({ id, folder: '', mode: 'text', html: '<p><br></p>', board: { items: [] }, created: now - ago * day - 1e6, updated: now - ago * day - (++n) * 1000, ...o })); };
  note('d0000000-0000-4000-8000-000000000001', { title: 'Antenna, a 3-minute short', folder: 'Film', mode: 'board', pinned: true, claude: true, html: `<p>A man climbs to the roof to fix the antenna. The radio in his kitchen is switched off, and it still talks.</p>
<h2>What I need from Claude</h2><ul class="todo"><li data-checked="true">Lay the four shots out on the board</li><li data-checked="true">Connect them in order</li><li data-checked="false">Find where the story sags</li></ul>
<div class="callout"><p><b>Claude:</b> between shots 2 and 3 he believes the radio too fast. Give him one more second of doubt.</p></div>
<h2>Sound</h2><ul><li>wind, all the way through</li><li>hiss from shot 2</li><li>silence when he hears his name</li></ul>` }, 0);
  note('d0000000-0000-4000-8000-000000000002', { title: 'Shoot budget', folder: 'Film', html: `<p>Two nights on the roof. Misha lends the camera, so the money goes to light, food and the taxi home at five in the morning.</p>
<table><tbody><tr><td><b>What</b></td><td><b>Price</b></td><td><b>Nights</b></td><td><b>Total</b></td></tr><tr><td>LED panel, rent</td><td>40</td><td>2</td><td data-f="=B2*C2">80</td></tr><tr><td>Pizza, seven people</td><td>55</td><td>2</td><td data-f="=B3*C3">110</td></tr><tr><td>Taxi</td><td>32</td><td>2</td><td data-f="=B4*C4">64</td></tr><tr><td><b>All of it</b></td><td></td><td></td><td data-f="=SUM(D2:D4)">254</td></tr></tbody></table>
<h2>Before Friday</h2><ul class="todo"><li data-checked="true">Ask the caretaker for the roof key</li><li data-checked="true">Test the radio, it has to hiss</li><li data-checked="false">Buy gaffer tape, black</li><li data-checked="false">Find a coat with big pockets</li></ul>
<div class="callout"><p><b>If it rains</b> we shoot the kitchen scene first and move the roof to Sunday.</p></div>` }, 0);
  note('d0000000-0000-4000-8000-000000000003', { title: 'Rye bread, attempt four', folder: 'Kitchen', html: '<p>Less water this time. The crust finally cracked where it should.</p>' }, 1);
  note('d0000000-0000-4000-8000-000000000004', { title: 'Shelf over the desk', folder: 'Workshop', html: '<p>Oak board 120 × 24, three hidden brackets, 8 mm plugs.</p>' }, 2);
  note('d0000000-0000-4000-8000-000000000005', { title: 'Words I keep misspelling', html: '<p>rhythm, occasion, parallel</p>' }, 4);
};
