const { addonBuilder } = require('stremio-addon-sdk');
const tmdb = require('./tmdb');
const justwatch = require('./justwatch');
const catalogue = require('./catalogue');
const { cached, within } = require('./cache');
const imdbRatings = require('./imdb-ratings');
const mdblist = require('./mdblist');
const poster = require('./poster');
const banner = require('./banner');

const { SERVICES, EDITIONS, DUB_EDITIONS } = require('./services');
const dubs = require('./dubs');
const news = require('./news');
const library = require('./library');
const hidden = require('./hidden');
const { tokenOf } = require('./library-crypto');

// Live news channels (news.js): one tick box, three rows (Tamil, Indian English, world).
const NEWS_BOX = { code: 'news', name: 'Live News', news: true, types: ['tv'], services: [] };
// Every tick box on the install page: language rows first, then the "dubbed" rows, then news.
const TICK_BOXES = [...EDITIONS, ...DUB_EDITIONS, NEWS_BOX];

// Dropdown on each row: sort orders, then single years and/or decades. No choice = Newest.
// Stremio rejects manifests over 8 KB, so installs with more rows get a shorter dropdown
// (see manifestFor): every year back to 1980 if it fits, then recent years plus decades and
// "Older" (before 2000), then decades only, then just the sort orders, and finally no dropdown.
const THIS_YEAR = new Date().getFullYear();
const SORTS = ['Newest', 'Popular', 'Top rated'];
const MAX_MANIFEST = 7800;

function dropdown(fromYear) {
  const out = [...SORTS];
  if (fromYear) for (let y = THIS_YEAR; y >= fromYear; y--) out.push(String(y));
  if (fromYear === 1980) return out;
  const firstDecade = fromYear ? Math.floor((fromYear - 1) / 10) * 10 : Math.floor(THIS_YEAR / 10) * 10;
  for (let d = firstDecade; d >= 2000; d -= 10) out.push(`${d}s`);
  out.push('Older');
  return out;
}
const DROPDOWN_TIERS = [dropdown(1980), dropdown(2015), dropdown(2020), dropdown(null), SORTS, null];

// Date range for a year ("2024"), decade ("2010s") or "Older"; null for the sort orders.
function rangeOf(choice) {
  let m;
  if ((m = /^(\d{4})$/.exec(choice || ''))) return [`${m[1]}-01-01`, `${m[1]}-12-31`];
  if ((m = /^(\d{4})s$/.exec(choice || ''))) return [`${m[1]}-01-01`, `${Number(m[1]) + 9}-12-31`];
  if (choice === 'Older') return ['', '1999-12-31'];
  return null;
}

const PAGE_SIZE = 20; // TMDB discover page size

// What a tick box's titles have in common: an original language (most) and/or a TMDB genre
// (Documentaries). As TMDB discover parameters, and as a check on a TMDB details/list item.
const filterParams = (e) => ({ ...(e.lang ? { with_original_language: e.lang } : {}), ...(e.genre ? { with_genres: e.genre } : {}) });
function belongs(e, d) {
  if (e.lang && d.original_language !== e.lang) return false;
  if (e.genre && !(d.genre_ids || []).includes(e.genre) && !(d.genres || []).some((g) => g.id === e.genre)) return false;
  return true;
}
const HOUR = 3600 * 1000;
const ENV_KEY = process.env.TMDB_API_KEY || '';

// "From your Library, now streaming" (library.js): only for the install link that carries the
// owner's token (config.lib, added by scripts/sync-stremio.js), so nobody else sees these rows.
const LIB_TOKEN = tokenOf(ENV_KEY);
const LIB_ROWS = ['movie', 'series'].map((type) => ({ type, id: `lib-${type}`, name: '📚 Your Library · now streaming' }));
const libAllowed = (config) => !!LIB_TOKEN && !!config && config.lib === LIB_TOKEN;

// Every possible row. Tamil keeps its original ids (ta-netflix-movie) so old installs still work.
// Each language's "New This Week" rows, then one row per service (manifestFor puts all the
// "New This Week" rows at the very top).
const ROWS = EDITIONS.flatMap((e) => [
  ...(e.newThisWeek && e.lang !== 'en'
    ? e.types.map((type) => ({ id: `${e.code}-new-${type}`, type, name: `New This Week · ${e.rowLabel || e.name}`, edition: e, newWeek: true }))
    : []),
  ...e.services.flatMap((key) =>
    e.types.map((type) => ({
      id: `${e.code}-${key}-${type}`,
      type,
      name: `${e.rowLabel || e.name} · ${SERVICES[key].name}`,
      edition: e,
      serviceKey: key,
      service: SERVICES[key][e.region],
      hidden: !!e.single, // single-row tick boxes: only reached through the row's dropdown
    }))
  ),
]);
// Single-row tick boxes (Telugu, Hindi, Documentaries): one row per type with all the services together (te-movie), plus
// two rows that aren't installed: all services as one (te-any-movie, for Popular / Top rated) and
// their recent arrivals (te-new-movie).
for (const e of EDITIONS.filter((x) => x.single)) {
  const union = (field) => [...new Set(e.services.flatMap((k) => SERVICES[k][e.region][field] || []))];
  for (const type of e.types) {
    ROWS.push({ id: `${e.code}-${type}`, type, name: e.rowLabel || e.name, edition: e, all: true });
    ROWS.push({ id: `${e.code}-any-${type}`, type, name: e.name, edition: e, hidden: true, service: { ids: union('ids'), jw: union('jw'), networks: union('networks') } });
    ROWS.push({ id: `${e.code}-new-${type}`, type, name: e.name, edition: e, hidden: true, newWeek: true });
  }
}
// English: one shared "New This Week · English" row per type (en-new-movie, en-new-series) covering
// the services of both English tick boxes (India and US); shown if either box has it switched on.
const EN_WEEK_EDITIONS = EDITIONS.filter((e) => e.lang === 'en' && e.newThisWeek);
if (EN_WEEK_EDITIONS.length) {
  for (const type of ['movie', 'series']) {
    ROWS.push({ id: `en-new-${type}`, type, name: 'New This Week · English', edition: EN_WEEK_EDITIONS[0], editions: EN_WEEK_EDITIONS, newWeek: true });
  }
}
// One "Hidden Gems" movies row per tick box, e.g. ta-gems-movie.
for (const e of EDITIONS.filter((x) => !x.single)) {
  ROWS.push({ id: `${e.code}-gems-movie`, type: 'movie', name: `Hidden Gems · ${e.rowLabel || e.name}`, edition: e, gems: true });
}
// One movies row per "dubbed" tick box, e.g. ta-dub-movie.
for (const e of DUB_EDITIONS) {
  ROWS.push({ id: `${e.code}-movie`, type: 'movie', name: e.rowName, edition: e, dub: true });
}
// Rows the owner doesn't want (Dec 2026): English (US) Hidden Gems, aha series.
const DROPPED_ROWS = new Set(['en-us-gems-movie', 'ta-aha-series']);
for (let i = ROWS.length - 1; i >= 0; i--) if (DROPPED_ROWS.has(ROWS[i].id)) ROWS.splice(i, 1);
const ROW_BY_ID = new Map(ROWS.map((r) => [r.id, r]));
// Order of the service rows within each language: all movie rows first, then all series rows, and
// the services in this order, the others after them in their usual order.
const SERVICE_ORDER = ['netflix', 'jiohotstar', 'zee5', 'sonyliv', 'sunnxt'];
// The row's default sort goes first in its dropdown.
const ALL_SORTS = ['Newest arrivals', 'Popular', 'Top rated'];
const allOptions = (e) => [...ALL_SORTS, ...e.services.map((k) => SERVICES[k].name), ...(e.brands || []).map((b) => b.name)];
function catalogEntry(r, options) {
  if (r.all) return { type: r.type, id: r.id, name: r.name, extra: [{ name: 'genre', options: allOptions(r.edition) }, { name: 'skip' }] };
  if (r.newWeek) return { type: r.type, id: r.id, name: r.name }; // one page, no dropdown
  if (r.gems) return { type: r.type, id: r.id, name: r.name, extra: [{ name: 'skip' }] }; // no dropdown
  const first = r.edition.defaultSort || 'Newest';
  const opts = options && [first, ...options.filter((o) => o !== first)];
  return {
    type: r.type,
    id: r.id,
    name: r.name,
    extra: opts ? [{ name: 'genre', options: opts }, { name: 'skip' }] : [{ name: 'skip' }],
  };
}

