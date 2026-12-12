const { tokenOf } = require('./library-crypto');
const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const st = await (await fetch(`${B}/status`)).json();
  console.log('K status library', JSON.stringify(st.library), 'warnings', JSON.stringify(st.warnings));
  const tok = tokenOf(process.env.TMDB_API_KEY);
  const cfg = encodeURIComponent(JSON.stringify({ languages: 'ta', lib: tok }));
  const m = await (await fetch(`${B}/${cfg}/manifest.json`)).json();
  console.log('K manifest first rows', m.catalogs.slice(0, 3).map((c) => c.id).join(','));
  for (const t of ['movie', 'series']) {
    const r = await (await fetch(`${B}/${cfg}/catalog/${t}/lib-${t}.json`)).json();
    const tags = r.metas.map((x) => (x.poster.match(/\/poster\/tt\d+\/[^/]+\/([^/]+)\//) || [])[1] || '-');
    console.log('K', t, 'items', r.metas.length, 'tagged', tags.filter((x) => x !== '-').length, 'NEW', r.metas.filter((x) => /[?&]n=/.test(x.poster)).length, 'sample tags', tags.slice(0, 6).join(' '));
  }
  const other = await (await fetch(`${B}/catalog/movie/lib-movie.json`)).json();
  console.log('K without token', other.metas.length);
})();
