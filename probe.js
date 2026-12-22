const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
(async () => {
  const s = await (await fetch('https://ottweek.com/language/tamil', { headers: UA })).text();
  for (const id of ['1680033', '1540824']) { const i = s.indexOf(`data-evp-id="${id}"`); console.log('OW', id, i >= 0 ? 'listed: ' + (s.slice(i, i + 3000).match(/<time dateTime="([^"]+)"/) || [])[1] : 'NOT listed'); }
  const weeks = [...new Set([...s.matchAll(/href="(\/language\/tamil[^"]*)"/g)].map((m) => m[1]))]; console.log('OW week links', weeks.slice(0, 10).join(' '));
  const sk = await (await fetch('https://skip.movie/tamil/ott/', { headers: UA })).text();
  console.log('SK appa', /appa-kutty/.test(sk), 'sathya', /sathyavan-savithiri/.test(sk));
})();
