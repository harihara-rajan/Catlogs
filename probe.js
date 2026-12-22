const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
(async () => {
  for (const ua of [UA, { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' }]) {
    const r = await fetch('https://ottweek.com/language/tamil', { headers: ua });
    const s = await r.text();
    const title = (s.match(/<title>([^<]*)/) || [])[1];
    console.log('OW', ua['User-Agent'].slice(0, 20), r.status, 'len', s.length, 'title', title, 'evp-id', (s.match(/data-evp-id/g) || []).length, 'tmdb links', (s.match(/\/title\/movie\/\d+/g) || []).length, 'cf', /cf-chl|challenge-platform|Just a moment/i.test(s), 'server', r.headers.get('server'));
    if (!(s.match(/data-evp-id/g) || []).length) { const i = s.indexOf('appa-kutty'); console.log('OWX', i, i > 0 ? s.slice(i - 400, i + 200).replace(/\s+/g, ' ') : s.slice(0, 300).replace(/\s+/g, ' ')); }
  }
})();
