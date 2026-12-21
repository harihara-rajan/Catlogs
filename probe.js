const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
const strip = (s) => s.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
(async () => {
  let s = await (await fetch('https://ottweek.com/language/tamil', { headers: UA })).text();
  const idx = [...s.matchAll(/1680033-appa-kutty/g)].map((m) => m.index);
  console.log('OW occurrences', idx.length);
  for (const i of idx.slice(1, 3)) console.log('OWC', s.slice(i - 200, i + 1400).replace(/\s+/g, ' '));
  s = await (await fetch('https://ottweek.com/title/movie/1680033-appa-kutty', { headers: UA })).text();
  for (const m of [...s.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]) console.log('OWT-LD', m[1].replace(/\s+/g, ' ').slice(0, 900));
  console.log('OWT-TXT', strip(s).slice(0, 900));
  s = await (await fetch('https://skip.movie/tamil/appa-kutty/', { headers: UA })).text();
  for (const m of [...s.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]) console.log('SK-LD', m[1].replace(/\s+/g, ' ').slice(0, 900));
  console.log('SK-links', [...new Set([...s.matchAll(/https?:\/\/(?:www\.)?(?:imdb\.com\/title\/tt\d+|themoviedb\.org\/(?:movie|tv)\/\d+)/g)].map((m) => m[0]))].join(' '));
  console.log('SK-TXT', strip(s).slice(0, 700));
  s = await (await fetch('https://skip.movie/tamil/ott/', { headers: UA })).text();
  const j = s.indexOf('appa-kutty/'); console.log('SKL', strip(s.slice(j - 1500, j + 600)).slice(0, 900));
})();
