import { t } from './i18n.js';
// Display server-authoritative deadlines using local elapsed time, even with clock skew.
export const COOLDOWN_CONFIG = Object.freeze({ tickMs: 250 });
export function cooldownLabel(milliseconds, account = false, compact = false) {
  const seconds = Math.max(1, Math.ceil(milliseconds / 1000)), minutes = Math.floor(seconds / 60);
  const time = minutes ? `${minutes}:${String(seconds % 60).padStart(2,'0')}` : `${seconds}s`;
  if(compact)return `${account?t('Wait'):t('Cooldown')} · ${time}`;
  return `${account ? t('Sending too quickly') : t('Channel cooldown')} · ${time} remaining`;
}
export class MessageCooldowns {
  constructor({ onChange = () => {}, clock = Date.now } = {}) { Object.assign(this,{onChange,clock});this.policies=new Map();this.accountUntil=0;this.accountRevision=0;this.userId=null; }
  attach(userId) { if(this.userId!==userId){this.clear();this.userId=userId;} }
  accept(conversationId, policy, notify = true) {
    if(!policy || !Number.isFinite(policy.serverTime))return;
    const now=this.clock(),previous=this.policies.get(conversationId);
    if(!previous || policy.serverTime>=previous.revision)this.policies.set(conversationId,{revision:policy.serverTime,until:now+Math.max(0,(policy.nextSendAt||0)-policy.serverTime)});
    if(policy.serverTime>=this.accountRevision){this.accountRevision=policy.serverTime;this.accountUntil=now+Math.max(0,(policy.accountNextSendAt||0)-policy.serverTime);}
    if(notify)this.update();
  }
  remaining(conversationId) { const now=this.clock(),channel=this.policies.get(conversationId)?.until||0;return {milliseconds:Math.max(0,channel-now,this.accountUntil-now),account:this.accountUntil>now&&this.accountUntil>=channel}; }
  update() { this.onChange();const now=this.clock(),active=this.accountUntil>now||[...this.policies.values()].some(item=>item.until>now);if(active)this.timer ||= setInterval(()=>this.update(),COOLDOWN_CONFIG.tickMs);else{clearInterval(this.timer);this.timer=null;} }
  clear() {clearInterval(this.timer);this.timer=null;this.policies.clear();this.accountUntil=0;this.accountRevision=0;}
}
