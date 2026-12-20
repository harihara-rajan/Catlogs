const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const st = await (await fetch(`${B}/status`)).json();
  console.log('Z status arrivals', JSON.stringify(st.arrivals).slice(0, 200));
  const j = await (await fetch(`${B}/catalog/movie/te-movie.json`)).json();
  console.log('Z te-movie Killer position', j.metas.findIndex((m) => m.id === 'tt47656914') + 1, '| top 6:', j.metas.slice(0, 6).map((m) => m.name).join(' | '));
  const d = await (await fetch(`${B}/debug/arrivals/te-movie`)).text();
  console.log('Z debug arrivals has 1885902:', d.includes('1885902'), d.length);
})();
