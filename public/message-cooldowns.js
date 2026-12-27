import { t } from './i18n.js';
// Display server-authoritative deadlines using local elapsed time, even with clock skew.
export const COOLDOWN_CONFIG = Object.freeze({ tickMs: 250 });
export function cooldownLabel(milliseconds, account = false, compact = false) {
  const seconds = Math.max(1, Math.ceil(milliseconds / 1000)), minutes = Math.floor(seconds / 60);
  const time = minutes ? `${minutes}:${String(seconds % 60).padStart(2,'0')}` : `${seconds}s`;
  if(compact)return `${account?t('Wait'):t('Cooldown')} · ${time}`;
  return `${account ? t('Sending too quickly') : t('Channel cooldown')} · ${t('{0} remaining',[time])}`;
}
// HTTP and Socket.IO can deliver the same update in either order. When server
// timestamps tie, never shorten a wait or restart the same timer on receipt.
function deadline(previous,revision,remote,now) {
  if(previous && (revision<previous.revision || revision===previous.revision && remote<=previous.remote))return previous;
  let until=remote>revision?now+remote-revision:0;
  if(previous && previous.remote===remote)until=Math.min(until,previous.until);
  return {revision,remote,until};
}
export class MessageCooldowns {
  constructor({ onChange = () => {}, clock = Date.now } = {}) { Object.assign(this,{onChange,clock});this.policies=new Map();this.account=null;this.userId=null; }
  attach(userId) { if(this.userId!==userId){this.clear();this.userId=userId;} }
  accept(conversationId, policy, notify = true) {
    if(!policy || !Number.isFinite(policy.serverTime))return;
    const now=this.clock(),revision=policy.serverTime;
    this.policies.set(conversationId,deadline(this.policies.get(conversationId),revision,policy.nextSendAt||0,now));
    this.account=deadline(this.account,revision,policy.accountNextSendAt||0,now);
    if(notify)this.update();
  }
  remaining(conversationId) {
    const now=this.clock(),channel=this.policies.get(conversationId)?.until||0,account=this.account?.until||0;
    return {milliseconds:Math.max(0,channel-now,account-now),account:account>now && account>=channel};
  }
  update() {
    this.onChange();
    const now=this.clock();
    if(this.account?.until>now || [...this.policies.values()].some(item=>item.until>now))this.timer ||= setInterval(()=>this.update(),COOLDOWN_CONFIG.tickMs);
    else {clearInterval(this.timer);this.timer=null;}
  }
  clear() {clearInterval(this.timer);this.timer=null;this.policies.clear();this.account=null;}
}
