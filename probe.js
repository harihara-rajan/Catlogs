const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 25; i++) {
    try { const m = await (await fetch(`${A}/manifest.json?x=${Date.now()}`)).json(); if (m.version === '2.10.5') { console.log('live', m.version); break; } } catch (e) {}
    await sleep(10000);
  }
  await fetch(`${A}/catalog/series/hi-series.json`); await sleep(25000);
  const c = await (await fetch(`${A}/catalog/series/hi-series.json`)).json();
  console.log(`ROW hi-series: ${c.metas.slice(0, 5).map((m) => m.name + ' [' + (m.description || '').split('\n')[0].slice(0, 45) + ']').join(' | ')}`);
})();