// This server's public address (Render sets RENDER_EXTERNAL_URL), for links to its own images.
const PUBLIC_BASE = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'https://tamil-ott-catalogs.onrender.com').replace(/\/$/, '');
news.setPublicBase(PUBLIC_BASE);

// Base manifest. server.js sends each install its own version via manifestFor().
const manifest = {
  id: 'community.tamil.ott.catalogs',
  version: '2.15.1',
  name: 'Tamil OTT Catalogs',
  description: 'Tamil movies and series on streaming services, newest first. Data: TMDB and JustWatch.',
  logo: `${PUBLIC_BASE}/logo.png`,
  background: `${PUBLIC_BASE}/background.jpg`,
  types: ['movie', 'series', 'tv'],
  idPrefixes: ['tmdb:', news.PREFIX],
  // Details for titles without an IMDb ID, and for the live news channels (their only streams).
  resources: [
    'catalog',
    { name: 'meta', types: ['movie', 'series', 'tv'], idPrefixes: ['tmdb:', news.PREFIX] },
    // News channels' streams, and the owner's "Hide from my rows" button on any title.
    { name: 'stream', types: ['movie', 'series', 'tv'], idPrefixes: ['tt', news.PREFIX] },
  ],
  catalogs: ROWS.filter((r) => r.edition.code === 'ta').map((r) => catalogEntry(r, SORTS)),
  // Settings travel in the install link as JSON, e.g. {"languages":"ta,en-us"}.
  config: [
    { key: 'languages', type: 'text', title: 'Languages' },
    { key: 'tmdbApiKey', type: 'text', title: 'TMDB key' },
  ],
  behaviorHints: { configurable: true, configurationRequired: !ENV_KEY },
};

// Parse the languages setting; defaults to Tamil only (what the first versions had).
function languagesFrom(config) {
  const raw = config && typeof config.languages === 'string' ? config.languages : 'ta';
  const picked = raw.split(',').map((s) => s.trim());
  const codes = TICK_BOXES.filter((e) => picked.includes(e.code)).map((e) => e.code);
  return codes.length ? codes : ['ta'];
}

// Manifest for one install: only the chosen rows, named after them, with the richest dropdown
// that still fits.
// Which rows of each tick box were chosen: config["ta"] = "new,prime:m,netflix:s" (keys: "new" for
// New This Week, otherwise service keys; ":m" = movies only, ":s" = series only, no suffix = both).
// A tick box without a choice gets all its rows, so older install links keep working.
// -> code -> Set of keys (null = all)
function chipsFrom(config) {
  const out = {};
  for (const code of languagesFrom(config)) {
    const raw = config && typeof config[code] === 'string' ? config[code] : null;
    out[code] = raw ? new Set(raw.split(',').map((x) => x.trim()).filter(Boolean)) : null;
  }
  return out;
}

// Chips a tick box offers on the install page: New This Week (if it has it), then its services.
function chipsOf(e) {
  if (e.audio || e.single || e.news) return [];
  return [
    ...(e.newThisWeek ? [{ key: 'new', name: 'New This Week', types: e.types }] : []),
    { key: 'gems', name: 'Hidden Gems', types: ['movie'] },
    ...e.services.map((k) => ({ key: k, name: SERVICES[k].name, types: e.types })),
  ];
}

function rowChosen(r, chips) {
  if (r.editions) return r.editions.some((edition) => rowChosen({ ...r, editions: undefined, edition }, chips));
  const set = chips[r.edition.code];
  if (set === undefined) return false; // tick box not chosen
  if (set === null || r.dub || r.all) return true; // all rows
  const key = r.newWeek ? 'new' : r.gems ? 'gems' : r.serviceKey;
  return set.has(key) || set.has(`${key}:${r.type === 'movie' ? 'm' : 's'}`);
}

function manifestFor(config) {
  const codes = languagesFrom(config);
  const chips = chipsFrom(config);
  const names = TICK_BOXES.filter((e) => codes.includes(e.code)).map((e) => e.shortName || e.name);
  const m = JSON.parse(JSON.stringify(manifest));
  m.name = names.length === 1 ? `${names[0]} OTT Catalogs` : `OTT Catalogs (${names.join(', ')})`;
  m.description = `${names.join(', ')} movies and series on streaming services, newest first. Data: TMDB and JustWatch.`;
  const hasKey = ENV_KEY || (config && config.tmdbApiKey);
  m.behaviorHints = { configurable: true, configurationRequired: !hasKey };
  // All "New This Week" rows go to the very top, then every other row in its usual order.
  let chosen = ROWS.filter((r) => !r.hidden && rowChosen(r, chips));
  if (!chosen.length && !codes.includes('news')) chosen = ROWS.filter((r) => !r.hidden && (r.editions || [r.edition]).some((e) => codes.includes(e.code))); // nothing valid picked: all
  // New This Week rows first, then Hidden Gems, then the rest.
  // The rest keep the tick boxes' order (so Hindi and Telugu sit between Malayalam and English).
  const order = (r) => { const i = TICK_BOXES.indexOf(r.edition); return i < 0 ? TICK_BOXES.length : i; };
  const typeRank = (r) => (r.type === 'series' ? 1 : 0);
  const serviceRank = (r) => { const i = SERVICE_ORDER.indexOf(r.serviceKey); return i < 0 ? SERVICE_ORDER.length : i; };
  const rest = chosen
    .filter((r) => !r.newWeek && !r.gems)
    .map((r, i) => [r, i])
    .sort((a, b) => order(a[0]) - order(b[0]) || typeRank(a[0]) - typeRank(b[0]) || serviceRank(a[0]) - serviceRank(b[0]) || a[1] - b[1])
    .map(([r]) => r);
  const rows = [...chosen.filter((r) => r.newWeek), ...chosen.filter((r) => r.gems), ...rest];
  // Live news rows (if ticked) after everything else.
  // The owner's Library rows (if this is the owner's install) at the very top.
  const libRows = libAllowed(config) ? LIB_ROWS : [];
  const newsRows = codes.includes('news') ? news.ROWS.map((r) => ({ type: r.type, id: r.id, name: r.name })) : [];
  const fits = () => Buffer.byteLength(JSON.stringify(m)) <= MAX_MANIFEST;
  for (const options of DROPDOWN_TIERS) {
    m.catalogs = [...libRows, ...rows.map((r) => catalogEntry(r, options)), ...newsRows, ...SEARCH_CATALOGS];
    if (fits()) return m;
  }
  // Still too big (nearly everything ticked): leave out, in turn, the parts that matter least.
  // (Order: SDK config, background, the long description, English Hidden Gems, search.)
  delete m.config; // only for the SDK's own page; the install page is ours
  if (fits()) return m;
  delete m.background;
  if (fits()) return m;
  m.description = 'Indian OTT catalogs. Data: TMDB, JustWatch.'; // the long one lists every tick box
  if (fits()) return m;
  m.catalogs = m.catalogs.filter((c) => !/-gems-/.test(c.id) || /^(ta|ml|hi)-/.test(c.id)); // English gems
  if (fits()) return m;
  m.catalogs = m.catalogs.filter((c) => !c.id.startsWith('search-'));
  return m;
}

