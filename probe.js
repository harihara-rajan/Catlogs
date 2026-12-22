const B = 'https://tamil-ott-catalogs.onrender.com';
const IDS = { 'Appa Kutty': 'tt41687980', 'Sathyavan Savithiri': 'tt38123579' };
const rows = ['ta-new-movie', 'ta-prime-movie', 'ta-zee5-movie'];
(async () => {
  for (let round = 0; round < 4; round++) {
    const out = [];
    for (const row of rows) { const j = await (await fetch(`${B}/catalog/movie/${row}.json`)).json(); out.push(`${row}: ` + Object.entries(IDS).map(([n, tt]) => { const i = j.metas.findIndex((x) => x.id === tt); return `${n}=${i >= 0 ? '#' + (i + 1) : '-'}`; }).join(', ')); }
    console.log('VV', round, out.join(' | '));
    if (out.join().split('#').length > 4) break;
    await new Promise((r) => setTimeout(r, 50000));
  }
})();
