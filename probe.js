const A = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const w = await (await fetch(`${A}/debug/week/hi-new-series`)).json();
  console.log('W', JSON.stringify({ at: w.row.at, candidates: w.row.candidates, kept: w.row.kept, failed: w.row.failed }));
  for (const x of w.row.titles || []) console.log('T', x.kept ? 'KEEP' : 'drop', x.title, x.released, x.added, x.services.join(','), x.by);
  const a = await (await fetch(`${A}/debug/arrivals/hi-any-series`)).json();
  console.log('A', JSON.stringify(a).slice(0, 600));
})();
