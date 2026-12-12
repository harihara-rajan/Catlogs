const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  for (const row of ['news-in', 'news-world', 'news-ta']) {
    const c = await (await fetch(`${B}/catalog/tv/${row}.json`)).json();
    const out = await Promise.all(c.metas.map(async (m) => { const d = await (await fetch(`${B}/meta/tv/${encodeURIComponent(m.id)}.json`)).json(); return `${d.meta.trailerStreams ? 'LIVE' : '----'} ${m.name}`; }));
    for (const o of out) console.log('N', row, o);
  }
})();
