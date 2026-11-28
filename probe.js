const KEY = process.env.TMDB_API_KEY || '';
async function tmdb(path, params = {}) {
  const u = new URL('https://api.themoviedb.org/3' + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY);
  return (await fetch(u, { headers: h })).json();
}
(async () => {
  // networks of well-known documentary series
  for (const q of ['Cosmos: A Spacetime Odyssey', 'Planet Earth II', 'Shark Week', 'NOVA', 'Ancient Aliens', 'Aerial America', 'Secrets of the Whales', 'Planet Earth III', 'Frozen Planet II', 'MythBusters', 'Life Below Zero', 'Our Planet', 'Limitless with Chris Hemsworth', 'One Strange Rock', 'Deadliest Catch', 'The Universe']) {
    const r = await tmdb('/search/tv', { query: q }); const s = (r.results || [])[0]; if (!s) continue;
    const d = await tmdb(`/tv/${s.id}`);
    console.log(`TV ${d.name} | networks: ${(d.networks || []).map((n) => n.name + '#' + n.id).join(', ')} | cos: ${(d.production_companies || []).slice(0, 4).map((n) => n.name + '#' + n.id).join(', ')}`);
  }
  for (const q of ['Free Solo', 'Fire of Love', 'The Rescue', 'Jane', 'Torn', 'Blue Planet II', 'March of the Penguins', 'Planet Earth', 'Apollo 11', 'Seaspiracy', 'My Octopus Teacher', 'David Attenborough: A Life on Our Planet']) {
    const r = await tmdb('/search/movie', { query: q }); const s = (r.results || []).find((x) => (x.genre_ids || []).includes(99)) || (r.results || [])[0]; if (!s) continue;
    const d = await tmdb(`/movie/${s.id}`);
    console.log(`MOVIE ${d.title} (${(d.release_date || '').slice(0, 4)}) | cos: ${(d.production_companies || []).slice(0, 5).map((n) => n.name + '#' + n.id).join(', ')}`);
  }
  for (const q of ['National Geographic', 'BBC Studios Natural History Unit', 'BBC Earth', 'Discovery', 'Smithsonian', 'PBS', 'History', 'Silverback Films', 'Animal Planet']) {
    const r = await tmdb('/search/company', { query: q });
    console.log(`CO ${q}: ${(r.results || []).slice(0, 5).map((c) => c.name + '#' + c.id).join(', ')}`);
  }
})();
