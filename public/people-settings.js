import { html as uiHTML, t } from './i18n.js';
import { formatDateTime } from './date-time.js';
import * as UI from './ui.js';
import { icon } from './icons.js';
import { PEOPLE_SETTINGS_CONFIG } from './people-search-ui.js';
function pagination(kind,offset,total,size) {
  if(total<=size)return '';
  return uiHTML`<div class="people-list-pagination"><button type="button" class="icon-button" data-action="settings-list-page" data-list="${kind}" data-offset="${Math.max(0,offset-size)}" aria-label="Previous users" ${offset===0?'disabled':''}>${icon('back',18)}</button><span>${offset+1}–${Math.min(total,offset+size)} / ${total}</span><button type="button" class="icon-button" data-action="settings-list-page" data-list="${kind}" data-offset="${offset+size}" aria-label="Next users" ${offset+size>=total?'disabled':''}>${icon('arrow',18)}</button></div>`;
}
export function blockedResultsMarkup(users,{query='',offset=0}={}) {
  const term=query.trim().replace(/^@+/,'').toLowerCase(),matches=users.filter(user=>!term||`${user.displayName} ${user.username}`.toLowerCase().includes(term)),size=PEOPLE_SETTINGS_CONFIG.pageSize;
  const start=Math.max(0,Math.min(offset,Math.max(0,Math.floor((matches.length-1)/size)*size)));
  return uiHTML`<p class="field-hint" role="status">${matches.length} blocked ${matches.length===1?t('user'):t('users')}${term?t(' found'):''}</p><div class="people-settings-list">${matches.slice(start,start+size).map(user=>uiHTML`<div class="people-settings-row">${UI.avatar(user)}<span><strong>${UI.escape(user.displayName)}</strong><small>@${UI.escape(user.username)}</small></span><button type="button" class="button-secondary" data-action="unblock-user" data-id="${UI.escape(user.id)}">Unblock</button></div>`).join('')||uiHTML`<p class="field-hint">No matching blocked users.</p>`}</div>${pagination('blocked',start,matches.length,size)}`;
}
export function moderationResultsMarkup(server,{entries=[],total=0,offset=0,pageSize=20}={}) {
  return uiHTML`<p class="field-hint" role="status">${total} active ${total===1?t('restriction'):t('restrictions')}</p><div class="people-settings-list">${entries.map(entry=>{const user={id:entry.userId,displayName:entry.displayName,username:entry.username,avatar:entry.avatar||'',avatarCrop:entry.avatarCrop};return uiHTML`<div class="people-settings-row restriction-row">${UI.avatar(user)}<span><strong>${UI.escape(entry.displayName)}<span class="restriction-kind">${entry.kind==='ban'?'Ban':'Mute'}</span></strong><small>@${UI.escape(entry.username)} · ${entry.expiresAt?UI.escape(t('Until {0}',[formatDateTime(entry.expiresAt)])):'Permanent'}</small>${entry.reason?uiHTML`<p>${UI.escape(entry.reason)}</p>`:''}</span>${UI.hasServerPermission(server,entry.kind==='ban'?'banMembers':'timeoutMembers')?uiHTML`<button type="button" class="button-secondary" data-action="revoke-moderation" data-id="${UI.escape(entry.userId)}" data-kind="un${entry.kind}">Revoke</button>`:''}</div>`;}).join('')||uiHTML`<p class="field-hint">No matching restrictions.</p>`}</div>${pagination('moderation',offset,total,pageSize)}`;
}
