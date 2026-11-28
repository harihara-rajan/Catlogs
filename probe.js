const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = (m) => (/\/poster\/[^/]+\/[^/]+\/([^/]+)\//.exec(m.poster || '') || [])[1] || '-';
(async () => {
  for (let i = 0; i < 24; i++) {
    try { const m = await (await fetch(`${A}/manifest.json?x=${Date.now()}`)).json(); if (m.version === '2.10.2') { console.log('live', m.version); break; } } catch (e) {}
    await sleep(10000);
  }
  for (const [t, g] of [['movie', ''], ['series', ''], ['series', 'Nat Geo'], ['series', 'Discovery'], ['series', 'History'], ['series', 'Animal Planet'], ['series', 'Smithsonian'], ['series', 'PBS'], ['series', 'BBC Earth'], ['movie', 'Nat Geo'], ['series', 'Top rated']]) {
    const url = `${A}/catalog/${t}/docs-${t}${g ? `/genre=${encodeURIComponent(g)}` : ''}.json`;
    let c; for (let i = 0; i < 6; i++) { c = await (await fetch(url)).json(); if (c.metas.length) break; await sleep(10000); }
    console.log(`ROW docs-${t} [${g || 'default'}] ${c.metas.length}: ${c.metas.slice(0, 7).map((m) => `${m.name} (${m.releaseInfo}) [${tag(m)}]`).join(' | ')}`);
  }
})();
