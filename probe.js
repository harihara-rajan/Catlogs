const JW = 'https://apis.justwatch.com/graphql';
const KEY = process.env.TMDB_API_KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
(async () => {
  for (const q of ['Cult', 'Raathiri', 'Black Gold', 'Scene', 'Melcow Pondicherry', 'Summer Holidays', 'Srimathi']) {
    const t = (await tmdb('/search/multi', { query: q })).results.filter((r) => ['ta', 'ml', 'te'].includes(r.original_language) && (r.release_date || r.first_air_date || '') >= '2025').slice(0, 2);
    for (const r of t) {
      const d = await tmdb(`/${r.media_type}/${r.id}`, { append_to_response: 'watch/providers' });
      const inn = (d['watch/providers'].results.IN || {});
      console.log(`TMDB "${q}" -> ${d.title || d.name} ${r.media_type} lang=${d.original_language} rel=${d.release_date || d.first_air_date} poster=${!!d.poster_path} IN=${[...(inn.flatrate || []), ...(inn.ads || [])].map((x) => x.provider_name).join(',') || '-'}`);
    }
    const j = await (await fetch(JW, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify({ query: `query($q: String!) { popularTitles(country: IN, filter: { searchQuery: $q }, first: 3) { edges { node { content(country: IN, language: en) { title originalReleaseYear externalIds { tmdbId } } offers(country: IN, platform: WEB) { monetizationType dateCreated package { shortName } } } } } }`, variables: { q } }) })).json();
    for (const e of (j.data ? j.data.popularTitles.edges : [])) if ((e.node.content.originalReleaseYear || 0) >= 2025) console.log(`JW "${q}" -> ${e.node.content.title} (${e.node.content.originalReleaseYear}) tmdb=${e.node.content.externalIds && e.node.content.externalIds.tmdbId} ${e.node.offers.map((o) => `${o.package.shortName}/${o.monetizationType}@${(o.dateCreated || '').slice(0, 10)}`).join(' ') || 'no offers'}`);
    await sleep(1500);
  }
})();
