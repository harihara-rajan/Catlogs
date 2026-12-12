const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const c = await (await fetch(`${B}/catalog/tv/news-world.json`)).json();
  console.log('L catalog', c.metas.length, c.metas[0].name, c.metas[0].poster);
  const img = await fetch(c.metas[0].poster); console.log('L card', img.status, img.headers.get('content-type'), (await img.arrayBuffer()).byteLength);
  const s = await (await fetch(`${B}/stream/tv/${c.metas[0].id}.json`)).json(); console.log('L stream', JSON.stringify(s));
  const r = await fetch(`https://www.youtube.com/channel/${c.metas[0].id.split(':')[1]}/live`, { redirect: 'manual' }); console.log('L yt', r.status);
  const m = await (await fetch(`${B}/manifest.json`)).json(); console.log('L manifest', m.version, JSON.stringify(m.resources));
})();
