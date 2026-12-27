'use strict';

const Fastify = require('fastify');
const proxyAddr = require('@fastify/proxy-addr');
const cookies = require('@fastify/cookie');
const multipart = require('@fastify/multipart');
const { Server } = require('socket.io');
const { randomUUID, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { openDatabase, transaction } = require('./database');
const { changedFields } = require('./audit');
const { createBadges } = require('./badges');
const { installPublicAssets } = require('./public-assets');
const { installPush, PUSH_RULES } = require('./push');
const { notificationContent } = require('./notification-content');
const { MessagePolicy } = require('./message-policy');
const { installReactions } = require('./reactions');
const { VERSION } = require('./release');
const { COOKIE_NAME, hashPassword, checkPassword, normalizeLoginUsername, validPasswordHash, needsPasswordUpgrade, dummyPasswordHash, findSession, createSession } = require('./auth');
const { installUploads } = require('./uploads');
const { installExpressions, EXPRESSION_LIMITS } = require('./expressions');
const { STATUS_USER_SELECT, publicStatusEmoji }=require('./status-emoji');
const { originalPlaybackStatus } = require('./video-playback');
const { installLifecycle } = require('./lifecycle');
const { createMailer } = require('./mailer');
const { installAccountSecurity } = require('./account-security');
const { installCommunity, CHANNEL_TYPES, CHANNEL_ICONS, MODERATION_READ_PERMISSIONS, isVoice, isForum } = require('./community');
const GIFS = require('../public/assets/gifs/catalog.json');
const { providerGif } = require('./gifs');
const { installSocial } = require('./social');
const { installDMContacts } = require('./dm-contacts');
const { installMembership, WELCOME_ICONS } = require('./membership');
const { installPreferences } = require('./preferences');
const { installPins } = require('./pins');
const { mentionTokens, markSpoilers, attachmentCrops } = require('./message-content');
const { normalizeCrop, readCrop } = require('./artwork');
const { PERMISSION_DEFINITIONS, PERMISSION_KEYS, PROTECTED_ROLE_PERMISSIONS, resolvePermissions, normalizeDefaults } = require('./permissions');
const { timingSafeEqual, createHmac } = require('node:crypto');
const { createRequestSecurity, SOURCE_ERROR_CODE, SOURCE_ERROR_MESSAGE } = require('./request-security');

// Product-wide validation. Runtime limits and hosting settings are in config.js.
// Keep room for the event envelope beneath Engine.IO's transport ceiling.
const SIGNAL_LIMITS=Object.freeze({transport:65536,sdpBytes:61440,candidateBytes:4096,mid:16,fragment:256});
function validatedSignal(type,data) {
  const invalid=()=>{throw new HttpError(400,'Invalid call signal.');};
  if(!data || typeof data!=='object' || Array.isArray(data)) invalid();
  if(type==='offer' || type==='answer') {
    if(data.type!==type || typeof data.sdp!=='string' || !data.sdp.trim() || Buffer.byteLength(data.sdp)>SIGNAL_LIMITS.sdpBytes) invalid();
    return {type,sdp:data.sdp};
  }
  if(type!=='candidate' || typeof data.candidate!=='string' || Buffer.byteLength(data.candidate)>SIGNAL_LIMITS.candidateBytes) invalid();
  const result={candidate:data.candidate};
  for(const [key,max] of [['sdpMid',SIGNAL_LIMITS.mid],['usernameFragment',SIGNAL_LIMITS.fragment]]) {
    if(data[key]==null)continue;
    if(typeof data[key]!=='string'||data[key].length>max)invalid();
    result[key]=data[key];
  }
  if(data.sdpMLineIndex!=null) {
    if(!Number.isInteger(data.sdpMLineIndex)||data.sdpMLineIndex<0||data.sdpMLineIndex>65535)invalid();
    result.sdpMLineIndex=data.sdpMLineIndex;
  }
  if(result.sdpMid==null && result.sdpMLineIndex==null)invalid();
  return result;
}
const STATUSES = new Set(['online', 'idle', 'dnd', 'invisible']);
const PUBLIC_USER_FIELDS = ['id', 'username', 'displayName', 'avatar', 'banner', 'bio', 'pronouns', 'customStatus', 'accent', 'status', 'createdAt', 'avatarCrop', 'bannerCrop'];
// The compact transport sends the allowlist once. Never derive it from database keys.
const DIRECTORY_FIELDS=[...PUBLIC_USER_FIELDS,'customStatusEmoji','customStatusEmojiAsset','badges'];
const DIRECTORY_SELECT=STATUS_USER_SELECT.replace('u.*',[...PUBLIC_USER_FIELDS,'customStatusEmoji'].map(key=>'u.'+key).join(','));
const SERVER_PERMISSIONS = PERMISSION_KEYS;
const PROFILE_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const USER_SEARCH_LIMITS = Object.freeze({ minimum: 2, maximum: 50, results: 20 });
const CUSTOM_STATUS_CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
const id = prefix => `${prefix}_${randomUUID()}`;
const now = () => new Date().toISOString();
const room = conversationId => `conversation:${conversationId}`;
const userRoom = userId => `user:${userId}`;
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function text(value, max, label, min = 0) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new HttpError(400, `${label} must be ${min}–${max} characters.`);
  }
  return value.trim();
}
function imageType(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'image/jpeg';
  if (/^GIF8[79]a$/.test(buffer.subarray(0, 6).toString())) return 'image/gif';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

function createApp(config, { mailTransport, pushTransport, pushClock, pushAutoStart = true } = {}) {
  // The HTTP and Socket.IO paths share one trusted peer policy.
  const trustProxy = config.trustProxy === true ? (_, hop) => hop === 0 :
    config.trustProxy ? proxyAddr.compile(config.trustProxy) : false;
  const app = Fastify({
    trustProxy, bodyLimit: config.jsonBodyLimit,
    requestTimeout: config.http.requestTimeoutMs, keepAliveTimeout: config.http.keepAliveTimeoutMs,
    maxRequestsPerSocket: config.http.maxRequestsPerSocket,
    routerOptions: { maxParamLength: 512 }
  });
  app.server.headersTimeout = config.http.headersTimeoutMs;
  app.server.maxConnections = config.http.maxConnections;
  app.register(cookies);
  app.register(multipart, { limits: { fields: 0, files: config.maxAttachments, fileSize: config.maxUploadBytes } });
  app.decorateRequest('session', null);
  app.decorateRequest('userId', null);
  // A number of older clients send an empty JSON POST for actions without input.
  const parseJSON = app.getDefaultJsonParser('error', 'error');
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    if (!body.length) return done(null, {});
    parseJSON(req, body, done);
  });
  const db = openDatabase(config.databasePath);
  const requestSecurity = createRequestSecurity(config, {
    isTrustedProxy: req => Boolean(trustProxy && trustProxy(req.socket?.remoteAddress, 0))
  });
  const mailer = createMailer(config,mailTransport);
  const badges = createBadges(db, config);
  fs.mkdirSync(config.uploadPath, { recursive: true });
  // Badges use immutable account IDs; display names never grant privileges.
  let creatorId = db.prepare("SELECT value FROM app_settings WHERE key='creatorUserId'").get()?.value || '';
  if (!creatorId) {
    const creator = config.creatorUserId ? db.prepare('SELECT id FROM users WHERE id=?').get(config.creatorUserId) : db.prepare('SELECT id FROM users WHERE username=?').get(config.creatorUsername);
    if (creator) { creatorId = creator.id; db.prepare("INSERT OR REPLACE INTO app_settings VALUES ('creatorUserId',?)").run(creatorId); }
  }
  function isOfficial(server) { return Boolean(creatorId && server.ownerId === creatorId && server.id === db.prepare("SELECT value FROM app_settings WHERE key='officialServerId'").get()?.value); }
  const permissionCache = new Map();
  const presenceCounts = new Map();
  const activeUsers = new Map();
  const activities = new Map();
  const attachmentDigests = new Map();
  const publishPolicy = (conversationId,userId,policy) => emitUsers([userId],'message:policy',{conversationId,messagePolicy:policy});
  const messagePolicy = new MessagePolicy({ db, config, HttpError, onAccountLimit: publishPolicy, isCreator: userId => Boolean(creatorId && userId === creatorId), hasPermission });
  const voice = new Map();
  const buckets = new Map();
  let io;
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - 60000;
    messagePolicy.prune();
    expressions.prune();
    for (const [key, bucket] of buckets) if (bucket.since < cutoff) buckets.delete(key);
    db.prepare('DELETE FROM sessions WHERE expiresAt < ?').run(Date.now());
    db.prepare('DELETE FROM account_tokens WHERE expiresAt <= ?').run(Date.now());
    db.prepare('DELETE FROM support_recovery_tokens WHERE expiresAt <= ?').run(Date.now());
    if (io) for (const socket of io.sockets.sockets.values()) {
      if (!db.prepare('SELECT 1 FROM sessions WHERE hash = ? AND expiresAt > ?').get(socket.sessionHash, Date.now())) {
        socket.emit('session:expired'); socket.disconnect(true);
      }
    }
  }, 30000);
  cleanup.unref();
  app.addHook('onRequest', (req, res, next) => {
    res.headers({
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'SAMEORIGIN',
      'Permissions-Policy': 'camera=(self), microphone=(self), display-capture=(self), speaker-selection=(self), picture-in-picture=(self)',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; media-src 'self' blob:; connect-src 'self' ws: wss: https://api.giphy.com https://media.giphy.com https://media0.giphy.com https://media1.giphy.com https://media2.giphy.com https://media3.giphy.com https://media4.giphy.com; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
    });
    next();
  });
  function limit(key, max) {
    let bucket = buckets.get(key);
    if (!bucket || Date.now() - bucket.since >= 60000) {
      if(!bucket&&buckets.size>=config.rateLimitEntries){const error=new HttpError(503,'The server is busy. Please try again shortly.');error.publicCode='SERVER_BUSY';error.details={retryAfterMs:1000};throw error;}
      bucket = { since: Date.now(), count: 0 }; buckets.set(key, bucket);
    }
    if (++bucket.count > max) {
      const error=new HttpError(429,'A little too fast. Please try again in a minute.');
      error.details={retryAfterMs:Math.max(1,bucket.since+60000-Date.now())};throw error;
    }
  }
  // Read real application tables without exposing records or filesystem locations.
  app.get('/api/ready', (req, res) => {
    res.header('Cache-Control', 'no-store');
    try {
      const session = findSession(db, req.headers.cookie);
      limit(`ready:${session?.userId || req.ip}`, config.requestsPerMinute);
      db.prepare('SELECT id FROM users LIMIT 1').get();
      db.prepare('SELECT id FROM conversations LIMIT 1').get();
      db.prepare('SELECT value FROM app_settings LIMIT 1').get();
      db.prepare('SELECT userId FROM account_security LIMIT 1').get();
      db.prepare('SELECT hash FROM account_tokens LIMIT 1').get();
      db.prepare('SELECT hash FROM recovery_codes LIMIT 1').get();
      db.prepare('SELECT hash FROM support_recovery_tokens LIMIT 1').get();
      db.prepare('SELECT id FROM push_subscriptions LIMIT 1').get();
      db.prepare('SELECT id FROM push_outbox LIMIT 1').get();
      res.send({ ok: true, database: 'ready', buildId: publicAssets.buildId, protocol: 1, version: VERSION });
    } catch (error) {
      if (error.status && error.status < 500) throw error;
      console.error('[Nexus readiness] Database read failed:', error.message);
      res.status(503).send({ ok: false, database: 'unavailable', protocol: 1 });
    }
  });
  app.addHook('onRequest', (req, res, next) => {
    const route = req.routeOptions.url;
    if (!route?.startsWith('/api/') || route === '/api/ready') return next();
    res.header('Cache-Control', 'no-store');
    res.header('Vary', 'Origin, Sec-Fetch-Site');
    req.session = findSession(db, req.headers.cookie);
    req.userId = req.session?.userId;
    const chunkRequest = route === '/api/uploads/:id/chunks';
    if (!chunkRequest) limit(`api:${req.userId || req.ip}`, config.requestsPerMinute);
    if (req.userId && !chunkRequest && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) limit(`mutation:${req.userId}`, config.mutationsPerMinute);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !requestSecurity.isTrusted(req)) {
      const error = new HttpError(403, SOURCE_ERROR_MESSAGE);
      error.publicCode = SOURCE_ERROR_CODE;
      throw error;
    }
    next();
  });
  // Reject untrusted/rate-limited API traffic before reading or inflating its body.
  app.addHook('preValidation', (req, res, next) => {
    if (req.routeOptions.url?.startsWith('/api/')) req.body ??= {};
    next();
  });
  const auth = (req, res, next) => {
    if (!req.userId) throw new HttpError(401, 'Sign in to continue.');
    next();
  };
  const hot = { user: db.prepare(STATUS_USER_SELECT+' WHERE u.id=?'), member: db.prepare('SELECT * FROM members WHERE serverId=? AND userId=?'), defaults: db.prepare('SELECT defaultPermissions FROM servers WHERE id=?'), roles: db.prepare('SELECT r.* FROM server_roles r JOIN member_roles m ON m.roleId=r.id WHERE m.serverId=? AND m.userId=?') };
  function publicUser(row, suppliedBadges) {
    if (!row) return null;
    const user={};for(const key of PUBLIC_USER_FIELDS) user[key]=row[key];
    Object.assign(user,publicStatusEmoji(row));
    user.avatarCrop = readCrop(row.avatarCrop); user.bannerCrop = readCrop(row.bannerCrop);
    user.badges = Array.isArray(suppliedBadges) ? suppliedBadges : badges.forUser(row.id, creatorId);
    if(!activeUsers.has(row.id)) {user.status='offline';return user;}
    const activity = [...activeUsers.get(row.id)].map(socketId=>activities.get(socketId)).filter(Boolean);
    if (user.status === 'online' && activity.length && !activity.some(item=>!item.away&&Date.now()-item.at<=config.idleAfterMs)) user.status = 'idle';
    if (user.status === 'invisible' || !activeUsers.get(user.id)?.size) user.status = 'offline';
    return user;
  }
  const getUser = userId => publicUser(hot.user.get(userId));
  function publicUsers(userIds,compact=false) {
    const ids=[...userIds],earned=badges.forUsers(ids,creatorId);
    const rows=db.prepare(DIRECTORY_SELECT+' WHERE u.id IN (SELECT value FROM json_each(?))').all(JSON.stringify(ids));
    const byId=new Map();
    for(const row of rows) {
      const user=publicUser(row,earned.get(row.id));
      byId.set(row.id,compact ? DIRECTORY_FIELDS.map(field=>user[field]) : user);
    }
    const users=ids.map(userId=>byId.get(userId)||null);
    return compact ? {fields:DIRECTORY_FIELDS,rows:users} : users;
  }
  function expireUserSessions(userId) {
    for(const socketId of [...(activeUsers.get(userId)||[])]) {
      const socket=io?.sockets.sockets.get(socketId);
      if(socket&&!db.prepare('SELECT 1 FROM sessions WHERE hash=? AND expiresAt>?').get(socket.sessionHash,Date.now())) {socket.emit('session:expired');socket.disconnect(true);}
    }
  }
  function member(serverId, userId) {
    const found = hot.member.get(serverId,userId);
    if (!found) throw new HttpError(404, 'This server is not available.');
    return found;
  }
  function owner(serverId, userId) {
    if (member(serverId, userId).role !== 'owner') throw new HttpError(403, 'Only the server owner can do this.');
  }
  function rolesFor(serverId, userId) {
    return hot.roles.all(serverId,userId)
      .map(role => ({ ...role, permissions: JSON.parse(role.permissions), deniedPermissions: JSON.parse(role.deniedPermissions || '[]') }));
  }
  function permissionsFor(serverId, userId) {
    const key=`${serverId}:${userId}`;
    if(permissionCache.has(key))return permissionCache.get(key);
    const membership=member(serverId,userId),server=hot.defaults.get(serverId);
    const resolved=resolvePermissions(JSON.parse(server.defaultPermissions || '{}'),rolesFor(serverId,userId),membership.role==='owner');
    if(permissionCache.size >= config.permissionCacheEntries)permissionCache.delete(permissionCache.keys().next().value);
    permissionCache.set(key,resolved);return resolved;
  }
  function hasPermission(serverId, userId, key) { return Boolean(permissionsFor(serverId,userId)[key]); }
  function permission(serverId, userId, key) {
    if (!hasPermission(serverId, userId, key)) throw new HttpError(403, 'You do not have permission for this action.');
  }
  function canView(channel, userId) {
    const membership = member(channel.serverId, userId);
    return membership.role === 'owner' || hasPermission(channel.serverId,userId,'viewChannels') && (!channel.private || rolesFor(channel.serverId, userId).some(role => JSON.parse(channel.allowedRoleIds).includes(role.id)));
  }
  function publicChannel(channel, userId) {
    return { ...channel, private: Boolean(channel.private), readOnly: Boolean(channel.readOnly), allowMedia: Boolean(channel.allowMedia), allowAttachments: Boolean(channel.allowAttachments),
      messagePolicy: messagePolicy.snapshot(channel, userId), coverCrop: readCrop(channel.coverCrop), allowedRoleIds: JSON.parse(channel.allowedRoleIds), unread: unread(channel.id, userId) };
  }
  function access(conversationId, userId) {
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(conversationId);
    if (channel && canView(channel, userId)) return channel;
    if (db.prepare('SELECT 1 FROM participants WHERE conversationId = ? AND userId = ?').get(conversationId, userId)) {
      const peer = db.prepare('SELECT userId FROM participants WHERE conversationId=? AND userId!=?').get(conversationId,userId);
      if (peer && social.pairBlocked(userId,peer.userId)) throw new HttpError(403, 'This conversation is unavailable while a block is active.');
      return { id: conversationId, type: 'dm' };
    }
    throw new HttpError(404, 'This conversation is not available.');
  }
  function recipients(conversationId) {
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(conversationId);
    return channel ? db.prepare('SELECT userId FROM members WHERE serverId = ?').all(channel.serverId)
      .filter(row => canView(channel, row.userId)).map(row => row.userId)
      : db.prepare('SELECT userId FROM participants WHERE conversationId = ?').all(conversationId).map(row => row.userId);
  }
  // The Socket.IO room is only a shortlist. Recheck access for each connected account.
  // Notifications, mentions and push continue to use full membership.
  function liveRecipients(conversationId) {
    const ids=new Set();
    for(const socketId of io?.sockets.adapter.rooms.get(room(conversationId)) || []) {
      const userId=io.sockets.sockets.get(socketId)?.userId;
      if(userId) ids.add(userId);
    }
    const allowed=[];
    for(const userId of ids) {
      try { access(conversationId,userId);allowed.push(userId); }
      catch(error) {if(![403,404].includes(error.status))throw error;}
    }
    return allowed;
  }
  function refreshServerAccess(serverId) {
    permissionCache.clear();
    const channels = db.prepare('SELECT * FROM channels WHERE serverId = ?').all(serverId);
    for (const socket of io?.sockets.sockets.values() || []) {
      const membership = db.prepare('SELECT 1 FROM members WHERE serverId = ? AND userId = ?').get(serverId, socket.userId);
      for (const channel of channels) {
        if (membership && canView(channel, socket.userId)) {
          socket.join(room(channel.id));
          const current = voice.get(socket.id);
          if(current?.conversationId===channel.id) {
            const stageSpeaker=channel.type!=='stage'||hasPermission(serverId,socket.userId,'speakOnStage');
            const canSpeak=stageSpeaker&&hasPermission(serverId,socket.userId,'speak');
            const mediaAllowed=channel.allowMedia||hasPermission(serverId,socket.userId,'manageChannels');
            if(!hasPermission(serverId,socket.userId,'connectVoice') || channel.type==='stage'&&!hasPermission(serverId,socket.userId,'connectStage') || current.stageSpeaker!==stageSpeaker || current.canSpeak!==canSpeak || current.camera&&(!mediaAllowed||!hasPermission(serverId,socket.userId,'useVideo')) || current.sharing&&(!mediaAllowed||!hasPermission(serverId,socket.userId,'shareScreen'))) {
              socket.emit('voice:removed',{conversationId:channel.id,reason:'Your voice permissions changed. Rejoin to apply them.'});leaveVoice(socket);
            }
          }
        }
        else {
          socket.leave(room(channel.id));
          if (voice.get(socket.id)?.conversationId === channel.id) { socket.emit('voice:removed', { conversationId: channel.id, reason: 'Your channel access changed.' }); leaveVoice(socket); }
        }
      }
    }
  }
  function serverMemberCounts(serverId) {
    const rows=db.prepare('SELECT u.id,u.status FROM members m JOIN users u ON u.id=m.userId WHERE m.serverId=?').all(serverId);
    return {memberCount:rows.length,onlineCount:rows.filter(user=>user.status!=='invisible'&&activeUsers.get(user.id)?.size).length};
  }
  function emitUsers(users, event, payload) {
    if (event === 'user:updated') users = users.filter(userId => activeUsers.has(userId) && !social.isBlocked(userId,payload.id));
    if (users.length && io) io.to([...new Set(users)].map(userRoom)).emit(event, payload);
    if(event==='user:updated'&&io)for(const row of db.prepare('SELECT serverId FROM members WHERE userId=?').all(payload.id)){
      const counts=serverMemberCounts(row.serverId),signature=`${counts.onlineCount}/${counts.memberCount}`;
      if(presenceCounts.get(row.serverId)===signature)continue;
      if(presenceCounts.size>=config.permissionCacheEntries)presenceCounts.delete(presenceCounts.keys().next().value);
      presenceCounts.set(row.serverId,signature);emitUsers(serverUsers(row.serverId).filter(id=>activeUsers.has(id)),'server:presence',{serverId:row.serverId,...counts});
    }
  }
  function relatedUsers(userId) {
    return db.prepare(`SELECT DISTINCT userId FROM members WHERE serverId IN
      (SELECT serverId FROM members WHERE userId = ?) UNION SELECT DISTINCT userId FROM participants
      WHERE conversationId IN (SELECT conversationId FROM participants WHERE userId = ?)`).all(userId, userId).map(r => r.userId).concat(userId);
  }
  function updateWorkspace(users) { permissionCache.clear(); emitUsers(users, 'workspace:updated', {}); }
  function refreshUserBadges(users, audience = []) {
    for (const userId of new Set(users)) { const user = getUser(userId); if (user) emitUsers([...relatedUsers(userId), ...audience], 'user:updated', user); }
  }
  function unread(conversationId, userId) {
    return db.prepare(`SELECT count(*) AS count FROM messages WHERE conversationId = ? AND (authorId != ? OR systemKind='member-joined')
      AND authorId NOT IN (SELECT targetId FROM blocks WHERE ownerId=?)
      AND NOT EXISTS (SELECT 1 FROM messages root JOIN blocks b ON b.targetId=root.authorId WHERE root.id=messages.threadId AND b.ownerId=?)
      AND createdAt > COALESCE((SELECT readAt FROM reads WHERE conversationId = ? AND userId = ?), '')`)
      .get(conversationId, userId, userId, userId, conversationId, userId).count;
  }
  function lastMessage(conversationId) {
    const message = db.prepare('SELECT id,text,attachments,createdAt FROM messages WHERE conversationId=? ORDER BY createdAt DESC,id DESC LIMIT 1').get(conversationId);
    return message ? {...message,attachments:JSON.parse(message.attachments || '[]')} : null;
  }
  function hydratedMessages(messages, viewerId) {
    if (!messages.length) return [];
    const ids=JSON.stringify(messages.map(message=>message.id)),blocked=new Set(viewerId?social.ids(viewerId):[]),paired=viewerId?social.pairIds(viewerId):new Set();
    const expressionMedia=expressions.forMessages(messages.map(message=>message.id),viewerId);
    const reactions=new Map(),counts=new Map(),references=[...new Set(messages.flatMap(message=>[message.replyTo,message.acceptedReplyId]).filter(Boolean))];
    for(const reaction of db.prepare('SELECT messageId,emoji,userId FROM reactions WHERE messageId IN (SELECT value FROM json_each(?)) ORDER BY messageId,userId,emoji').all(ids)) {
      if(paired.has(reaction.userId))continue;
      if(!reactions.has(reaction.messageId))reactions.set(reaction.messageId,[]);
      reactions.get(reaction.messageId).push({emoji:reaction.emoji,userId:reaction.userId});
    }
    const countSQL='SELECT threadId,count(*) AS n FROM messages WHERE threadId IN (SELECT value FROM json_each(?))'+(viewerId?' AND authorId NOT IN (SELECT targetId FROM blocks WHERE ownerId=?)':'')+' GROUP BY threadId';
    for(const row of db.prepare(countSQL).all(...(viewerId?[ids,viewerId]:[ids])))counts.set(row.threadId,row.n);
    const authors=new Map(references.length?db.prepare('SELECT id,authorId FROM messages WHERE id IN (SELECT value FROM json_each(?))').all(JSON.stringify(references)).map(row=>[row.id,row.authorId]):[]);
    return messages.map(message=>({...message,expressions:expressionMedia.get(message.id)||[],acceptedReplyId:blocked.has(authors.get(message.acceptedReplyId))?null:message.acceptedReplyId,replyTo:blocked.has(authors.get(message.replyTo))?null:message.replyTo,replyCount:counts.get(message.id)||0,attachments:JSON.parse(message.attachments).map(file=>file.expressionId?{...file,url:expressionMedia.get(message.id)?.find(item=>item.id===file.expressionId)?.url||file.url}:file),reactions:reactions.get(message.id)||[],mentions:JSON.parse(message.mentions||'[]').filter(userId=>!blocked.has(userId)),pinned:Boolean(message.pinned)}));
  }
  function hydratedMessage(message, viewerId) { return message ? hydratedMessages([message],viewerId)[0] : null; }
  function messageFor(messageId, userId) {
    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!message) throw new HttpError(404, 'Message not found.');
    const conversation=access(message.conversationId, userId);
    if(conversation.serverId)permission(conversation.serverId,userId,'readMessageHistory');
    const root = message.threadId && db.prepare('SELECT authorId FROM messages WHERE id=?').get(message.threadId);
    if (social.isBlocked(userId,message.authorId) || root && social.isBlocked(userId,root.authorId)) throw new HttpError(404, 'Message not found.');
    return message;
  }
  function broadcastMessage(messageId) {
    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (message) publishMessage(message,'message:updated');
  }
  function publishMessage(message,event) {
    const root=message.threadId&&db.prepare('SELECT authorId FROM messages WHERE id=?').get(message.threadId),plain=[];
    const notificationPolicy=db.prepare('SELECT s.defaultNotifications FROM channels c JOIN servers s ON s.id=c.serverId WHERE c.id=?').get(message.conversationId)?.defaultNotifications || 'all';
    const notification=event==='message:new'?notificationContent(db,message):undefined;
    const hydrate=viewerId=>({...hydratedMessage(message,viewerId),notificationPolicy,...(notification?{notification}:{})});
    for(const userId of liveRecipients(message.conversationId)) {
      if(!activeUsers.get(userId)?.size||social.isBlocked(userId,message.authorId)||root&&social.isBlocked(userId,root.authorId))continue;
      if(!social.pairIds(userId).size)plain.push(userId);else emitUsers([userId],event,hydrate(userId));
    }
    if(plain.length)emitUsers(plain,event,hydrate());
  }
  function joinConversationRooms(userId, conversationId) {
    try { access(conversationId, userId); } catch { return; }
    for (const socketId of activeUsers.get(userId) || []) io?.sockets.sockets.get(socketId)?.join(room(conversationId));
  }
  const social = installSocial(app, { db, config, auth, HttpError, getUser, now, onChange: (ownerId,targetId,blocking) => {
    const first = [...voice.values()].filter(peer=>peer.userId===ownerId), second = [...voice.values()].filter(peer=>peer.userId===targetId);
    for (const a of first) for (const b of second) if (a.conversationId===b.conversationId) {
      if (blocking) {
        io?.to(a.socketId).emit('voice:peer-blocked',{socketIds:[b.socketId]});
        io?.to(b.socketId).emit('voice:peer-blocked',{socketIds:[a.socketId]});
        if (!db.prepare('SELECT 1 FROM channels WHERE id=?').get(a.conversationId)) for (const peer of [a,b]) {
          const client=io?.sockets.sockets.get(peer.socketId); if(client){client.emit('voice:removed',{conversationId:peer.conversationId,reason:'This direct call is no longer available.'});leaveVoice(client);}
        }
      } else if (!social.pairBlocked(ownerId,targetId)) io?.to(a.socketId).emit('voice:peer-available',{conversationId:a.conversationId,peer:b});
    }
    emitUsers([ownerId],'blocks:updated',{}); updateWorkspace([ownerId,targetId]);
    for (const conversationId of new Set([...first,...second].map(peer=>peer.conversationId))) publishVoice(conversationId);
  }});
  const community = installCommunity(app, { db, config, auth, HttpError, id, now, text, member, owner, permission, hasPermission, serverUsers, refreshServerAccess, updateWorkspace, refreshUserBadges, getIO: () => io, voice, leaveVoice });
  const dmContacts=installDMContacts(app,{db,config,auth,HttpError,publicUser});
  const accountPreferences=installPreferences(app,{db,auth,HttpError,emitUsers});
  const push=installPush(app,{db,config,auth,HttpError,limit,access,social,transport:pushTransport,clock:pushClock,start:pushAutoStart,
  });
  const pins=installPins(app,{db,auth,access,recipients,activeUsers,emitUsers,HttpError});
  const communityJoins=installMembership(app,{db,config,auth,HttpError,limit,community,getUser,canView,hasPermission,refreshServerAccess,updateWorkspace,serverUsers,joinConversationRooms,publishMessage,enqueue:message=>push.enqueue(message),isOfficial});
  app.get('/api/gifs', { onRequest: auth }, (req, res) => res.send({ gifs: GIFS }));
  function clientIceServers(userId) {
    if (!userId) return [];
    if (!config.turnSharedSecret) return config.iceServers;
    const username = `${Math.floor(Date.now()/1000) + config.turnCredentialSeconds}:${userId}`;
    const credential = createHmac('sha1',config.turnSharedSecret).update(username).digest('base64');
    return config.iceServers.map(server => [].concat(server.urls).some(url=>/^turns?:/i.test(url)) ? {...server, username, credential} : server);
  }
  app.get('/api/health', (req, res) => res.send({ ok: true, version: VERSION, buildId: publicAssets.buildId }));
  app.get('/api/config', (req, res) => res.send({
    version: VERSION, clientBuild: publicAssets.buildId,
    csrfToken: requestSecurity.issueToken(req, res),
    passwordRecovery: { emailAvailable: mailer.available, codeCount: config.recovery?.codeCount || 8 },
    webPush: req.userId ? push.status() : { configured: false },
    registrationOpen: config.registrationOpen, minPasswordLength: config.minPasswordLength, maxMessageLength: config.maxMessageLength,
    maxCustomStatusLength: config.maxCustomStatusLength,maxChannelTopicLength:config.maxChannelTopicLength,maxJoinMessageLength:config.maxJoinMessageLength,
    expressionLimits:EXPRESSION_LIMITS, maxUploadBytes: config.maxUploadBytes, maxProfileBytes: config.maxProfileBytes, maxServerImageBytes: config.maxServerImageBytes,
    uploadChunkBytes: config.uploadChunkBytes, idleAfterMs: config.idleAfterMs, creatorUsername: config.creatorUsername, creatorClaimAvailable: !creatorId && Boolean(config.creatorClaimToken),
    permissionDefinitions: PERMISSION_DEFINITIONS,
    giphyApiKey: req.userId ? config.giphyApiKey : '',
    maxAttachments: config.maxAttachments, iceServers: clientIceServers(req.userId), iceTransportPolicy: config.iceTransportPolicy,
    maxVoiceParticipants: config.maxVoiceParticipants, maxServerRulesLength: config.maxServerRulesLength, maxRoleNameLength: config.maxRoleNameLength, maxServerRoles: config.maxServerRoles,
    rtcConnectionTimeoutMs: config.rtcConnectionTimeoutMs, rtcRestartDelayMs: config.rtcRestartDelayMs, rtcMaxRestarts: config.rtcMaxRestarts,
    hasTurn: req.userId ? config.iceServers.some(server => [].concat(server.urls).some(url => /^turns?:/i.test(url))) : false,
  }));
  app.post('/api/auth/register', async (req, res) => {
    limit(`auth:${req.ip}`, config.authAttemptsPerMinute);
    if (!config.registrationOpen) throw new HttpError(403, 'New accounts are currently closed.');
    const username = text(req.body.username, 24, 'Username', 3).toLowerCase();
    if (!/^[a-z0-9_.]+$/.test(username)) throw new HttpError(400, 'Use letters, numbers, underscores or dots in your username.');
    if (username === config.creatorUsername && !creatorId) {
      const supplied = Buffer.from(String(req.body.creatorClaimToken || '')), expected = Buffer.from(config.creatorClaimToken || '');
      if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new HttpError(403, 'This username is reserved for the project creator. Set the creator claim token on your server.');
    }
    const displayName = text(req.body.displayName || username, 32, 'Display name', 1);
    const password = req.body.password;
    if (typeof password !== 'string' || password.length < config.minPasswordLength || password.length > config.maxPasswordLength) {
      throw new HttpError(400, `Use a password with ${config.minPasswordLength}–${config.maxPasswordLength} characters.`);
    }
    const passwordHash = await hashPassword(password);
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new HttpError(409, 'This username is already taken.');
    const userId = id('u');
    db.prepare('INSERT INTO users (id, username, displayName, passwordHash, createdAt) VALUES (?, ?, ?, ?, ?)')
      .run(userId, username, displayName, passwordHash, now());
    if (username === config.creatorUsername && !creatorId) { creatorId = userId; db.prepare("INSERT OR REPLACE INTO app_settings VALUES ('creatorUserId',?)").run(creatorId); }
    badges.awardEarlyMember(userId, db.prepare('SELECT createdAt FROM users WHERE id=?').get(userId).createdAt);
    createSession(db, res, userId, config);expireUserSessions(userId);
    res.status(201).send({ user: getUser(userId) });
  });
  app.post('/api/auth/login', async (req, res) => {
    limit(`auth:${req.ip}`, config.authAttemptsPerMinute);
    const username = normalizeLoginUsername(req.body.username);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (password.length > config.maxPasswordLength) throw new HttpError(400, 'Invalid username or password.');
    const user = username ? db.prepare('SELECT * FROM users WHERE username = ?').get(username) : null;
    const usableHash = validPasswordHash(user?.passwordHash);
    const valid = await checkPassword(password, usableHash ? user.passwordHash : await dummyPasswordHash());
    // A password reset can finish while scrypt is running; never create a stale session.
    const currentHash = user && db.prepare('SELECT passwordHash FROM users WHERE id=?').get(user.id)?.passwordHash;
    if (!valid || !user || !usableHash || currentHash !== user.passwordHash) throw new HttpError(401, 'Invalid username or password.');
    if(needsPasswordUpgrade(user.passwordHash)) {
      const upgraded=await hashPassword(password);
      if(!db.prepare('UPDATE users SET passwordHash=? WHERE id=? AND passwordHash=?').run(upgraded,user.id,user.passwordHash).changes)throw new HttpError(401,'Invalid username or password.');
      user.passwordHash=upgraded;
    }
    if(db.prepare('SELECT passwordHash FROM users WHERE id=?').get(user.id)?.passwordHash!==user.passwordHash)throw new HttpError(401,'Invalid username or password.');
    if (req.session) db.prepare('DELETE FROM sessions WHERE hash = ?').run(req.session.hash);
    createSession(db, res, user.id, config);expireUserSessions(user.id);
    res.send({ user: publicUser(user) });
  });
  app.post('/api/auth/logout', { onRequest: auth }, (req, res) => {
    db.prepare('DELETE FROM sessions WHERE hash = ?').run(req.session.hash);
    expireUserSessions(req.userId);
    res.clearCookie(COOKIE_NAME, { path: '/', secure: config.secureCookies, httpOnly: true, sameSite: 'strict' });
    res.send({ ok: true });
  });
  const accountSecurity = installAccountSecurity(app, { db, config, auth, HttpError, limit, checkPassword, hashPassword, mailer,
    revokeSessions(userId) { for (const socket of io?.sockets.sockets.values() || []) if (socket.userId===userId) { socket.emit('session:expired');socket.disconnect(true); } },
  });
  installLifecycle(app, { db, config, auth, HttpError, checkPassword, COOKIE_NAME, limit, owner, serverUsers, relatedUsers, updateWorkspace, refreshUserBadges, getIO: () => io, voice, leaveVoice, onCreatorDeleted: () => { creatorId = ''; }, onAccountDeleted: userId => { social.clearCache();messagePolicy.forget(userId); } });
  const expressions=installExpressions(app,{db,config,auth,member,permission,HttpError,id,now,limit,serverUsers,updateWorkspace,audit:community.audit});
  const roleUpload = db.prepare("SELECT 1 FROM files WHERE id=? AND serverId=? AND purpose IN ('server','role')");
  const assignedRoleUpload = db.prepare(`SELECT 1 FROM servers WHERE id=? AND ownerRoleIcon=?
    UNION ALL SELECT 1 FROM server_roles WHERE serverId=? AND icon=? LIMIT 1`);
  function savedRoleIcon(value, serverId, fallback = 'shield') {
    if (value && CHANNEL_ICONS.has(value)) return value;
    if (typeof value === 'string' && value.startsWith('/files/') && roleUpload.get(value.slice(7), serverId)) return value;
    // A previous cleanup may already have removed the referenced upload.
    return fallback;
  }
  app.get('/api/bootstrap', { onRequest: auth }, (req, res) => {
    const servers = db.prepare(`SELECT s.*, m.role FROM servers s JOIN members m ON m.serverId = s.id
      WHERE m.userId = ? ORDER BY s.createdAt, s.id`).all(req.userId).map(server => {
      const assigned=new Map();for(const role of db.prepare('SELECT userId,roleId FROM member_roles WHERE serverId=? ORDER BY userId,roleId').all(server.id)){if(!assigned.has(role.userId))assigned.set(role.userId,[]);assigned.get(role.userId).push(role.roleId);}
      return ({
        ...server, ownerRoleIcon:savedRoleIcon(server.ownerRoleIcon,server.id,'crown'),iconCrop:readCrop(server.iconCrop),bannerCrop:readCrop(server.bannerCrop),joinMessageIconCrop:readCrop(server.joinMessageIconCrop),ownerRoleDisplay:Boolean(server.ownerRoleDisplay),ownerRoleIconCrop:readCrop(server.ownerRoleIconCrop),defaultPermissions: JSON.parse(server.defaultPermissions || '{}'), official: isOfficial(server), publicListing: Boolean(server.publicListing), invite: hasPermission(server.id, req.userId, 'inviteMembers') ? server.invite : undefined,
        moderation: community.activeModeration(server.id,req.userId,'mute') || null,
        permissions: permissionsFor(server.id,req.userId), expressions:expressions.forServer(server.id),
        roles: db.prepare('SELECT * FROM server_roles WHERE serverId = ? ORDER BY position,name,id').all(server.id).map(role => ({ ...role, icon:savedRoleIcon(role.icon,server.id),iconCrop:readCrop(role.iconCrop),displayMembers:Boolean(role.displayMembers),permissions: JSON.parse(role.permissions), deniedPermissions: JSON.parse(role.deniedPermissions || '[]') })),
        categories: db.prepare('SELECT * FROM categories WHERE serverId=? ORDER BY position,id').all(server.id),
        channels: db.prepare('SELECT * FROM channels WHERE serverId = ? ORDER BY position, id').all(server.id)
          .filter(c => canView(c, req.userId)).map(c => ({...publicChannel(c, req.userId),pins:pins.state(c.id,req.userId)})),
        ...serverMemberCounts(server.id),
        members: db.prepare('SELECT userId, role FROM members WHERE serverId = ? ORDER BY joinedAt').all(server.id).filter(m=>!social.isBlocked(req.userId,m.userId)).map(m => ({ ...m, roleIds: assigned.get(m.userId)||[] })),
      });});
    const dms = db.prepare(`SELECT c.*, p.userId AS peerId FROM conversations c
      JOIN participants p ON p.conversationId = c.id AND p.userId != ?
      WHERE c.id IN (SELECT conversationId FROM participants WHERE userId = ?)
      ORDER BY COALESCE((SELECT max(createdAt) FROM messages WHERE conversationId = c.id), c.createdAt) DESC`).all(req.userId, req.userId)
      .filter(dm=>!social.pairBlocked(req.userId,dm.peerId)).map(dm => ({ ...dm, pins:pins.state(dm.id,req.userId), unread: unread(dm.id, req.userId), lastMessage: lastMessage(dm.id) }));
    const userIds = new Set([req.userId, ...servers.flatMap(s => s.members.map(m => m.userId)), ...dms.map(d => d.peerId)]);
    res.send({ user: { ...getUser(req.userId), preferredStatus: db.prepare('SELECT status FROM users WHERE id = ?').get(req.userId).status },
      accountPreferences:accountPreferences.snapshot(req.userId), blockedIds: social.ids(req.userId), servers, dms, users: publicUsers(userIds,req.query.directory==='columns'), voice: [...voice.values()].filter(v => {
        if(social.pairBlocked(req.userId,v.userId))return false;
        try { access(v.conversationId, req.userId); return true; } catch { return false; }
      }) });
  });
  app.patch('/api/profile', { onRequest: auth }, (req, res) => {
    if ('username' in req.body) throw new HttpError(400, 'Your username is permanent. You can change your display name.');
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    let customStatus = current.customStatus;
    if ('customStatus' in req.body) {
      if (typeof req.body.customStatus !== 'string' || CUSTOM_STATUS_CONTROLS.test(req.body.customStatus)) throw new HttpError(400, 'Custom status must be plain text.');
      customStatus = text(req.body.customStatus.replace(/\s+/gu, ' '), config.maxCustomStatusLength, 'Custom status');
    }
    const values = {
      displayName: text(req.body.displayName ?? current.displayName, 32, 'Display name', 1),
      bio: text(req.body.bio ?? current.bio, 190, 'Bio'),
      pronouns: text(req.body.pronouns ?? current.pronouns, 24, 'Pronouns'),
      accent: req.body.accent ?? current.accent,
      status: req.body.status ?? current.status,
      avatar: req.body.avatar ?? current.avatar, banner: req.body.banner ?? current.banner,
      avatarCrop: cropValue(req.body.avatarCrop, current.avatarCrop), bannerCrop: cropValue(req.body.bannerCrop, current.bannerCrop),
      customStatus,customStatusEmoji:'customStatusEmoji' in req.body?expressions.statusEmoji(req.body.customStatusEmoji,req.userId):current.customStatusEmoji,
    };
    if (!/^#[0-9a-f]{6}$/i.test(values.accent) || !STATUSES.has(values.status)) throw new HttpError(400, 'Choose a valid accent color and status.');
    for (const key of ['avatar', 'banner']) {
      const value = values[key];
      if (typeof value !== 'string' || value.length > 2000) throw new HttpError(400, 'Invalid image URL.');
      if (value.startsWith('/files/')) {
        const file = db.prepare('SELECT * FROM files WHERE id = ? AND ownerId = ? AND purpose = ?').get(value.slice(7), req.userId, 'profile');
        if (!file) throw new HttpError(400, 'Upload your profile image again.');
      } else if (value && value !== current[key]) throw new HttpError(400, 'Upload an image from your device.');
    }
    if (customStatus !== current.customStatus || values.customStatusEmoji!==current.customStatusEmoji) limit(`custom-status:${req.userId}`, config.customStatusUpdatesPerMinute);
    db.prepare(`UPDATE users SET displayName=?, bio=?, pronouns=?, accent=?, status=?, avatar=?, banner=?, avatarCrop=?, bannerCrop=?, customStatus=?, customStatusEmoji=? WHERE id=?`)
      .run(...Object.values(values), req.userId);
    const user = getUser(req.userId);
    emitUsers(relatedUsers(req.userId), 'user:updated', user);
    if ('status' in req.body) emitUsers([req.userId], 'preferences:status', {status:values.status});
    res.send({ user });
  });
  app.get('/api/users', { onRequest: auth }, (req, res) => {
    const value = req.query.q;
    const normalized = typeof value === 'string' ? value.trim().replace(/^@/, '').trim() : value || '';
    const query = text(normalized, USER_SEARCH_LIMITS.maximum, 'Search', USER_SEARCH_LIMITS.minimum).replace(/[!%_]/g, '!$&');
    res.send({ users: db.prepare(`SELECT * FROM users WHERE id != @owner AND username LIKE @query ESCAPE '!'
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE (ownerId=@owner AND targetId=users.id) OR (ownerId=users.id AND targetId=@owner))
      ORDER BY CASE WHEN username=@exact COLLATE NOCASE THEN 0 ELSE 1 END,username LIMIT @limit`)
      .all({owner:req.userId,query:`%${query}%`,exact:normalized.trim(),limit:USER_SEARCH_LIMITS.results}).map(publicUser) });
  });
  app.post('/api/servers', { onRequest: auth }, (req, res) => {
    const name = text(req.body.name, 60, 'Server name', 2);
    const description = text(req.body.description || '', 180, 'Description');
    const serverId = id('s');
    transaction(db, () => {
      db.prepare('INSERT INTO servers (id, name, description, ownerId, invite, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
        .run(serverId, name, description, req.userId, randomBytes(12).toString('base64url'), now());
      db.prepare('INSERT INTO members VALUES (?, ?, ?, ?)').run(serverId, req.userId, 'owner', now());
      for (const [position, name] of ['THE COMMON ROOM', 'GOOD COMPANY'].entries()) db.prepare('INSERT INTO categories VALUES (?,?,?,?)').run(id('cat'), serverId, name, position);
      for (const [position, channel] of [['general', 'text', 'General conversation.'], ['introductions', 'text', 'Introduce yourself.'], ['ideas', 'text', 'Share ideas.'], ['The lounge', 'voice', 'Talk with your server.']].entries()) {
        const channelId = id('c');
        db.prepare('INSERT INTO channels (id, serverId, name, type, topic, position, category) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(channelId, serverId, ...channel, position, channel[1] === 'voice' ? 'GOOD COMPANY' : 'THE COMMON ROOM');
      }
    });
    community.audit(serverId,req.userId,'server.created',serverId);
    for (const c of db.prepare('SELECT id FROM channels WHERE serverId = ?').all(serverId)) joinConversationRooms(req.userId, c.id);
    updateWorkspace([req.userId]); refreshUserBadges([req.userId]); res.status(201).send({ id: serverId });
  });
  app.patch('/api/servers/:id', { onRequest: auth }, (req, res) => {
    permission(req.params.id, req.userId, 'manageServer');
    const current = db.prepare('SELECT * FROM servers WHERE id = ?').get(req.params.id);
    const values = {
      name: text(req.body.name ?? current.name, 60, 'Server name', 2),
      description: text(req.body.description ?? current.description, 180, 'Description'),
      icon: req.body.icon ?? current.icon,
      banner: req.body.banner ?? current.banner,
      accent: req.body.accent ?? current.accent,
      welcomeMessage: text(req.body.welcomeMessage ?? current.welcomeMessage, 500, 'Welcome message'),
      defaultNotifications: req.body.defaultNotifications ?? current.defaultNotifications,
      rules: text(req.body.rules ?? current.rules, config.maxServerRulesLength, 'Server rules'),
      publicListing: req.body.publicListing === undefined ? current.publicListing : req.body.publicListing === true ? 1 : 0,
      iconCrop:cropValue(req.body.iconCrop,current.iconCrop),bannerCrop:cropValue(req.body.bannerCrop,current.bannerCrop),
      welcomeChannelId:text(req.body.welcomeChannelId??current.welcomeChannelId,80,'Welcome channel'),joinMessage:text(req.body.joinMessage??current.joinMessage,config.maxJoinMessageLength,'Join welcome message'),
      joinMessageIcon:req.body.joinMessageIcon??current.joinMessageIcon,
      joinMessageIconCrop:cropValue(req.body.joinMessageIconCrop,current.joinMessageIconCrop),
    };
    if(typeof values.joinMessageIcon!=='string')throw new HttpError(400,'Choose a supported welcome icon.');
    if(values.joinMessageIcon.startsWith('/files/')) {
      if(!db.prepare("SELECT 1 FROM files WHERE id=? AND purpose='server' AND serverId=?").get(values.joinMessageIcon.slice(7),current.id))throw new HttpError(400,'Upload a welcome icon for this server.');
    } else if(!WELCOME_ICONS.includes(values.joinMessageIcon))throw new HttpError(400,'Choose a supported welcome icon.');
    if(values.welcomeChannelId&&!db.prepare("SELECT 1 FROM channels WHERE id=? AND serverId=? AND type='text' AND private=0").get(values.welcomeChannelId,current.id))throw new HttpError(400,'Choose a public text channel from this server for welcome messages.');
    if (!['all', 'mentions'].includes(values.defaultNotifications)) throw new HttpError(400, 'Choose valid default notifications.');
    if (!/^#[0-9a-f]{6}$/i.test(values.accent)) throw new HttpError(400, 'Choose a valid server color.');
    for (const key of ['icon', 'banner']) {
      const value = values[key];
      if (typeof value !== 'string' || value.length > 2000) throw new HttpError(400, 'Invalid server image.');
      if (value.startsWith('/files/')) {
        const file = db.prepare('SELECT 1 FROM files WHERE id = ? AND purpose = ? AND serverId = ?')
          .get(value.slice(7), 'server', current.id);
        if (!file) throw new HttpError(400, 'Upload an image for this server.');
      } else if (value && value !== current[key]) throw new HttpError(400, 'Upload an image from your device.');
    }
    db.prepare('UPDATE servers SET name=?, description=?, icon=?, banner=?, accent=?, welcomeMessage=?, defaultNotifications=?, rules=?, publicListing=?,iconCrop=?,bannerCrop=?,welcomeChannelId=?,joinMessage=?,joinMessageIcon=?,joinMessageIconCrop=? WHERE id=?')
      .run(...Object.values(values), current.id);
    const users = db.prepare('SELECT userId FROM members WHERE serverId = ?').all(current.id).map(row => row.userId);
    const changes=changedFields(current,values);if(changes.length)community.audit(current.id, req.userId, 'server.updated',current.id,'',{changes}); io?.emit('discovery:updated');
    updateWorkspace(users);
    res.send({ server: { ...values,iconCrop:readCrop(values.iconCrop),bannerCrop:readCrop(values.bannerCrop),joinMessageIconCrop:readCrop(values.joinMessageIconCrop),id: current.id } });
  });
  app.post('/api/servers/join', { onRequest: auth }, (req, res) => {
    const invite = text(req.body.invite, 200, 'Invite code', 1).split('/').filter(Boolean).pop().replace(/^\?invite=/, '');
    const server = db.prepare('SELECT * FROM servers WHERE invite = ?').get(invite);
    if (!server) throw new HttpError(404, 'This invite is invalid or has been replaced.');
    communityJoins.join(server,req.userId,req.body);
    res.send({ id: server.id });
  });
  app.post('/api/servers/:id/invite', { onRequest: auth }, (req, res) => {
    permission(req.params.id, req.userId, 'inviteMembers');
    if (req.body.rotate === true) permission(req.params.id,req.userId,'manageInvites');
    if (req.body.rotate === true) {db.prepare('UPDATE servers SET invite = ? WHERE id = ?').run(randomBytes(12).toString('base64url'), req.params.id);community.audit(req.params.id,req.userId,'invite.rotated');}
    res.send({ invite: db.prepare('SELECT invite FROM servers WHERE id = ?').get(req.params.id).invite });
  });
  app.post('/api/servers/:id/channels', { onRequest: auth }, (req, res) => {
    permission(req.params.id, req.userId, 'createChannels');
    if(req.body.private===true || req.body.allowedRoleIds?.length)permission(req.params.id,req.userId,'manageChannelPermissions');
    const name = text(req.body.name, 40, 'Channel name', 1);
    const type = req.body.type || 'text';
    if (!CHANNEL_TYPES.has(type)) throw new HttpError(400, 'Choose a valid channel type.');
    if (db.prepare('SELECT count(*) AS n FROM channels WHERE serverId=?').get(req.params.id).n >= config.maxChannels) throw new HttpError(400, 'Channel limit reached.');
    const topic = text(req.body.topic || '', config.maxChannelTopicLength, 'Topic');
    if (req.body.category && !db.prepare('SELECT 1 FROM categories WHERE serverId=? AND name=?').get(req.params.id,req.body.category)) throw new HttpError(400,'Choose a valid category.');
    if (db.prepare('SELECT 1 FROM channels WHERE serverId = ? AND name = ?').get(req.params.id, name)) throw new HttpError(409, 'This channel name is already in use.');
    const cover=validatedCover(req.body.cover || '',req.params.id);
    const channelId = id('c');
    const position = db.prepare('SELECT COALESCE(max(position), 0) + 1 AS n FROM channels WHERE serverId = ?').get(req.params.id).n;
    db.prepare('INSERT INTO channels (id, serverId, name, type, topic, position, category) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(channelId, req.params.id, name, type, topic, position, req.body.category ?? (isVoice({ type }) ? 'GOOD COMPANY' : 'THE COMMON ROOM'));
    db.prepare('UPDATE channels SET cover=?,coverCrop=? WHERE id=?').run(cover,cropValue(req.body.coverCrop),channelId);
    if (type === 'announcement') db.prepare('UPDATE channels SET readOnly=1 WHERE id=?').run(channelId);
    const users = db.prepare('SELECT userId FROM members WHERE serverId = ?').all(req.params.id).map(r => r.userId);
    users.forEach(userId => joinConversationRooms(userId, channelId));
    community.audit(req.params.id,req.userId,'channel.created',channelId);
    updateWorkspace(users); res.status(201).send({ id: channelId });
  });
  function serverUsers(serverId) { return db.prepare('SELECT userId FROM members WHERE serverId = ?').all(serverId).map(row => row.userId); }
  function validatedRoleIds(serverId, values) {
    if (!Array.isArray(values) || values.length > config.maxServerRoles || new Set(values).size !== values.length) throw new HttpError(400, 'Choose valid server roles.');
    const valid = new Set(db.prepare('SELECT id FROM server_roles WHERE serverId = ?').all(serverId).map(row => row.id));
    if (values.some(value => typeof value !== 'string' || !valid.has(value))) throw new HttpError(400, 'A selected role does not belong to this server.');
    return values;
  }
  function cropValue(value,current='{}') {
    try{return JSON.stringify(value===undefined?readCrop(current):normalizeCrop(value));}catch(error){throw new HttpError(400,error.message);}
  }
  function roleValues(body, current = {}, serverId, fallback = 'shield') {
    const values={name:text(body.name ?? current.name,config.maxRoleNameLength,'Role name',1),color:body.color ?? current.color ?? '#b9a1f0',icon:body.icon ?? current.icon ?? 'shield',permissions:body.permissions ?? current.permissions ?? [],deniedPermissions:body.deniedPermissions ?? current.deniedPermissions ?? []};
    if(!/^#[0-9a-f]{6}$/i.test(values.color))throw new HttpError(400,'Choose a valid role color.');
    for(const key of ['permissions','deniedPermissions']){
      if(!Array.isArray(values[key])||values[key].some(permission=>!SERVER_PERMISSIONS.has(permission)))throw new HttpError(400,'Choose valid role permissions.');
      values[key]=[...new Set(values[key])];
    }
    if(values.permissions.some(key=>values.deniedPermissions.includes(key)))throw new HttpError(400,'A permission cannot be allowed and denied at the same time.');
    if (values.icon === current.icon) values.icon = savedRoleIcon(values.icon, serverId, fallback);
    if(!CHANNEL_ICONS.has(values.icon)&&!(typeof values.icon==='string'&&/^\/files\/f_[a-z0-9-]+$/i.test(values.icon)))throw new HttpError(400,'Choose a role icon.');
    if(values.icon.startsWith('/files/')&&!roleUpload.get(values.icon.slice(7),serverId))throw new HttpError(400,'Upload a role icon for this server.');
    if(body.displayMembers!==undefined&&typeof body.displayMembers!=='boolean')throw new HttpError(400,'Choose a valid member display setting.');
    values.displayMembers=body.displayMembers??Boolean(current.displayMembers);values.iconCrop=readCrop(cropValue(body.iconCrop,current.iconCrop));
    return values;
  }
  function checkRoleAuthority(serverId,actorId,current,values=current,assigning=false) {
    if(member(serverId,actorId).role==='owner')return;
    permission(serverId,actorId,assigning?'assignRoles':'manageRoles');
    const owned=current&&db.prepare('SELECT 1 FROM member_roles WHERE roleId=? AND userId=?').get(current.id,actorId);
    const protectedRole=current?.permissions?.some(key=>PROTECTED_ROLE_PERMISSIONS.has(key));
    if(owned||protectedRole)throw new HttpError(403,'Only the owner can change this protected role.');
    if(values?.permissions?.some(key=>PROTECTED_ROLE_PERMISSIONS.has(key)||!hasPermission(serverId,actorId,key)))throw new HttpError(403,'You cannot grant administrative powers or permissions you do not hold.');
  }
  function validatedCover(value,serverId) {
    if(value==='')return '';
    if(typeof value!=='string'||!/^\/files\/f_[a-z0-9-]+$/i.test(value)||!db.prepare("SELECT 1 FROM files WHERE id=? AND serverId=? AND purpose='channel' AND mime LIKE 'image/%'").get(value.slice(7),serverId))throw new HttpError(400,'Upload a channel cover for this server.');
    return value;
  }
  app.patch('/api/servers/:id/permissions',{ onRequest: auth },(req,res)=>{
    permission(req.params.id,req.userId,'manageServer');let defaults;
    try{defaults=normalizeDefaults(req.body.defaultPermissions);}catch(error){throw new HttpError(400,error.message);}
    const before=resolvePermissions(JSON.parse(db.prepare('SELECT defaultPermissions FROM servers WHERE id=?').get(req.params.id).defaultPermissions||'{}'));
    db.prepare('UPDATE servers SET defaultPermissions=? WHERE id=?').run(JSON.stringify(defaults),req.params.id);
    community.audit(req.params.id,req.userId,'permissions.updated','','',{changes:changedFields(before,defaults)});refreshServerAccess(req.params.id);updateWorkspace(serverUsers(req.params.id));res.send({ok:true});
  });
  app.get('/api/discovery', { onRequest: auth }, (req, res) => {
    const query = text(req.query.q ?? '', config.discoveryQueryLength, 'Server search');
    const offsetText = String(req.query.offset ?? '0'), offset = Number(offsetText);
    if (!/^\d+$/.test(offsetText) || !Number.isSafeInteger(offset) || offset < 0 || offset > config.discoveryMaxOffset) throw new HttpError(400, 'Choose a valid discovery page.');
    const rows = db.prepare(`SELECT s.ownerId, s.id, s.name, s.description, s.icon, s.banner, s.iconCrop, s.bannerCrop, s.accent, s.rules,
      (SELECT count(*) FROM members m WHERE m.serverId = s.id) AS memberCount,
      (SELECT count(*) FROM members candidate WHERE candidate.serverId = s.id AND candidate.userId IN
        (SELECT related.userId FROM members related WHERE related.serverId IN
          (SELECT own.serverId FROM members own WHERE own.userId = ?))) AS sharedMembers
      FROM servers s WHERE s.publicListing = 1 AND NOT EXISTS (SELECT 1 FROM moderations b WHERE b.serverId=s.id AND b.userId=? AND b.kind='ban' AND (b.expiresAt IS NULL OR b.expiresAt>?))
      AND (?='' OR instr(lower(s.name),lower(?))>0 OR instr(lower(s.description),lower(?))>0)
      ORDER BY CASE WHEN s.id=? AND s.ownerId=? THEN 0 ELSE 1 END, sharedMembers DESC, memberCount DESC, s.createdAt DESC, s.id DESC LIMIT ? OFFSET ?`)
      .all(req.userId, req.userId, Date.now(), query, query, query, db.prepare("SELECT value FROM app_settings WHERE key='officialServerId'").get()?.value || '', creatorId, config.discoveryPageSize + 1, offset);
    const hasMore = rows.length > config.discoveryPageSize;
    const servers = rows.slice(0, config.discoveryPageSize).map(({ownerId, ...server}) => ({ ...server,iconCrop:readCrop(server.iconCrop),bannerCrop:readCrop(server.bannerCrop),official: isOfficial({ ...server, ownerId }), joined: Boolean(db.prepare('SELECT 1 FROM members WHERE serverId=? AND userId=?').get(server.id, req.userId)) }));
    res.send({ servers, hasMore, nextOffset: hasMore ? offset + servers.length : null });
  });
  app.post('/api/servers/:id/join-public', { onRequest: auth }, (req, res) => {
    const server=db.prepare('SELECT * FROM servers WHERE id=? AND publicListing=1').get(req.params.id);
    if(!server)throw new HttpError(404,'This public server is no longer available.');
    communityJoins.join(server,req.userId,req.body);res.send({id:server.id});
  });
  app.put('/api/servers/:id/role-order',{ onRequest: auth },(req,res)=>{
    owner(req.params.id,req.userId);
    const expected=['__owner__',...db.prepare('SELECT id FROM server_roles WHERE serverId=?').all(req.params.id).map(role=>role.id)],order=req.body.roleIds;
    if(!Array.isArray(order)||order.length!==expected.length||new Set(order).size!==expected.length||order.some(roleId=>!expected.includes(roleId)))throw new HttpError(400,'Reload before rearranging roles.');
    const oldRoles=db.prepare('SELECT id,name,position FROM server_roles WHERE serverId=?').all(req.params.id);oldRoles.push({id:'__owner__',name:'Server owner',position:db.prepare('SELECT ownerRolePosition FROM servers WHERE id=?').get(req.params.id).ownerRolePosition});
    transaction(db,()=>order.forEach((roleId,index)=>roleId==='__owner__'?db.prepare('UPDATE servers SET ownerRolePosition=? WHERE id=?').run(index,req.params.id):db.prepare('UPDATE server_roles SET position=? WHERE id=? AND serverId=?').run(index,roleId,req.params.id)));
    community.audit(req.params.id,req.userId,'roles.reordered','','',{changes:order.flatMap((roleId,index)=>{const role=oldRoles.find(item=>item.id===roleId);return role.position===index?[]:[{label:role.name,before:`Position ${role.position+1}`,after:`Position ${index+1}`}];})});updateWorkspace(serverUsers(req.params.id));res.send({ok:true});
  });
  app.patch('/api/servers/:id/owner-role',{ onRequest: auth },(req,res)=>{
    owner(req.params.id,req.userId);
    if(req.body.permissions?.length||req.body.deniedPermissions?.length)throw new HttpError(400,'Owner permissions follow ownership and cannot be edited.');
    const current=db.prepare('SELECT * FROM servers WHERE id=?').get(req.params.id);
    const values=roleValues(req.body,{name:current.ownerRoleName,color:current.ownerRoleColor,icon:current.ownerRoleIcon,iconCrop:current.ownerRoleIconCrop,displayMembers:Boolean(current.ownerRoleDisplay),permissions:[],deniedPermissions:[]},current.id,'crown');
    db.prepare('UPDATE servers SET ownerRoleName=?,ownerRoleColor=?,ownerRoleIcon=?,ownerRoleIconCrop=?,ownerRoleDisplay=? WHERE id=?').run(values.name,values.color,values.icon,JSON.stringify(values.iconCrop),Number(values.displayMembers),current.id);
    community.audit(current.id,req.userId,'owner-role.updated','','',{changes:changedFields({name:current.ownerRoleName,color:current.ownerRoleColor,icon:current.ownerRoleIcon,displayMembers:Boolean(current.ownerRoleDisplay)},values)});
    updateWorkspace(serverUsers(current.id));res.send({ok:true});
  });
  app.post('/api/servers/:id/roles', { onRequest: auth }, (req, res) => {
    permission(req.params.id,req.userId,'manageRoles');
    if (db.prepare('SELECT count(*) AS count FROM server_roles WHERE serverId = ?').get(req.params.id).count >= config.maxServerRoles) throw new HttpError(400, 'This server has reached its role limit.');
    const values = roleValues(req.body, {}, req.params.id);
    checkRoleAuthority(req.params.id,req.userId,null,values);
    if (db.prepare('SELECT 1 FROM server_roles WHERE serverId = ? AND name = ?').get(req.params.id, values.name)) throw new HttpError(409, 'This role name is already in use.');
    const position=Math.max(db.prepare('SELECT coalesce(max(position),0) AS n FROM server_roles WHERE serverId=?').get(req.params.id).n,db.prepare('SELECT ownerRolePosition AS n FROM servers WHERE id=?').get(req.params.id).n)+1;
    const roleId = id('r'); db.prepare('INSERT INTO server_roles (id,serverId,name,color,permissions,icon,deniedPermissions,displayMembers,iconCrop,position) VALUES (?, ?, ?, ?, ?, ?, ?,?,?,?)').run(roleId, req.params.id, values.name, values.color, JSON.stringify(values.permissions), values.icon,JSON.stringify(values.deniedPermissions),Number(values.displayMembers),JSON.stringify(values.iconCrop),position);
    community.audit(req.params.id,req.userId,'role.created',roleId);
    updateWorkspace(serverUsers(req.params.id)); res.status(201).send({ role: { id: roleId, ...values } });
  });
  app.patch('/api/servers/:id/roles/:roleId', { onRequest: auth }, (req, res) => {
    permission(req.params.id,req.userId,'manageRoles');
    const current = db.prepare('SELECT * FROM server_roles WHERE id = ? AND serverId = ?').get(req.params.roleId, req.params.id);
    if (!current) throw new HttpError(404, 'Role not found.');
    const values = roleValues(req.body, { ...current, permissions: JSON.parse(current.permissions),deniedPermissions:JSON.parse(current.deniedPermissions || '[]') }, req.params.id);
    if (db.prepare('SELECT 1 FROM server_roles WHERE serverId = ? AND name = ? AND id != ?').get(req.params.id, values.name, current.id)) throw new HttpError(409, 'This role name is already in use.');
    checkRoleAuthority(req.params.id,req.userId,{...current,permissions:JSON.parse(current.permissions)},values);
    db.prepare('UPDATE server_roles SET name=?, color=?, permissions=?, icon=?,deniedPermissions=?,displayMembers=?,iconCrop=? WHERE id=?').run(values.name, values.color, JSON.stringify(values.permissions), values.icon,JSON.stringify(values.deniedPermissions),Number(values.displayMembers),JSON.stringify(values.iconCrop),current.id);
    community.audit(req.params.id,req.userId,'role.updated',current.id,'',{changes:changedFields({...current,permissions:JSON.parse(current.permissions),deniedPermissions:JSON.parse(current.deniedPermissions||'[]')},values)});
    refreshServerAccess(req.params.id); updateWorkspace(serverUsers(req.params.id)); res.send({ role: { id: current.id, ...values } });
  });
  app.delete('/api/servers/:id/roles/:roleId', { onRequest: auth }, (req, res) => {
    permission(req.params.id,req.userId,'manageRoles');
    const current=db.prepare('SELECT * FROM server_roles WHERE id=? AND serverId=?').get(req.params.roleId,req.params.id);
    if(!current)throw new HttpError(404,'Role not found.');checkRoleAuthority(req.params.id,req.userId,{...current,permissions:JSON.parse(current.permissions)});
    const result = db.prepare('DELETE FROM server_roles WHERE id = ? AND serverId = ?').run(req.params.roleId, req.params.id);
    if (!result.changes) throw new HttpError(404, 'Role not found.');
    community.audit(req.params.id,req.userId,'role.deleted',current.id,'',{targetName:current.name});
    refreshServerAccess(req.params.id); updateWorkspace(serverUsers(req.params.id)); res.send({ ok: true });
  });
  app.put('/api/servers/:id/members/:userId/roles', { onRequest: auth }, (req, res) => {
    permission(req.params.id,req.userId,'assignRoles');
    const target = member(req.params.id, req.params.userId);
    if (target.role === 'owner') throw new HttpError(400, 'The owner already has every permission.');
    const roles = validatedRoleIds(req.params.id, req.body.roleIds);
    const priorRoles=rolesFor(req.params.id,req.params.userId).map(role=>role.name);
    if(member(req.params.id,req.userId).role!=='owner') {
      if(req.params.userId===req.userId)throw new HttpError(403,'Only the owner can assign your roles.');
      const existing=rolesFor(req.params.id,req.params.userId);
      const changes=new Set([...roles,...existing.map(role=>role.id)]);
      for(const roleId of changes)if(roles.includes(roleId)!==existing.some(role=>role.id===roleId)){const row=db.prepare('SELECT * FROM server_roles WHERE id=?').get(roleId);checkRoleAuthority(req.params.id,req.userId,{...row,permissions:JSON.parse(row.permissions)},undefined,true);}
    }
    transaction(db, () => {
      db.prepare('DELETE FROM member_roles WHERE serverId = ? AND userId = ?').run(req.params.id, req.params.userId);
      for (const roleId of roles) db.prepare('INSERT INTO member_roles VALUES (?, ?, ?)').run(req.params.id, req.params.userId, roleId);
    });
    community.audit(req.params.id,req.userId,'member.roles',req.params.userId,'',{changes:[{label:'Roles',before:priorRoles.join(', ')||'None',after:rolesFor(req.params.id,req.params.userId).map(role=>role.name).join(', ')||'None'}]});
    refreshServerAccess(req.params.id); updateWorkspace(serverUsers(req.params.id)); res.send({ ok: true });
  });
  app.patch('/api/channels/:id', { onRequest: auth }, (req, res) => {
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) throw new HttpError(404, 'Channel not found.');
    if(!hasPermission(channel.serverId,req.userId,'editChannels')&&!hasPermission(channel.serverId,req.userId,'manageChannelPermissions'))throw new HttpError(403,'You cannot edit this channel.');
    const cover=validatedCover(req.body.cover ?? channel.cover,channel.serverId);
    const name = text(req.body.name ?? channel.name, 40, 'Channel name', 1);
    const topic = text(req.body.topic ?? channel.topic, config.maxChannelTopicLength, 'Topic');
    const roles = validatedRoleIds(channel.serverId, req.body.allowedRoleIds ?? JSON.parse(channel.allowedRoleIds));
    const privateChannel = req.body.private === undefined ? channel.private : Number(req.body.private === true);
    const readOnly = req.body.readOnly === undefined ? channel.readOnly : Number(req.body.readOnly === true);
    const type = req.body.type ?? channel.type;
    if (!CHANNEL_TYPES.has(type) || isVoice({ type }) !== isVoice(channel)) throw new HttpError(400, 'Voice and text history cannot be converted into each other.');
    if(type!==channel.type && type==='media') {
      const history=db.prepare('SELECT attachments FROM messages WHERE conversationId=?').all(channel.id);
      if(history.some(message=>{const files=JSON.parse(message.attachments);return !files.length;}))throw new HttpError(400,'This history does not fit the new collection type. Create a new channel to keep every post visible.');
    }
    const category = req.body.category ?? channel.category;
    if (category && !db.prepare('SELECT 1 FROM categories WHERE serverId=? AND name=?').get(channel.serverId, category)) throw new HttpError(400, 'Choose a valid category.');
    const channelIcon = req.body.icon ?? channel.icon;
    if (!CHANNEL_ICONS.has(channelIcon)) throw new HttpError(400, 'Choose a channel icon.');
    const slowmode = Number(req.body.slowmodeSeconds ?? channel.slowmodeSeconds), userLimit = Number(req.body.userLimit ?? channel.userLimit);
    if (!Number.isInteger(slowmode) || slowmode < 0 || slowmode > 21600 || !Number.isInteger(userLimit) || userLimit < 0 || userLimit > config.maxVoiceParticipants) throw new HttpError(400, 'Choose valid slowmode and voice capacity values.');
    const allowAttachments = req.body.allowAttachments === undefined ? channel.allowAttachments : Number(req.body.allowAttachments === true);
    const allowMedia = req.body.allowMedia === undefined ? channel.allowMedia : Number(req.body.allowMedia === true);
    const detailsChanged=name!==channel.name||topic!==channel.topic||type!==channel.type||channelIcon!==channel.icon||slowmode!==channel.slowmodeSeconds||userLimit!==channel.userLimit||readOnly!==channel.readOnly||allowMedia!==channel.allowMedia||allowAttachments!==channel.allowAttachments||cover!==channel.cover||JSON.stringify(readCrop(req.body.coverCrop??channel.coverCrop))!==JSON.stringify(readCrop(channel.coverCrop));
    if(detailsChanged)permission(channel.serverId,req.userId,'editChannels');
    if(category!==channel.category)permission(channel.serverId,req.userId,'manageChannelOrder');
    if(privateChannel!==channel.private||JSON.stringify([...roles].sort())!==JSON.stringify(JSON.parse(channel.allowedRoleIds).sort()))permission(channel.serverId,req.userId,'manageChannelPermissions');
    if (db.prepare('SELECT 1 FROM channels WHERE serverId=? AND name=? AND id!=?').get(channel.serverId, name, channel.id)) throw new HttpError(409, 'This channel name is already in use.');
    db.prepare('UPDATE channels SET name=?, topic=?, private=?, allowedRoleIds=?, readOnly=?, allowMedia=?, type=?, category=?, icon=?, slowmodeSeconds=?, userLimit=?, allowAttachments=?,cover=?,coverCrop=? WHERE id=?')
      .run(name, topic, privateChannel, JSON.stringify(roles), readOnly, allowMedia, type, category, channelIcon, slowmode, userLimit, allowAttachments, cover,cropValue(req.body.coverCrop,channel.coverCrop),channel.id);
    if(type!=='text'||privateChannel)db.prepare("UPDATE servers SET welcomeChannelId='' WHERE id=? AND welcomeChannelId=?").run(channel.serverId,channel.id);
    const updated=db.prepare('SELECT * FROM channels WHERE id=?').get(channel.id);
    community.audit(channel.serverId, req.userId, 'channel.updated', channel.id,'',{changes:changedFields(channel,updated,['name','topic','type','category','icon','private','readOnly','allowMedia','slowmodeSeconds','userLimit','allowAttachments','cover','coverCrop'])});
    refreshServerAccess(channel.serverId); updateWorkspace(serverUsers(channel.serverId)); res.send({ ok: true });
  });
  app.delete('/api/channels/:id', { onRequest: auth }, (req, res) => {
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) throw new HttpError(404, 'Channel not found.');
    permission(channel.serverId, req.userId, 'deleteChannels');
    const files = db.prepare('SELECT diskName FROM files WHERE conversationId = ?').all(channel.id);
    // Notify active clients before removing the room and its persisted history.
    for (const socket of io?.sockets.sockets.values() || []) if (voice.get(socket.id)?.conversationId === channel.id) {
      socket.emit('voice:removed', { conversationId: channel.id, reason: 'This channel was deleted.' }); leaveVoice(socket);
    }
    transaction(db, () => {
      db.prepare('DELETE FROM messages WHERE conversationId = ?').run(channel.id);
      db.prepare('DELETE FROM files WHERE conversationId = ?').run(channel.id);
      db.prepare('DELETE FROM message_cooldowns WHERE conversationId=?').run(channel.id);
      db.prepare('DELETE FROM reads WHERE conversationId = ?').run(channel.id);
      db.prepare('DELETE FROM pin_reads WHERE conversationId=?').run(channel.id);db.prepare('DELETE FROM pin_counters WHERE conversationId=?').run(channel.id);
      db.prepare("UPDATE servers SET welcomeChannelId='' WHERE welcomeChannelId=?").run(channel.id);
      db.prepare('DELETE FROM channels WHERE id = ?').run(channel.id);
    });
    for (const file of files) {fs.rmSync(path.join(config.uploadPath,file.diskName),{force:true});}
    community.audit(channel.serverId,req.userId,'channel.deleted',channel.id,'',{targetName:channel.name});
    io?.to(room(channel.id)).emit('conversation:deleted', { id: channel.id, serverId: channel.serverId });
    io?.in(room(channel.id)).socketsLeave(room(channel.id));
    updateWorkspace(serverUsers(channel.serverId)); res.send({ ok: true });
  });
  app.post('/api/dms', { onRequest: auth }, (req, res) => {
    const peerId = text(req.body.userId, 80, 'User ID', 1);
    if (peerId === req.userId || !getUser(peerId)) throw new HttpError(404, 'Choose another Nexus user.');
    if (social.pairBlocked(req.userId,peerId)) throw new HttpError(403, 'You cannot start a conversation while a block is active.');
    const pair = [req.userId, peerId].sort().join(':');
    let conversation = db.prepare('SELECT * FROM conversations WHERE pair = ?').get(pair);
    if (!conversation) transaction(db, () => {
      conversation = { id: id('d') };
      db.prepare('INSERT INTO conversations VALUES (?, ?, ?)').run(conversation.id, pair, now());
      for (const userId of [req.userId, peerId]) db.prepare('INSERT INTO participants VALUES (?, ?)').run(conversation.id, userId);
    });
    [req.userId, peerId].forEach(userId => joinConversationRooms(userId, conversation.id));
    updateWorkspace([req.userId, peerId]); res.send({ id: conversation.id });
  });
  app.get('/api/conversations/:id/messages', { onRequest: auth }, (req, res) => {
    const conversation = access(req.params.id, req.userId);
    if(conversation.serverId)permission(conversation.serverId,req.userId,'readMessageHistory');
    const threadId = typeof req.query.threadId === 'string' ? req.query.threadId : '';
    if (threadId) messageFor(threadId,req.userId);
    const search = text(req.query.q || '', 100, 'Search');
    const args = { conversation: req.params.id, viewer: req.userId };
    const visible = `conversationId=@conversation
      AND authorId NOT IN (SELECT targetId FROM blocks WHERE ownerId=@viewer)
      AND NOT EXISTS (SELECT 1 FROM messages root JOIN blocks b ON b.targetId=root.authorId
        WHERE root.id=messages.threadId AND b.ownerId=@viewer)`;
    if (typeof req.query.around === 'string') {
      const anchor = messageFor(req.query.around, req.userId);
      if (anchor.conversationId !== req.params.id || (anchor.threadId || '') !== threadId) throw new HttpError(404,'Message not found in this conversation.');
      const around = { ...args, thread: threadId, anchor: anchor.id };
      const where = `${visible} AND coalesce(threadId,'')=@thread`;
      const rows = db.prepare(`SELECT * FROM messages WHERE ${where} AND id<=@anchor ORDER BY id DESC LIMIT ?`).all(around,Math.ceil(config.messagePageSize/2)).reverse();
      rows.push(...db.prepare(`SELECT * FROM messages WHERE ${where} AND id>@anchor ORDER BY id LIMIT ?`).all(around,Math.floor(config.messagePageSize/2)));
      const hasMore = Boolean(rows.length && db.prepare(`SELECT 1 FROM messages WHERE ${where} AND id<@anchor LIMIT 1`).get({...around,anchor:rows[0].id}));
      const hasNewer = Boolean(rows.length && db.prepare(`SELECT 1 FROM messages WHERE ${where} AND id>@anchor LIMIT 1`).get({...around,anchor:rows.at(-1).id}));
      return res.send({messages:hydratedMessages(rows,req.userId),hasMore,hasNewer,messagePolicy:messagePolicy.snapshot(conversation,req.userId)});
    }
    args.before = typeof req.query.before === 'string' ? req.query.before : '\uffff';
    let where = `${visible} AND id<@before`;
    if(search) {args.pattern=`%${search.replace(/[!%_]/g, '!$&')}%`;where+=" AND (text LIKE @pattern ESCAPE '!' OR EXISTS (SELECT 1 FROM json_each(messages.attachments) file WHERE json_extract(file.value,'$.name') LIKE @pattern ESCAPE '!'))";}
    if (isForum(conversation) && !search && req.query.pinned !== 'true') {
      where += threadId ? ' AND threadId=@thread' : ' AND threadId IS NULL';
      if (threadId) args.thread=threadId;
    }

    if (req.query.pinned === 'true') where += ' AND pinned=1';
    const messages = db.prepare(`SELECT * FROM messages WHERE ${where} ORDER BY id DESC LIMIT ?`).all(args,config.messagePageSize+1);
    const hasMore = messages.length > config.messagePageSize;
    if (hasMore) messages.pop();
    res.send({ messages: hydratedMessages(messages.reverse(),req.userId), hasMore, messagePolicy:messagePolicy.snapshot(conversation,req.userId) });
  });
  app.get('/api/messages/:id', { onRequest: auth }, (req,res) => res.send({message:hydratedMessage(messageFor(req.params.id,req.userId),req.userId)}));
  app.post('/api/conversations/:id/read', { onRequest: auth }, (req, res) => {
    access(req.params.id, req.userId);
    db.prepare('INSERT INTO reads VALUES (?, ?, ?) ON CONFLICT(conversationId, userId) DO UPDATE SET readAt=excluded.readAt')
      .run(req.params.id, req.userId, now());
    emitUsers([req.userId], 'conversation:read', { conversationId: req.params.id });
    res.send({ ok: true });
  });
  function messageMentions(body,conversation,actorId) {
    const names=mentionTokens(body);if(!names.size)return [];
    const everyone=conversation.serverId && names.has('everyone'),here=!conversation.serverId && names.has('here');
    if(conversation.serverId && [...names].some(name=>name!=='everyone'&&name!=='here'))permission(conversation.serverId,actorId,'mentionMembers');
    if(everyone){permission(conversation.serverId,actorId,'mentionEveryone');limit(`group-mention:${actorId}`,config.groupMentionsPerMinute);}
    return recipients(conversation.id).filter(userId=>!social.pairBlocked(actorId,userId)&&(everyone||here||names.has(getUser(userId)?.username.toLowerCase())));
  }
  app.post('/api/conversations/:id/messages', { onRequest: auth }, (req, res) => {
    const conversation = access(req.params.id, req.userId);
    if (conversation.serverId && conversation.readOnly && !hasPermission(conversation.serverId, req.userId, 'bypassReadOnly') && !(conversation.type==='announcement' && hasPermission(conversation.serverId,req.userId,'publishAnnouncements'))) throw new HttpError(403, 'This channel is read-only.');
    community.checkMute(conversation, req.userId);
    if(conversation.serverId)permission(conversation.serverId,req.userId,'sendMessages');
    if(isForum(conversation))permission(conversation.serverId,req.userId,req.body.threadId?'replyToTopics':'createTopics');
    if (isVoice(conversation)) throw new HttpError(400, 'Choose a text channel to send a message.');
    const body = text(req.body.text || '', config.maxMessageLength, 'Message');
    const emojiIds=expressions.validateText(body,req.userId);
    const stickers=expressions.stickers(req.body.stickers??[],req.userId);
    const attachmentIds = req.body.attachments ?? [];
    const gifIds = req.body.gifs ?? [];
    const externalGifs = req.body.providerGifs ?? [];
    if (!Array.isArray(externalGifs) || externalGifs.length > config.maxAttachments) throw new HttpError(400, 'Too many GIFs.');
    if (conversation.serverId && externalGifs.length) permission(conversation.serverId,req.userId,'useExternalGifs');
    if (conversation.serverId && req.body.spoilers?.length) permission(conversation.serverId,req.userId,'useSpoilers');
    if (conversation.type==='media') permission(conversation.serverId,req.userId,'uploadMedia');
    if (conversation.serverId && req.body.replyTo) permission(conversation.serverId,req.userId,'replyToMessages');
    const providerGifs = externalGifs.map(providerGif);
    if (providerGifs.some(gif=>!gif)) throw new HttpError(400, 'Choose a valid GIF from the picker.');
    if (!Array.isArray(gifIds) || gifIds.length > config.maxAttachments || gifIds.some(gifId => !GIFS.some(gif => gif.id === gifId))) throw new HttpError(400, 'Choose a GIF from the picker.');
    if (conversation.serverId && !conversation.allowAttachments && (attachmentIds.length || gifIds.length || providerGifs.length || stickers.length) && !hasPermission(conversation.serverId, req.userId, 'bypassAttachmentRestrictions')) throw new HttpError(403, 'Attachments are disabled in this channel.');
    if (!Array.isArray(attachmentIds) || attachmentIds.length + gifIds.length + providerGifs.length + stickers.length > config.maxAttachments || new Set(attachmentIds).size !== attachmentIds.length) throw new HttpError(400, 'Too many attachments.');
    const attachments = attachmentIds.map(fileId => {
      const file = db.prepare('SELECT * FROM files WHERE id = ? AND ownerId = ? AND purpose = ? AND conversationId IS NULL').get(String(fileId), req.userId, 'attachment');
      if (!file) throw new HttpError(400, 'This attachment is not available.');
      return { id: file.id, name: file.name, type: file.mime, size: file.size, url: `/files/${file.id}` };
    });
    attachments.push(...gifIds.map(gifId => { const gif = GIFS.find(item => item.id === gifId); return { ...gif, type: 'image/gif', name: gif.title, size: 0 }; }));
    attachments.push(...providerGifs,...stickers);
    if(conversation.serverId && attachments.length)permission(conversation.serverId,req.userId,'attachFiles');
    if (!body && !attachments.length) throw new HttpError(400, 'Write a message or attach a file.');
    const threadId = req.body.threadId || null;
    if (threadId && (!isForum(conversation) || messageFor(String(threadId), req.userId).conversationId !== conversation.id || messageFor(String(threadId), req.userId).threadId)) throw new HttpError(400, 'Choose a topic in this forum.');
    if (conversation.type === 'media' && !attachments.length) throw new HttpError(400, 'Add an image or file to post in this media gallery.');
    const replyTo = req.body.replyTo || null;
    if (replyTo && messageFor(String(replyTo), req.userId).conversationId !== req.params.id) throw new HttpError(400, 'Reply in the same conversation.');
    const uploads=attachmentIds.map(fileId=>attachmentDigests.get(String(fileId))||String(fileId));
    if(new Set(gifIds).size!==gifIds.length || new Set(providerGifs.map(gif=>gif.providerId)).size!==providerGifs.length || new Set(uploads).size!==uploads.length)
      throw new HttpError(400,'Choose different attachments.');
    const keys=messagePolicy.check(conversation,req.userId,body,{gifIds,providerGifs,stickers,uploads});
    const mentions=messageMentions(body,conversation,req.userId);
    let storedAttachments;
    try{storedAttachments=attachmentCrops(markSpoilers(attachments,req.body.spoilers,config.maxAttachments),req.body.attachmentCrops,config.maxAttachments);}catch(error){throw new HttpError(400,error.message);}
    // Time-sortable IDs support stable cursor pagination even for identical timestamps.
    const messageId = `m_${Date.now().toString(36).padStart(10, '0')}_${randomBytes(8).toString('hex')}`;
    const createdAt = now();
    const sentAt = transaction(db, () => {
      db.prepare('INSERT INTO messages (id, conversationId, authorId, text, attachments, replyTo, createdAt,mentions,threadId) VALUES (?, ?, ?, ?, ?, ?, ?,?,?)')
        .run(messageId, req.params.id, req.userId, body, JSON.stringify(storedAttachments), replyTo, createdAt, JSON.stringify(mentions), threadId);
      if (conversation.type === 'dm') dmContacts.record(conversation.id, createdAt);
      for (const attachment of attachments) if(!attachment.expressionId)db.prepare('UPDATE files SET conversationId = ? WHERE id = ?').run(req.params.id, attachment.id);
      expressions.record(messageId,emojiIds,storedAttachments);
      push.enqueue(db.prepare('SELECT * FROM messages WHERE id=?').get(messageId));
      return messagePolicy.persist(conversation,req.userId);
    });
    messagePolicy.record(conversation,req.userId,keys,sentAt);
    for(const fileId of attachmentIds)attachmentDigests.delete(String(fileId));
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    const message = hydratedMessage(row,req.userId);
    const policy=messagePolicy.snapshot(conversation,req.userId);
    publishPolicy(conversation.id,req.userId,policy);
    publishMessage(row,'message:new');
    res.status(201).send({ message, messagePolicy:policy });
  });
  app.patch('/api/messages/:id', { onRequest: auth }, (req, res) => {
    const message = messageFor(req.params.id, req.userId);
    community.checkMute(access(message.conversationId, req.userId), req.userId);
    if(message.systemKind)throw new HttpError(403,'System welcome messages cannot be edited.');
    if (message.authorId !== req.userId) throw new HttpError(403, 'You can only edit your own messages.');
    const channel = access(message.conversationId,req.userId);
    if(channel.serverId)permission(channel.serverId,req.userId,'editOwnMessages');
    const body = text(req.body.text, config.maxMessageLength, 'Message', JSON.parse(message.attachments).length ? 0 : 1);
    const mentions=messageMentions(body,access(message.conversationId,req.userId),req.userId),editedAt=now();
    const emojiIds=expressions.validateText(body,req.userId,message.id);
    transaction(db,()=>{db.prepare('UPDATE messages SET text = ?, editedAt = ?, mentions = ? WHERE id = ?').run(body,editedAt,JSON.stringify(mentions),message.id);expressions.record(message.id,emojiIds,JSON.parse(message.attachments));});
    broadcastMessage(message.id); res.send({ message: hydratedMessage({ ...message,text:body,editedAt,mentions:JSON.stringify(mentions) },req.userId) });
  });
  app.delete('/api/messages/:id', { onRequest: auth }, (req, res) => {
    const message = messageFor(req.params.id, req.userId);
    community.checkMute(access(message.conversationId, req.userId), req.userId);
    if (message.authorId !== req.userId || message.systemKind) {
      const channel = access(message.conversationId, req.userId);
      if (!channel.serverId) throw new HttpError(403, 'You can only delete your own messages.');
      if(isForum(channel)&&hasPermission(channel.serverId,req.userId,'manageTopics')){}else permission(channel.serverId, req.userId, 'manageMessages');
    }
    const ownChannel=access(message.conversationId,req.userId);
    if(!message.systemKind && message.authorId===req.userId && ownChannel.serverId)permission(ownChannel.serverId,req.userId,'deleteOwnMessages');
    const deletedAttachments=db.prepare('SELECT attachments FROM messages WHERE id=? OR threadId=?').all(message.id,message.id).flatMap(row=>JSON.parse(row.attachments));
    transaction(db, () => {
      db.prepare('DELETE FROM messages WHERE id = ?').run(message.id);
      for (const attachment of deletedAttachments) {
        if(attachment.expressionId)continue;
        db.prepare('DELETE FROM files WHERE id = ?').run(attachment.id);
        fs.rmSync(path.join(config.uploadPath,attachment.id),{force:true});
      }
    });
    io?.to(room(message.conversationId)).emit('message:deleted', { id: message.id, conversationId: message.conversationId });
    pins.notify(message.conversationId);
    res.send({ ok: true });
  });
  installReactions(app,{auth,HttpError,db,limit,messageFor,access,permission,getUser,broadcastMessage,hydratedMessage,expressions});
  app.post('/api/messages/:id/pin', { onRequest: auth }, (req, res) => {
    const message = messageFor(req.params.id, req.userId);
    const conversation = access(message.conversationId, req.userId);
    if (conversation.serverId) permission(conversation.serverId, req.userId, 'pinMessages');
    if (!message.pinned && db.prepare('SELECT count(*) AS n FROM messages WHERE conversationId=? AND pinned=1').get(message.conversationId).n >= config.maxPins) throw new HttpError(400,`This conversation has ${config.maxPins} pins. Unpin one before adding another.`);
    transaction(db,()=>{const revision=message.pinned?message.pinRevision:pins.next(message.conversationId);db.prepare('UPDATE messages SET pinned=?,pinRevision=? WHERE id=?').run(message.pinned?0:1,revision,message.id);});
    broadcastMessage(message.id);pins.notify(message.conversationId);res.send({ok:true,pins:pins.state(message.conversationId,req.userId)});
  });
  const closeUploads = installUploads(app, { db, config, attachmentDigests, auth, permission, HttpError, id, now, imageType, PROFILE_IMAGE_TYPES, limit, text });
  // Search can display assigned artwork before a DM or shared server exists.
  const assignedProfileImage = db.prepare('SELECT 1 FROM users WHERE id = ? AND (avatar = ? OR banner = ?)');
  const assignedProfileAvatar = db.prepare('SELECT 1 FROM users WHERE id = ? AND avatar = ?');
  const activeDirectoryRestriction = db.prepare('SELECT 1 FROM moderations m JOIN members p ON p.serverId=m.serverId WHERE m.serverId=? AND m.userId=? AND p.userId=? AND (m.expiresAt IS NULL OR m.expiresAt>?)');

  function directoryAvatarAccess(req, file, userId) {
    if (file.purpose !== 'profile' || !assignedProfileAvatar.get(file.ownerId, `/files/${file.id}`)) return false;
    if (req.query.directory === 'blocked') return social.isBlocked(userId, file.ownerId);
    if (req.query.directory !== 'moderation' || typeof req.query.serverId !== 'string') return false;
    const serverId = req.query.serverId;
    return Boolean(activeDirectoryRestriction.get(serverId, file.ownerId, userId, Date.now())) && MODERATION_READ_PERMISSIONS.some(key => hasPermission(serverId, userId, key));
  }

  function readableFile(req) {
    const session = findSession(db, req.headers.cookie);
    if (!session) throw new HttpError(401, 'Sign in to download files.');
    limit(`download:${session.userId}`, config.downloadsPerMinute);
    const file = db.prepare('SELECT * FROM files WHERE id = ?').get(req.params.id);
    if (!file) throw new HttpError(404, 'File not found.');
    const directoryRead = req.query.directory ? directoryAvatarAccess(req, file, session.userId) : false;
    if (req.query.directory && (!directoryRead || req.query.info || req.query.variant || req.query.download)) throw new HttpError(404, 'File not found.');
    if (!directoryRead && !['server','channel','role','expression'].includes(file.purpose) && social.isBlocked(session.userId,file.ownerId)) throw new HttpError(404, 'File not found.');
    const download=req.query.download==='1';
    if(download && file.purpose!=='attachment')throw new HttpError(403,'Profile and community images have no download action.');
    if(file.purpose==='expression'){
      const expression=db.prepare('SELECT * FROM server_expressions WHERE fileId=?').get(file.id);
      let allowed=Boolean(hot.member.get(file.serverId,session.userId)&&(expression||file.ownerId===session.userId));
      if(!allowed&&expression&&typeof req.query.message==='string'&&req.query.message.length<=100){
        const shared=db.prepare("SELECT 1 FROM message_expressions WHERE messageId=? AND expressionId=? UNION ALL SELECT 1 FROM reactions WHERE messageId=? AND emoji=? LIMIT 1").get(req.query.message,expression.id,req.query.message,'custom:'+expression.id);
        if(shared){messageFor(req.query.message,session.userId);allowed=true;}
      }
      if(!allowed&&expression&&!expression.deletedAt&&expression.kind==='emoji'&&typeof req.query.status==='string'){
        const subject=db.prepare("SELECT 1 FROM users u JOIN members m ON m.userId=u.id AND m.serverId=? WHERE u.id=? AND u.customStatusEmoji=?").get(expression.serverId,req.query.status,'custom:'+expression.id);
        allowed=Boolean(subject&&!social.pairBlocked(session.userId,req.query.status));
      }
      if(!allowed)throw new HttpError(404,'File not found.');
    }
    else if (file.purpose === 'role') {
      const url = `/files/${file.id}`;
      if (assignedRoleUpload.get(file.serverId, url, file.serverId, url)) member(file.serverId, session.userId);
      else if (file.ownerId !== session.userId) throw new HttpError(404, 'File not found.');
    }
    else if(file.purpose==='channel'){const channel=db.prepare('SELECT * FROM channels WHERE cover=?').get(`/files/${file.id}`);if(channel){access(channel.id,session.userId);}else if(file.ownerId!==session.userId)throw new HttpError(404,'File not found.');}
    else if (file.purpose === 'server') {
      const server = db.prepare('SELECT * FROM servers WHERE id = ?').get(file.serverId);
      if (!server?.publicListing || ![server.icon, server.banner].includes(`/files/${file.id}`)) member(file.serverId, session.userId);
    }
    else if (file.purpose === 'profile' && file.ownerId !== session.userId) {
      const url = `/files/${file.id}`;
      if (!directoryRead && (social.pairBlocked(session.userId, file.ownerId) || !assignedProfileImage.get(file.ownerId, url, url))) throw new HttpError(404, 'File not found.');
    }
    else if (file.purpose !== 'profile' && file.ownerId !== session.userId) {
      if (!file.conversationId) throw new HttpError(404, 'File not found.');
      access(file.conversationId, session.userId);
    }
    if(file.conversationId){const conversation=access(file.conversationId,session.userId);
      if(download && PROFILE_IMAGE_TYPES.has(file.mime) && !['dm','media'].includes(conversation.type))throw new HttpError(403,'Image downloads are available only in DMs and media galleries.');
      if(conversation.serverId && (download || !/^image\/|^video\/|^audio\//.test(file.mime)))permission(conversation.serverId,session.userId,'downloadFiles');
    }
    return file;
  }
  app.get('/api/files/:id/playback',{ onRequest: auth },async(req,res)=>{const file=readableFile(req);if(file.purpose!=='attachment'||!file.mime.startsWith('video/'))throw new HttpError(400,'Choose a video attachment.');res.header('Cache-Control','no-store').send(originalPlaybackStatus(file));});
  app.post('/api/files/:id/playback',{ onRequest: auth },async(req,res)=>{const file=readableFile(req);if(file.purpose!=='attachment'||!file.mime.startsWith('video/'))throw new HttpError(400,'Choose a video attachment.');res.header('Cache-Control','no-store').send(originalPlaybackStatus(file));});
  app.get('/files/:id',async(req,res)=>{
    const file=readableFile(req),download=req.query.download==='1';
    if (path.basename(file.diskName) !== file.diskName) throw new HttpError(404, 'File unavailable.');
    const stat = await fs.promises.stat(path.join(config.uploadPath, file.diskName)).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!stat?.isFile()) throw new HttpError(404, 'File unavailable.');
    res.header('Cache-Control', 'private, no-store');
    if(req.query.info==='1')return res.send({url:`/files/${file.id}?download=1`,name:file.name,size:file.size});
    res.fileMime = file.mime;
    res.header('Content-Disposition', `${!download && (PROFILE_IMAGE_TYPES.has(file.mime) || /^video\/|^audio\//.test(file.mime)) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    return res.sendFile(file.diskName, config.uploadPath, { cacheControl: false, lastModified: false, etag: false });
  });
  app.all('/api/*', (req, res) => res.status(404).send({ error: 'Endpoint not found.' }));
  const publicDirectory = path.join(__dirname, '../public');
  const publicAssets = installPublicAssets(app, publicDirectory, { publicOrigin: config.publicOrigin });
  app.setErrorHandler((error, req, res) => {
    if (res.sent) return;
    res.removeHeader('Content-Disposition').type('application/json').header('Cache-Control', 'no-store');
    const status = error.status || error.statusCode || 500;
    if (status >= 500 && !['SERVER_BUSY','UPLOAD_BUSY','STORAGE_FULL'].includes(error.publicCode)) console.error('[Nexus]', error);
    const message = status >= 500 ? 'Something went wrong. Please try again.' :
      error instanceof HttpError ? error.message :
      status === 413 ? 'The upload or request is too large.' :
      status === 415 ? 'Unsupported content type.' : 'Invalid request.';
    if(error.details?.retryAfterMs)res.header('Retry-After',String(Math.ceil(error.details.retryAfterMs/1000)));
    res.status(status).send({ error: message, ...(error.publicCode ? { code: error.publicCode } : {}), ...(error.details || {}) });
  });
  function voiceState(conversationId, viewerId) {
    return { conversationId, participants: [...voice.values()].filter(v => v.conversationId === conversationId && (!viewerId || !social.pairBlocked(viewerId,v.userId))) };
  }
  function publishVoice(conversationId) {
    const state=voiceState(conversationId),plain=[],restricted=new Set();
    for(const person of state.participants) for(const id of social.pairIds(person.userId))restricted.add(id);
    for(const userId of liveRecipients(conversationId)) {
      if(!restricted.has(userId))plain.push(userId);
      else emitUsers([userId],'voice:state',{conversationId,participants:state.participants.filter(person=>!social.pairBlocked(userId,person.userId))});
    }
    if(plain.length) emitUsers(plain,'voice:state',state);
  }
  function leaveVoice(socket) {
    const previous = voice.get(socket.id);
    if (!previous) return;
    voice.delete(socket.id); socket.leave(`voice:${previous.conversationId}`);
    io.to(`voice:${previous.conversationId}`).emit('voice:left', { socketId: socket.id });
    publishVoice(previous.conversationId);
  }
  function attachRealtime(server) {
    io = new Server(server, { maxHttpBufferSize: SIGNAL_LIMITS.transport, connectTimeout:15000, cors: undefined,
      allowRequest: (req, callback) => {
        // Reject anonymous Engine.IO allocations before their transport/session is created.
        try { const session=findSession(db,req.headers.cookie);if(!session||!requestSecurity.canBeginHandshake(req))return callback(null,false);limit(`handshake:${session.userId}`,config.connectionsPerMinute);callback(null,true); }catch {callback(null,false);}
      } });
    io.use((socket, next) => {
      const session = findSession(db, socket.request.headers.cookie);
      if (!session) return next(new Error('Sign in to connect.'));
      if (!requestSecurity.isTrusted(socket.request, socket.handshake.auth?.csrfToken, session.hash)) {
        const error = new Error(SOURCE_ERROR_MESSAGE); error.data = { code: SOURCE_ERROR_CODE };
        return next(error);
      }
      try {
        limit(`connections:${session.userId}`,config.connectionsPerMinute);
        if ((activeUsers.get(session.userId)?.size || 0) >= config.maxConcurrentSockets) throw new HttpError(429,'Close an unused Nexus tab before connecting another.');
      } catch(error) { return next(new Error(error.message)); }
      socket.userId = session.userId; socket.sessionHash = session.hash;
      next();
    });
    io.on('connection', socket => {
      if (!activeUsers.has(socket.userId)) activeUsers.set(socket.userId, new Set());
      activeUsers.get(socket.userId).add(socket.id); socket.join(userRoom(socket.userId));
      const channelIds = db.prepare('SELECT * FROM channels WHERE serverId IN (SELECT serverId FROM members WHERE userId = ?)').all(socket.userId).filter(channel => canView(channel, socket.userId));
      const dmIds = db.prepare('SELECT conversationId AS id FROM participants WHERE userId = ?').all(socket.userId);
      socket.join(channelIds.concat(dmIds).map(c => room(c.id)));
      activities.set(socket.id, { userId:socket.userId, at: Date.now(), away: false });
      emitUsers(relatedUsers(socket.userId), 'user:updated', getUser(socket.userId));
      function on(event, action) {
        socket.on(event, async (payload = {}, ack = () => {}) => {
          try {
            if (typeof ack !== 'function') ack = () => {};
            if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new HttpError(400, 'Invalid event.');
            if (!db.prepare('SELECT 1 FROM sessions WHERE hash = ? AND expiresAt > ?').get(socket.sessionHash, Date.now())) throw new HttpError(401, 'Session expired.');
            limit(`socket:${socket.userId}`, config.socketEventsPerMinute);
            const result = await action(payload); ack({ ok: true, ...result });
          } catch (error) { if (!error.status) console.error('[Nexus realtime]', { event, userId: socket.userId, error: error.stack }); ack({ ok: false, error: error.status ? error.message : 'This action could not be completed.', ...(error.details || {}) }); }
        });
      }
      on('presence:activity', payload => {
        const before = getUser(socket.userId)?.status;
        activities.set(socket.id, { userId:socket.userId, at: Date.now(), away: payload.away === true,
          notificationDevice:typeof payload.notificationDevice==='string'&&PUSH_RULES.devicePattern.test(payload.notificationDevice)?payload.notificationDevice:'',foreground:payload.foreground===true });
        const user = getUser(socket.userId);
        if (before !== user.status) emitUsers(relatedUsers(socket.userId), 'user:updated', user);
      });
      on('typing', payload => {
        const conversation=access(payload.conversationId, socket.userId);
        if(accountPreferences.snapshot(socket.userId).preferences.sendTypingIndicators===false)return;
        community.checkMute(conversation,socket.userId);if(conversation.serverId)permission(conversation.serverId,socket.userId,'sendMessages');
        limit(`typing:${socket.id}`, 40);
        emitUsers(liveRecipients(payload.conversationId).filter(userId=>userId!==socket.userId && !social.isBlocked(userId,socket.userId)), 'typing', { userId: socket.userId, conversationId: payload.conversationId });
      });
      on('voice:join', payload => {
        const conversation = access(payload.conversationId, socket.userId);
        community.checkMute(conversation, socket.userId);
        if(conversation.serverId)permission(conversation.serverId,socket.userId,'connectVoice');
        if(conversation.type==='stage')permission(conversation.serverId,socket.userId,'connectStage');
        if (!isVoice(conversation) && conversation.type !== 'dm') throw new HttpError(400, 'Choose a voice room or direct message.');
        const current = voice.get(socket.id);
        if (current?.conversationId === payload.conversationId) {const participants=voiceState(payload.conversationId,socket.userId).participants;return {peers:participants.filter(person=>person.socketId!==socket.id),participants,canSpeak:current.canSpeak,stageListener:!current.stageSpeaker};}
        const peers = voiceState(payload.conversationId,socket.userId).participants;
        if (voiceState(payload.conversationId).participants.length >= (conversation.userLimit || config.maxVoiceParticipants)) throw new HttpError(409, 'This voice room is full.');
        if ([...voice.values()].some(v => v.userId === socket.userId)) throw new HttpError(409, 'You are already connected in another tab.');
        leaveVoice(socket);
        const stageSpeaker=conversation.type!=='stage'||hasPermission(conversation.serverId,socket.userId,'speakOnStage'),canSpeak=!conversation.serverId||stageSpeaker&&hasPermission(conversation.serverId,socket.userId,'speak');
        voice.set(socket.id, { canSpeak,stageSpeaker: conversation.type !== 'stage' || hasPermission(conversation.serverId, socket.userId, 'speakOnStage'), socketId: socket.id, userId: socket.userId, conversationId: payload.conversationId, muted: !canSpeak || payload.muted === true || payload.deafened === true, deafened: payload.deafened === true, camera: false, sharing: false });
        socket.join(`voice:${payload.conversationId}`); publishVoice(payload.conversationId);
        return { peers, participants:voiceState(payload.conversationId,socket.userId).participants, canSpeak,stageListener: conversation.type === 'stage' && !stageSpeaker };
      });
      on('voice:leave', () => { leaveVoice(socket); });
      on('voice:update', payload => {
        const current = voice.get(socket.id);
        if (!current) throw new HttpError(403,'Join the voice room first.');
        const conversation = access(current.conversationId, socket.userId);
        if (conversation.serverId && !conversation.allowMedia && (payload.camera || payload.sharing) && !hasPermission(conversation.serverId, socket.userId, 'manageChannels')) throw new HttpError(403, 'Camera and screen sharing are disabled in this channel.');
        if(current.canSpeak===false && payload.muted===false)throw new HttpError(403,'Microphone access is disabled for your roles.');
        if(conversation.serverId && payload.camera)permission(conversation.serverId,socket.userId,'useVideo');
        if(conversation.serverId && payload.sharing)permission(conversation.serverId,socket.userId,'shareScreen');
        if (!current.stageSpeaker && (payload.muted === false || payload.camera || payload.sharing)) throw new HttpError(403, 'Only stage hosts can speak or share media.');
        const next={...current},keys=['muted','deafened','camera','sharing'];
        for(const key of keys)if(typeof payload[key]==='boolean')next[key]=payload[key];
        if(next.deafened||!next.canSpeak)next.muted=true;
        if(!keys.some(key=>current[key]!==next[key]))return;
        Object.assign(current,next);
        publishVoice(current.conversationId);
      });
      on('rtc:signal', payload => {
        const current = voice.get(socket.id), target = voice.get(payload.to);
        if (current) access(current.conversationId, socket.userId);
        if (!current || !target || current.conversationId !== target.conversationId) throw new HttpError(403, 'Join the same voice room first.');
        if (social.pairBlocked(socket.userId,target.userId)) throw new HttpError(403, 'This media connection is not available.');
        if(current===target)throw new HttpError(400,'Invalid call signal.');
        const data=validatedSignal(payload.type,payload.data);
        const media = payload.media && Object.fromEntries(['audio','camera','screen','screenAudio'].map(key => [key, typeof payload.media[key] === 'string' && /^[a-z0-9_-]{1,16}$/i.test(payload.media[key]) ? payload.media[key] : null]));
        const mids=media?Object.values(media).filter(Boolean):[];
        if(new Set(mids).size!==mids.length)throw new HttpError(400,'Invalid call signal.');
        io.to(payload.to).emit('rtc:signal', { from: socket.id, userId: socket.userId, conversationId: current.conversationId, type: payload.type, data, ...(media ? { media } : {}) });
      });
      on('call:invite', payload => {
        if (access(payload.conversationId, socket.userId).type !== 'dm') throw new HttpError(400, 'Call a direct message conversation.');
        limit(`calls:${socket.userId}`, 6);
        const current = voice.get(socket.id);
        if (current?.conversationId !== payload.conversationId) throw new HttpError(400, 'Join the call first.');
        emitUsers(recipients(payload.conversationId).filter(u => u !== socket.userId), 'call:incoming', { conversationId: payload.conversationId, user: getUser(socket.userId), video: Boolean(payload.video) });
      });
      on('call:decline', payload => {
        if (access(payload.conversationId, socket.userId).type !== 'dm') throw new HttpError(400, 'Invalid call.');
        emitUsers(recipients(payload.conversationId).filter(u => u !== socket.userId), 'call:declined', { conversationId: payload.conversationId });
      });
      socket.on('disconnect', () => {
        leaveVoice(socket);
        activeUsers.get(socket.userId)?.delete(socket.id);
        activities.delete(socket.id); if (!activeUsers.get(socket.userId)?.size) activeUsers.delete(socket.userId);
        const user=getUser(socket.userId);if(user)emitUsers(relatedUsers(socket.userId), 'user:updated', user);
      });
    });
    return io;
  }
  return { app, db, mailer, accountSecurity, push, buildId: publicAssets.buildId, attachRealtime, close() { clearInterval(cleanup); closeUploads(); mailer.close(); push.close(); db.close(); } };
}

module.exports = { createApp };
