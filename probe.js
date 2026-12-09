const KEY = process.env.TMDB_API_KEY;
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
(async () => {
  for (const id of [272741, 339885, 60550]) {
    const d = await tmdb(`/tv/${id}`, { append_to_response: 'external_ids' });
    (globalThis.TT = globalThis.TT || []).push(d.external_ids && d.external_ids.imdb_id);
    console.log(`S ${id} ${d.name} lang=${d.original_language} episodes=${d.number_of_episodes} seasons=${(d.seasons || []).map((s) => `${s.season_number}:${s.episode_count}`).join(',')} imdb=${d.external_ids && d.external_ids.imdb_id}`);
  }
  for (const tt of globalThis.TT || []) {
    const c = await (await fetch(`https://v3-cinemeta.strem.io/meta/series/${tt}.json`)).json().catch(() => ({}));
    console.log('C', tt, c.meta ? `${c.meta.name} videos=${(c.meta.videos || []).length}` : 'none');
  }
})();
