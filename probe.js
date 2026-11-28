const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const [t, g] of [['movie', 'Discovery'], ['series', 'Discovery'], ['series', 'History'], ['movie', 'History'], ['series', 'Animal Planet'], ['series', 'Smithsonian'], ['series', 'PBS'], ['movie', 'BBC Earth']]) {
    const url = `${A}/catalog/${t}/docs-${t}/genre=${encodeURIComponent(g)}.json`;
    let c; for (let i = 0; i < 4; i++) { c = await (await fetch(url)).json(); if (c.metas.length) break; await sleep(10000); }
    console.log(`ROW docs-${t} [${g}] ${c.metas.length}: ${c.metas.slice(0, 6).map((m) => `${m.name} (${m.releaseInfo})`).join(' | ')}`);
  }
})();
