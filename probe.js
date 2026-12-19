const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  await new Promise((r) => setTimeout(r, 20000));
  const j = await (await fetch(`${B}/catalog/movie/en-new-movie.json`)).json();
  console.log('E en-new-movie', j.metas.length, '|', j.metas.map((m) => m.name).join(' | '));
})();
