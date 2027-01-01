// Announced arrivals: Indian films that two independent OTT-release trackers agree are streaming,
// for the days JustWatch hasn't caught up yet (small Tamil releases can take a week or more).
//
// Sources (only their public listing pages, as their robots.txt allows):
//   OTTweek    https://ottweek.com/language/<language>  - each card has the TMDB id, platform(s), date
//   skip.movie https://skip.movie/<language>/ott/        - list of films; each film's page says
//                                                          "Where to watch <title> <Platform> Since <d Mon>"
//
// A film is added only if
//   - both sources list it (same title and language) on the same service, dates at most 2 days apart,
//   - that date has passed (an announcement isn't proof it's streaming yet),
//   - its TMDB entry has that title and language (OTTweek gives the TMDB id),
//   - TMDB doesn't list it as a rental on that service (pay-per-view, like Ramayana),
//   - JustWatch hasn't already recorded it (then JustWatch's data is used).
// Added films go into arrivals.json like JustWatch's, marked "ann" (fetch-arrivals.js drops those
// when it reuses old days, and this script adds them again each run while they still qualify).
//
// If a tracker's page can't be read (it once returned nothing for a run), the films confirmed on the
// previous run for that language are kept (still within the week, and until JustWatch has them).
//
//   TMDB_API_KEY=... node scripts/fetch-announced.js arrivals.json [previous-arrivals.json]

const fs = require('fs');
const { SERVICES } = require('../services');

const [file, previousFile] = process.argv.slice(2);
const KEY = process.env.TMDB_API_KEY || '';
const UA = { 'User-Agent': 'OTT-Catalogs-addon/1.0 (personal Stremio addon; github.com/harihara-rajan/Catlogs)' };
const LANGS = { ta: 'tamil', te: 'telugu', ml: 'malayalam', hi: 'hindi' };
const today = new Date().toISOString().slice(0, 10);
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/&amp;|&#0?39;|&quot;/g, '').replace(/[^a-z0-9]/g, '');
// Same film name on both trackers: equal, or one contains the other ("AOT - Aakasamlo Oka Tara").
const sameName = (a, b) => {
  const [x, y] = [norm(a), norm(b)];
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return short.length >= 4 && long.includes(short);
};
const daysApart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Platform names and slugs as the trackers write them -> service keys (India).
const ALIASES = {
  prime: ['prime', 'primevideo', 'amazonprimevideo', 'amazonprime'],
  netflix: ['netflix'],
  jiohotstar: ['jiohotstar', 'hotstar', 'disneyhotstar'],
  zee5: ['zee5'],
  sonyliv: ['sonyliv'],
  aha: ['aha', 'ahavideo', 'ahatamil'],
  sunnxt: ['sunnxt'],
  manoramamax: ['manoramamax'],
  appletv: ['appletv', 'appletvplus'],
  lionsgate: ['lionsgateplay', 'lionsgate'],
};
const SERVICE_OF = {};
for (const [k, names] of Object.entries(ALIASES)) for (const n of names) SERVICE_OF[n] = k;
const serviceOf = (name) => SERVICE_OF[norm(name)] || null;

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (res.ok) return res.text();
      if (res.status === 404) return null;
    } catch {
      /* retry */
    }
    await sleep(2000 * (i + 1));
  }
  return null;
}

// --- OTTweek: cards carry data-evp-id (TMDB id), data-evp-type, data-evp-title, platform chips and a date.
function readOttweek(html) {
  const out = new Map();
  const starts = [...html.matchAll(/data-evp-id="(\d+)"/g)].map((m) => m.index);
  for (let i = 0; i < starts.length; i++) {
    const chunk = html.slice(starts[i], starts[i + 1] || starts[i] + 6000);
    const id = (chunk.match(/data-evp-id="(\d+)"/) || [])[1];
    const type = (chunk.match(/data-evp-type="(movie|tv)"/) || [])[1];
    const title = (chunk.match(/data-evp-title="([^"]*)"/) || [])[1];
    if (!id || !type || !title) continue;
    const e = out.get(id) || { id, type, title, services: new Set(), date: null, rent: false };
    for (const m of chunk.matchAll(/href="\/platform\/([a-z0-9-]+)"[^>]*>([^<]*)</g)) {
      const s = serviceOf(m[1]) || serviceOf(m[2]);
      if (s) e.services.add(s);
    }
    const d = (chunk.match(/<time dateTime="(\d{4}-\d{2}-\d{2})"/) || [])[1];
    if (d && (!e.date || d < e.date)) e.date = d;
    if (/>\s*(Rent|Buy|Pay per view|PPV|Premium rental)\s*</i.test(chunk)) e.rent = true;
    out.set(id, e);
  }
  return [...out.values()];
}

