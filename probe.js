const KEY = process.env.TMDB_API_KEY || '';
async function tmdb(path, params = {}) {
  const u = new URL('https://api.themoviedb.org/3' + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY);
  return (await fetch(u, { headers: h })).json();
}
(async () => {
  for (const q of ['River Monsters', 'The Crocodile Hunter', 'Tanked', 'Pit Bulls & Parolees', 'Dr. Jeff: Rocky Mountain Vet', 'The Zoo']) {
    const r = await tmdb('/search/tv', { query: q }); const s = (r.results || [])[0]; if (!s) continue;
    const d = await tmdb(`/tv/${s.id}`);
    console.log(`TV ${d.name} | networks: ${(d.networks || []).map((n) => n.name + '#' + n.id).join(', ')}`);
  }
})();
