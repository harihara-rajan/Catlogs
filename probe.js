const B = 'https://tamil-ott-catalogs.onrender.com';
const IDS = { 'Appa Kutty': 'tt41687980', 'Sathyavan Savithiri': 'tt38123579' };
const rows = ['ta-new-movie', 'ta-prime-movie', 'ta-zee5-movie'];
(async () => {
  for (const r of rows) await fetch(`${B}/catalog/movie/${r}.json`);
  await new Promise((r) => setTimeout(r, 45000));
  const out = [];
  for (const row of rows) {
    const j = await (await fetch(`${B}/catalog/movie/${row}.json`)).json();
    out.push(`${row}: ` + Object.entries(IDS).map(([n, tt]) => { const m = j.metas.find((x) => x.id === tt); return `${n}=${m ? `#${j.metas.indexOf(m) + 1}${/[?&]n=/.test(m.poster) ? ' NEW' : ''}` : '-'}`; }).join(', '));
  }
  console.log('VV', out.join(' | '));
  const w = await (await fetch(`${B}/debug/week/ta-new-movie`)).json();
  console.log('VV week at', w.row.at, (w.row.titles || []).filter((x) => /Appa|Sathya/.test(x.title)).map((x) => JSON.stringify(x)).join(' ') || 'not considered');
})();
