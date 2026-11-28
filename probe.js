const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (m) => `${m.name} (${m.releaseInfo}) [${(/\/poster\/[^/]+\/[^/]+\/([^/]+)\//.exec(m.poster || '') || [])[1] || '-'}]${/[?&]n=\d/.test(m.poster || '') ? ' NEW' : ''}`;
(async () => {
  for (let i = 0; i < 24; i++) {
    try { const m = await (await fetch(`${A}/manifest.json?x=${Date.now()}`)).json(); if (m.version === '2.10.0') { console.log('live', m.version); break; } } catch (e) {}
    await sleep(10000);
  }
  for (const [t, g] of [['movie', ''], ['series', ''], ['movie', 'Nat Geo'], ['series', 'Nat Geo'], ['series', 'BBC Earth'], ['movie', 'Top rated']]) {
    const url = `${A}/catalog/${t}/docs-${t}${g ? `/genre=${encodeURIComponent(g)}` : ''}.json`;
    let c; for (let i = 0; i < 5; i++) { c = await (await fetch(url)).json(); if (c.metas.length) break; await sleep(8000); }
    console.log(`ROW docs-${t} [${g || 'default'}] ${c.metas.length}: ${c.metas.slice(0, 10).map(show).join(' | ')}`);
  }
})();
