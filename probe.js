const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const st = await (await fetch(`${B}/status`)).json();
  console.log('VQ now', new Date().toISOString(), 'server arrivals', st.arrivals, 'announced', JSON.stringify(st.announced));
  await fetch(`${B}/catalog/movie/ta-new-movie.json`); await new Promise((r) => setTimeout(r, 40000));
  const w = await (await fetch(`${B}/debug/week/ta-new-movie`)).json();
  console.log('VQ week at', w.row.at, (w.row.titles || []).filter((x) => /Appa|Sathya/.test(x.title)).map((x) => JSON.stringify(x)).join(' ') || 'not considered', '| considered:', (w.row.titles || []).map((x) => x.title).join(', '));
  const j = await (await fetch(`${B}/catalog/movie/ta-new-movie.json`)).json();
  console.log('VQ row', j.metas.map((m) => m.name).join(' | '));
})();