// Search: rows in Stremio's search results with the same IMDb badges, plus where each title is
// streaming (service tag). Only used for searching (search is required), so not on the Board.
const SEARCH_CATALOGS = ['movie', 'series'].map((type) => ({
  type,
  id: `search-${type}`,
  name: 'OTT Catalogs',
  extra: [{ name: 'search', isRequired: true }],
}));

const builder = new addonBuilder({ ...manifest, catalogs: [...manifest.catalogs, ...SEARCH_CATALOGS] });

const today = () => new Date().toISOString().slice(0, 10);

function sortParams(choice, type) {
  const dateField = type === 'series' ? 'first_air_date' : 'primary_release_date';
  const range = rangeOf(choice);
  if (range) return { [`${dateField}.gte`]: range[0], [`${dateField}.lte`]: range[1], sort_by: 'popularity.desc' };
  switch (choice) {
    case 'Popular':
      return { sort_by: 'popularity.desc' };
    case 'Top rated':
      return { sort_by: 'vote_average.desc', 'vote_count.gte': 25 };
    default: // Newest
      return { sort_by: `${dateField}.desc`, [`${dateField}.lte`]: today() };
  }
}

const dateOf = (item) => item.release_date || item.first_air_date || '';

// Internal fields (_tmdb, _date) are used for merging and removed before sending to Stremio.
async function toMeta(item, type, apiKey, knownImdb) {
  const imdb = knownImdb || (await tmdb.imdbId(type, item.id, apiKey));
  const date = dateOf(item);
  const meta = {
    // IMDb IDs let Stremio's own metadata and your other addons recognise the title.
    // Titles TMDB has no IMDb ID for fall back to tmdb:<type>:<id> (served by the meta handler below).
    id: imdb || `tmdb:${type}:${item.id}`,
    type,
    name: item.title || item.name || item.original_title || item.original_name,
    poster: tmdb.poster(item.poster_path),
    background: tmdb.backdrop(item.backdrop_path),
    description: item.overview || undefined,
    releaseInfo: date ? date.slice(0, 4) : undefined,
    _tmdb: String(item.id),
    _date: date,
  };
  // Tells Stremio which video *is* the movie, so it offers "Mark as watched" and Play straight from
  // the row (Stremio's own catalogs do the same). Series have episodes instead, so they don't.
  if (type === 'movie') meta.behaviorHints = { defaultVideoId: meta.id };
  return meta;
}

const clean = ({ _tmdb, _date, ...meta }) => meta;
const cleanMeta = clean;

// Titles in this row's language that JustWatch says arrived on this service in the last week.
// These usually reach TMDB a day or so later; until then they're merged in here.
const arrivalStats = new Map(); // row id -> what the last arrivals check found (for /debug)

// Series rows (India): recent shows (first aired in the last 2 years, up to today) whose TMDB
// network is the service or one of its TV channels (SERVICES[key].IN.networks). TMDB often has the
// network weeks before its "where to watch" data (e.g. Celebrity MasterChef Tamil on Sony VIZHA /
// SonyLIV), so these are merged in like new arrivals.
const NETWORK_YEARS = 2;
function networkShows(row, apiKey) {
  const nets = row.service.networks;
  if (row.type !== 'series' || !nets || !nets.length) return Promise.resolve([]);
  return cached(`networks:${row.id}`, 6 * HOUR, async () => {
    const from = new Date(Date.now() - NETWORK_YEARS * 365 * 24 * HOUR).toISOString().slice(0, 10);
    const d = await tmdb.discover(
      'series',
      {
        ...filterParams(row.edition),
        with_networks: nets.join('|'),
        'first_air_date.gte': from,
        'first_air_date.lte': today(),
        sort_by: 'first_air_date.desc',
        include_adult: false,
        language: 'en-US',
      },
      apiKey
    );
    return Promise.all((d.results || []).map((it) => toMeta(it, 'series', apiKey)));
  });
}

function recentArrivals(row, apiKey) {
  return cached(`arrivals:${row.id}`, 20 * 60 * 1000, async () => {
    let items;
    try {
      items = await justwatch.recent(row.edition.region, row.service.jw, row.type);
    } catch (e) {
      arrivalStats.set(row.id, { at: new Date().toISOString(), error: e.message });
      throw e; // not cached: tried again on the next request
    }
    let failed = 0;
    const metas = await Promise.all(
      items.map(async (x) => {
        try {
          const d = await tmdb.details(row.type, x.tmdbId, apiKey);
          if (!belongs(row.edition, d) || !dateOf(d) || dateOf(d) > today()) return null;
          return await toMeta(d, row.type, apiKey, x.imdbId);
        } catch (e) {
          if (!/ 404 /.test(e.message)) failed++; // 404 = TMDB doesn't know it; anything else is temporary
          return null;
        }
      })
    );
    const found = metas.filter(Boolean);
    arrivalStats.set(row.id, { at: new Date().toISOString(), checked: items.length, failed, found: found.map((m) => `${m.name} (${m.releaseInfo})`) });
    // If lookups failed (e.g. TMDB busy), don't keep an incomplete list: the next request tries again.
    if (failed) throw new Error(`${failed} of ${items.length} TMDB lookups failed for ${row.id}`);
    return found;
  });
}

const keyFrom = (config) => (config && config.tmdbApiKey ? String(config.tmdbApiKey).trim() : ENV_KEY);

// Is a title that turned up on a service on `added` (YYYY-MM-DD) genuinely new there?
// JustWatch's "added" dates aren't reliable: it sometimes re-dates titles that have been on a
// service for months (e.g. ~600 ZEE5 titles on 6 Nov 2026, Pariwar on Prime Video). So the GitHub
// job keeps its own record of what's on each service (catalogue.js): a title is new if it wasn't
// on the service before that day, however old the film is. Where the record doesn't go back far
// enough, a release-date rule stands in: Indian films usually reach OTT 4-8 weeks after the cinema
// release, so the title counts if it came out in the 90 days before it turned up (45 days on a
// "bulk" day, when a service gets an unusually large number of titles, i.e. JustWatch catching up).
const NEW_WINDOW = 90;
const NEW_WINDOW_BULK = 45;
// Big cinema releases often reach streaming 4-8 months later (e.g. Insidious: Out of the Further,
// cinemas August, Netflix December). A widely rated film (BIG_FILM_VOTES on TMDB) that turns up on
// an ordinary day counts as new if it came out in the BIG_FILM_WINDOW days before.
const BIG_FILM_VOTES = 300;
const BIG_FILM_WINDOW = 270;
// Even when the record says a title has just arrived, it must have come out in this many days
// before: TMDB's lists sometimes drop a title and add it back, which would make e.g. a 2022 show
// look new. Films often reach OTT months after the cinema release; series premiere on OTT.
const RECORD_WINDOW = { movie: 730, series: 30 };
// English New This Week: skip titles with fewer votes AND lower TMDB popularity than this; show at most EN_WEEK_MAX.
const EN_MIN_VOTES = 20;
const EN_MIN_POPULARITY = 8;
const EN_WEEK_MAX = 40;
const SERIES_WINDOW = 30;
const daysBefore = (date, days) => new Date(Date.parse(date) - days * 24 * HOUR).toISOString().slice(0, 10);
function looksNew(released, added, bulk, type = 'movie', votes = 0) {
  if (!released) return false;
  const big = type === 'movie' && !bulk && votes >= BIG_FILM_VOTES;
  const days = type === 'series' ? SERIES_WINDOW : bulk ? NEW_WINDOW_BULK : big ? BIG_FILM_WINDOW : NEW_WINDOW;
  return released >= daysBefore(added, days);
}

