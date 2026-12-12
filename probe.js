const IDS = { ThanthiTV:'UC-JFyL0zDFOsPMpuWu39rPA', Puthiya:'UCmyKnNRH0wH-r8I-ceP-dsg', SunNews:'UCYlh4lH762HvHt6mmiecyWQ', Polimer:'UC8Z-VjXBtDJTvq6aqkIskPg', News18TN:'UCat88i6_rELqI_prwvjspRA', NDTV:'UCZFMm1mMw0F81Z37aaEzTUA', IndiaToday:'UCYPvAwZP8pZhSMW8qs7cVCw', WION:'UC_gUM8rL-Lrg6O3adPW9K1g', AJE:'UCNye-wNBqNL5ZzHSJj3l8Bg', DW:'UCknLrEdhRCp1aegoMqRaCZg', Sky:'UCoMdktPbSTixAyNGwb-UYkQ', F24:'UCQfwfsi5VrQ8yKZ-UWmAEFg' };
const HDR = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'SOCS=CAI; CONSENT=YES+1' };
(async () => {
  // what does /live look like?
  const s0 = await (await fetch('https://www.youtube.com/channel/UCNye-wNBqNL5ZzHSJj3l8Bg/live', { headers: HDR })).text();
  console.log('D len', s0.length, 'title', (s0.match(/<title>([^<]*)/)||[])[1], 'robot', /confirm you.re not a bot/i.test(s0), 'vids', [...new Set((s0.match(/"videoId":"([\w-]{11})"/g)||[]))].slice(0,5).join(' '), 'live', (s0.match(/"isLive(?:Now|Content)?":\w+/g)||[]).slice(0,4).join(' '));
  for (const [n, id] of Object.entries(IDS)) {
    const out = [];
    try { const s = await (await fetch(`https://www.youtube.com/embed/live_stream?channel=${id}`, { headers: HDR })).text();
      out.push('embed=' + ((s.match(/"videoId":"([\w-]{11})"/) || s.match(/<link rel="canonical" href="[^"]*v=([\w-]{11})/) || [])[1] || '-'), 'embLive=' + /"isLive(?:Now)?":true/.test(s)); } catch (e) { out.push('embErr'); }
    try { const s = await (await fetch(`https://www.youtube.com/channel/${id}/live`, { headers: HDR })).text();
      const v = (s.match(/"videoDetails":\{"videoId":"([\w-]{11})"/) || [])[1]; out.push('page=' + (v || '-'), 'pageLive=' + /"isLiveContent":true/.test(s) + '/' + /"isLiveNow":true/.test(s)); } catch (e) { out.push('pageErr'); }
    try { const s = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)).text();
      out.push('rss=' + ((s.match(/<yt:videoId>([\w-]{11})/) || [])[1] || '-')); } catch (e) { out.push('rssErr'); }
    console.log('E', n.padEnd(10), out.join(' '));
  }
})();
