const B = 'https://tamil-ott-catalogs.onrender.com';
const IDS = ['UCNye-wNBqNL5ZzHSJj3l8Bg', 'UC-JFyL0zDFOsPMpuWu39rPA', 'UCZFMm1mMw0F81Z37aaEzTUA', 'UCmyKnNRH0wH-r8I-ceP-dsg', 'UCknLrEdhRCp1aegoMqRaCZg'];
(async () => {
  for (const id of IDS) {
    const s = await (await fetch(`${B}/stream/tv/ottnews:${id}.json`)).json();
    console.log('S', id, JSON.stringify(s.streams.map((x) => x.ytId ? `ytId=${x.ytId} ${x.title.slice(0, 50)}` : (x.externalUrl || '').slice(0, 60))));
  }
})();
