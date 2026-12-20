const KEY = process.env.TMDB_API_KEY;
const B = 'https://tamil-ott-catalogs.onrender.com';
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
const FILMS = [['Appa Kutty', 1680033, 'tt41687980'], ['Sathyavan Savithiri', 1540824, 'tt38123579']];
(async () => {
  const rows = {};
  for (const id of ['ta-new-movie', 'ta-prime-movie', 'ta-zee5-movie']) { const j = await (await fetch(`${B}/catalog/movie/${id}.json`)).json(); rows[id] = j.metas || []; }
  const q = `query($c:Country!,$l:Language!,$f:TitleFilter){popularTitles(country:$c,first:3,filter:$f){edges{node{... on MovieOrShow{content(country:$c,language:$l){title originalReleaseYear externalIds{imdbId}} offers(country:$c,platform:WEB){monetizationType presentationType package{clearName}}}}}}}`;
  for (const [name, tid, tt] of FILMS) {
    const d = await tmdb(`/movie/${tid}`, { append_to_response: 'watch/providers' });
    const pv = (d['watch/providers'].results || {}).IN || {};
    const f = (a) => (a || []).map((p) => p.provider_name).join('/') || '-';
    console.log('T', name, `TMDB IN flatrate=${f(pv.flatrate)} ads=${f(pv.ads)} rent=${f(pv.rent)} | lang=${d.original_language} rel=${d.release_date}`);
    for (const c of ['IN', 'US', 'GB']) {
      const r = await fetch('https://apis.justwatch.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { c, l: 'en', f: { searchQuery: name } } }) });
      const j = await r.json();
      const e = ((j.data && j.data.popularTitles.edges) || []).find((x) => x.node.content.externalIds.imdbId === tt);
      console.log('J', name, c, e ? ([...new Set((e.node.offers || []).map((o) => `${o.package.clearName}:${o.monetizationType}`))].join(' ') || 'no offers') : 'not found');
    }
    console.log('A', name, Object.entries(rows).map(([k, v]) => `${k}:${v.findIndex((m) => m.id === tt) + 1 || '-'}`).join(' '));
  }
})();
