const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  const st = await (await fetch(`${B}/status?x=${Date.now()}`)).text();
  console.log('VV', st.slice(0, 1500));
  const d = await (await fetch(`${B}/debug/arrivals/ta-prime-movie`)).text();
  console.log('VV debug', d.slice(0, 600));
})();
