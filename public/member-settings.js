import { html as uiHTML, t } from './i18n.js';
import * as UI from './ui.js';
import { icon } from './icons.js';

// Bound the rendered list: a server with thousands of members stays inexpensive.
export const MEMBER_SEARCH_CONFIG = Object.freeze({ pageSize: 20, maximumQuery: 80 });
export function memberDirectory(state, server, search = {}) {
  const users=new Map(state.users.map(user=>[user.id,user]));
  const query=String(search.query||'').trim().replace(/^@+/,'').toLocaleLowerCase();
  const members=server.members.filter(member=>member.role!=='owner'&&(server.role==='owner'||member.userId!==state.user.id)).map(member=>({...member,user:users.get(member.userId)||{id:member.userId,displayName:'Nexus user',username:'user',status:'offline'}}));
  const matches=members.filter(member=>!query||member.user.displayName.toLocaleLowerCase().includes(query)||member.user.username.toLocaleLowerCase().includes(query));
  matches.sort((a,b)=>a.user.displayName.localeCompare(b.user.displayName)||a.userId.localeCompare(b.userId));
  const page=Math.min(Math.max(0,Number(search.page)||0),Math.max(0,Math.ceil(matches.length/MEMBER_SEARCH_CONFIG.pageSize)-1));
  return {members,matches,page,items:matches.slice(page*MEMBER_SEARCH_CONFIG.pageSize,(page+1)*MEMBER_SEARCH_CONFIG.pageSize)};
}
export function memberResultsMarkup(state, server, selectedId, search = {}) {
  const directory=memberDirectory(state,server,search),total=directory.matches.length,start=directory.page*MEMBER_SEARCH_CONFIG.pageSize;
  return uiHTML`<div class="member-search-count" role="status">${total.toLocaleString('en-US')} ${total===1?t('member'):t('members')}${search.query?t(' found'):''}</div><div class="member-search-list">${directory.items.map(member=>uiHTML`<button type="button" class="member-search-result ${member.userId===selectedId?'selected':''}" data-action="select-role-member" data-id="${UI.escape(member.userId)}" aria-pressed="${member.userId===selectedId}">${UI.avatar(member.user,{status:true})}<span><strong>${UI.escape(member.user.displayName)}</strong><small>@${UI.escape(member.user.username)}</small></span>${member.userId===selectedId?icon('check',18):''}</button>`).join('')||uiHTML`<div class="member-search-empty">No matching members.</div>`}</div>${total>MEMBER_SEARCH_CONFIG.pageSize?uiHTML`<div class="member-search-pagination"><button type="button" class="icon-button" data-action="member-search-page" data-page="${directory.page-1}" aria-label="Previous members" ${directory.page===0?'disabled':''}>${icon('back',18)}</button><span>${start+1}–${Math.min(total,start+MEMBER_SEARCH_CONFIG.pageSize)} / ${total}</span><button type="button" class="icon-button" data-action="member-search-page" data-page="${directory.page+1}" aria-label="Next members" ${start+MEMBER_SEARCH_CONFIG.pageSize>=total?'disabled':''}>${icon('arrow',18)}</button></div>`:''}`;
}
export function memberSettingsMarkup(state, server, selectedId, drafts, search, { roleLocked, canModerate }) {
  const directory=memberDirectory(state,server,search),selected=directory.members.find(member=>member.userId===selectedId)||directory.members[0];
  if(!selected)return uiHTML`<h3>Member roles</h3><p class="field-hint">No eligible members yet.</p>`;
  const e=UI.escape;
  return uiHTML`<h3>Member roles</h3><div class="member-settings-layout"><aside class="member-settings-directory"><label for="member-search-input">Find a member</label><input id="member-search-input" type="search" data-settings-search="members" maxlength="${MEMBER_SEARCH_CONFIG.maximumQuery}" placeholder="Name or @username…" value="${e(search.query||'')}" autocomplete="off"><div id="member-search-results">${memberResultsMarkup(state,server,selected.userId,search)}</div></aside><section class="member-role-detail" aria-label="Selected member roles"><header class="member-role-identity">${UI.avatar(selected.user,{status:true})}<span><strong>${e(selected.user.displayName)}</strong><small>@${e(selected.user.username)}</small></span></header><form data-form="member-roles"><input type="hidden" id="role-member" name="userId" value="${e(selected.userId)}"><div class="role-checks">${server.roles.map(role=>{
    const checked=(drafts[selected.userId]||selected.roleIds).includes(role.id),locked=roleLocked(state,server,role)||server.role!=='owner'&&role.permissions.some(key=>!UI.hasServerPermission(server,key));
    return uiHTML`<label class="checkbox-row"><input type="checkbox" name="roleIds" value="${e(role.id)}" ${checked?'checked':''} ${locked?'disabled':''}><span>${e(role.name)}${locked?uiHTML`<small>Owner-managed role</small>`:''}</span></label>${locked&&checked?uiHTML`<input type="hidden" name="roleIds" value="${e(role.id)}">`:''}`;
  }).join('')||uiHTML`<p class="field-hint">Create roles in the Roles tab.</p>`}</div><div id="form-error"></div><div class="modal-footer">${canModerate(server)?uiHTML`<button type="button" class="button-secondary" data-action="moderate-member" data-id="${e(selected.userId)}">Moderate</button>`:''}<button type="submit" class="button-primary">Save member roles</button></div></form>${server.role==='owner'?uiHTML`<div class="ownership-transfer"><h3>Transfer server ownership</h3><p class="field-hint">The selected member becomes the owner, and you become a regular member.</p><button class="button-danger" data-action="transfer-owner" data-id="${e(selected.userId)}">Transfer to selected member</button></div>`:''}</section></div>`;
}
