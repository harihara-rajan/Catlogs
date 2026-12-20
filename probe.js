const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const j = await (await fetch(`${B}/catalog/movie/te-movie.json`)).json();
  console.log('QQ now', new Date().toISOString(), 'Killer position', j.metas.findIndex((m) => m.id === 'tt47656914') + 1, '| top 6:', j.metas.slice(0, 6).map((m) => m.name).join(' | '));
  const t = await (await fetch(`${B}/debug/week/te-new-movie`)).json();
  console.log('QQ week at', t.row.at, JSON.stringify(t.row.titles.find((x) => /Killer/i.test(x.title)) || null));
})();
