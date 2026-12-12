// "From your Library, now streaming": reads the owner's Stremio Library (titles added to it, not
// just watched ones), checks on TMDB which are streaming on the addon's services (India and US),
// remembers since when, and writes the result encrypted (library-crypto.js) for the data branch.
//
//   STREMIO_EMAIL=... STREMIO_PASSWORD=... TMDB_API_KEY=... node scripts/fetch-library.js previous.enc.json library.enc.json
//
// The repository's logs are public: this prints counts only, never titles.

const fs = require('fs');
const { SERVICES } = require('../services');
const { encrypt, decrypt } = require('../library-crypto');

const [prevPath, outPath] = process.argv.slice(2);
const { STREMIO_EMAIL: email, STREMIO_PASSWORD: password, TMDB_API_KEY: KEY } = process.env;
const API = 'https://api.strem.io/api';
const today = new Date().toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

async function stremio(method, body) {
  const res = await fetch(`${API}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method}: ${(j.error && (j.error.message || j.error)) || `HTTP ${res.status}`}`);
  return j.result;
}

async function tmdb(path, q = {}) {
  const u = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const headers = {};
  if (KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${KEY}`;
  else u.searchParams.set('api_key', KEY);
  for (let i = 0; i < 3; i++) {
    const res = await fetch(u, { headers, signal: AbortSignal.timeout(20000) });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 2000 * (i + 1))); continue; }
    if (!res.ok) throw new Error(`TMDB ${path}: HTTP ${res.status}`);
    return res.json();
  }
  throw new Error(`TMDB ${path}: rate limited`);
}

// TMDB provider id -> service keys, per country.
const PROVIDERS = {};
for (const [key, s] of Object.entries(SERVICES)) {
  for (const country of ['IN', 'US']) {
    if (!s[country]) continue;
    for (const id of s[country].ids) ((PROVIDERS[country] ||= {})[id] ||= new Set()).add(key);
  }
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); } }));
  return out;
}

async function main() {
  if (!email || !password || !KEY) {
    console.log('No STREMIO_EMAIL / STREMIO_PASSWORD / TMDB_API_KEY: skipping the Library.');
    return;
  }
  let prev = null;
  try { prev = decrypt(JSON.parse(fs.readFileSync(prevPath, 'utf8')), KEY); } catch { /* first run or unreadable */ }
  const prevItems = new Map(((prev && prev.items) || []).map((x) => [x.imdb, x]));
  const prevIds = (prev && prev.ids) || {};

  // The Library (removed = taken out of it; temp = only in "Continue watching", never added).
  const login = await stremio('login', { type: 'Login', email, password, facebook: false });
  const authKey = login && login.authKey;
  if (!authKey) throw new Error('login gave no session key');
  console.log(`::add-mask::${authKey}`);
  let lib;
  try {
    lib = await stremio('datastoreGet', { authKey, collection: 'libraryItem', ids: [], all: true });
  } finally {
    await stremio('logout', { type: 'Logout', authKey }).catch(() => {});
  }
  const watched = (x) => x.state && (x.state.timesWatched > 0 || x.state.flaggedWatched > 0);
  const wanted = (lib || []).filter((x) => !x.removed && !x.temp && /^tt\d+$/.test(x._id) && (x.type === 'series' || (x.type === 'movie' && !watched(x))));
  console.log(`Library: ${(lib || []).length} items, ${wanted.length} to check (unwatched films and series).`);

  const ids = {};
  const results = await pool(wanted, 6, async (x) => {
    const tmdbType = x.type === 'movie' ? 'movie' : 'tv';
    let tmdbId = prevIds[x._id];
    if (!tmdbId) {
      const f = await tmdb(`/find/${x._id}`, { external_source: 'imdb_id' });
      const hit = (f[`${tmdbType}_results`] || [])[0];
      if (!hit) return null;
      tmdbId = hit.id;
    }
    ids[x._id] = tmdbId;
    const d = await tmdb(`/${tmdbType}/${tmdbId}`, { append_to_response: 'watch/providers' });
    const results = (d['watch/providers'] && d['watch/providers'].results) || {};
    const keys = new Set();
    for (const country of ['IN', 'US']) {
      const where = results[country] || {};
      for (const p of [...(where.flatrate || []), ...(where.free || []), ...(where.ads || [])]) for (const k of (PROVIDERS[country][p.provider_id] || [])) keys.add(k);
    }
    if (!keys.size) return null;
    const before = prevItems.get(x._id);
    const since = {};
    for (const k of keys) since[k] = (before && before.since && before.since[k]) || today;
    // Series: the latest season, if it started in the last 30 days.
    let newSeason = null;
    if (x.type === 'series') {
      const seasons = (d.seasons || []).filter((s) => s.season_number > 0 && s.air_date && s.air_date <= today);
      const last = seasons[seasons.length - 1];
      if (last && last.season_number > 1 && daysBetween(last.air_date, today) <= 30) newSeason = { n: last.season_number, date: last.air_date };
    }
    return {
      imdb: x._id,
      type: x.type,
      tmdbId,
      addedAt: x._ctime || null,
      since,
      newSeason,
    };
  });
  const items = results.filter(Boolean);
  // The day of the first check: titles already streaming then get that date, which only means
  // "streaming when we started looking", so they never count as new arrivals.
  const startedOn = (prev && prev.startedOn) || today;
  fs.writeFileSync(outPath, JSON.stringify(encrypt({ generatedAt: new Date().toISOString(), startedOn, items, ids }, KEY)));
  const fresh = items.filter((it) => Object.values(it.since).some((d0) => d0 > startedOn && daysBetween(d0, today) <= 7)).length;
  console.log(`Streaming now: ${items.filter((i) => i.type === 'movie').length} films, ${items.filter((i) => i.type === 'series').length} series (${fresh} arrived in the last 7 days, ${items.filter((i) => i.newSeason).length} with a new season).`);
}

main().catch((e) => {
  console.log(`::warning::Library check failed: ${e.message}`);
  process.exit(1);
});
