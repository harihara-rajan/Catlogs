const H = {
  ta: ['ThanthiTV','PuthiyathalaimuraiTV','SunNewsTamil','PolimerNews','News18TamilNadu','News7TamilPRIME','KalaignarSeithigal','SathiyamTV','NewsJTamil','JayaPlusNews','CaptainNewsLive','IBCTamil','BBCNewsTamil','LotusNewsTamil','RajNewsTamil','MalaimurasuTV'],
  in: ['ndtv','IndiaToday','WION','RepublicWorld','TimesNow','cnnnews18','MirrorNow','DDIndialive','firstpost','TheHinduOfficial'],
  world: ['aljazeeraenglish','dwnews','France24_en','SkyNews','abcnewsaustralia','channelnewsasia','euronews','trtworld','NBCNews','ABCNews','LiveNOWFOX','BloombergTelevision','CBSNews','BBCNews','GBNewsOnline','tvnz'],
};
const HDR = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'SOCS=CAI; CONSENT=YES+1' };
async function live(h) {
  try {
    const r = await fetch(`https://www.youtube.com/@${h}/live`, { headers: HDR });
    const s = await r.text();
    const canon = (s.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || '';
    const vid = (canon.match(/watch\?v=([\w-]{11})/) || [])[1];
    const isLive = /"isLiveNow":true/.test(s) || /"isLive":true/.test(s);
    const cid = (s.match(/"(?:channelId|externalId|browseId)":"(UC[\w-]{22})"/) || [])[1];
    const title = (s.match(/<meta name="title" content="([^"]*)"/) || [])[1] || '';
    const author = (s.match(/"author":"([^"]*)"/) || s.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || '';
    return `${r.status} ${vid ? (isLive ? 'LIVE' : 'vid ') : 'none'} ${vid || '-'} ${cid || '-'} | ${author.slice(0,30)} | ${title.slice(0,60)}`;
  } catch (e) { return 'ERR ' + e.message; }
}
(async () => {
  for (const [g, hs] of Object.entries(H)) for (const h of hs) console.log(`Y ${g} ${h.padEnd(22)} ${await live(h)}`);
})();
