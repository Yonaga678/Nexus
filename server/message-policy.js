'use strict';

// Account-wide safeguards apply across DMs, servers, tabs and creator accounts.
// Slowmode is separate: only that channel delay may be bypassed.
const MESSAGE_POLICY_CONFIG = Object.freeze({
  burstWindowMs: 10000, burstMessages: 8, minuteWindowMs: 60000,
  duplicateWindowMs: 8000, repeatWindowMs: 30000, repeatMessages: 3, idleRetentionMs: 120000,
});
const { createHash } = require('node:crypto');
const { canonicalEmojiText } = require('./expressions');

// Every item has its own identity. A caption, another attachment or a different
// rendition cannot disguise an earlier send. Keep no message text in memory.
function messageKeys(body, { gifIds=[], providerGifs=[], stickers=[], uploads=[] }={}) {
  const keys=new Set();
  const normalized=canonicalEmojiText(body).normalize('NFKC').toLowerCase()
    .replace(/[\u200b\u2060\ufeff\ufe0e\ufe0f]/gu,'').replace(/\s+/gu,' ').trim();
  if(body)keys.add('text:'+createHash('sha256').update(normalized).digest('hex'));
  for(const id of gifIds)keys.add('local:'+id);
  for(const gif of providerGifs)keys.add('giphy:'+gif.providerId);
  for(const sticker of stickers)keys.add('sticker:'+sticker.expressionId);
  for(const upload of uploads)keys.add('file:'+upload);
  return keys;
}

class MessagePolicy {
  constructor({ db, config, HttpError, isCreator, hasPermission, onAccountLimit = () => {}, clock = Date.now }) {
    Object.assign(this, { db, config, HttpError, isCreator, hasPermission, onAccountLimit, clock });
    this.accounts = new Map();
    db.exec(`CREATE TABLE IF NOT EXISTS message_cooldowns (
      conversationId TEXT NOT NULL, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lastSentAt INTEGER NOT NULL, PRIMARY KEY(conversationId,userId)
    )`);
  }
  bypass(conversation, userId) {
    return !conversation.serverId || this.isCreator(userId) || this.hasPermission(conversation.serverId, userId, 'bypassSlowmode');
  }
  snapshot(conversation, userId) {
    const slowmodeSeconds = this.bypass(conversation, userId) ? 0 : Number(conversation.slowmodeSeconds || 0);
    let nextSendAt = 0;
    if (slowmodeSeconds) {
      const stored = this.db.prepare('SELECT lastSentAt FROM message_cooldowns WHERE conversationId=? AND userId=?').get(conversation.id, userId);
      const previous = stored?.lastSentAt ?? Date.parse(this.db.prepare('SELECT max(createdAt) AS at FROM messages WHERE conversationId=? AND authorId=?').get(conversation.id, userId)?.at || '');
      nextSendAt = Math.max(0, (Number.isFinite(previous) ? previous : 0) + slowmodeSeconds * 1000);
      if (nextSendAt <= this.clock()) nextSendAt = 0;
    }
    const account = this.accounts.get(userId), now = this.clock();
    const recent = (account?.times || []).filter(time => now - time < MESSAGE_POLICY_CONFIG.burstWindowMs);
    const minute = (account?.times || []).filter(time => now - time < MESSAGE_POLICY_CONFIG.minuteWindowMs);
    const burst = this.config.messagePolicy?.burstMessages ?? MESSAGE_POLICY_CONFIG.burstMessages;
    const accountUntil = Math.max(account?.blockedUntil || 0, recent.length >= burst ? recent[recent.length - burst] + MESSAGE_POLICY_CONFIG.burstWindowMs : 0,
      minute.length >= this.config.messagesPerMinute ? minute[minute.length - this.config.messagesPerMinute] + MESSAGE_POLICY_CONFIG.minuteWindowMs : 0);
    return { serverTime: now, slowmodeSeconds, nextSendAt, accountNextSendAt: accountUntil > now ? accountUntil : 0 };
  }
  reject(conversation, userId, until, code, message) {
    const error = new this.HttpError(429, message);
    error.publicCode = code;
    error.details = { retryAfterMs: Math.max(1, until - this.clock()), messagePolicy: { ...this.snapshot(conversation, userId),
      ...(code === 'SLOWMODE' ? { nextSendAt: until } : { accountNextSendAt: until }) } };
    throw error;
  }
  check(conversation, userId, body, media) {
    const policy=this.snapshot(conversation,userId),now=policy.serverTime;
    if(policy.accountNextSendAt>now)this.reject(conversation,userId,policy.accountNextSendAt,'MESSAGE_RATE_LIMIT','You are sending messages too quickly.');
    if(policy.nextSendAt>now)this.reject(conversation,userId,policy.nextSendAt,'SLOWMODE','This channel has a message cooldown.');
    const keys=messageKeys(body,media),account=this.accounts.get(userId);
    if(!account)return keys;
    const {duplicateWindowMs,repeatWindowMs,repeatMessages}=MESSAGE_POLICY_CONFIG;
    let until=0;
    for(const key of keys){
      const matches=account.repeats.filter(item=>now-item.at<repeatWindowMs && item.keys.has(key));
      const local=matches.findLast(item=>item.conversationId===conversation.id);
      if(local)until=Math.max(until,local.at+duplicateWindowMs);
      if(matches.length>=repeatMessages)until=Math.max(until,matches[matches.length-repeatMessages].at+repeatWindowMs);
    }
    if(until>now){
      // A retry never moves the deadline. All of this account's tabs get the same wait.
      account.blockedUntil=until;
      this.onAccountLimit(conversation.id,userId,this.snapshot(conversation,userId));
      this.reject(conversation,userId,until,'MESSAGE_RATE_LIMIT','Wait before repeating the same message.');
    }
    return keys;
  }
  // Persist channel time in the message transaction. Count account events only after commit.
  persist(conversation,userId) {
    const now=this.clock();
    if(conversation.serverId)this.db.prepare('INSERT INTO message_cooldowns VALUES (?,?,?) ON CONFLICT(conversationId,userId) DO UPDATE SET lastSentAt=excluded.lastSentAt').run(conversation.id,userId,now);
    return now;
  }
  record(conversation,userId,keys,now=this.persist(conversation,userId)) {
    const previous=this.accounts.get(userId);
    this.accounts.set(userId,{at:now,
      times:[...(previous?.times||[]).filter(time=>now-time<MESSAGE_POLICY_CONFIG.minuteWindowMs),now],
      repeats:[...(previous?.repeats||[]).filter(item=>now-item.at<MESSAGE_POLICY_CONFIG.repeatWindowMs),{at:now,conversationId:conversation.id,keys}]
    });
  }
  prune() { this.db.prepare('DELETE FROM message_cooldowns WHERE conversationId NOT IN (SELECT id FROM channels)').run();for (const [id, value] of this.accounts) if (this.clock() - value.at > MESSAGE_POLICY_CONFIG.idleRetentionMs) this.accounts.delete(id); }
  forget(userId) { this.accounts.delete(userId); }
}

module.exports = { MessagePolicy, MESSAGE_POLICY_CONFIG };
