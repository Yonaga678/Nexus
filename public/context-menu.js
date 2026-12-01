import { isViewerAttachment } from './media-attachments.js';
import { html as uiHTML, t } from './i18n.js';
import {icon} from './icons.js';
import * as UI from './ui.js';
import {MANAGEMENT_KEYS} from './community-ui.js';
import {isVoice,isForum} from './chat-tools.js';

// One menu model serves mouse, keyboard and touch without intercepting editors.
export const CONTEXT_MENU_CONFIG=Object.freeze({width:292,iconSize:20,maximumTitleLength:120});
const e=UI.escape;
const item=(key,label,glyph,action,data={},extra={})=>({key,label,glyph,action,...data,...extra});
const divider=()=>({separator:true});
const findMessage=(state,id)=>state.messages?.find(message=>message.id===id)||(state.activeThread?.id===id?state.activeThread:null)||state.pins?.find(message=>message.id===id);
export function resolveContextTarget(target,activeServer){
 if(!target?.closest||target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),a[href],video,audio,[data-context-menu],[data-participant-menu]'))return null;
 const surface=target.closest('.artwork-surface');
 let node=target.closest('[data-action=artwork-menu]')||surface?.querySelector?.('[data-action=artwork-menu]');
 if(node)return {kind:'artwork',purpose:node.dataset.purpose,imageKind:node.dataset.kind,node:surface||node};
 node=target.closest('.user-bar [data-action=status-menu]');if(node)return {kind:'self',node};
 const profile=target.closest('[data-profile-user-id]');if(profile&&target.closest('.profile-banner,.profile-avatar-row,.profile-name-line'))return {kind:'person',id:profile.dataset.profileUserId,node:target.closest('.profile-banner,.profile-avatar-row,.profile-name-line')};
 node=target.closest('.voice-tile[data-user-id], [data-action=profile][data-id]');if(node)return {kind:'person',id:node.dataset.userId||node.dataset.id,node};
 node=target.closest('[data-action=server][data-id],[data-action=discover-server][data-id]');if(node)return {kind:'server',id:node.dataset.id,node};
 node=target.closest('.server-menu-trigger');if(node)return {kind:'server',id:activeServer,node};
 node=target.closest('[data-action=conversation][data-id]');if(node)return {kind:'conversation',id:node.dataset.id,node};
 node=target.closest('[data-system-overview]');if(node)return {kind:'overview',id:node.dataset.systemOverview,node};
 node=target.closest('[data-system-rules]');if(node)return {kind:'rules',id:node.dataset.systemRules,node};
 node=target.closest('.channel-category[data-category-id],[data-action=toggle-category][data-id]');if(node)return {kind:'category',id:node.dataset.categoryId||node.dataset.id,node};
 node=target.closest('.reaction[data-id][data-emoji]');if(node)return {kind:'reaction',id:node.dataset.id,emoji:node.dataset.emoji,node};
 node=target.closest('.message[data-message],.collection-item[data-message],.forum-topic[data-message]');
 if(node){const attachment=target.closest('[data-index][data-id]');return {kind:'message',id:node.dataset.message,index:attachment?Number(attachment.dataset.index):null,node};}
 node=target.closest('.avatar[data-user-id]');if(node)return {kind:'person',id:node.dataset.userId,node};
 node=target.closest('[data-server-channel-surface]');if(node)return {kind:'channel-space',id:node.dataset.serverChannelSurface,node};
 return null;
}
export function contextMenuModel(state,target,{call={},profileDraft,serverDraft}={}){
 if(!state.user||!target)return null;
 const items=[];let title=t('Options');
 const copy=(key,label,value)=>item(key,label,'copy','context-copy',{value});
 const scoped=(server,option)=>({...option,serverId:server.id});
 if(target.kind==='server'){
  const server=state.servers.find(server=>server.id===target.id);
  const discover=server||state.discovery?.find(server=>server.id===target.id);
  if(!discover)return null;title=discover.name;
  if(!server)items.push(item('details',t('View server'),'people','discover-server',{id:target.id}),copy('name',t('Copy server name'),title));
  else{
   items.push(item('open',t('Open server'),'arrow','server',{id:server.id}));
   if(UI.serverUnreadCount(server))items.push(item('read',t('Mark server as read'),'check','context-mark-read',{id:server.id,kind:'server'}));
   if(UI.hasServerPermission(server,'inviteMembers'))items.push(scoped(server,item('invite',t('Invite people'),'link','invite')));
   if(UI.hasServerPermission(server,'createChannels'))items.push(scoped(server,item('channel',t('Create channel'),'plus','add-channel')));
   if(UI.hasServerPermission(server,'manageCategories'))items.push(scoped(server,item('category',t('Create category'),'folder','new-category')));
   if(MANAGEMENT_KEYS.some(key=>UI.hasServerPermission(server,key)))items.push(scoped(server,item('settings',t('Server settings'),'settings','server-settings')));
   items.push(copy('id',t('Copy server ID'),server.id),divider(),scoped(server,server.role==='owner'?item('delete',t('Delete server'),'trash','delete-server',{id:server.id},{danger:true}):item('leave',t('Leave server'),'logout','leave-server',{}, {danger:true})));
  }
 }else if(['overview','rules'].includes(target.kind)){
  const server=state.servers.find(server=>server.id===target.id);if(!server)return null;const rules=target.kind==='rules';title=t(rules?'Server rules':'Server overview');items.push(scoped(server,item('open',t('Open'),rules?'book':'home',rules?'server-rules':'community-home')));
 }else if(target.kind==='conversation'){
  const server=state.servers.find(server=>server.channels.some(channel=>channel.id===target.id));
  const channel=server?.channels.find(channel=>channel.id===target.id),dm=state.dms.find(dm=>dm.id===target.id);
  if(channel){
   title=channel.name;items.push(item('open',isVoice(channel)?call.active?.conversationId===channel.id?t('Open voice room'):t('Join voice room'):t('Open channel'),isVoice(channel)?'voice':'hash','conversation',{id:channel.id}));
   if(channel.unread)items.push(item('read',t('Mark as read'),'check','context-mark-read',{id:channel.id,kind:'conversation'}));
   items.push(copy('name',t('Copy channel name'),channel.name),copy('id',t('Copy channel ID'),channel.id),copy('mention',t('Copy channel reference'),'<#'+channel.id+'>'));
   if(['editChannels','manageChannelPermissions','deleteChannels','manageChannelOrder'].some(key=>UI.hasServerPermission(server,key))){
    if(['editChannels','manageChannelPermissions','deleteChannels'].some(key=>UI.hasServerPermission(server,key)))items.push(divider(),scoped(server,item('settings',t('Channel settings'),'settings','edit-channel',{id:channel.id})));
    const at=server.channels.findIndex(item=>item.id===channel.id);
    if(UI.hasServerPermission(server,'manageChannelOrder')&&at>0)items.push(scoped(server,item('up',t('Move up'),'arrowUp','move-channel',{id:channel.id,direction:-1})));
    if(UI.hasServerPermission(server,'manageChannelOrder')&&at<server.channels.length-1)items.push(scoped(server,item('down',t('Move down'),'arrowDown','move-channel',{id:channel.id,direction:1})));
    if(UI.hasServerPermission(server,'deleteChannels'))items.push(scoped(server,item('delete',t('Delete channel'),'trash','delete-channel',{id:channel.id},{danger:true})));
   }
  }else if(dm){
   const user=state.users.find(user=>user.id===dm.peerId);if(!user||(state.blockedIds||[]).includes(user.id))return null;title=user.displayName;
   items.push(item('open',t('Open conversation'),'chat','conversation',{id:dm.id}),item('profile',t('View profile'),'user','profile',{id:user.id}),item('call',t('Start voice call'),'phone','context-start-call',{id:dm.id}));
   if(dm.unread)items.push(item('read',t('Mark as read'),'check','context-mark-read',{id:dm.id,kind:'conversation'}));
   items.push(copy('username',t('Copy username'),'@'+user.username),divider(),item('block',t('Block user'),'ban','block-user',{id:user.id},{danger:true}),item('delete',t('Delete conversation'),'trash','delete-dm',{id:dm.id},{danger:true}));
  }else return null;
 }else if(target.kind==='channel-space'){
  const server=state.servers.find(server=>server.id===target.id);if(!server)return null;title=t('Server channels');
  if(UI.hasServerPermission(server,'createChannels'))items.push(scoped(server,item('create',t('Create channel'),'plus','add-channel')));
  if(UI.hasServerPermission(server,'manageCategories'))items.push(scoped(server,item('category',t('Create category'),'folder','new-category')));
  if(!items.length)return null;
 }else if(target.kind==='category'){
  const server=state.servers.find(server=>server.categories?.some(category=>category.id===target.id)),category=server?.categories.find(category=>category.id===target.id);if(!category)return null;
  title=category.name;const collapsed=Boolean(state.collapsedCategories?.[category.id]);
  items.push(item('toggle',collapsed?t('Expand category'):t('Collapse category'),'chevron','toggle-category',{id:category.id}));
  if(UI.hasServerPermission(server,'createChannels'))items.push(scoped(server,item('create',t('Create channel here'),'plus','add-channel',{category:category.id})));
  if(UI.hasServerPermission(server,'manageCategories')){
   items.push(scoped(server,item('edit',t('Edit category'),'edit','edit-category',{id:category.id})));
   const at=server.categories.findIndex(item=>item.id===category.id);
   if(at>0)items.push(scoped(server,item('up',t('Move up'),'arrowUp','move-category',{id:category.id,direction:-1})));
   if(at<server.categories.length-1)items.push(scoped(server,item('down',t('Move down'),'arrowDown','move-category',{id:category.id,direction:1})));
  }
  if(UI.hasServerPermission(server,'manageCategories'))items.push(divider(),scoped(server,item('delete',t('Delete category'),'trash','delete-category',{id:category.id},{danger:true})));
  items.push(copy('name',t('Copy category name'),category.name));
 }else if(target.kind==='message'){
  const message=findMessage(state,target.id);if(!message)return null;
  const server=UI.currentServer(state),conversation=UI.activeConversation(state),own=message.authorId===state.user.id&&!message.systemKind;
  const canManage=UI.hasServerPermission(server,'manageMessages')||isForum(conversation)&&UI.hasServerPermission(server,'manageTopics');
  const file=Number.isInteger(target.index)?message.attachments?.[target.index]:null;
  title=file?t('Attachment'):isForum(conversation)&&!state.activeThread?t('Forum post'):t('Message');
  if(file){
   const hidden=file.spoiler&&!state.revealedSpoilers?.has(`${message.id}:${target.index}`);
   if(hidden)items.push(item('reveal',t('Reveal spoiler'),'eyeOff','reveal-image',{id:message.id,index:target.index}));
   else{
    title=file.name;
    if(isViewerAttachment(file))items.push(item('view',t('Open attachment'),'expand','view-image',{id:message.id,index:target.index}));
    if(UI.canDownload(state,file))items.push(item('download',t('Download file'),'download','download-file',{id:message.id,index:target.index}));
    items.push(copy('filename',t('Copy file name'),file.name));
   }
   items.push(divider());
  }
  if(isForum(conversation)&&!state.activeThread)items.push(item('open',t('Open post'),'chat','open-thread',{id:message.id}));
  if((!server||UI.hasServerPermission(server,'replyToMessages'))&&UI.canWrite(state)&&!['media'].includes(conversation?.type)&&(!isForum(conversation)||state.activeThread))items.push(item('reply',t('Reply'),'reply','reply',{id:message.id}));
  if(message.text)items.push(item('copy',t('Copy text'),'copy','copy-message',{id:message.id}));
  if(!server||UI.hasServerPermission(server,'addReactions'))items.push(item('reaction',t('Add reaction'),'smile','react-menu',{id:message.id}));
  if(message.reactions?.length)items.push(item('view-reactions',t('View reactions'),'people','view-reactions',{id:message.id,emoji:message.reactions[0].emoji}));
  if(!server||UI.hasServerPermission(server,'pinMessages'))items.push(item('pin',message.pinned?t('Unpin message'):t('Pin message'),'pin','pin-message',{id:message.id}));
  if(own&&(!server||UI.hasServerPermission(server,'editOwnMessages')))items.push(item('edit',t('Edit message'),'edit','edit-message',{id:message.id}));
  items.push(copy('id',t('Copy message ID'),message.id));
  if(own?(!server||UI.hasServerPermission(server,'deleteOwnMessages')):canManage)items.push(divider(),item('delete',t('Delete message'),'trash','delete-message',{id:message.id},{danger:true}));
 }else if(target.kind==='self'){
  title=state.user.displayName;items.push(item('profile',t('View profile'),'user','profile',{id:state.user.id}),item('settings',t('Your settings'),'settings','settings'),copy('username',t('Copy username'),'@'+state.user.username),divider());
  for(const status of ['online','idle','dnd','invisible'])items.push(item('status-'+status,UI.statusLabel(status),null,'set-status',{status},{selected:status===(state.user.preferredStatus||state.user.status)}));
  items.push(divider(),item('custom-status',state.user.customStatus?t('Edit custom status'):t('Set a custom status'),'edit','custom-status'));
 }else if(target.kind==='artwork'){
  const profile=target.purpose==='profile',draft=profile?profileDraft:target.purpose==='server'?serverDraft:null;
  if(!draft||!(profile?['avatar','banner']:['icon','banner']).includes(target.imageKind)||!profile&&!UI.hasServerPermission(state.servers.find(server=>server.id===draft.id),'manageServer'))return null;
  title=profile?target.imageKind==='avatar'?t('Profile picture'):t('Profile banner'):target.imageKind==='icon'?t('Server icon'):t('Server banner');
  const data={kind:target.imageKind};items.push(item('upload',t('Upload image'),'image',target.purpose+'-upload',data));
  if(draft[target.imageKind])items.push(item('adjust',t('Adjust position'),'edit',target.purpose+'-crop',data),item('remove',t('Remove image'),'trash','remove-'+target.purpose+'-image',data,{danger:true}));
 }else return null;
 return {title,items:items.filter((option,index)=>!option.separator||index>0&&!items[index-1].separator&&index<items.length-1)};
}
export function contextMenuMarkup(model){
 return uiHTML`<section class="context-menu" data-context-menu role="menu" aria-label="${e(model.title)} options"><div class="picker-heading"><strong>${e(model.title.slice(0,CONTEXT_MENU_CONFIG.maximumTitleLength))}</strong><button class="icon-button" role="menuitem" data-action="close-picker" aria-label="Close options">${icon('close',18)}</button></div>${model.items.map(option=>option.separator?uiHTML`<div class="popover-divider" role="separator"></div>`:uiHTML`<button type="button" role="menuitem" class="popover-item ${option.danger?'danger':''} ${option.selected?'selected':''}" data-action="${e(option.action)}" data-context-key="${e(option.key)}"${['id','serverId','value','kind','index','direction','status','category','emoji'].filter(key=>option[key]!==undefined).map(key=>` data-${key.replace(/[A-Z]/g,character=>'-'+character.toLowerCase())}="${e(option[key])}"`).join('')}>${option.status?UI.presenceSymbol(option.status):icon(option.glyph,CONTEXT_MENU_CONFIG.iconSize)}<span>${e(option.label)}</span></button>`).join('')}</section>`;
}
