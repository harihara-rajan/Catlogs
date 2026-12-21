const B = 'https://tamil-ott-catalogs.onrender.com';
const IDS = { 'Appa Kutty': 'tt41687980', 'Sathyavan Savithiri': 'tt38123579' };
(async () => {
  for (let round = 0; round < 3; round++) {
    const out = [];
    for (const row of ['ta-new-movie', 'ta-prime-movie', 'ta-zee5-movie']) {
      const j = await (await fetch(`${B}/catalog/movie/${row}.json`)).json();
      out.push(`${row}: ` + Object.entries(IDS).map(([n, tt]) => { const m = j.metas.find((x) => x.id === tt); return `${n}=${m ? `#${j.metas.indexOf(m) + 1}${/[?&]n=/.test(m.poster) ? ' NEW' : ''}` : '-'}`; }).join(', '));
    }
    console.log('VV', round, out.join(' | '));
    if (out.join().split('#').length > 4) break;
    await new Promise((r) => setTimeout(r, 70000));
  }
  const st = await (await fetch(`${B}/status`)).json();
  console.log('VV status ok', st.ok, 'problems', JSON.stringify(st.problems), 'warnings', JSON.stringify(st.warnings), 'announced', JSON.stringify(st.announced));
})();
