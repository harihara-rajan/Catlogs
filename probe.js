const { tokenOf } = require('./library-crypto');
const B = 'https://tamil-ott-catalogs.onrender.com';
const cfg = encodeURIComponent(JSON.stringify({ languages: 'ta', lib: tokenOf(process.env.TMDB_API_KEY) }));
(async () => {
  const r = await fetch(`${B}/${cfg}/stream/movie/tt45370533.json`);
  const j = await r.json();
  console.log('QS', r.status, r.headers.get('content-type'), 'cache', r.headers.get('cache-control'), 'cors', r.headers.get('access-control-allow-origin'));
  for (const s of j.streams || []) console.log('QS stream keys', Object.keys(s).join(','), '| name', s.name, '| title', s.title, '| url host', new URL(s.url).host, '| url ends', s.url.slice(-22));
  const h = await fetch(j.streams[0].url.replace('/hide.mp4', '/x.mp4')); console.log('QS bad action', h.status);
})();
