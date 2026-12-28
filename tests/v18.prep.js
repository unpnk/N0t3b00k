// onboarding already done, so the toasts show over a normal window
const fs = require('fs'); const path = require('path');
module.exports = (V) => fs.writeFileSync(path.join(V, 'settings.json'), JSON.stringify({ onboarded: true, folders: ['Работа'], claude: true, keys: {} }));
