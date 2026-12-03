const A = 'https://tamil-ott-catalogs.onrender.com';
const KEY = process.env.TMDB_API_KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
(async () => {
  const s = (await tmdb('/search/tv', { query: 'Panchayat' })).results.find((x) => x.original_language === 'hi');
  const d = await tmdb(`/tv/${s.id}`, { append_to_response: 'watch/providers' });
  console.log('TMDB', s.id, d.name, 'seasons', d.seasons.map((x) => `${x.season_number}@${x.air_date}`).join(' '), 'IN', JSON.stringify((d['watch/providers'].results.IN || {}).flatrate || []).slice(0, 120));
  const arr = await (await fetch('https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/arrivals.json?x=' + Date.now())).json();
  console.log('ARR generatedAt', arr.generatedAt);
  for (const [k, days] of Object.entries(arr.sets)) for (const [day, list] of Object.entries(days)) for (const it of list) if (String(it[1]) === String(s.id)) console.log('ARR', k, day, JSON.stringify(it));
  await sleep(150000); // server's arrivals cache (10 min since the job) 
  const c = await (await fetch(`${A}/catalog/series/hi-series.json`)).json();
  console.log('ROW hi-series:', c.metas.slice(0, 6).map((m) => m.name + ((m.description || '').startsWith('Season') ? ' [' + m.description.split('\n')[0] + ']' : '')).join(' | '));
  const w = await (await fetch(`${A}/debug/week/hi-new-series`)).json();
  console.log('WEEK at', w.row && w.row.at, (w.row && w.row.titles || []).filter((x) => /Panchayat/.test(x.title)).map((x) => JSON.stringify(x)).join(' '));
})();
