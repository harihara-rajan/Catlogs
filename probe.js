const A = 'https://tamil-ott-catalogs.onrender.com';
const JW = 'https://apis.justwatch.com/graphql';
const KEY = process.env.TMDB_API_KEY;
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
(async () => {
  for (const q of ['Mahabharat', 'Mahabharatham', 'Mahabharatham Tamil']) {
    for (const x of ((await tmdb('/search/tv', { query: q })).results || []).slice(0, 5)) {
      const d = await tmdb(`/tv/${x.id}`, { append_to_response: 'watch/providers' });
      const inn = (d['watch/providers'].results.IN || {});
      console.log(`TMDB "${q}" -> ${d.name} [${d.original_name}] id=${d.id} lang=${d.original_language} first=${d.first_air_date} last=${d.last_air_date} seasons=${d.number_of_seasons} nets=${(d.networks || []).map((n) => n.name).join('/')} IN=${[...(inn.flatrate || []), ...(inn.ads || [])].map((p) => p.provider_name).join(',') || '-'}`);
    }
  }
  const j = await (await fetch(JW, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify({ query: `query($q: String!) { popularTitles(country: IN, filter: { searchQuery: $q, objectTypes: [SHOW] }, first: 6) { edges { node { content(country: IN, language: en) { title originalReleaseYear externalIds { tmdbId } } offers(country: IN, platform: WEB) { monetizationType audioLanguages package { shortName } } } } } }`, variables: { q: 'Mahabharat' } }) })).json();
  for (const e of (j.data ? j.data.popularTitles.edges : [])) console.log(`JW ${e.node.content.title} (${e.node.content.originalReleaseYear}) tmdb=${e.node.content.externalIds && e.node.content.externalIds.tmdbId} ${[...new Set(e.node.offers.map((o) => `${o.package.shortName}:${(o.audioLanguages || []).join('+')}`))].join(' ')}`);
  for (const id of ['ta-jiohotstar-series', 'hi-series']) {
    const c = await (await fetch(`${A}/catalog/series/${id}.json`)).json();
    console.log(`ROW ${id}: ${c.metas.filter((m) => /maha/i.test(m.name)).map((m) => m.name).join(' | ') || 'no Mahabharat'} (of ${c.metas.length})`);
  }
})();