// --- skip.movie: the list's JSON-LD ItemList gives each film's page; the page says where and since when.
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function dateFromDayMonth(day, mon) {
  const now = new Date();
  const m = MONTHS[mon.slice(0, 3).toLowerCase()];
  if (m === undefined) return null;
  let y = now.getUTCFullYear();
  // "28 Dec" read in early January is last year's.
  if (m - now.getUTCMonth() > 6) y -= 1;
  return new Date(Date.UTC(y, m, Number(day))).toISOString().slice(0, 10);
}
const text = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ');
const PLATFORM_NAMES = 'Prime Video|Amazon Prime Video|Netflix|JioHotstar|Hotstar|ZEE5|Zee5|Sony LIV|SonyLIV|SonyLiv|aha|Aha|aha Tamil|Sun NXT|Sun Nxt|ManoramaMAX|ManoramaMax|Apple TV\\+?|Lionsgate Play';
function readSkipList(html) {
  const lists = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } })
    .filter((j) => j && j['@type'] === 'ItemList');
  return [...new Set(lists.flatMap((l) => (l.itemListElement || []).map((x) => x.url)).filter(Boolean))];
}
function readSkipFilm(html) {
  const ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } })
    .find((j) => j && (j['@type'] === 'Movie' || j['@type'] === 'TVSeries'));
  if (!ld) return null;
  const t = text(html);
  const where = t.split(/Where to watch/i)[1] || '';
  const services = [];
  for (const m of where.slice(0, 600).matchAll(new RegExp(`(${PLATFORM_NAMES})\\s+Since\\s+(\\d{1,2})\\s+([A-Z][a-z]{2})`, 'g'))) {
    const s = serviceOf(m[1]);
    const d = dateFromDayMonth(m[2], m[3]);
    if (s && d) services.push({ s, d });
  }
  const rent = /\b(Rent|Pay per view|PPV)\b/i.test(where.slice(0, 600));
  return { title: ld.name, type: ld['@type'] === 'Movie' ? 'movie' : 'tv', lang: ld.inLanguage, released: ld.datePublished || null, services, rent };
}

