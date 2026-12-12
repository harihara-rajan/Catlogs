const IDS = ['UCNye-wNBqNL5ZzHSJj3l8Bg', 'UC-JFyL0zDFOsPMpuWu39rPA', 'UCZFMm1mMw0F81Z37aaEzTUA', 'UCknLrEdhRCp1aegoMqRaCZg', 'UCmyKnNRH0wH-r8I-ceP-dsg'];
(async () => {
  for (const id of IDS) {
    const u = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/channel/${id}/live`)}`;
    try { const r = await fetch(u); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
      console.log('O', id, r.status, (String(j.html || '').match(/embed\/([\w-]{11})/) || [])[1] || '-', (j.title || t).slice(0, 70)); }
    catch (e) { console.log('O', id, 'ERR', e.message); }
  }
})();
