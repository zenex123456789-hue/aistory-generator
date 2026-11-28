'use strict';
// Usage: node scripts/write-config.js https://your-site.example
// Writes app-config.json next to main.js so the packaged app knows which site to open. Fails loudly on a bad address.
const fs = require('fs');
const path = require('path');
const { normalizeAppUrl } = require('../config');

const url = normalizeAppUrl(process.argv[2] || '');
if (!url) {
  console.error('Not a valid app URL. It must be a full https:// address, e.g. https://ai-story-studio.onrender.com');
  process.exit(1);
}
fs.writeFileSync(path.join(__dirname, '..', 'app-config.json'), JSON.stringify({ url }, null, 2) + '\n');
console.log('Wrote app-config.json for', url);
