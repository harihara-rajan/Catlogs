const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 24; i++) {
    try { const m = await (await fetch(`${A}/manifest.json?x=${Date.now()}`)).json(); if (m.version === '2.10.3') { console.log('live', m.version); break; } } catch (e) {}
    await sleep(10000);
  }
  for (const [t, g] of [['series', 'Animal Planet'], ['movie', 'Nat Geo']]) {
    const url = `${A}/catalog/${t}/docs-${t}/genre=${encodeURIComponent(g)}.json`;
    let c; for (let i = 0; i < 6; i++) { c = await (await fetch(url)).json(); if (c.metas.length) break; await sleep(10000); }
    console.log(`ROW docs-${t} [${g}] ${c.metas.length}: ${c.metas.slice(0, 7).map((m) => `${m.name} (${m.releaseInfo})`).join(' | ')}`);
  }
})();
