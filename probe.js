const fs = require('fs');
const { execSync } = require('child_process');
(async () => {
  const a = await (await fetch('https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/arrivals.json')).text();
  fs.writeFileSync('arr.json', a);
  console.log('AN', execSync('node scripts/fetch-announced.js arr.json 2>&1', { env: process.env }).toString().replace(/\n/g, '\nAN '));
  const out = JSON.parse(fs.readFileSync('arr.json', 'utf8'));
  console.log('AN added', JSON.stringify(out.announced.added));
})();
