const { tokenOf } = require('./library-crypto');
const B = 'https://tamil-ott-catalogs.onrender.com';
const tok = tokenOf(process.env.TMDB_API_KEY);
const cfg = encodeURIComponent(JSON.stringify({ languages: 'ta', lib: tok }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const label = async () => ((await (await fetch(`${B}/${cfg}/stream/movie/tt0111161.json`)).json()).streams[0] || {}).title;
const saved = async () => { const r = await fetch(`https://raw.githubusercontent.com/harihara-rajan/Catlogs/prefs/hidden.json?t=${Date.now()}`); return r.ok ? (await r.json()).ids.includes('tt0111161') : `HTTP ${r.status}`; };
(async () => {
  console.log('HH before:', await label());
  const h = await fetch(`${B}/hide/${tok}/tt0111161/hide.mp4`); console.log('HH hide clip', h.status, h.headers.get('content-type'));
  console.log('HH after hide:', await label());
  await sleep(90000); console.log('HH saved on GitHub (hidden):', await saved());
  const s = await fetch(`${B}/hide/${tok}/tt0111161/show.mp4`); console.log('HH show clip', s.status);
  console.log('HH after show:', await label());
  await sleep(90000); console.log('HH saved on GitHub (still hidden?):', await saved());
  console.log('HH status', JSON.stringify((await (await fetch(`${B}/status`)).json()).hidden));
})();
