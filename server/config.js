'use strict';

const path = require('node:path');
const { isIP } = require('node:net');

function integerSetting(name, fallback, minimum, maximum) {
  const value = process.env[name] === undefined || process.env[name] === '' ? fallback : Number(process.env[name]);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) throw new Error(`${name} must be an integer from ${minimum} to ${maximum}.`);
  return value;
}
function proxySetting(value = '') {
  value=value.trim();
  if (!value.trim() || value === 'false') return false;
  if (value === 'true') return true;
  const ranges = value.split(',').map(part => part.trim());
  if (ranges.some(range => {
    if (['loopback','linklocal','uniquelocal'].includes(range)) return false;
    const [address,prefix,...extra] = range.split('/'), version = isIP(address);
    return !version || extra.length || prefix !== undefined && (!/^\d+$/.test(prefix) || Number(prefix) > (version === 4 ? 32 : 128));
  })) throw new Error('TRUST_PROXY must be false, true, or explicit proxy IP/CIDR ranges.');
  return ranges;
}

if (process.env.TURN_URLS?.trim() && !process.env.TURN_SHARED_SECRET?.trim() && (!process.env.TURN_USERNAME?.trim() || !process.env.TURN_CREDENTIAL?.trim())) {
  throw new Error('TURN_URLS requires TURN_SHARED_SECRET or TURN_USERNAME and TURN_CREDENTIAL from your relay provider.');
}

function readIceServers(raw) {
  let servers;
  try { servers=JSON.parse(raw); } catch { throw new Error('ICE_SERVERS must be a valid JSON array.'); }
  if(!Array.isArray(servers)||servers.some(server=>!server||![].concat(server.urls).length||[].concat(server.urls).some(url=>typeof url!=='string'||!/^stuns?:|^turns?:/i.test(url))))throw new Error('ICE_SERVERS must contain valid STUN or TURN URLs.');
  return servers;
}

