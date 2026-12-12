// Updates this addon in the owner's Stremio account after a deploy, so new rows, names and
// dropdowns show up without reinstalling. Stremio keeps each account's installed addons (with a
// saved copy of each addon's manifest) in its addon collection, which the apps sync from; this
// logs in, replaces the saved manifest of every installed copy of this addon with the live one
// (fetched from that copy's own install link, so its chosen languages and rows are kept), and logs
// out again. Tick boxes listed in stremio-account.json ("addLanguages") are added to the install
// link if missing, so a new kind of row the owner asked for shows up too.
//
//   STREMIO_EMAIL=... STREMIO_PASSWORD=... node scripts/sync-stremio.js [expected-version]
//
// With expected-version it first waits (up to 15 minutes) until the server serves that version.
// Never prints the credentials or the session key.

const fs = require('fs');
const path = require('path');
const { tokenOf } = require('../library-crypto');

// The owner's token for the "Your Library" rows (only install links with it get them).
const LIB_TOKEN = tokenOf(process.env.TMDB_API_KEY || '');

const API = 'https://api.strem.io/api';
// Tick boxes the owner asked for that their install link should include (stremio-account.json).
let ADD = [];
try {
  ADD = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'stremio-account.json'), 'utf8')).addLanguages || [];
} catch { /* none */ }

// The install link with any missing tick boxes from ADD added to its "languages".
function withLanguages(transportUrl) {
  const u = new URL(transportUrl);
  const parts = u.pathname.split('/').filter(Boolean); // [config?, 'manifest.json']
  let config = {};
  if (parts.length > 1) {
    try { config = JSON.parse(decodeURIComponent(parts[0])); } catch { return transportUrl; }
  }
  const langs = (typeof config.languages === 'string' ? config.languages : 'ta').split(',').map((s) => s.trim()).filter(Boolean);
  const missing = ADD.filter((c) => !langs.includes(c));
  const needsLib = LIB_TOKEN && config.lib !== LIB_TOKEN;
  if (!missing.length && !needsLib) return transportUrl;
  if (missing.length) {
    config.languages = [...langs, ...missing].join(',');
    console.log(`Adding ${missing.join(', ')} to the install link.`);
  }
  if (needsLib) {
    config.lib = LIB_TOKEN;
    console.log('Adding the Library rows to the install link.');
  }
  return `${u.origin}/${encodeURIComponent(JSON.stringify(config))}/manifest.json`;
}
const HOST = 'tamil-ott-catalogs.onrender.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, body) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method}: ${(j.error && (j.error.message || j.error)) || `HTTP ${res.status}`}`);
  return j.result;
}

async function liveManifest(url) {
  const res = await fetch(url, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
  return res.json();
}

async function waitForVersion(version) {
  for (let i = 0; i < 45; i++) {
    try {
      const m = await liveManifest(`https://${HOST}/manifest.json?v=${Date.now()}`);
      if (m.version === version) return console.log(`Server is on ${version}.`);
      if (i % 4 === 0) console.log(`Server still on ${m.version}, waiting for ${version}...`);
    } catch (e) {
      if (i % 4 === 0) console.log(`Server not answering yet (${e.message}), waiting...`);
    }
    await sleep(20000);
  }
  throw new Error(`the server didn't reach ${version} within 15 minutes`);
}

async function main() {
  const { STREMIO_EMAIL: email, STREMIO_PASSWORD: password } = process.env;
  if (!email || !password) {
    console.log('No STREMIO_EMAIL / STREMIO_PASSWORD secrets: skipping the Stremio account update.');
    return;
  }
  const expected = process.argv[2];
  if (expected) await waitForVersion(expected);

  const login = await call('login', { type: 'Login', email, password, facebook: false });
  const authKey = login && login.authKey;
  if (!authKey) throw new Error('login gave no session key');
  console.log(`::add-mask::${authKey}`);
  try {
    const col = await call('addonCollectionGet', { type: 'AddonCollectionGet', authKey, update: true });
    const addons = (col && col.addons) || [];
    let updated = 0;
    for (const a of addons) {
      let host;
      try { host = new URL(a.transportUrl).host; } catch { continue; }
      if (host !== HOST) continue;
      a.transportUrl = withLanguages(a.transportUrl);
      const fresh = await liveManifest(a.transportUrl);
      const before = a.manifest || {};
      console.log(`${before.name || '?'}: ${before.version || '?'} (${(before.catalogs || []).length} rows) -> ${fresh.version} (${(fresh.catalogs || []).length} rows)`);
      a.manifest = fresh;
      updated++;
    }
    if (!updated) {
      console.log(`This addon isn't installed in the account (no addon from ${HOST}); nothing to update.`);
      return;
    }
    await call('addonCollectionSet', { type: 'AddonCollectionSet', authKey, addons });
    console.log(`Updated ${updated} installed cop${updated === 1 ? 'y' : 'ies'} of the addon in the Stremio account.`);
  } finally {
    await call('logout', { type: 'Logout', authKey }).catch(() => {});
  }
}

main().catch((e) => {
  console.log(`::error::Stremio account update failed: ${e.message}`);
  process.exit(1);
});
