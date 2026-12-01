import { html as uiHTML, t } from './i18n.js';
import * as UI from './ui.js';
import {icon} from './icons.js';

// Updates coalesce only while this read-only message dialog remains open.
export const REACTION_UI_CONFIG=Object.freeze({refreshDelayMs:1000,fallbackPageSize:30});
export function reactionOptionsMarkup(message,selected) {
  const counts=new Map();for(const entry of message?.reactions||[])counts.set(entry.emoji,(counts.get(entry.emoji)||0)+1);
  if(selected&&!counts.has(selected))counts.set(selected,0);
  return [...counts].map(([emoji,count])=>uiHTML`<option data-reaction-emoji="${UI.escape(emoji)}" value="${UI.escape(emoji)}" ${emoji===selected?'selected':''}>${UI.escape(emoji.startsWith('custom:')?':'+(message?.expressions?.find(item=>item.id===emoji.slice(7))?.name||t('Custom emoji'))+':':emoji)} · ${count}</option>`).join('');
}
export function reactionDialogMarkup(message,emoji) {
  return uiHTML`<header class="reaction-dialog-heading"><h2 id="modal-title">Reactions</h2><p>See who reacted. Select a person to open their profile.</p></header><div class="reaction-filter" data-reaction-expressions="${UI.escape(JSON.stringify(message?.expressions||[]))}"><label for="reaction-emoji-filter">Reaction</label><select id="reaction-emoji-filter">${reactionOptionsMarkup(message,emoji)}</select></div><div id="reaction-people" class="reaction-people" aria-live="polite" aria-busy="true"><p class="field-hint">Loading people…</p></div>`;
}
export function reactionPeopleMarkup({users=[],total=0,offset=0,pageSize=REACTION_UI_CONFIG.fallbackPageSize,hasMore=false}={}) {
  return uiHTML`<p class="field-hint reaction-total">${total} ${total===1?'person':'people'}</p><div class="reaction-person-list">${users.map(user=>uiHTML`<button type="button" class="reaction-person" data-action="profile" data-id="${UI.escape(user.id)}">${UI.avatar(user,{status:true})}<span><strong>${UI.escape(user.displayName)}</strong><small>@${UI.escape(user.username)}</small></span>${icon('arrow',18)}</button>`).join('')||uiHTML`<p class="field-hint">No people to show for this reaction.</p>`}</div>${offset||hasMore?uiHTML`<div class="reaction-pagination"><button type="button" class="button-secondary" data-action="reaction-page" data-offset="${Math.max(0,offset-pageSize)}" ${offset?'':'disabled'}>${icon('back',16)}Previous</button><span>${total?offset+1:0}–${Math.min(offset+users.length,total)} / ${total}</span><button type="button" class="button-secondary" data-action="reaction-page" data-offset="${offset+pageSize}" ${hasMore?'':'disabled'}>Next${icon('arrow',16)}</button></div>`:''}`;
}
export class ReactionDirectory {
  constructor({request,getAccountId,isOpen,onResult,onLoading=()=>{},onError=()=>{}}) {Object.assign(this,{request,getAccountId,isOpen,onResult,onLoading,onError});this.revision=0;this.timer=null;this.view=null;}
  open(messageId,emoji) {this.close();this.view={messageId,emoji,offset:0,accountId:this.getAccountId()};return this.load(0);}
  select(emoji) {if(!this.view)return;this.view.emoji=emoji;return this.load(0);}
  async load(offset=this.view?.offset||0) {
    if(!this.view)return;clearTimeout(this.timer);this.timer=null;this.view.offset=Math.max(0,Number(offset)||0);this.view.pauseRefresh=false;
    const current={...this.view},revision=++this.revision;
    const active=()=>revision===this.revision&&this.view&&this.getAccountId()===current.accountId&&this.isOpen(current.messageId);
    this.onLoading(true);
    try {const result=await this.request(`/api/messages/${encodeURIComponent(current.messageId)}/reactions?${new URLSearchParams({emoji:current.emoji,offset:current.offset})}`);if(!active())return;if(result.total>0&&result.offset>=result.total)return this.load(Math.floor((result.total-1)/result.pageSize)*result.pageSize);if(!result.total){result.offset=0;this.view.offset=0;}this.onResult(result,current);}
    catch(error) {if(active()){this.view.pauseRefresh=true;this.onError(error,current);}}
    finally {if(active())this.onLoading(false);}
  }
  refresh(messageId) {if(this.view?.messageId!==messageId||this.view.pauseRefresh||this.timer!==null)return;this.timer=setTimeout(()=>{this.timer=null;this.load();},REACTION_UI_CONFIG.refreshDelayMs);}
  close() {++this.revision;clearTimeout(this.timer);this.timer=null;this.view=null;}
}
