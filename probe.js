const KEY = process.env.TMDB_API_KEY;
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
(async () => {
  const s = await tmdb('/search/movie', { query: 'Ramayana', year: '2026' });
  for (const m of (s.results || []).slice(0, 4)) {
    const d = await tmdb(`/movie/${m.id}`, { append_to_response: 'watch/providers,external_ids,release_dates' });
    const inP = (d['watch/providers'].results || {}).IN || {};
    const fmt = (a) => (a || []).map((p) => p.provider_name).join('/') || '-';
    console.log('M', m.id, d.title, d.original_language, d.release_date, d.external_ids.imdb_id, 'flatrate', fmt(inP.flatrate), 'rent', fmt(inP.rent), 'buy', fmt(inP.buy), 'ads', fmt(inP.ads));
  }
  const q = `query($c:Country!,$l:Language!,$f:TitleFilter){popularTitles(country:$c,first:4,filter:$f){edges{node{... on MovieOrShow{content(country:$c,language:$l){title originalReleaseYear} offers(country:$c,platform:WEB){monetizationType package{clearName} presentationType}}}}}}`;
  const r = await fetch('https://apis.justwatch.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { c: 'IN', l: 'en', f: { searchQuery: 'Ramayana Rise of a Legend' } } }) });
  const j = await r.json();
  for (const e of (j.data && j.data.popularTitles.edges) || []) console.log('J', e.node.content.title, e.node.content.originalReleaseYear, [...new Set((e.node.offers || []).map((o) => `${o.package.clearName}:${o.monetizationType}`))].join(' '));
  if (j.errors) console.log('J err', JSON.stringify(j.errors).slice(0, 200));
})();
