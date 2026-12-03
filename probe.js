const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 25; i++) {
    try { const m = await (await fetch(`${A}/manifest.json?x=${Date.now()}`)).json(); if (m.version === '2.10.4') { console.log('live', m.version); break; } } catch (e) {}
    await sleep(10000);
  }
  for (const [t, id] of [['series', 'hi-series'], ['movie', 'hi-movie'], ['movie', 'ta-new-movie'], ['series', 'en-new-series']]) {
    let c; for (let i = 0; i < 6; i++) { c = await (await fetch(`${A}/catalog/${t}/${id}.json`)).json(); if (c.metas.length) break; await sleep(8000); }
    console.log(`ROW ${id}: ${c.metas.slice(0, 7).map((m) => m.name + ((m.description || '').split('\n')[0].match(/^(Season \d+ new on [^·]+)/) ? ' [' + RegExp.$1.trim() + ']' : '')).join(' | ')}`);
  }
})();
