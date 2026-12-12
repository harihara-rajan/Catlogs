const IDS = 'UC-JFyL0zDFOsPMpuWu39rPA UCmyKnNRH0wH-r8I-ceP-dsg UCYlh4lH762HvHt6mmiecyWQ UC8Z-VjXBtDJTvq6aqkIskPg UCat88i6_rELqI_prwvjspRA UC2f4w_ppqHplvjiNaoTAK9w UC2ziCMHFPWkFHjocUMXT__Q UCOP4Gbw-T1ofcW8vyL89ZDw UCZinho9wu3iAeRpUXvAMzBQ UCZ6QU2PN20QmAjrIfBRmmEw UC1mkFVHzP87YQ87PSMxo9MQ UCZFMm1mMw0F81Z37aaEzTUA UCYPvAwZP8pZhSMW8qs7cVCw UC_gUM8rL-Lrg6O3adPW9K1g UCwqusr8YDwM-3mEYTDeJHzw UC6RJ7-PaXg6TIH2BzZfTV7w UCef1-8eOpJgud7szVPlZQAQ UCWCEYVwSqr7Epo6sSCfUgiw UCNye-wNBqNL5ZzHSJj3l8Bg UCknLrEdhRCp1aegoMqRaCZg UCQfwfsi5VrQ8yKZ-UWmAEFg UCoMdktPbSTixAyNGwb-UYkQ UCVgO39Bk5sMo66-6o6Spn6Q UC83jt4dlz1Gjl58fzQrrKZg UCSrZ3UV4jOidv8ppoVuvW9Q UC7fWeaHhqgM4Ry-RMpM2YYw UCeY0bbntWzzVIaj2z3QigXg UCBi2mrWuNuyYy4gbM6fU18Q UCJg9wBPyKMNA5sRDnvzmkdg UC8p1vwvWtl6T73JiExfWs1g UCIALMKvObZNtJ6AmdCLP7Lg UCvJJ_dzjViJCoLf5uKUTwoA UCcyq283he07B7_KUX07mmtA'.split(' ');
(async () => {
  for (const id of IDS) {
    try { const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`); const s = await r.text();
      const name = (s.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || '-';
      const last = (s.match(/<entry>[\s\S]*?<published>([^<]*)<\/published>/) || [])[1] || '-';
      console.log('R', id, r.status, last.slice(0, 10), name);
    } catch (e) { console.log('R', id, 'ERR', e.message); }
  }
})();
