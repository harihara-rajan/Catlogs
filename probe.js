const B = 'https://tamil-ott-catalogs.onrender.com';
const cfg = encodeURIComponent(JSON.stringify({ languages: 'ta,ml,hi,te,docs,en-in,en-us,ta-dub,news' }));
(async () => {
  for (const u of [`${B}/${cfg}/stream/tv/ottnews:UCNye-wNBqNL5ZzHSJj3l8Bg.json`, `${B}/${cfg}/meta/tv/ottnews:UCNye-wNBqNL5ZzHSJj3l8Bg.json`, `${B}/${cfg}/catalog/tv/news-ta.json`]) {
    const r = await fetch(u); console.log('L', r.status, (await r.text()).slice(0, 200));
  }
})();