async function tmdb(path, q = {}) {
  const u = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const headers = {};
  if (KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${KEY}`;
  else u.searchParams.set('api_key', KEY);
  const res = await fetch(u, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`TMDB ${path}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).size) {
    console.log('No arrivals file to add to: skipping announced arrivals.');
    return;
  }
  if (!KEY) {
    console.log('No TMDB_API_KEY: skipping announced arrivals.');
    return;
  }
  const arrivals = JSON.parse(fs.readFileSync(file, 'utf8'));
  const window = new Set(arrivals.dates || []);
  // What JustWatch already has (any India service, any day in the window): JustWatch's data wins.
  const known = new Set();
  for (const [key, days] of Object.entries(arrivals.sets || {})) {
    if (!key.startsWith('IN:')) continue;
    for (const list of Object.values(days)) for (const e of list) if (e[3] !== 'ann') known.add(`${e[0]}:${e[1]}`);
  }

  const sources = { ottweek: {}, skip: {} };
  const added = [];
  const reasons = [];
  const why = (title, lang, reason) => { skipped[reason]++; reasons.push(`${title} (${lang}): ${reason}`); };
  const skipped = { notInBoth: 0, notYet: 0, noService: 0, datesDiffer: 0, tmdbMismatch: 0, rental: 0, justwatchHas: 0, outsideWindow: 0 };

  for (const [lang, slug] of Object.entries(LANGS)) {
    // OTTweek sometimes answers with a Cloudflare check page instead of the list: try again a bit later.
    let ow = [];
    for (let attempt = 0; attempt < 3 && !ow.length; attempt++) {
      if (attempt) await sleep(20000);
      const owHtml = await get(`https://ottweek.com/language/${slug}`);
      ow = owHtml ? readOttweek(owHtml).filter((x) => x.type === 'movie') : [];
    }
    sources.ottweek[lang] = ow.length;

    const listHtml = await get(`https://skip.movie/${slug}/ott/`);
    const urls = listHtml ? readSkipList(listHtml) : [];
    // Only the pages of films OTTweek also lists (the page name is the title: /tamil/o-m-operation-mole/).
    const slugOf = (u) => u.replace(/\/+$/, '').split('/').pop();
    const sk = [];
    for (const url of urls.filter((u) => ow.some((o) => sameName(o.title, slugOf(u)))).slice(0, 25)) {
      const html = await get(url);
      const f = html && readSkipFilm(html);
      if (f && f.type === 'movie') sk.push(f);
      await sleep(300);
    }
    sources.skip[lang] = urls.length;

    for (const o of ow) {
      const s = sk.find((x) => norm(x.title) === norm(o.title) && (!x.lang || x.lang === lang))
        || sk.find((x) => sameName(x.title, o.title) && (!x.lang || x.lang === lang));
      if (!s) { why(o.title, lang, 'notInBoth'); continue; }
      // Services both list, with dates at most 2 days apart; the earlier date counts.
      const both = s.services.filter((x) => o.services.has(x.s) && (!o.date || daysApart(o.date, x.d) <= 2));
      if (!both.length) { why(o.title, lang, s.services.some((x) => o.services.has(x.s)) ? 'datesDiffer' : 'noService'); continue; }
      if (o.rent || s.rent) { why(o.title, lang, 'rental'); continue; }
      for (const { s: service, d } of both) {
        const date = o.date && o.date < d ? o.date : d;
        if (date > today) { why(o.title, lang, 'notYet'); continue; }
        if (!window.has(date)) { why(o.title, lang, 'outsideWindow'); continue; }
        if (known.has(`movie:${o.id}`)) { why(o.title, lang, 'justwatchHas'); continue; }
        let details;
        try {
          details = await tmdb(`/movie/${o.id}`, { append_to_response: 'external_ids,watch/providers' });
        } catch {
          continue;
        }
        const titles = [details.title, details.original_title].map(norm);
        if (!titles.includes(norm(o.title)) || details.original_language !== lang) { why(o.title, lang, 'tmdbMismatch'); continue; }
        const where = ((details['watch/providers'] || {}).results || {}).IN || {};
        const ids = SERVICES[service].IN.ids;
        const has = (list) => (list || []).some((p) => ids.includes(p.provider_id));
        if ((has(where.rent) || has(where.buy)) && !has(where.flatrate)) { why(o.title, lang, 'rental'); continue; }
        const key = `IN:${SERVICES[service].IN.jw.join(',')}`;
        ((arrivals.sets[key] ||= {})[date] ||= []).push(['movie', String(o.id), (details.external_ids || {}).imdb_id || null, 'ann']);
        known.add(`movie:${o.id}`);
        added.push({ tmdbId: String(o.id), imdb: (details.external_ids || {}).imdb_id || null, title: details.title, lang, service, date });
      }
    }
  }

  // A tracker gave nothing for a language: keep last run's confirmed films for it.
  let previous = null;
  try { previous = previousFile && JSON.parse(fs.readFileSync(previousFile, 'utf8')).announced; } catch { /* none */ }
  const kept = [];
  for (const a of (previous && previous.added) || []) {
    if (sources.ottweek[a.lang] && sources.skip[a.lang]) continue; // both read fine: this run's decision stands
    if (!window.has(a.date) || a.date > today || known.has(`movie:${a.tmdbId}`) || !SERVICES[a.service]) continue;
    const key = `IN:${SERVICES[a.service].IN.jw.join(',')}`;
    ((arrivals.sets[key] ||= {})[a.date] ||= []).push(['movie', a.tmdbId, a.imdb || null, 'ann']);
    known.add(`movie:${a.tmdbId}`);
    kept.push(a);
    added.push(a);
  }
  if (kept.length) console.log(`Kept ${kept.length} from the previous run (a tracker page gave nothing): ${kept.map((a) => a.title).join('; ')}.`);

  // When each tracker last gave films (the health check only complains after a day without).
  const lastOk = { ...((previous && previous.lastOk) || {}) };
  for (const [tracker, langs] of Object.entries(sources)) if (Object.values(langs).some((n) => n > 0)) lastOk[tracker] = new Date().toISOString();
  arrivals.announced = { generatedAt: new Date().toISOString(), sources, lastOk, added, skipped };
  fs.writeFileSync(file, JSON.stringify(arrivals));
  const fmt = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`OTTweek films: ${fmt(sources.ottweek)}. skip.movie films: ${fmt(sources.skip)}.`);
  console.log(`Added ${added.length} announced arrivals: ${added.map((a) => `${a.title} (${a.lang}, ${SERVICES[a.service].name}, ${a.date})`).join('; ') || 'none'}.`);
  console.log(`Not added: ${fmt(skipped)}.`);
  for (const r of reasons) console.log(`  ${r}`);
  const empty = [...Object.entries(sources.ottweek), ...Object.entries(sources.skip)].filter(([, n]) => !n).length;
  if (empty) console.log(`::warning::Announced arrivals: ${empty} tracker page(s) gave no films (layout changed?): ${JSON.stringify(sources)}`);
}

main().catch((e) => {
  console.log(`::warning::Announced arrivals failed: ${e.message}`);
  process.exit(1);
});
