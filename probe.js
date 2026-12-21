const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const st = await (await fetch(`${B}/status?x=${Date.now()}`)).json();
  console.log('VV status arrivals', st.arrivals, 'version', st.version, 'upSince', st.upSince, 'announced', JSON.stringify(st.announced), 'warnings', JSON.stringify(st.warnings));
  const raw = await (await fetch(`https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/arrivals.json?t=${Math.floor(Date.now() / 600000)}`)).json();
  console.log('VV raw generatedAt', raw.generatedAt, 'announced', !!raw.announced);
})();