// All deployment settings and easy-to-tune limits live here or in .env.
const CONFIG = Object.freeze({
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '127.0.0.1',
  databasePath: path.resolve(process.env.DATABASE_PATH || path.join(__dirname, '../data/nexus.sqlite')),
  uploadPath: path.resolve(process.env.UPLOAD_PATH || path.join(__dirname, '../data/uploads')),
  publicOrigin: (process.env.PUBLIC_ORIGIN || '').trim(),
  csrfSecret: process.env.CSRF_SECRET || '',
  csrfLifetimeMs: 2 * 60 * 60 * 1000,
  trustProxy: proxySetting(process.env.TRUST_PROXY),
  secureCookies: process.env.SECURE_COOKIES === 'true',
  registrationOpen: process.env.REGISTRATION_OPEN !== 'false',
  giphyApiKey: (process.env.GIPHY_API_KEY || '').trim(),
  push: Object.freeze({
    enabled: process.env.PUSH_ENABLED !== 'false', subject: (process.env.PUSH_SUBJECT || '').trim(),
    ttlSeconds: 300, graceMs: 1500, pollMs: 1000, concurrency: 4, batchSize: 24,
    queueLimit: 10000, maxDevices: 10, timeoutMs: 8000,
    retryDelaysMs: Object.freeze([5000, 30000, 60000]), settingsPerMinute: 20, testsPerMinute: 2,
  }),
  // SMTP is optional. Recovery codes work without an external mail service.
  mail: Object.freeze({
    host: (process.env.MAIL_HOST || '').trim(), port: Number(process.env.MAIL_PORT || 587),
    secure: process.env.MAIL_SECURE === 'true', from: (process.env.MAIL_FROM || '').trim(),
    user: process.env.MAIL_USER || '', password: process.env.MAIL_PASSWORD || '',
    connectionTimeoutMs: 10000, greetingTimeoutMs: 10000, socketTimeoutMs: 20000,
    maxQueue: 50, concurrency: 2,
  }),
  recovery: Object.freeze({
    resetTokenMinutes: 20, verificationTokenMinutes: 1440, supportTokenMinutes: 15, tokenBytes: 32,
    codeBytes: 16, codeCount: 8, cooldownMs: 60000, responseDelayMs: 250,
    requestsPerMinute: 4, proofAttemptsPerMinute: 6, settingsPerMinute: 4,
  }),
  sessionDays: 14,
  maxSessionsPerUser: integerSetting('MAX_SESSIONS_PER_USER',32,1,256),
  authWork: Object.freeze({ concurrency: integerSetting('PASSWORD_CONCURRENCY',2,1,8), queued: integerSetting('PASSWORD_QUEUE_LIMIT',32,0,128), timeoutMs: integerSetting('PASSWORD_QUEUE_TIMEOUT_MS',10000,100,60000) }),
  uploadMinFreeBytes: integerSetting('UPLOAD_MIN_FREE_MB',128,16,16384)*1024**2,
  uploadWork: Object.freeze({ concurrency: integerSetting('UPLOAD_CONCURRENCY',16,1,128), perAccount: integerSetting('UPLOAD_ACCOUNT_CONCURRENCY',4,1,16), janitorBatch: 128 }),
  http: Object.freeze({ headersTimeoutMs: 15000, requestTimeoutMs: 300000, keepAliveTimeoutMs: 5000, maxRequestsPerSocket: 1000, maxConnections: integerSetting('HTTP_MAX_CONNECTIONS',2048,32,65536), shutdownTimeoutMs: 15000 }),
  minPasswordLength: 10,
  maxPasswordLength: 128,
  maxMessageLength: 8000,
  maxChannelTopicLength: 8000,
  maxJoinMessageLength: 2000,
  maxCustomStatusLength: 128,
  customStatusUpdatesPerMinute: 10,
  maxPins: 50, groupMentionsPerMinute: 3,
  permissionCacheEntries: 2000,
  rateLimitEntries: integerSetting('RATE_LIMIT_MAX_KEYS',20000,100,200000),
  maxBlockedUsers: 1000,
  messagePageSize: 50,
  dmContactsPageSize: 20, // Recent DM contacts per page; global discovery requires a username.
  maxUploadBytes: 5 * 1024 ** 3,
  maxProfileBytes: 5 * 1024 ** 3,
  maxServerImageBytes: 5 * 1024 ** 3,
  uploadChunkBytes: 4 * 1024 * 1024,
  uploadExpiryMs: 24 * 60 * 60 * 1000,
  maxActiveUploads: 4,
  uploadChunksPerMinute: 600,
  downloadsPerMinute: 1200,
  socketEventsPerMinute: 900,
  maxConcurrentSockets: 12,
  connectionsPerMinute: 30,
  creatorUserId: process.env.CREATOR_USER_ID || '',
  creatorClaimToken: process.env.CREATOR_CLAIM_TOKEN || '',
  creatorUsername: 'maxultimat3',
  earlyMemberWindowDays: Number(process.env.EARLY_MEMBER_WINDOW_DAYS || 90),
  earlyMemberEndsAt: (process.env.EARLY_MEMBER_ENDS_AT || '').trim(),
  jsonBodyLimit: 256 * 1024,
  idleAfterMs: 5 * 60 * 1000,
  mutationsPerMinute: 100,
  maxCategories: 40,
  maxChannels: 100,
  moderationPageSize:20,
  maxModerationHours: 24 * 365,
  turnSharedSecret: process.env.TURN_SHARED_SECRET || '',
  turnCredentialSeconds: 3600,
  iceTransportPolicy: process.env.RTC_RELAY_ONLY === 'true' ? 'relay' : 'all',
  maxAttachments: 4,
  maxVoiceParticipants: 8,
  maxServerRulesLength: 32000,
  maxServerRoles: 20,
  maxRoleNameLength: 32,
  discoveryPageSize: 24, discoveryQueryLength: 80, discoveryMaxOffset: 1000000,
  rtcConnectionTimeoutMs: 25000,
  rtcRestartDelayMs: 4000,
  rtcMaxRestarts: 2,
  authAttemptsPerMinute: 12,
  requestsPerMinute: 240,
  messagesPerMinute: 45,
  uploadsPerMinute: 20,
  iceServers: [
    ...readIceServers(process.env.ICE_SERVERS || '[{"urls":"stun:stun.cloudflare.com:3478"}]'),
    ...(process.env.TURN_URLS ? [{ urls: process.env.TURN_URLS.split(',').map(value => value.trim()).filter(Boolean), username: process.env.TURN_USERNAME || '', credential: process.env.TURN_CREDENTIAL || '' }] : []),
  ],
});

if (!Number.isFinite(CONFIG.earlyMemberWindowDays) || CONFIG.earlyMemberWindowDays < 0) throw new Error('EARLY_MEMBER_WINDOW_DAYS must be a nonnegative number.');
if (CONFIG.earlyMemberEndsAt && (!/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(CONFIG.earlyMemberEndsAt) || !Number.isFinite(Date.parse(CONFIG.earlyMemberEndsAt)))) throw new Error('EARLY_MEMBER_ENDS_AT must be an ISO timestamp with a timezone.');

module.exports = { CONFIG };
