// Titles the owner hid from their rows ("🚫 Hide from my rows" in a title's stream list).
// Kept in memory, and saved by a small GitHub job (.github/workflows/hidden.yml) to hidden.json on
// the repository's `prefs` branch, since Render's free server keeps no files. Started with the
// same GITHUB_DISPATCH_TOKEN as dispatcher.js. Only the owner's install (library token) is affected.

const { dispatch } = require('./dispatcher');

const URL_ = process.env.HIDDEN_URL || 'https://raw.githubusercontent.com/harihara-rajan/Catlogs/prefs/hidden.json';
const ids = new Set();
// Changes made here since the last read of hidden.json (that file may not have them yet).
const pending = new Map();
let loadedAt = null;
let lastError = null;

async function load() {
  try {
    const res = await fetch(`${URL_}?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
    if (res.status === 404) { loadedAt = new Date().toISOString(); return; } // nothing hidden yet
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const f = await res.json();
    const fromFile = new Set(f.ids || []);
    ids.clear();
    for (const id of fromFile) ids.add(id);
    // Keep this server's newer changes until the file has them.
    for (const [id, p] of pending) {
      if ((p.hide && fromFile.has(id)) || (!p.hide && !fromFile.has(id))) pending.delete(id);
      else if (p.hide) ids.add(id);
      else ids.delete(id);
    }
    loadedAt = new Date().toISOString();
    lastError = null;
  } catch (e) {
    lastError = e.message;
  }
}

function start() {
  load();
  setInterval(load, 10 * 60 * 1000);
}

const isHidden = (id) => ids.has(String(id).split(':')[0]);

function set(id, hide) {
  const base = String(id).split(':')[0];
  if (!/^tt\d+$/.test(base)) return false;
  if (hide === ids.has(base)) return true;
  if (hide) ids.add(base);
  else ids.delete(base);
  pending.set(base, { hide, at: Date.now() });
  dispatch(`${hide ? 'hide' : 'show'} ${base}`, 'hidden.yml', { id: base, action: hide ? 'hide' : 'show' });
  return true;
}

const status = () => ({ count: ids.size, loadedAt, pending: pending.size, error: lastError });

module.exports = { start, isHidden, set, status };
