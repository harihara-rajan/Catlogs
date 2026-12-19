const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const j = await (await fetch(`${B}/debug/week/en-new-movie`)).json();
  const t = j.row.titles;
  console.log('X keys', Object.keys(j.row).join(','), 'n', t.length);
  console.log('X insidious', JSON.stringify(t.find((x) => /Insidious/.test(x.title))));
  console.log('X sample kept', JSON.stringify(t.slice(0, 2)));
  const reasons = {}; for (const x of t) { const r = x.reason || x.dropped || x.why || (x.kept ? 'kept' : 'other'); reasons[r] = (reasons[r] || 0) + 1; } console.log('X reasons', JSON.stringify(reasons));
})();
