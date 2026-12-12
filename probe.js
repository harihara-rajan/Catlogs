const B = 'https://tamil-ott-catalogs.onrender.com';
const cfg = encodeURIComponent(JSON.stringify({ languages: 'ta,ml,hi,te,docs,en-in,en-us,ta-dub,news' }));
(async () => {
  for (const u of [`${B}/${cfg}/stream/tv/ottnews%3AUCNye-wNBqNL5ZzHSJj3l8Bg.json`, `${B}/${cfg}/meta/tv/ottnews%3AUCNye-wNBqNL5ZzHSJj3l8Bg.json`, `${B}/stream/tv/ottnews%3AUCNye-wNBqNL5ZzHSJj3l8Bg.json`]) {
    const r = await fetch(u); console.log('P', r.status, r.headers.get('access-control-allow-origin'), (await r.text()).slice(0, 160));
  }
})();
