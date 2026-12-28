// onboarding done + a tiny playable next to the vault (it reports its size and "clicks" its CTA through mraid)
const fs = require('fs'); const path = require('path');
module.exports = (V) => {
  fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ onboarded: true, folders: ['Работа'], claude: true, keys: {} }));
  fs.writeFileSync(path.join(V, '..', 'playable.html'), `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;font:24px sans-serif;display:grid;place-items:center;height:100vh;background:#1b1b2f;color:#fff}</style></head>
<body><div id="s"></div><button id="cta">INSTALL</button><script>
  document.getElementById('s').textContent = innerWidth + 'x' + innerHeight + (window.mraid ? ' mraid' : ' plain');
  if (window.mraid) mraid.addEventListener('ready', function () { setTimeout(function () { mraid.open('https://store.example/app'); }, 200); });
</script></body></html>`);
};
