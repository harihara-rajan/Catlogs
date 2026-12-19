const B = 'https://tamil-ott-catalogs.onrender.com';
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const WANT = { 'Ramayana: Rise of a Legend': 'tt27988879', 'ENE Repeat': 'tt37501891', 'Chor Nikal Ke Bhaga 2': 'tt38354266', 'O.M: Operation Mole': 'tt34515768', 'Appa Kutty': 'tt41687980', 'Sathyavan Savithiri': 'tt38123579', 'Aakasamlo Oka Tara (AOT)': 'tt33044571', 'Melcow Pondicherry': 'tt41296534', 'Insidious: Out of the Further': 'tt32393988', 'Killer': null };
(async () => {
  const rows = {};
  const ids = ['ta-new-movie', 'ml-new-movie', 'en-new-movie', 'hi-movie', 'te-movie', 'ta-prime-movie', 'ta-zee5-movie', 'ta-netflix-movie', 'ml-jiohotstar-movie', 'en-us-netflix-movie', 'en-in-netflix-movie', 'te-any-movie', 'hi-any-movie'];
  for (const id of ids) { try { const j = await (await fetch(`${B}/catalog/movie/${id}.json`)).json(); rows[id] = j.metas || []; } catch { rows[id] = []; } }
  console.log('A ta-new-movie =', rows['ta-new-movie'].map((m) => m.name).join(' | '));
  console.log('A ml-new-movie =', rows['ml-new-movie'].map((m) => m.name).join(' | '));
  console.log('A en-new-movie =', rows['en-new-movie'].map((m) => m.name).join(' | '));
  for (const [t, tt] of Object.entries(WANT)) {
    const where = Object.entries(rows).filter(([, v]) => v.some((m) => (tt && m.id === tt) || (!tt && /^killer$/i.test(m.name)))).map(([k, v]) => `${k}#${v.findIndex((m) => (tt && m.id === tt) || (!tt && /^killer$/i.test(m.name))) + 1}`);
    console.log('W', t.padEnd(30), where.join(' ') || 'NOT IN ROWS');
  }
  const q = `query($c:Country!,$l:Language!,$f:TitleFilter){popularTitles(country:$c,first:3,filter:$f){edges{node{objectType ... on MovieOrShow{content(country:$c,language:$l){title originalReleaseYear externalIds{imdbId}} offers(country:$c,platform:WEB){monetizationType package{clearName}}}}}}}`;
  for (const [s, c] of [['Appa Kutty', 'IN'], ['Sathyavan Savithiri', 'IN'], ['Aakasamlo Oka Tara', 'IN'], ['Killer 2026', 'IN'], ['Insidious Out of the Further', 'IN'], ['Insidious Out of the Further', 'US'], ['Ramayana Rise of a Legend', 'IN'], ['Akshaya Patra', 'IN']]) {
    const r = await fetch('https://apis.justwatch.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { c, l: 'en', f: { searchQuery: s } } }) });
    const j = await r.json();
    for (const e of ((j.data && j.data.popularTitles.edges) || []).slice(0, 2)) console.log('J', c, s.padEnd(28), '->', e.node.content.title, e.node.content.originalReleaseYear, e.node.content.externalIds.imdbId, [...new Set((e.node.offers || []).map((o) => `${o.package.clearName}:${o.monetizationType}`))].join(' ') || 'no offers');
  }
  const arr = await (await fetch('https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/arrivals.json')).json();
  console.log('G arrivals generatedAt', arr.generatedAt);
})();
