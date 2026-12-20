const Q = `query($c:Country!,$l:Language!,$d:Date!,$p:[String!],$after:String){newTitles(country:$c,date:$d,first:100,after:$after,filter:{packages:$p},pageType:NEW,priceDrops:false){edges{node{... on MovieOrShow{objectType content(country:$c,language:$l){title originalReleaseYear externalIds{imdbId tmdbId}}} ... on Season{objectType show{content(country:$c,language:$l){title externalIds{imdbId tmdbId}}}}} newOffer(platform:WEB){monetizationType package{clearName}}} pageInfo{hasNextPage endCursor}}}`;
(async () => {
  for (const d of ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']) for (const p of ['prv', 'zee']) {
    let after = null, all = [];
    for (let i = 0; i < 5; i++) {
      const r = await fetch('https://apis.justwatch.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: Q, variables: { c: 'IN', l: 'en', d, p: [p], after } }) });
      const j = await r.json(); if (j.errors) { console.log('E', JSON.stringify(j.errors).slice(0, 200)); break; }
      all.push(...j.data.newTitles.edges); if (!j.data.newTitles.pageInfo.hasNextPage) break; after = j.data.newTitles.pageInfo.endCursor;
    }
    const noIds = all.filter((e) => { const c = e.node.content || (e.node.show && e.node.show.content); return c && !c.externalIds.tmdbId; });
    const hit = all.filter((e) => { const c = e.node.content || (e.node.show && e.node.show.content); return c && /appa|kutty|sathya|savith/i.test(c.title); });
    console.log('N', d, p, 'total', all.length, 'withoutTmdb', noIds.length, noIds.slice(0, 5).map((e) => (e.node.content || e.node.show.content).title).join(' | '), '| match:', hit.map((e) => { const c = e.node.content || e.node.show.content; return `${c.title} tmdb=${c.externalIds.tmdbId} imdb=${c.externalIds.imdbId}`; }).join(' ; ') || '-');
  }
})();
