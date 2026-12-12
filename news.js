// Live news: rows of news channels that stream live on their own official YouTube channels
// (Tamil, Indian English, world). Each channel is a Stremio "tv" item; opening it offers
// "Open live in YouTube", a link to youtube.com/channel/<id>/live, which YouTube itself sends to
// whatever that channel is streaming live right now (so nothing here has to track the streams).
//
// Optional: with a YouTube Data API key (YOUTUBE_API_KEY, free from Google Cloud), the addon also
// looks up the live video through the official API when a channel is opened, and offers playing
// it right inside Stremio. One lookup per channel at most every 20 minutes, so a free key's daily
// quota is plenty.

const path = require('path');
const sharp = require('sharp');
const opentype = require('opentype.js');
const { cached } = require('./cache');

const font = opentype.loadSync(path.join(__dirname, 'assets', 'Inter-Bold.otf'));
const PREFIX = 'ottnews:';
const DESIGN = 1; // bump when the card drawing changes
const YT_KEY = process.env.YOUTUBE_API_KEY || '';

// Channel ids checked against each channel's own YouTube feed (December 2026).
const GROUPS = [
  { key: 'ta', name: 'Tamil News', colors: ['#6D4AFF', '#B248D8'], channels: [
    ['UC-JFyL0zDFOsPMpuWu39rPA', 'Thanthi TV'],
    ['UCmyKnNRH0wH-r8I-ceP-dsg', 'Puthiya Thalaimurai'],
    ['UCYlh4lH762HvHt6mmiecyWQ', 'Sun News'],
    ['UC8Z-VjXBtDJTvq6aqkIskPg', 'Polimer News'],
    ['UCat88i6_rELqI_prwvjspRA', 'News18 Tamil Nadu'],
    ['UCGyZswzm4G-wEfRQHgMSAuw', 'News7 Tamil'],
    ['UCtbo6_eDG7zEtaOtcSltJkA', 'NewsTamil 24x7'],
    ['UC2ziCMHFPWkFHjocUMXT__Q', 'Sathiyam News'],
    ['UCOP4Gbw-T1ofcW8vyL89ZDw', 'Jaya Plus'],
    ['UC1mkFVHzP87YQ87PSMxo9MQ', 'Raj News Tamil'],
    ['UCZinho9wu3iAeRpUXvAMzBQ', 'IBC Tamil'],
  ] },
  { key: 'in', name: 'English News · India', colors: ['#E8590C', '#FF6B5A'], channels: [
    ['UCZFMm1mMw0F81Z37aaEzTUA', 'NDTV'],
    ['UCYPvAwZP8pZhSMW8qs7cVCw', 'India Today'],
    ['UC_gUM8rL-Lrg6O3adPW9K1g', 'WION'],
    ['UC6RJ7-PaXg6TIH2BzZfTV7w', 'Times Now'],
    ['UCef1-8eOpJgud7szVPlZQAQ', 'CNN-News18'],
    ['UCwqusr8YDwM-3mEYTDeJHzw', 'Republic World'],
    ['UCWCEYVwSqr7Epo6sSCfUgiw', 'Mirror Now'],
  ] },
  { key: 'world', name: 'World News', colors: ['#1864AB', '#0CA678'], channels: [
    ['UCNye-wNBqNL5ZzHSJj3l8Bg', 'Al Jazeera English'],
    ['UCknLrEdhRCp1aegoMqRaCZg', 'DW News'],
    ['UCQfwfsi5VrQ8yKZ-UWmAEFg', 'France 24 English'],
    ['UCoMdktPbSTixAyNGwb-UYkQ', 'Sky News'],
    ['UC83jt4dlz1Gjl58fzQrrKZg', 'CNA'],
    ['UCVgO39Bk5sMo66-6o6Spn6Q', 'ABC News Australia'],
    ['UCSrZ3UV4jOidv8ppoVuvW9Q', 'Euronews'],
    ['UC7fWeaHhqgM4Ry-RMpM2YYw', 'TRT World'],
    ['UCeY0bbntWzzVIaj2z3QigXg', 'NBC News NOW'],
    ['UCBi2mrWuNuyYy4gbM6fU18Q', 'ABC News Live'],
    ['UC8p1vwvWtl6T73JiExfWs1g', 'CBS News'],
    ['UCJg9wBPyKMNA5sRDnvzmkdg', 'LiveNOW from FOX'],
    ['UCIALMKvObZNtJ6AmdCLP7Lg', 'Bloomberg TV'],
  ] },
];

const CHANNELS = new Map();
for (const g of GROUPS) for (const [id, name] of g.channels) CHANNELS.set(id, { id, name, group: g });

// Row ids: news-ta, news-in, news-world (type "tv").
const ROWS = GROUPS.map((g) => ({ id: `news-${g.key}`, type: 'tv', name: `📺 ${g.name}`, group: g }));

let publicBase = '';
const card = (c) => `${publicBase}/news-card/${DESIGN}/${c.id}.png`;

function metaPreview(c) {
  return {
    id: PREFIX + c.id,
    type: 'tv',
    name: c.name,
    poster: card(c),
    posterShape: 'landscape',
    description: `${c.name} live, from its official YouTube channel.`,
  };
}

function catalog(rowId) {
  const row = ROWS.find((r) => r.id === rowId);
  if (!row) return null;
  return { metas: row.group.channels.map(([id]) => metaPreview(CHANNELS.get(id))), cacheMaxAge: 24 * 3600 };
}

