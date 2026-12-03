const A = 'https://tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const [t, id] of [['movie', 'ta-new-movie'], ['series', 'ta-new-series']]) {
    const c = await (await fetch(`${A}/catalog/${t}/${id}.json`)).json(); await sleep(15000);
    const c2 = await (await fetch(`${A}/catalog/${t}/${id}.json`)).json();
    const w = await (await fetch(`${A}/debug/week/${id}`)).json();
    console.log(`ROW ${id}: ${c2.metas.map((m) => m.name).join(' | ')}  (built ${w.row.at}, candidates ${w.row.candidates}, kept ${w.row.kept}, failed ${w.row.failed})`);
    for (const x of w.row.titles || []) console.log(`T ${x.kept ? 'KEEP' : 'drop'} ${x.title} rel ${x.released} added ${x.added}${x.bulk ? ' bulk' : ''} ${x.services.join(',')} [${x.by}]`);
  }
  const s = await (await fetch(`${A}/status`)).json();
  console.log('S', JSON.stringify({ ok: s.ok, arrivals: s.arrivals, record: s.serviceRecord, problems: s.problems }));
})();
