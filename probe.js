const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const w = await (await fetch(`${B}/debug/week/ta-new-movie`)).json();
  console.log('VV week at', w.row.at, (w.row.titles || []).filter((x) => /Appa|Sathya/.test(x.title)).map((x) => JSON.stringify(x)).join(' ') || 'not considered', '| considered:', (w.row.titles || []).map((x) => x.title).join(', '));
  for (const r of ['ta-prime-movie', 'ta-zee5-movie']) { const d = await (await fetch(`${B}/debug/arrivals/${r}`)).json(); console.log('VV', r, JSON.stringify(d.row)); }
})();