// x = { added, bulk, services: Set(key), known } (known = first seen in the record itself).
// -> { ok, by: 'record' | 'release date' }
async function isNewArrival(edition, type, tmdbId, x, released, votes = 0) {
  const recent = !!released && released >= daysBefore(x.added, RECORD_WINDOW[type] || RECORD_WINDOW.movie);
  if (x.known) return { ok: recent, by: 'record' };
  let unknown = false;
  for (const k of x.services) {
    const r = await catalogue.arrivedAround(edition.region, edition.lang, type, k, tmdbId, x.added);
    if (r === true) return { ok: recent, by: 'record' };
    if (r === null) unknown = true;
  }
  if (!unknown) return { ok: false, by: 'record' };
  return { ok: looksNew(released, x.added, x.bulk, type, votes), by: 'release date' };
}

// Days since a YYYY-MM-DD date (0 = today).
const daysSince = (d) => Math.max(0, Math.round((Date.parse(today()) - Date.parse(d)) / (24 * HOUR)));

// Marks titles that arrived on this row's service in the last 7 days (m._newDays) for a "NEW"
// ribbon, if they look genuinely new (see looksNew). If the arrivals file isn't available,
// nothing is marked.
async function markNew(row, metas) {
  if (!row.service) return metas;
  try {
    const found = await justwatch.arrivalsByTitle(row.edition.region, [{ key: row.serviceKey, jw: row.service.jw }], row.type);
    const since = new Date(Date.now() - 6 * 24 * HOUR).toISOString().slice(0, 10);
    const e = row.edition;
    for (const [id, first] of await catalogue.firstSeenSince(e.region, e.lang, row.type, row.serviceKey, since)) {
      const x = found.get(id);
      if (!x || x.added < since) found.set(id, { added: first, services: new Set([row.serviceKey]), bulk: false, known: true });
    }
    for (const m of metas) {
      const x = found.get(m._tmdb);
      if (!x || x.added < since) continue;
      if (!(await isNewArrival(row.edition, row.type, m._tmdb, x, m._date)).ok) continue; // re-dated older title
      m._newDays = daysSince(x.added);
    }
  } catch {
    // no ribbons this time
  }
  return metas;
}

// -> { metas, partial }; partial = new arrivals should have been merged in but weren't ready yet.
// Search results. Titles are matched with Cinemeta's search (Stremio's own, so the same titles
// as its rows, and it copes with spelling variants better than TMDB's search); TMDB's search is the
// fallback if Cinemeta can't be reached. Each title gets TMDB's details and the services (in
// `region`) it streams on.
const SEARCH_MAX = 20;
const CINEMETA = 'https://v3-cinemeta.strem.io';

