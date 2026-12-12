// Reads the "From your Library" file (scripts/fetch-library.js, on the data branch) and decrypts
// it with TMDB_API_KEY (library-crypto.js).

const { cached } = require('./cache');
const { decrypt } = require('./library-crypto');

const URL_ = process.env.LIBRARY_URL || 'https://raw.githubusercontent.com/harihara-rajan/Catlogs/data/library.enc.json';
const MIN = 60 * 1000;
let last = null;
let lastError = null;

function file(secret) {
  return cached('library-file', 10 * MIN, async () => {
    try {
      const res = await fetch(`${URL_}?t=${Math.floor(Date.now() / (10 * MIN))}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const f = decrypt(await res.json(), secret);
      last = { generatedAt: f.generatedAt, films: f.items.filter((x) => x.type === 'movie').length, series: f.items.filter((x) => x.type === 'series').length };
      lastError = null;
      return f;
    } catch (e) {
      lastError = { at: new Date().toISOString(), message: /auth|decrypt|Unsupported state/i.test(e.message) ? "can't decrypt (the TMDB keys on GitHub and Render differ?)" : e.message };
      throw new Error(`library file: ${lastError.message}`);
    }
  });
}

// Counts only: the titles stay private.
const status = () => ({ file: last, error: lastError });

module.exports = { file, status };
