// The "From your Library" file holds titles from the owner's Stremio Library, and the repository
// (with its data branch) is public, so the GitHub job encrypts it (AES-256-GCM) and the server
// decrypts it. The key is derived from TMDB_API_KEY, which both already have as a secret.
// The same secret also gives the token that only the owner's install link carries, so only that
// install gets the rows.

const crypto = require('crypto');

const keyOf = (secret) => crypto.createHash('sha256').update(`ott-catalogs-library:${secret}`).digest();
const tokenOf = (secret) => (secret ? crypto.createHash('sha256').update(`ott-catalogs-library-row:${secret}`).digest('hex').slice(0, 24) : '');

function encrypt(obj, secret) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}

function decrypt(box, secret) {
  if (!box || box.v !== 1) throw new Error('not an encrypted library file');
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(secret), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
}

module.exports = { encrypt, decrypt, tokenOf };
