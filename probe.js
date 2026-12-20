const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  for (let i = 0; i < 6; i++) {
    const j = await (await fetch(`${B}/catalog/movie/te-movie.json?x=${Date.now()}`)).json();
    const pos = j.metas.findIndex((m) => m.id === 'tt47656914');
    if (pos >= 0 || i === 5) { console.log('Z te-movie Killer position', pos + 1, '| top 5:', j.metas.slice(0, 5).map((m) => m.name).join(' | ')); break; }
    await new Promise((r) => setTimeout(r, 60000));
  }
})();
