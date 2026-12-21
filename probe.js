const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
(async () => {
  for (const host of ['https://ottweek.com', 'https://skip.movie', 'https://cinebuds.com']) {
    try { const r = await fetch(`${host}/robots.txt`, { headers: UA }); const t = await r.text(); console.log('RB', host, r.status, t.replace(/\s+/g, ' ').slice(0, 300)); } catch (e) { console.log('RB', host, 'ERR', e.message); }
  }
  for (const u of ['https://ottweek.com/language/tamil', 'https://skip.movie/tamil/ott/', 'https://cinebuds.com/tamil-movies-digital-release-dates/']) {
    try {
      const r = await fetch(u, { headers: UA }); const s = await r.text();
      const ld = [...s.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      const next = /__NEXT_DATA__/.test(s), nuxt = /__NUXT__/.test(s);
      console.log('PG', u, r.status, 'len', s.length, 'ldjson', ld.length, 'next', next, 'nuxt', nuxt);
      for (const l of ld.slice(0, 3)) console.log('LD', u.split('/')[2], l.replace(/\s+/g, ' ').slice(0, 700));
      const i = s.indexOf('Appa Kutty'); console.log('HT', u.split('/')[2], i, i >= 0 ? s.slice(Math.max(0, i - 500), i + 400).replace(/\s+/g, ' ') : '');
    } catch (e) { console.log('PG', u, 'ERR', e.message); }
  }
})();
