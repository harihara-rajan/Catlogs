const K = process.env.WATCHMODE_API_KEY;
const W = async (p, q = {}) => { const u = new URL('https://api.watchmode.com/v1' + p); u.searchParams.set('apiKey', K); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); const r = await fetch(u); const t = await r.text(); try { return { s: r.status, j: JSON.parse(t), h: r.headers.get('x-account-quota-used') + '/' + r.headers.get('x-account-quota') }; } catch { return { s: r.status, j: t.slice(0, 200) }; } };
(async () => {
  if (!K) { console.log('WM no key in env'); return; }
  const src = await W('/sources/', { regions: 'IN' });
  console.log('WM sources status', src.s, 'quota', src.h);
  const list = Array.isArray(src.j) ? src.j : [];
  console.log('WM IN subscription/free sources:', list.filter((x) => ['sub', 'free'].includes(x.type)).map((x) => `${x.id}:${x.name}`).join(' | '));
  for (const [name, tt] of [['Appa Kutty', 'tt41687980'], ['Sathyavan Savithiri', 'tt38123579'], ['Killer', 'tt47656914'], ['AOT', 'tt33044571'], ['O.M', 'tt34515768']]) {
    const s = await W('/search/', { search_field: 'imdb_id', search_value: tt });
    const hit = s.j && s.j.title_results && s.j.title_results[0];
    if (!hit) { console.log('WM', name, 'search status', s.s, 'not in Watchmode', JSON.stringify(s.j).slice(0, 120)); continue; }
    const so = await W(`/title/${hit.id}/sources/`, { regions: 'IN' });
    const offers = Array.isArray(so.j) ? so.j : [];
    console.log('WM', name, `wm=${hit.id} tmdb=${hit.tmdb_id}`, 'IN sources:', [...new Set(offers.map((o) => `${o.name}:${o.type}`))].join(' ') || 'none', 'quota', so.h);
  }
})();
