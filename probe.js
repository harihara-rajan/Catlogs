(async () => {
  const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
  const s = await (await fetch('https://skip.movie/telugu/ott/', { headers: UA })).text();
  const urls = [...s.matchAll(/"url":"(https:\/\/skip\.movie\/telugu\/[^"]+)"/g)].map((m) => m[1]);
  console.log('SK telugu', urls.length, urls.slice(0, 12).join(' '));
  console.log('SK aot?', urls.filter((u) => /aot|aakasam|tara/.test(u)).join(' ') || 'none', '| nanna?', urls.filter((u) => /nanna|kutty/.test(u)).join(' ') || 'none');
})();
