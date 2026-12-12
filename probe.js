const HDR = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'SOCS=CAI; CONSENT=YES+1' };
(async () => {
  for (const h of ['news7tamil', 'newstamil24x7tv']) {
    const s = await (await fetch(`https://www.youtube.com/@${h}`, { headers: HDR })).text();
    const ids = [...new Set([...s.matchAll(/"(?:externalId|channelId|browseId)":"(UC[\w-]{22})"/g)].map((m) => m[1]))].slice(0, 4);
    const canon = (s.match(/<link rel="canonical" href="[^"]*\/channel\/(UC[\w-]{22})"/) || [])[1];
    for (const id of [...new Set([canon, ...ids].filter(Boolean))]) {
      const r = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)).text();
      console.log('H', h, id, id === canon ? 'canonical' : '', '->', (r.match(/<author>\s*<name>([^<]*)/) || [])[1], (r.match(/<published>([^<]*)/g) || [])[1]);
    }
  }
})();
