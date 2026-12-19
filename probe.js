const KEY = process.env.TMDB_API_KEY;
const B = 'https://tamil-ott-catalogs.onrender.com';
async function tmdb(p, q = {}) { const u = new URL('https://api.themoviedb.org/3' + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const h = {}; if (KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`; else u.searchParams.set('api_key', KEY); return (await fetch(u, { headers: h })).json(); }
const grep = (o, re) => { const out = []; const walk = (x, path) => { if (x && typeof x === 'object') { for (const [k, v] of Object.entries(x)) walk(v, `${path}.${k}`); } else if (re.test(String(x))) out.push(`${path}=${String(x).slice(0, 80)}`); }; walk(o, ''); return out; };
(async () => {
  const f = await tmdb('/find/tt47656914', { external_source: 'imdb_id' });
  const k = (f.movie_results || [])[0];
  console.log('K tmdb', k ? `${k.id} ${k.title} lang=${k.original_language} rel=${k.release_date} poster=${!!k.poster_path} votes=${k.vote_count}` : 'NOT ON TMDB');
  const arr = await (await fetch('https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/arrivals.json')).json();
  for (const re of [/tt47656914|Killer/i, /tt32393988|Insidious/i]) { const hits = grep(arr, re); console.log('F', re, hits.length, hits.slice(0, 6).join(' || ')); }
  for (const id of ['ta-new-movie', 'en-new-movie']) {
    try { const t = await (await fetch(`${B}/debug/week/${id}`)).text(); const j = JSON.parse(t); const hits = grep(j, /Killer|Insidious|tt47656914|tt32393988/i); console.log('D', id, Object.keys(j).join(','), '|', hits.slice(0, 6).join(' || ')); } catch (e) { console.log('D', id, 'ERR', e.message); }
  }
  const ins = await tmdb('/movie/1291595');
  console.log('I insidious votes', ins.vote_count, 'pop', ins.popularity, 'lang', ins.original_language);
})();