function channelOf(id) {
  return id && id.startsWith(PREFIX) ? CHANNELS.get(id.slice(PREFIX.length)) : null;
}

// The API returns titles with HTML entities (Women&#39;s).
const unescape = (t) => String(t).replace(/&(#\d+|#x[\da-f]+|amp|quot|lt|gt|apos);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  return { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'" }[e.toLowerCase()];
});

// The channel's current live video through the official YouTube Data API (only with a key).
function liveVideo(c) {
  if (!YT_KEY) return Promise.resolve(null);
  return cached(`yt-live:${c.id}`, 20 * 60 * 1000, async () => {
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    Object.entries({ part: 'snippet', channelId: c.id, eventType: 'live', type: 'video', order: 'date', maxResults: '1', key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
    const res = await fetch(u, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`YouTube API HTTP ${res.status}`);
    const j = await res.json();
    const it = (j.items || [])[0];
    return it ? { id: it.id.videoId, title: unescape(it.snippet.title) } : null;
  }).catch((e) => {
    console.error(`live lookup for ${c.name} failed:`, e.message);
    return null;
  });
}

async function meta(id) {
  const c = channelOf(id);
  if (!c) return null;
  const live = await liveVideo(c);
  return {
    meta: {
      ...metaPreview(c),
      background: card(c),
      logo: undefined,
      description: live ? `🔴 Live now: ${live.title}` : metaPreview(c).description,
      behaviorHints: { defaultVideoId: id },
      // Stremio's TV app ignores YouTube streams but plays YouTube trailers, so the live video is
      // also offered as the "trailer" (both the current and the older field).
      ...(live ? { trailerStreams: [{ ytId: live.id, title: live.title }], trailers: [{ source: live.id, type: 'Trailer' }] } : {}),
    },
    cacheMaxAge: 600,
  };
}

async function streams(id) {
  const c = channelOf(id);
  if (!c) return null;
  const live = await liveVideo(c);
  const out = [];
  if (live) {
    out.push({ ytId: live.id, name: '▶ Play here', title: live.title, description: live.title });
    out.push({ externalUrl: `https://www.youtube.com/watch?v=${live.id}`, name: 'YouTube', title: 'Open in the YouTube app', description: 'Open in the YouTube app' });
  } else {
    out.push({ externalUrl: `https://www.youtube.com/channel/${c.id}/live`, name: 'YouTube', title: `Watch ${c.name} live in YouTube`, description: `Watch ${c.name} live in YouTube` });
  }
  return { streams: out, cacheMaxAge: 600 };
}

// --- Cards: 16:9, the channel's name on its group's colours, with a red LIVE chip. ---
const W = 640;
const H = 360;
const made = new Map();
const textPath = (s, x, y, size, fill) => `<path fill="${fill}" d="${font.getPath(s, x, y, size).toPathData(1)}"/>`;
const width = (s, size) => font.getAdvanceWidth(s, size);

// Splits a long name over two lines at the space nearest the middle.
function lines(name, size) {
  if (width(name, size) <= W - 80 || !name.includes(' ')) return [name];
  const words = name.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const w = Math.max(width(a, size), width(b, size));
    if (!best || w < best.w) best = { w, parts: [a, b] };
  }
  return best.parts;
}

function svgFor(c) {
  const [c1, c2] = c.group.colors;
  let size = 64;
  let parts = lines(c.name, size);
  while (parts.some((p) => width(p, size) > W - 80) && size > 30) {
    size -= 2;
    parts = lines(c.name, size);
  }
  const lh = size * 1.15;
  const top = H / 2 - ((parts.length - 1) * lh) / 2 + size * 0.36;
  const name = parts.map((p, i) => textPath(p, (W - width(p, size)) / 2, top + i * lh, size, '#FFFFFF')).join('');
  const chipText = 'LIVE';
  const cs = 22;
  const cw = width(chipText, cs) + 52;
  const label = c.group.name.toUpperCase();
  const ls = 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <radialGradient id="v" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <rect width="${W}" height="${H}" fill="url(#v)"/>
    <rect x="24" y="24" rx="18" width="${cw}" height="40" fill="#E03131"/>
    <circle cx="46" cy="44" r="7" fill="#FFFFFF"/>
    ${textPath(chipText, 62, 44 + cs * 0.36, cs, '#FFFFFF')}
    ${name}
    ${textPath(label, (W - width(label, ls)) / 2, H - 30, ls, 'rgba(255,255,255,0.75)')}
  </svg>`;
}

async function cardHandler(req, res) {
  const c = CHANNELS.get(req.params.id.replace(/\.png$/, ''));
  if (!c) return res.status(404).end();
  try {
    let buf = made.get(c.id);
    if (!buf) {
      buf = await sharp(Buffer.from(svgFor(c))).png().toBuffer();
      made.set(c.id, buf);
    }
    res.setHeader('content-type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(buf);
  } catch (e) {
    console.error(`news card ${c.name} failed:`, e.message);
    res.status(500).end();
  }
}

module.exports = {
  PREFIX,
  ROWS,
  GROUPS,
  catalog,
  meta,
  streams,
  cardHandler,
  svgFor,
  CHANNELS,
  hasApiKey: !!YT_KEY,
  setPublicBase: (b) => { publicBase = b; },
};
