const KEY = process.env.TMDB_API_KEY;
const B = 'https://tamil-ott-catalogs.onrender.com';
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const TITLES = ['Ramayana', 'Ene Repeat', 'Chor Nikal Ke Bhaga 2', 'O.M', 'Appa Kutty', 'Sathyavan Savithiri', 'AOT', 'Killer', 'Akshaya Patra', 'Melcow Pondicherry', 'Ayogya 2', 'Insidious: Out of the Further'];
(async () => {
  const rows = {};
  for (const id of ['ta-new-movie', 'ta-new-series', 'ml-new-movie', 'ml-new-series', 'hi-movie', 'hi-series', 'te-movie', 'en-new-movie', 'ta-prime-movie', 'ta-netflix-movie', 'ta-zee5-movie', 'ta-jiohotstar-movie', 'ml-netflix-movie', 'ml-prime-movie']) {
    const type = id.endsWith('series') ? 'series' : 'movie';
    try { const j = await (await fetch(`${B}/catalog/${type}/${id}.json`)).json(); rows[id] = (j.metas || []).map((m) => m.name); } catch (e) { rows[id] = []; }
  }
  console.log('R', Object.entries(rows).map(([k, v]) => `${k}:${v.length}`).join(' '));
  for (const t of TITLES) {
    const n = norm(t.replace(/:.*/, ''));
    const found = Object.entries(rows).filter(([, v]) => v.some((x) => norm(x).includes(n) || (n.length > 3 && norm(x).startsWith(n)))).map(([k]) => k);
    const s = await tmdb('/search/multi', { query: t });
    const hits = (s.results || []).filter((r) => (r.release_date || r.first_air_date || '') >= '2025-06').slice(0, 2);
    const info = [];
    for (const h of hits) {
      const type = h.media_type === 'tv' ? 'tv' : 'movie';
      const d = await tmdb(`/${type}/${h.id}`, { append_to_response: 'watch/providers,external_ids' });
      const pv = (d['watch/providers'].results || {});
      const fl = (c) => ((pv[c] || {}).flatrate || []).map((p) => p.provider_name).join('/') || '-';
      info.push(`[${type} ${h.id} ${d.title || d.name} lang=${d.original_language} rel=${d.release_date || d.first_air_date} imdb=${d.external_ids.imdb_id || '-'} poster=${d.poster_path ? 'y' : 'n'} IN=${fl('IN')} US=${fl('US')}]`);
    }
    console.log('T', t.padEnd(30), 'ADDON:', found.join(',') || 'NOT FOUND', '| TMDB:', info.join(' ') || 'no recent match');
  }
})();