function cinemetaSearch(type, q) {
  return cached(`cinemeta:${type}:${q.toLowerCase()}`, 6 * HOUR, async () => {
    const res = await fetch(`${CINEMETA}/catalog/${type}/top/search=${encodeURIComponent(q)}.json`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Cinemeta ${res.status}`);
    const d = await res.json();
    return (d.metas || []).filter((m) => /^tt\d+$/.test(m.id)).slice(0, SEARCH_MAX);
  });
}

async function searchMeta(type, tmdbId, imdbId, region, apiKey) {
  const d = await tmdb.detailsFull(type, tmdbId, apiKey);
  const imdb = imdbId || (d.external_ids && d.external_ids.imdb_id) || null;
  const m = await toMeta(d, type, apiKey, imdb);
  const where = (d['watch/providers'] && d['watch/providers'].results && d['watch/providers'].results[region]) || {};
  const ids = new Set([...(where.flatrate || []), ...(where.free || []), ...(where.ads || [])].map((p) => p.provider_id));
  const keys = Object.keys(SERVICES).filter((k) => SERVICES[k][region] && SERVICES[k][region].ids.some((i) => ids.has(i)));
  const place = region === 'US' ? 'the US' : 'India';
  const line = keys.length ? `On ${keys.map((k) => SERVICES[k].name).join(', ')} in ${place}` : `Not on the addon's services in ${place}`;
  m.description = m.description ? `${line}\n\n${m.description}` : line;
  m._services = keys;
  m._lang = d.original_language;
  return m;
}

async function getSearchCatalog(type, query, region, apiKey) {
  const q = String(query || '').trim();
  if (!q || !apiKey) return { metas: [], partial: false };
  let hits = null;
  try {
    hits = await cinemetaSearch(type, q);
  } catch (err) {
    console.error(`cinemeta search failed: ${err.message}`);
  }
  let metas;
  if (hits) {
    metas = await Promise.all(
      hits.map(async (h) => {
        try {
          const t = await tmdb.findByImdb(type, h.id, apiKey);
          if (t) return await searchMeta(type, t.id, h.id, region, apiKey);
        } catch (err) {
          /* fall through to Cinemeta's own entry */
        }
        return { id: h.id, type, name: h.name, poster: h.poster, releaseInfo: h.releaseInfo, behaviorHints: type === 'movie' ? { defaultVideoId: h.id } : undefined };
      })
    );
  } else {
    const found = ((await tmdb.search(type, q, apiKey)).results || []).filter((r) => r.poster_path).slice(0, SEARCH_MAX);
    metas = await Promise.all(found.map((item) => searchMeta(type, item.id, null, region, apiKey).catch(() => null)));
  }
  return { metas: metas.filter(Boolean), partial: false };
}

// Country used for "where to watch" in search: India unless only US rows are installed.
const searchRegion = (config) => (TICK_BOXES.some((e) => languagesFrom(config).includes(e.code) && e.region === 'IN') ? 'IN' : 'US');

async function getCatalog(type, id, extra, apiKey, raw = false) {
  const row = ROW_BY_ID.get(id);
  if (!row || row.type !== type || !apiKey) return { metas: [], partial: false };
  if (row.all) return getAllCatalog(row, extra, apiKey);
  if (row.dub) return getDubCatalog(row, extra, apiKey);
  const clean = raw ? (m) => m : cleanMeta;
  if (row.newWeek) return getWeekCatalog(row, extra, apiKey);
  if (row.gems) return getGemsCatalog(row, extra, apiKey);
  const choice = (extra && extra.genre) || row.edition.defaultSort || 'Newest';
  const range = rangeOf(choice);

  const skip = Number((extra && extra.skip) || 0);
  const page = Math.floor(skip / PAGE_SIZE) + 1;
  if (page > 500) return { metas: [], partial: false }; // TMDB max

  const mergeArrivals = page === 1 && (choice === 'Newest' || range);
  const [data, arrivalsOnly, fromNetworks] = await Promise.all([
    tmdb.discover(
      type,
      {
        ...filterParams(row.edition),
        watch_region: row.edition.region,
        with_watch_providers: row.service.ids.join('|'),
        with_watch_monetization_types: 'flatrate|free|ads',
        include_adult: false,
        language: 'en-US',
        page,
        ...sortParams(choice, type),
        // Some tick boxes need more votes before a title counts as top rated (documentaries).
        ...(choice === 'Top rated' && row.edition.topRatedMinVotes ? { 'vote_count.gte': row.edition.topRatedMinVotes } : {}),
      },
      apiKey
    ),
    // Don't hold the row up for JustWatch: if it's slow, show TMDB's list now; the arrivals are
    // saved in the background and included next time.
    mergeArrivals ? within(6000, recentArrivals(row, apiKey), null) : [],
    mergeArrivals ? within(6000, networkShows(row, apiKey), []) : [],
  ]);
  const fromJw = arrivalsOnly || [];
  const arrivals = [...fromJw, ...(fromNetworks || []).filter((n) => !fromJw.some((a) => a._tmdb === n._tmdb))];

  const listed = page > (data.total_pages || 0) ? [] : await Promise.all((data.results || []).map((it) => toMeta(it, type, apiKey)));
  const partial = arrivalsOnly === null;
  if (!arrivals.length) return { metas: (await markNew(row, listed)).map(clean), partial };

  const have = new Set(listed.map((x) => x._tmdb));
  let extra_ = arrivals.filter((a) => !have.has(a._tmdb));
  if (range) {
    extra_ = extra_.filter((a) => a._date >= range[0] && a._date <= range[1]);
    return { metas: (await markNew(row, [...extra_, ...listed])).map(clean), partial };
  }
  // Newest: slot arrivals into release-date order, but only those that belong on this first page.
  const full = listed.length >= PAGE_SIZE;
  const oldest = full ? listed[listed.length - 1]._date : '';
  extra_ = extra_.filter((a) => a._date >= oldest);
  const merged = [...listed, ...extra_].sort((a, b) => (a._date < b._date ? 1 : a._date > b._date ? -1 : 0));
  return { metas: (await markNew(row, merged)).map(clean), partial };
}

// Single-row tick boxes (Telugu): default "Newest arrivals" = titles that arrived on any of the
// services in the last 7 days (most recent first, as New This Week), then everything else newest
// release first; "Popular" / "Top rated" across all the services; or one service's list. Rows that
// mix services get a tag on each poster saying where it streams.
async function getAllCatalog(row, extra, apiKey) {
  const e = row.edition;
  const type = row.type;
  const choice = (extra && extra.genre) || ALL_SORTS[0];
  const skip = Number((extra && extra.skip) || 0);
  const key = e.services.find((k) => SERVICES[k].name === choice);
  if (key) return getCatalog(type, `${e.code}-${key}-${type}`, { skip }, apiKey); // one service: as its own row
  const anyId = `${e.code}-any-${type}`;
  const brand = (e.brands || []).find((b) => b.name === choice);
  if (brand) {
    const list = await within(8000, brandList(e, type, brand, apiKey), null);
    if (!list) return { metas: [], partial: true };
    return { metas: list.slice(skip, skip + 40).map(clean), partial: false };
  }
  if (choice !== ALL_SORTS[0]) {
    const { metas, partial } = await getCatalog(type, anyId, { genre: choice, skip }, apiKey, true);
    return { metas: (await tagServices(e, type, metas, apiKey)).map(clean), partial };
  }
  // If the arrivals aren't ready within 8 s, answer without them but as partial (cached briefly).
  const arrivedOrNull = await within(8000, weekList(ROW_BY_ID.get(`${e.code}-new-${type}`), apiKey), null);
  const arrived = arrivedOrNull || [];
  const a = arrived.length;
  // Later pages: the "everything else" list, shifted by the arrivals shown on the first page.
  const restSkip = skip === 0 ? 0 : Math.ceil(Math.max(0, skip - a) / PAGE_SIZE) * PAGE_SIZE;
  const { metas: rest, partial } = await getCatalog(type, anyId, { genre: 'Newest', skip: restSkip }, apiKey, true);
  const shown = new Set(arrived.map((m) => m.id));
  const restTagged = await tagServices(e, type, rest.filter((m) => !shown.has(m.id)), apiKey);
  const first = skip === 0 ? arrived.map(({ _added, _pop, ...m }) => m) : [];
  return { metas: [...first, ...restTagged].map(clean), partial: partial || (skip === 0 && arrivedOrNull === null) };
}

// A brand's titles on the tick box's services, newest first: TMDB titles made by its production
// companies or shown on its TV networks (two lists merged). Brand lists are short, so the whole
// list is built (up to 10 pages each) and cached for 6 hours.
function brandList(e, type, brand, apiKey) {
  return cached(`brand:${e.code}:${type}:${brand.name}`, 6 * HOUR, async () => {
    const base = {
      ...filterParams(e),
      watch_region: e.region,
      with_watch_providers: [...new Set(e.services.flatMap((k) => SERVICES[k][e.region].ids))].join('|'),
      with_watch_monetization_types: 'flatrate|free|ads',
      include_adult: false,
      language: 'en-US',
      ...sortParams('Newest', type),
    };
    const queries = [];
    if (brand.companies) queries.push({ with_companies: brand.companies.join('|') });
    if (brand.networks && type === 'series') queries.push({ with_networks: brand.networks.join('|') });
    const items = new Map();
    for (const q of queries) {
      for (let page = 1; page <= 10; page++) {
        const d = await tmdb.discover(type, { ...base, ...q, page }, apiKey);
        for (const it of d.results || []) items.set(it.id, it);
        if (page >= (d.total_pages || 1)) break;
      }
    }
    const metas = await Promise.all([...items.values()].map((it) => toMeta(it, type, apiKey)));
    const sorted = metas.filter((m) => m._date && m._date <= today()).sort((a, b) => (a._date < b._date ? 1 : -1));
    return tagServices(e, type, sorted, apiKey);
  });
}

// Adds m._services (where each title streams, among the tick box's services) for a poster tag.
async function tagServices(e, type, metas, apiKey) {
  return Promise.all(
    metas.map(async (m) => {
      if (m._services || !m._tmdb) return m;
      try {
        const d = await tmdb.detailsFull(type, m._tmdb, apiKey);
        const where = (d['watch/providers'] && d['watch/providers'].results && d['watch/providers'].results[e.region]) || {};
        const ids = new Set([...(where.flatrate || []), ...(where.free || []), ...(where.ads || [])].map((p) => p.provider_id));
        m._services = e.services.filter((k) => SERVICES[k][e.region].ids.some((i) => ids.has(i)));
      } catch (err) {
        /* no tag */
      }
      return m;
    })
  );
}

// Public address of this server, for badged poster links (Render sets RENDER_EXTERNAL_URL).
const BASE_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');

// Rotten Tomatoes rarely reviews Indian films, so only English rows show it; Indian-language rows
// show IMDb alone, which keeps them uniform (and saves MDBList lookups).
const showsRottenTomatoes = (row) => !!row && row.edition.lang === 'en';

// Adds ratings: a badge on the poster, a line at the top of the description, and Stremio's
// imdbRating field. With withRt, Rotten Tomatoes too (titles without a known score are queued for
// lookup). meta._services (rows that mix services) adds a service tag to the poster.
function withRatings({ _services, _newDays, _banner, _lang, ...meta }, withRt) {
  const isImdb = /^tt\d+$/.test(meta.id);
  const imdb = isImdb ? imdbRatings.get(meta.id) : null;
  const rt = isImdb && withRt ? mdblist.rt(meta.type, meta.id) : null;
  const rtScore = typeof rt === 'number' ? rt : null;
  const services = _services || [];
  const line = [imdb != null && `IMDb ${imdb.toFixed(1)}`, rtScore != null && `Rotten Tomatoes ${rtScore}%`].filter(Boolean).join(' · ');
  const out = {
    ...meta,
    imdbRating: imdb != null ? imdb.toFixed(1) : undefined,
    description: !line ? meta.description : meta.description ? `${line}\n\n${meta.description}` : line,
  };
  // Wide "hero" banners (banner.js) are switched off: New This Week uses posters like the other
  // rows. To bring them back, set m._banner in weekList and use banner.bannerUrl here.
  if (isImdb) {
    out.poster = poster.posterUrl(BASE_URL, meta.id, meta.poster, imdb, rtScore, services, _newDays ?? null);
  }
  return out;
}

// The owner's install leaves out titles they hid ("Hide from my rows"), except in search, so a
// hidden title can be found and brought back. Short caching there, so a hide shows up quickly.
builder.defineCatalogHandler(async (args) => {
  const r = await catalogFor(args);
  if (!libAllowed(args.config) || args.id.startsWith('search-') || !r || !r.metas) return r;
  return { metas: r.metas.filter((m) => !hidden.isHidden(m.id)), cacheMaxAge: Math.min(r.cacheMaxAge || 60, 60) };
});

async function catalogFor({ type, id, extra, config }) {
  {
  try {
    if (id.startsWith('news-')) return news.catalog(id) || { metas: [] };
    if (id.startsWith('lib-')) {
      if (!libAllowed(config)) return { metas: [] };
      const metas = await libraryRow(type);
      return { metas: metas.map((m) => withRatings(clean(m), m._lang === 'en')), cacheMaxAge: 600, staleRevalidate: 600 };
    }
    if (id === `search-${type}`) {
      const { metas } = await getSearchCatalog(type, extra && extra.search, searchRegion(config), keyFrom(config));
      // Rotten Tomatoes for English titles only, as in the rows.
      return { metas: metas.map((m) => withRatings(clean(m), m._lang === "en")), cacheMaxAge: 3600, staleRevalidate: 3600 };
    }
    const { metas, partial } = await getCatalog(type, id, extra, keyFrom(config));
    const withRt = showsRottenTomatoes(ROW_BY_ID.get(id));
    const rated = metas.map((m) => withRatings(m, withRt));
    // If new arrivals weren't ready, ask Stremio to check back in 2 minutes instead of keeping
    // this incomplete row for half an hour.
    if (partial) return { metas: rated, cacheMaxAge: 120 };
    // Short caching so changes (new arrivals, new poster designs) reach the apps within ~30 minutes.
    return { metas: rated, cacheMaxAge: 900, staleRevalidate: 900, staleError: 7 * 24 * 3600 };
  } catch (e) {
    console.error(`catalog ${id} failed:`, e.message);
    return { metas: [] };
  }
  }
}

// The owner's Library titles that are streaming on the addon's services, latest arrivals first:
// titles that arrived on a service (or got a new season) recently, then the rest, most recently
// added to the Library first.
function libraryRow(type) {
  return cached(`lib-row:${type}`, 10 * 60 * 1000, async () => {
    const f = await library.file(ENV_KEY);
    const metas = await Promise.all(
      f.items.filter((x) => x.type === type).map(async (x) => {
        try {
          const d = await tmdb.details(type, x.tmdbId, ENV_KEY);
          const m = await toMeta(d, type, ENV_KEY, x.imdb);
          const byDate = Object.entries(x.since).sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
          const keys = byDate.map(([k]) => k);
          const names = keys.map((k) => SERVICES[k].name).join(', ');
          const arrived = byDate[0][1] > f.startedOn ? byDate[0][1] : null; // null: already there when we started looking
          const event = [arrived, x.newSeason && x.newSeason.date].filter(Boolean).sort().pop() || '';
          const line = x.newSeason && x.newSeason.date === event
            ? `Season ${x.newSeason.n} · ${names} · ${shortDate(x.newSeason.date)}`
            : arrived ? `New on ${names} · ${shortDate(arrived)}` : `On ${names}`;
          m.description = `📚 In your Library. ${line}${m.description ? '\n\n' + m.description : ''}`;
          m._services = keys;
          if (event && daysSince(event) <= 7) m._newDays = daysSince(event);
          m._lang = d.original_language;
          m._event = event;
          m._addedAt = x.addedAt || '';
          return m;
        } catch (e) {
          return null;
        }
      })
    );
    return metas
      .filter(Boolean)
      .sort((a, b) => (a._event < b._event ? 1 : a._event > b._event ? -1 : a._addedAt < b._addedAt ? 1 : a._addedAt > b._addedAt ? -1 : 0))
      .map(({ _event, _addedAt, ...m }) => m);
  });
}

// Only for titles without an IMDb ID (id = tmdb:movie:123 / tmdb:series:456).
builder.defineMetaHandler(async ({ type, id, config }) => {
  if (id.startsWith(news.PREFIX)) return (await news.meta(id)) || { meta: null };
  const apiKey = keyFrom(config);
  const m = /^tmdb:(movie|series):(\d+)$/.exec(id);
  if (!m || !apiKey) return { meta: null };
  try {
    const d = await tmdb.details(m[1], m[2], apiKey);
    const runtime = d.runtime || (d.episode_run_time && d.episode_run_time[0]);
    const date = dateOf(d);
    return {
      meta: {
        id,
        type,
        name: d.title || d.name,
        poster: tmdb.poster(d.poster_path),
        background: tmdb.backdrop(d.backdrop_path),
        description: d.overview || undefined,
        releaseInfo: date ? date.slice(0, 4) : undefined,
        genres: (d.genres || []).map((g) => g.name),
        runtime: runtime ? `${runtime} min` : undefined,
        website: d.homepage || undefined,
        behaviorHints: m[1] === 'movie' ? { defaultVideoId: id } : undefined,
      },
      cacheMaxAge: 24 * 3600,
    };
  } catch (e) {
    console.error(`meta ${id} failed:`, e.message);
    return { meta: null };
  }
});

// Streams only for the live news channels: their YouTube live stream.
// Streams: the news channels' live streams; and, on the owner's install only, one entry on every
// film and show that hides it from (or brings it back to) their rows. Playing it records the
// choice and shows a 3-second confirmation (server.js, /hide/...).
builder.defineStreamHandler(async ({ id, config }) => {
  if (id.startsWith(news.PREFIX)) return (await news.streams(id)) || { streams: [] };
  const base = String(id).split(':')[0];
  if (!libAllowed(config) || !/^tt\d+$/.test(base)) return { streams: [] };
  const isHidden = hidden.isHidden(base);
  const label = isHidden ? '↩ Show in my rows again' : '🚫 Hide from my rows';
  return {
    streams: [{ url: `${PUBLIC_BASE}/hide/${LIB_TOKEN}/${base}/${isHidden ? 'show' : 'hide'}.mp4`, name: 'OTT Catalogs', title: label, description: label }],
    cacheMaxAge: 0,
  };
});

// ---------------------------------------------------------------------------------------------
// "Dubbed" rows: films originally in other languages (e.g. Malayalam, Hindi) that have an audio
// track in the row's language (e.g. Tamil) on one of the row's services. The list comes from
// JustWatch (dubs.js); each film's original language, date and popularity from TMDB. The whole
// row is built here, sorted, and handed to Stremio a page at a time.
// ---------------------------------------------------------------------------------------------
const DUB_PAGE = 40;
const LANG_NAMES = { ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', hi: 'Hindi', kn: 'Kannada' };
const dubStats = new Map();

function dubList(row, apiKey) {
  return cached(`dub-list:${row.id}`, 3 * HOUR, async () => {
    const e = row.edition;
    const services = e.services.map((key) => ({ key, jw: SERVICES[key][e.region].jw }));
    const found = await dubs.films(e.region, e.audio, services);
    let failed = 0;
    const metas = await Promise.all(
      [...found].map(async ([tmdbId, info]) => {
        try {
          const d = await tmdb.details('movie', tmdbId, apiKey);
          if (!e.originalLangs.includes(d.original_language) || !dateOf(d) || dateOf(d) > today()) return null;
          const m = await toMeta(d, 'movie', apiKey, info.imdbId);
          const keys = e.services.filter((k) => info.services.has(k));
          m.description = `${LANG_NAMES[e.audio] || e.audio} audio on ${keys.map((k) => SERVICES[k].name).join(', ')}.${m.description ? '\n\n' + m.description : ''}`;
          m._services = keys;
          m._pop = d.popularity || 0;
          m._vote = d.vote_count >= 10 ? d.vote_average || 0 : 0;
          return m;
        } catch (err) {
          if (!/ 404 /.test(err.message)) failed++;
          return null;
        }
      })
    );
    const list = metas.filter(Boolean);
    dubStats.set(row.id, { at: new Date().toISOString(), candidates: found.size, kept: list.length, failed });
    if (failed > found.size * 0.05) throw new Error(`${failed} of ${found.size} TMDB lookups failed for ${row.id}`);
    return list;
  });
}

async function getDubCatalog(row, extra, apiKey) {
  const choice = (extra && extra.genre) || 'Newest';
  const range = rangeOf(choice);
  const list = await within(8000, dubList(row, apiKey), null);
  if (!list) return { metas: [], partial: true };
  let items = range ? list.filter((m) => m._date >= range[0] && m._date <= range[1]) : list.slice();
  const byDate = (a, b) => (a._date < b._date ? 1 : a._date > b._date ? -1 : 0);
  if (choice === 'Popular' || range) items.sort((a, b) => b._pop - a._pop);
  else if (choice === 'Top rated') items = items.filter((m) => m._vote > 0).sort((a, b) => b._vote - a._vote);
  else items.sort(byDate);
  const skip = Number((extra && extra.skip) || 0);
  return {
    metas: items.slice(skip, skip + DUB_PAGE).map(({ _pop, _vote, ...m }) => clean(m)),
    partial: false,
  };
}

// ---------------------------------------------------------------------------------------------
// "New This Week" rows: titles in the row's language that arrived on any of its services in the
// last 7 days (from the new-arrivals file), most recent arrival first, if they look genuinely new
// (see looksNew).
// ---------------------------------------------------------------------------------------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (d) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const weekStats = new Map();

// A series' latest season that has started (TMDB details `seasons`, specials left out), or null.
function latestSeason(d) {
  const now = today();
  const started = (d.seasons || []).filter((x) => x.season_number > 0 && x.air_date && x.air_date <= now);
  return started.sort((a, b) => (a.air_date < b.air_date ? 1 : -1))[0] || null;
}

// One tick box's part of a New This Week row: [{ meta, keys, added, region }], plus stats.
async function weekForEdition(row, e, apiKey) {
  const services = e.services.map((key) => ({ key, jw: SERVICES[key][e.region].jw }));
  const found = await justwatch.arrivalsByTitle(e.region, services, row.type);
  const since = new Date(Date.now() - 6 * 24 * HOUR).toISOString().slice(0, 10);
  // Plus titles the record saw arrive that JustWatch's lists missed.
  for (const { key } of services) {
    for (const [id, first] of await catalogue.firstSeenSince(e.region, e.lang, row.type, key, since)) {
      const x = found.get(id);
      if (!x) found.set(id, { imdbId: null, added: first, services: new Set([key]), bulk: false, known: true });
      else if (x.added < since) Object.assign(x, { added: first, services: new Set([key]), bulk: false, known: true });
      else x.services.add(key);
    }
  }
  let failed = 0;
  const seen = [];
  const items = await Promise.all(
    [...found].filter(([, x]) => x.added >= since).map(async ([tmdbId, x]) => {
      try {
        const d = await tmdb.details(row.type, tmdbId, apiKey);
        // Series: the latest season that has started counts (a new season of an older show is new).
        const season = row.type === 'series' ? latestSeason(d) : null;
        const released = season ? season.air_date : dateOf(d);
        if (!belongs(e, d) || !released || released > today()) return null;
        if (!d.poster_path) return null; // would show as a blank card
        // English: the services add many obscure titles every week; skip ones hardly anyone has
        // looked at or rated.
        if (e.lang === 'en' && (d.vote_count || 0) < EN_MIN_VOTES && (d.popularity || 0) < EN_MIN_POPULARITY) return null;
        // A new season of a show that was already on the service: the record knows the show, so
        // it can't tell; a season that started within SERIES_WINDOW days of the arrival counts.
        const newSeason = season && season.season_number > 1 && season.air_date >= daysBefore(x.added, SERIES_WINDOW);
        const { ok, by } = newSeason ? { ok: true, by: 'new season' } : await isNewArrival(e, row.type, tmdbId, x, released, d.vote_count || 0);
        seen.push({ title: d.title || d.name, region: e.region, released, added: x.added, bulk: x.bulk, services: [...x.services], kept: ok, by, votes: d.vote_count, pop: Math.round(d.popularity || 0) });
        if (!ok) return null;
        const meta = await toMeta(d, row.type, apiKey, x.imdbId);
        meta._pop = d.popularity || 0;
        const seasonNo = season && season.season_number > 1 ? season.season_number : null;
        return { meta, keys: e.services.filter((k) => x.services.has(k)), added: x.added, region: e.region, seasonNo };
      } catch (err) {
        if (!/ 404 /.test(err.message)) failed++;
        return null;
      }
    })
  );
  return { items: items.filter(Boolean), candidates: found.size, failed, seen };
}

function weekList(row, apiKey) {
  return cached(`week:${row.id}`, 20 * 60 * 1000, async () => {
    const editions = row.editions || [row.edition];
    const parts = await Promise.all(editions.map((e) => weekForEdition(row, e, apiKey)));
    const shared = editions.length > 1; // English: say which country each service is in
    const REGION = { IN: 'India', US: 'US' };
    // Merge the tick boxes' parts by title.
    const byId = new Map();
    for (const { items } of parts) {
      for (const it of items) {
        const t = byId.get(it.meta.id);
        const where = it.keys.map((k) => `${SERVICES[k].name}${shared ? ` (${REGION[it.region] || it.region})` : ''}`);
        if (!t) byId.set(it.meta.id, { ...it, where, keys: [...it.keys] });
        else {
          t.where.push(...where);
          for (const k of it.keys) if (!t.keys.includes(k)) t.keys.push(k);
          if (it.added > t.added) t.added = it.added;
        }
      }
    }
    const metas = [...byId.values()].map(({ meta, keys, added, where, seasonNo }) => {
      const what = seasonNo ? `Season ${seasonNo} new on` : 'New on';
      meta.description = `${what} ${where.join(', ')} · ${shortDate(added)}${meta.description ? '\n\n' + meta.description : ''}`;
      meta._services = keys;
      meta._newDays = daysSince(added); // NEW chip
      meta._added = added;
      return meta;
    });
    // Most recent arrival first (most popular first within a day).
    const english = row.edition.lang === 'en';
    const byDate = (a, b) => (a._added < b._added ? 1 : a._added > b._added ? -1 : b._pop - a._pop);
    const list = metas.sort(byDate).slice(0, english ? EN_WEEK_MAX : undefined);
    const failed = parts.reduce((n, p) => n + p.failed, 0);
    weekStats.set(row.id, {
      at: new Date().toISOString(),
      candidates: parts.reduce((n, p) => n + p.candidates, 0),
      kept: list.length,
      failed,
      titles: parts.flatMap((p) => p.seen).sort((a, b) => (a.added < b.added ? 1 : -1)),
    });
    if (failed) throw new Error(`${failed} TMDB lookups failed for ${row.id}`);
    return list;
  });
}

async function getWeekCatalog(row, extra, apiKey) {
  if (Number((extra && extra.skip) || 0) > 0) return { metas: [], partial: false }; // one page
  const list = await within(8000, weekList(row, apiKey), null);
  if (!list) return { metas: [], partial: true };
  return { metas: list.map(({ _added, _pop, ...m }) => clean(m)), partial: false };
}

// Loads the first page of every row (default view) so rows open instantly. New arrivals are
// prepared first, and only for rows whose default view uses them (Newest), Indian rows first.
// ---------------------------------------------------------------------------------------------
// "Hidden Gems": well-rated films of the last 10 years with relatively few IMDb votes (so not the
// big hits everyone has seen) that are streaming on the tick box's services. Candidates come from TMDB (best rated
// first), the rating and vote count from IMDb's dataset. Rebuilt every 12 hours.
// ---------------------------------------------------------------------------------------------
// Last 10 years only (older well-rated films are classics, not hidden), feature length, and no
// documentaries, TV movies, concert films or stand-up specials (which otherwise fill the rows).
const GEMS = {
  indian: { minRating: 7.3, minVotes: 300, maxVotes: 6000, tmdbMinVotes: 3 },
  en: { minRating: 7.2, minVotes: 2000, maxVotes: 40000, tmdbMinVotes: 30 },
};
const GEMS_YEARS = 10;
const GEMS_NOT_GENRES = '99|10770|10402'; // documentary, TV movie, music (concerts)
// Stand-up specials: comedy only, titled "Comedian Name: Show".
const isStandUp = (item) => (item.genre_ids || []).join() === '35' && /^[^:]{3,40}: /.test(item.title || '');
const GEMS_NOT_KEYWORDS = '9716'; // stand-up comedy
const GEMS_PAGES = 15; // TMDB candidates: 15 pages × 20
const GEMS_MAX = 80;
const GEMS_PAGE = 40;
const gemsStats = new Map();

function gemsList(row, apiKey) {
  return cached(`gems:${row.id}`, 12 * HOUR, async () => {
    if (!imdbRatings.loaded()) throw new Error('IMDb ratings not loaded yet'); // not cached: try again later
    const e = row.edition;
    const rule = e.lang === 'en' ? GEMS.en : GEMS.indian;
    const ids = e.services.flatMap((k) => SERVICES[k][e.region].ids);
    const params = {
      with_original_language: e.lang,
      watch_region: e.region,
      with_watch_providers: ids.join('|'),
      with_watch_monetization_types: 'flatrate|free|ads',
      sort_by: 'vote_average.desc',
      'vote_count.gte': rule.tmdbMinVotes,
      'primary_release_date.lte': today(),
      'primary_release_date.gte': `${THIS_YEAR - GEMS_YEARS}-01-01`,
      without_genres: GEMS_NOT_GENRES,
      without_keywords: GEMS_NOT_KEYWORDS,
      'with_runtime.gte': 60,
      include_adult: false,
    };
    const candidates = [];
    for (let page = 1; page <= GEMS_PAGES; page++) {
      const d = await tmdb.discover('movie', { ...params, page }, apiKey);
      candidates.push(...(d.results || []).filter((r) => !isStandUp(r)));
      if (page >= (d.total_pages || 1)) break;
    }
    const metas = await Promise.all(
      candidates.map(async (item) => {
        const imdb = await tmdb.imdbId('movie', item.id, apiKey);
        if (!imdb) return null;
        const rating = imdbRatings.get(imdb);
        const votes = imdbRatings.votes(imdb);
        if (rating == null || rating < rule.minRating || votes < rule.minVotes || votes > rule.maxVotes) return null;
        const m = await toMeta(item, 'movie', apiKey, imdb);
        m._rating = rating;
        m._votes = votes;
        return m;
      })
    );
    const list = metas
      .filter(Boolean)
      .sort((a, b) => b._rating - a._rating || b._votes - a._votes)
      .slice(0, GEMS_MAX);
    gemsStats.set(row.id, { at: new Date().toISOString(), candidates: candidates.length, kept: list.length, titles: list.map((m) => `${m.name} (${m.releaseInfo}) ${m._rating} / ${m._votes} votes`) });
    return list;
  });
}

async function getGemsCatalog(row, extra, apiKey) {
  const list = await within(8000, gemsList(row, apiKey), null);
  if (!list) return { metas: [], partial: true };
  const skip = Number((extra && extra.skip) || 0);
  return { metas: list.slice(skip, skip + GEMS_PAGE).map(({ _rating, _votes, ...m }) => clean(m)), partial: false };
}

async function warmUp() {
  if (!ENV_KEY) return;
  const started = Date.now();
  for (const r of ROWS.filter((r) => r.newWeek)) await weekList(r, ENV_KEY).catch((e) => console.error('new this week:', e.message));
  for (const r of ROWS.filter((r) => r.dub)) await dubList(r, ENV_KEY).catch((e) => console.error('dubs:', e.message));
  for (const r of ROWS.filter((r) => r.gems)) await gemsList(r, ENV_KEY).catch((e) => console.error('gems:', e.message));
  for (const r of ROWS.filter((r) => !r.dub && !r.newWeek && !r.gems && (r.edition.defaultSort || 'Newest') === 'Newest')) {
    await recentArrivals(r, ENV_KEY).catch((e) => console.error('arrivals:', e.message));
  }
  const results = await Promise.allSettled(
    ROWS.map((r) => getCatalog(r.type, r.id, {}, ENV_KEY).then(({ metas }) => metas.map((m) => withRatings(m, showsRottenTomatoes(r))))) // also queues rating lookups
  );
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  console.log(`warm-up: ${ok}/${results.length} rows loaded in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

module.exports = builder.getInterface();
module.exports.EDITIONS = TICK_BOXES;
// One line for the install page, e.g. "7 services · New This Week · Prime Video, aha, …"
module.exports.describe = (e) => {
  if (e.news) return `Tamil, Indian English and world news channels, live from their official YouTube channels`;
  const names = e.services.map((k) => SERVICES[k].name).join(', ');
  if (e.audio) return `${e.originalLangs.map((l) => ({ ml: 'Malayalam', hi: 'Hindi', te: 'Telugu', kn: 'Kannada' }[l] || l)).join(' & ')} films with Tamil audio on ${names}`;
  const bits = [e.types.length === 1 ? 'Movies' : 'Movies & series'];
  if (e.newThisWeek) bits.push('New This Week');
  if (e.defaultSort === 'Popular') bits.push('popular first');
  return `${bits.join(' · ')} — ${names}`;
};
module.exports.weekStats = (id) => ({ row: weekStats.get(id) || 'not built yet', file: justwatch.status() });
module.exports.gemsStats = (id) => ({ row: gemsStats.get(id) || 'not built yet', imdb: imdbRatings.status() });
module.exports.dubStats = (id) => ({ row: dubStats.get(id) || 'not built yet', file: dubs.status() });
module.exports.warmUp = warmUp;
module.exports.arrivalStats = (id) => ({ row: arrivalStats.get(id) || 'not checked yet', justwatch: justwatch.status() });
module.exports.manifestFor = manifestFor;
module.exports.languagesFrom = languagesFrom;
module.exports.chipsFrom = chipsFrom;
module.exports.chipsOf = chipsOf;
module.exports.hasServerKey = !!ENV_KEY;
module.exports.libraryStatus = library.status;
module.exports.hiddenStatus = hidden.status;
module.exports.libToken = LIB_TOKEN;
