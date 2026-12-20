const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  for (const id of ['te-new-movie', 'te-movie']) {
    const t = await (await fetch(`${B}/debug/week/${id}`)).text();
    let j; try { j = JSON.parse(t); } catch { console.log('QQ', id, t.slice(0, 150)); continue; }
    const titles = (j.row && j.row.titles) || [];
    console.log('QQ', id, 'at', j.row && j.row.at, 'n', titles.length, 'killer:', JSON.stringify(titles.find((x) => /Killer/i.test(x.title)) || null));
  }
})();
