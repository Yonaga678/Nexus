'use strict';
const { randomBytes, createHash, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { WorkQueue } = require('./work-queue');
const { CONFIG } = require('./config');
const deriveKey = promisify(scrypt);

// Versioned hashes retain every existing password while raising new hash cost.
// The current 32 MiB profile follows OWASP's scrypt N=2^15,r=8,p=3 option.
const PASSWORD_KEY_BYTES = 64;
const PASSWORD_INPUT_MAX_LENGTH = 128;
const PASSWORD_PROFILES = Object.freeze({
  legacy: Object.freeze({ N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }),
  v2: Object.freeze({ N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }),
});
const COOKIE_NAME = 'nexus_session';
const LOGIN_INPUT_MAX_LENGTH = 128;
const LEGACY_HASH = /^[a-f0-9]{32}:[a-f0-9]{128}$/i;
const CURRENT_HASH = /^v2:[a-f0-9]{32}:[a-f0-9]{128}$/i;
const passwordQueue = new WorkQueue(CONFIG.authWork);
const sessionStatements = new WeakMap();
let dummyHash;

function normalizeLoginUsername(value) {
  if (typeof value !== 'string' || value.length > LOGIN_INPUT_MAX_LENGTH) return '';
  const normalized = value.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g,'').trim().replace(/^@/,'').toLowerCase();
  return /^[a-z0-9_.]{1,24}$/.test(normalized) ? normalized : '';
}
function validPasswordHash(value) { return typeof value === 'string' && (LEGACY_HASH.test(value) || CURRENT_HASH.test(value)); }
function needsPasswordUpgrade(value) { return typeof value === 'string' && LEGACY_HASH.test(value); }
function digest(value) { return createHash('sha256').update(value).digest('hex'); }
function cookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => {
    const at = part.indexOf('=');
    return at < 0 ? [part.trim(), ''] : [part.slice(0, at).trim(), part.slice(at + 1).trim()];
  }));
}
async function hashPassword(password) {
  if (typeof password !== 'string' || password.length > PASSWORD_INPUT_MAX_LENGTH) throw new Error('Invalid password input.');
  const salt = randomBytes(16).toString('hex');
  const key = await passwordQueue.run(() => deriveKey(password,salt,PASSWORD_KEY_BYTES,PASSWORD_PROFILES.v2));
  return `v2:${salt}:${key.toString('hex')}`;
}
async function checkPassword(password, stored) {
  if (typeof password !== 'string' || password.length > PASSWORD_INPUT_MAX_LENGTH || !validPasswordHash(stored)) return false;
  const legacy = needsPasswordUpgrade(stored), parts = stored.split(':'), salt = parts[legacy ? 0 : 1], hash = parts[legacy ? 1 : 2];
  const key = await passwordQueue.run(() => deriveKey(password,salt,PASSWORD_KEY_BYTES,legacy ? PASSWORD_PROFILES.legacy : PASSWORD_PROFILES.v2));
  const expected = Buffer.from(hash, 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}
function dummyPasswordHash() {
  if (!dummyHash) dummyHash = hashPassword(randomBytes(32).toString('hex')).catch(error => { dummyHash = undefined; throw error; });
  return dummyHash;
}
function findSession(db, header) {
  const token = cookies(header)[COOKIE_NAME];
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null;
  let statement = sessionStatements.get(db);
  if (!statement) { statement = db.prepare('SELECT userId,hash,expiresAt FROM sessions WHERE hash=? AND expiresAt>?'); sessionStatements.set(db,statement); }
  return statement.get(digest(token),Date.now()) || null;
}
function createSession(db, res, userId, config) {
  const token = randomBytes(32).toString('hex'), at = Date.now(), maxAge = config.sessionDays * 86400000;
  db.prepare('DELETE FROM sessions WHERE expiresAt <= ?').run(at);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token),userId,at+maxAge);
  db.prepare('DELETE FROM sessions WHERE userId=? AND hash IN (SELECT hash FROM sessions WHERE userId=? ORDER BY expiresAt DESC,rowid DESC LIMIT -1 OFFSET ?)').run(userId,userId,config.maxSessionsPerUser || 32);
  res.cookie(COOKIE_NAME,token,{ httpOnly: true, sameSite: 'strict', secure: config.secureCookies, maxAge: Math.ceil(maxAge / 1000), path: '/' });
}
module.exports = { COOKIE_NAME, normalizeLoginUsername, validPasswordHash, needsPasswordUpgrade, hashPassword, checkPassword, dummyPasswordHash, findSession, createSession, PASSWORD_PROFILES };
