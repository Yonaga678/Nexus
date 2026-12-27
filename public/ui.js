import {shortcutBindings,shortcutLabel} from './shortcut-model.js';
import {shortcutSettingsMarkup} from './shortcuts.js';
import { isExpressionMedia } from './media-attachments.js';
import {statusEditorValue,statusEmojiEditor,statusContent,statusEmojiMarkup} from './status-emoji.js';
export {statusContent,statusEmojiMarkup} from './status-emoji.js';
import { inlineVideoContents } from './inline-video.js';
import { reactionArtwork, reactionLabel } from './emoji-artwork.js';
import { html as uiHTML, t } from './i18n.js';
import { formatTime, formatDate, formatDateTime, formatMonthYear } from './date-time.js';
import { installButtonMarkup } from './app-install.js';
import { peopleSearchMarkup } from './people-search-ui.js';
import { themeOptionsMarkup } from './themes.js';
import { channelResolver } from './channel-links.js';
import { preferenceSettingsMarkup } from './preference-ui.js';
import { ACCOUNT_SETTINGS_TABS, settingsShellMarkup } from './settings-navigation.js';
import { notificationPreferencesMarkup } from './notification-ui.js';
export { notificationPreferencesMarkup } from './notification-ui.js';
import { accountSecurityMarkup } from './security-ui.js';
import { activeTimeout, remainingTime } from './moderation.js';
import { icon, nexusLogo } from './icons.js';
import { CHAT_CONFIG, CHANNEL_TYPES, groupMessage, isVoice, isForum, isCollection } from './chat-tools.js';
import { CONFIG } from './config.js';
import { COLOR_MODES, normalizeColorMode } from './appearance.js';
import { markdown as formatMarkdown, inlineMarkdown } from './message-format.js';
import { collectionMarkup, collectionMessages } from './collections.js';
import { cropStyle, readCrop } from './artwork.js';
import { memberGroups,orderedRoles } from './role-display.js';
import { messagePreview } from './message-preview.js';
import { mediaSettingsMarkup } from './media-ui.js';
import { motionImageAttributes } from './animated-media.js';
export { messagePreview } from './message-preview.js';

// Grow the panel only as the reader reaches its end. Group counts stay exact.
export const MEMBER_LIST = Object.freeze({ page:80, preloadPx:200 });
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const color = value => /^#[\da-f]{6}$/i.test(value || '') ? value : '#b9a1f0';
export function artworkControls({ label, uploadAction, adjustAction, removeAction, kind = '', hasImage = false }) {
  const attribute = kind ? ` data-kind="${escape(kind)}"` : '';
  return uiHTML`<section class="artwork-control" role="group" aria-label="${escape(t(label))}"><strong class="artwork-control-label">${escape(t(label))}</strong><div class="artwork-control-buttons"><button type="button" class="button-secondary" data-action="${uploadAction}"${attribute} aria-label="Upload ${escape(label.toLowerCase())}">${icon('image', 16)}Upload</button><button type="button" class="button-secondary" data-action="${adjustAction}"${attribute} aria-label="Adjust ${escape(label.toLowerCase())}" ${hasImage ? '' : 'disabled'}>Adjust</button><button type="button" class="button-secondary artwork-remove" data-action="${removeAction}"${attribute} aria-label="Remove ${escape(label.toLowerCase())}" ${hasImage ? '' : 'disabled'}>Remove</button></div></section>`;
}
export function typingMarkup(users) {
  if (!users.length) return '';
  const names = users.slice(0, CONFIG.typingMaxNames).map(user => uiHTML`<strong>${escape(user.displayName || user.username || t('Nexus user'))}</strong>`);
  const remaining = users.length - names.length;
  if (remaining) names.push(`${remaining} ${remaining === 1 ? t('other') : t('others')}`);
  const people = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${t('and')} ${names.at(-1)}`;
  return uiHTML`<span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="typing-bar">${people} ${users.length === 1 ? t('is') : t('are')} typing…</span>`;
}
export function safeImage(value) {
  if (typeof value !== 'string') return '';
  return /^(https:\/\/|\/assets\/gifs\/|\/files\/|data:image\/(png|jpeg|gif|webp);base64,)/i.test(value) ? value : '';
}
export { avatarImageFailed, serverImageFailed, welcomeImageFailed, imageFailed } from './image-fallback.js';
export function welcomeIconMarkup(server={},data=null) {
  const selected=data?.icon||server.joinMessageIcon||'nexus';
  if(selected==='server')return serverAvatar(server.id?server:{...server,name:data?.serverName||server.name,icon:data?.serverIcon||server.icon,iconCrop:data?.serverIconCrop||server.iconCrop,accent:data?.serverAccent||server.accent});
  if(typeof selected==='string'&&/^\/files\/[a-zA-Z0-9_-]+$/.test(selected))return uiHTML`<span class="welcome-icon-picture"><img src="${escape(selected)}" style="${cropStyle(data?.iconCrop||server.joinMessageIconCrop)}" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer"></span>`;
  return selected==='nexus'||!CONFIG.welcomeIcons.some(([key])=>key===selected)?nexusLogo():icon(selected,22);
}
export function welcomeIconPickerMarkup(server={}) {
  const custom=typeof server.joinMessageIcon==='string'&&/^\/files\/[a-zA-Z0-9_-]+$/.test(server.joinMessageIcon);
  const selected=custom||CONFIG.welcomeIcons.some(([value])=>value===server.joinMessageIcon)?server.joinMessageIcon:'nexus';
  const choice=(value,label)=>uiHTML`<button type="button" class="icon-choice ${selected===value?'selected':''}" data-action="choose-icon" data-input="join-welcome-icon" data-icon="${escape(value)}" aria-pressed="${selected===value}" aria-label="${escape(t(label))}" title="${escape(t(label))}"><span class="welcome-icon-art" aria-hidden="true">${welcomeIconMarkup({...server,joinMessageIcon:value})}</span></button>`;
  return uiHTML`<input type="hidden" id="join-welcome-icon" name="joinMessageIcon" value="${escape(selected)}"><input type="hidden" id="join-welcome-icon-crop" name="joinMessageIconCrop" value="${escape(JSON.stringify(readCrop(server.joinMessageIconCrop)))}"><div class="icon-picker welcome-icon-picker" role="group" aria-labelledby="welcome-icon-label">${custom?choice(selected,t('Custom image')):''}${CONFIG.welcomeIcons.map(([value,label])=>choice(value,label)).join('')}</div><div class="upload-controls welcome-image-controls"><button type="button" class="button-secondary" data-action="welcome-icon-upload">${icon('image',17)}Upload custom icon</button><button type="button" class="button-secondary" data-action="welcome-icon-crop" ${custom?'':'disabled'}>Adjust icon</button></div>`;
}
export function presenceSymbol(status='offline') {
  return uiHTML`<span class="presence-symbol presence-${escape(status)}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5.4"/></svg></span>`;
}
export function avatar(user = {}, { status = false, className = '', focusable = false } = {}) {
  const initials=(user.displayName || user.username || '?').split(/\s+/).map(word=>Array.from(word)[0]).slice(0,2).join('').toUpperCase(),image=safeImage(user.avatar);
  const presence=user.status || 'offline';
  return uiHTML`<span data-user-id="${escape(user.id || '')}" class="avatar ${className} ${status?`presence-${escape(presence)}`:''}" style="--avatar-color:${color(user.accent)}" ${status?`data-tooltip="${escape(`${user.displayName || user.username || t('Nexus user')} · ${statusLabel(presence)}`)}" ${focusable?`tabindex="0" role="img" aria-label="${escape(`${user.displayName || user.username || t('Nexus user')} · ${statusLabel(presence)}`)}"`:''}`:''}><span class="avatar-art" data-avatar-initials="${escape(initials)}">${image?uiHTML`<img src="${escape(image)}" style="${cropStyle(user.avatarCrop)}" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer">`:escape(initials)}</span>${status?uiHTML`<svg class="presence-ring" viewBox="0 0 100 100" role="img" aria-label="${statusLabel(presence)}" focusable="false"><rect x="3" y="3" width="94" height="94" rx="29" pathLength="100"/></svg>`:''}</span>`;
}
export function iconButton(name, action, label, extra = '') {
  return uiHTML`<button class="icon-button" data-action="${action}" aria-label="${escape(t(label))}" title="${escape(t(label))}" ${extra}>${icon(name)}</button>`;
}
const userFor = (s, id) => s.users.find(u => u.id === id) || { id, displayName: 'Nexus user', accent: '#8d7d9b', status: 'offline' };
export function activeConversation(s) { return s.servers.flatMap(v => v.channels).find(c => c.id === s.activeConv) || s.dms.find(d => d.id === s.activeConv); }
export function currentServer(s) { return s.servers.find(v => v.id === s.activeServer); }
export function conversationName(s, id = s.activeConv) {
  const c = s.servers.flatMap(v => v.channels).find(c => c.id === id);
  if (c) return c.name;
  const dm = s.dms.find(d => d.id === id);
  return dm ? userFor(s, dm.peerId).displayName : t('Your space');
}
export function floatingCallButton(value={}) {
  return value.supported?uiHTML`<button type="button" class="icon-button floating-call-button ${value.open?'active':''}" data-action="floating-call" aria-label="${value.open?t('Close floating call'):t('Open floating call')}" title="${value.open?t('Close floating call'):t('Open floating call')}" aria-pressed="${Boolean(value.open)}">${icon('pictureInPicture',20)}</button>`:'';
}
export function callDockMarkup(s, call = {}, { previewCount = 0 } = {}) {
  const id = call.active?.conversationId;
  if (!s.user || !id || s.view === 'voice' && s.activeConv === id) return '';
  const name = escape(conversationName(s, id));
  const label = s.dms.some(dm => dm.id === id) ? t('In voice call') : t('In voice room');
  return uiHTML`<button type="button" class="call-dock-return" data-action="return-to-call" aria-label="Return to call · ${name}" title="Return to call · ${name}">${icon('voice',20)}<span class="call-dock-copy"><small>${label}</small><strong>${name}</strong></span>${icon('arrow',18)}</button>${previewCount>1?uiHTML`<button type="button" class="icon-button" data-action="next-call-preview" aria-label="Next live preview · ${previewCount} streams" title="Next live preview">${icon('chevron',20)}</button>`:''}${floatingCallButton(s.callWindow)}<button type="button" class="icon-button call-dock-disconnect" data-action="leave-voice" aria-label="Disconnect from call" title="Disconnect from call">${icon('hangup',20)}</button>`;
}
// Old open workspaces may still carry broad grants until their next snapshot.
const LEGACY_PERMISSION_GRANTS=Object.freeze({manageChannels:['createChannels','editChannels','deleteChannels','manageChannelOrder','manageChannelPermissions','manageCategories','speakOnStage'],manageRoles:['assignRoles'],manageMessages:['bypassSlowmode','bypassReadOnly','bypassAttachmentRestrictions','publishAnnouncements']});
export function hasServerPermission(server, key) { return server?.role === 'owner' || (Object.hasOwn(server?.permissions||{},key)?Boolean(server.permissions[key]):Object.entries(LEGACY_PERMISSION_GRANTS).some(([grant,keys])=>server?.permissions?.[grant]&&keys.includes(key))); }
export function serverAvatar(server = {}, className = '') {
  const image = safeImage(server.icon);
  return uiHTML`<span class="server-avatar ${className}" style="--server-accent:${color(server.accent)}"><span class="server-art" data-server-initials="${escape(Array.from(server.name || '?').slice(0,2).join('').toUpperCase())}">${image ? uiHTML`<img src="${escape(image)}" style="${cropStyle(server.iconCrop)}" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer">` : escape(Array.from(server.name || '?').slice(0,2).join('').toUpperCase())}</span></span>`;
}
export function serverBadgeMarkup(server,{compact=false}={}) {
  return server.official ? compact?uiHTML`<span class="server-verified-badge" title="Official server" aria-label="Official server">${icon('shield',18)}</span>`:uiHTML`<span class="official-badge">${icon('shield',14)}Official server</span>` : '';
}
export function serverMemberStats(server,users=[]) {
  const members=server.members||[],total=Number.isSafeInteger(server.memberCount)&&server.memberCount>=0?server.memberCount:members.length;
  const known=new Map(users.map(user=>[user.id,user.status]));
  const online=Math.min(total,Number.isSafeInteger(server.onlineCount)&&server.onlineCount>=0?server.onlineCount:members.filter(member=>['online','idle','dnd'].includes(known.get(member.userId))).length);
  return {text:`${online} / ${total}`,label:`${online} online out of ${total} ${total===1?t('member'):t('members')}`};
}
export function serverCard(server, discover = false) {
  return uiHTML`<button class="server-card" data-action="${discover ? 'discover-server' : 'server'}" data-id="${escape(server.id)}"><span class="server-card-banner" ${bannerStyle(server)}></span><span class="server-card-copy">${serverAvatar(server)}<strong>${escape(server.name)}</strong><span class="server-card-badges">${serverBadgeMarkup(server)}${server.joined ? uiHTML`<span class="joined-badge">${icon('check',14)}Joined</span>` : ''}</span><small>${escape(server.description || t('Text, voice and your people.'))}</small><span class="server-card-meta">${server.memberCount ?? server.members?.length ?? 0} ${(server.memberCount ?? server.members?.length ?? 0) === 1 ? t('member') : t('members')} ${icon('arrow', 16)}</span></span></button>`;
}
export function unreadCount(conversations = []) {
  return conversations.reduce((sum, conversation) => sum + (Number.isSafeInteger(conversation.unread) && conversation.unread > 0 ? conversation.unread : 0), 0);
}
export function serverUnreadCount(server) { return unreadCount(server.channels); }
export function totalUnreadCount(s) { return unreadCount(s.dms) + s.servers.reduce((sum, server) => sum + serverUnreadCount(server), 0); }
function unreadIndicator(count, navigation = false) {
  if (!count) return '';
  const label = `${count} unread ${count === 1 ? 'message' : 'messages'}`;
  return uiHTML`<span class="${navigation ? 'nav-indicator nav-unread' : 'unread-badge'}" data-unread="${count}" aria-label="${label}" title="${label}">${navigation ? '' : count > CONFIG.unreadBadgeMax ? `${CONFIG.unreadBadgeMax}+` : count}</span>`;
}
export function renderNavigation(s) {
  const inServer = Boolean(currentServer(s)) || s.homeTab !== 'inbox' && s.view === 'home';
  return uiHTML`<div class="brand" aria-label="Nexus">${nexusLogo()}<span>nexus<span class="brand-dot">.</span></span></div><div class="navigation-tabs" aria-label="Main sections"><button class="navigation-tab ${!inServer ? 'active' : ''}" data-action="inbox">${icon('chat', 18)}Messages${unreadIndicator(unreadCount(s.dms), true)}</button><button class="navigation-tab ${inServer ? 'active' : ''}" data-action="home">${icon('people', 18)}Servers${unreadIndicator(s.servers.reduce((sum, server) => sum + serverUnreadCount(server), 0), true)}</button></div><div class="navigation-actions">${installButtonMarkup(s.appInstallation,true)}<span class="connection-state ${s.connected ? 'online' : ''}" role="status"><span></span>${s.connected ? t('Connected') : t('Connecting…')}</span><button class="navigation-search" data-action="quick-search" aria-label="Search Nexus">${icon('search', 19)}<span>Search</span><kbd ${shortcutBindings(s.shortcuts).search?'':'hidden'}>${escape(shortcutLabel(shortcutBindings(s.shortcuts).search))}</kbd></button></div>`;
}
export function sidebarMainMarkup(s) {
  const server = currentServer(s), serversView = !server && s.homeTab !== 'inbox';
  const manage=hasServerPermission(server,'manageChannelOrder'),edit=['editChannels','manageChannelPermissions','deleteChannels'].some(key=>hasServerPermission(server,key)),categoryManage=hasServerPermission(server,'manageCategories');
  const channelHtml = channel => {
    const participants = (s.voice || []).filter(peer => peer.conversationId === channel.id);
    return uiHTML`<div class="channel-group" ${manage ? `draggable="true" data-drag-channel="${escape(channel.id)}" data-drop-channel="${escape(channel.id)}"` : ''}><div class="channel-row"><button class="channel ${s.activeConv === channel.id ? 'active' : ''} ${channel.unread ? 'unread' : ''}" data-action="conversation" data-id="${escape(channel.id)}" ${s.activeConv === channel.id ? 'aria-current="page"' : ''}>${channelGlyph(channel)}<span>${escape(channel.name)}</span>${channel.unread ? uiHTML`<span class="unread-badge">${channel.unread > 99 ? '99+' : channel.unread}</span>` : participants.length ? uiHTML`<span class="channel-count neutral">${participants.length}</span>` : ''}</button>${edit ? iconButton('settings', 'edit-channel', `Edit ${channel.name} channel`, `data-id="${escape(channel.id)}"`) : ''}</div>${isVoice(channel) && participants.length ? uiHTML`<div class="voice-occupants">${participants.map(peer => { const user = userFor(s, peer.userId); return uiHTML`<button data-action="profile" data-id="${escape(user.id)}">${avatar(user)}<span>${escape(user.displayName)}</span>${voiceAudioStateMarkup(peer,16)}${peer.sharing ? icon('screen', 15) : ''}</button>`; }).join('')}</div>` : ''}</div>`;
  };
  const categoryHtml = category => {
    const collapsed = Boolean(s.collapsedCategories?.[category.id]);
    return uiHTML`<section data-render-key="category-${escape(category.id)}" data-category-id="${escape(category.id)}" class="channel-category ${collapsed ? 'collapsed' : ''}" data-drop-category="${escape(category.name)}" ${categoryManage ? `draggable="true" data-drag-category="${escape(category.id)}"` : ''}><div class="category-heading"><button class="category-toggle" data-action="toggle-category" data-id="${escape(category.id)}" aria-expanded="${!collapsed}">${icon('chevron', 16)}<span>${escape(category.name)}</span></button>${hasServerPermission(server,'createChannels') ? uiHTML`<button type="button" class="icon-button category-add-channel" data-action="add-channel" data-category="${escape(category.id)}" aria-label="Create channel in ${escape(category.name)}" title="Create channel in ${escape(category.name)}">${icon('plus',20)}</button>` : ''}</div><div class="category-channels" ${collapsed ? 'hidden' : ''}>${server.channels.filter(channel => channel.category === category.name).map(channelHtml).join('')}</div></section>`;
  };
  const header = server ? uiHTML`<div class="sidebar-server-banner" ${bannerStyle(server)}></div><button class="sidebar-server-identity server-menu-trigger" data-action="server-menu">${serverAvatar(server)}<span><strong>${escape(server.name)}</strong><small>${server.official ? t('Official server · ') : ''}${server.members.length} ${server.members.length === 1 ? t('member') : t('members')}</small></span>${icon('chevron', 19)}</button>` : uiHTML`<div class="sidebar-heading"><h2>${serversView ? t('Your servers') : t('Messages')}</h2><button class="icon-button" data-action="${serversView ? 'join-server' : 'new-dm'}" aria-label="${serversView ? t('Join a server') : t('New message')}">${icon(serversView ? 'link' : 'plus', 20)}</button></div>`;
  const categories = server?.categories || [];
  const channels = server ? uiHTML`<div class="server-system-channels"><div class="channel-group server-system-channel" data-render-key="overview-${escape(server.id)}" data-system-overview="${escape(server.id)}" draggable="false"><div class="channel-row"><button type="button" class="channel system-overview-channel ${s.view==='home'&&!s.activeConv?'active':''}" data-action="community-home" data-server-id="${escape(server.id)}" draggable="false" ${s.view==='home'&&!s.activeConv?'aria-current="page"':''}>${icon('home',20)}<span>Server overview</span></button></div></div><div class="channel-group server-system-channel" data-render-key="rules-${escape(server.id)}" data-system-rules="${escape(server.id)}" draggable="false"><div class="channel-row"><button type="button" class="channel system-rules-channel" data-action="server-rules" data-server-id="${escape(server.id)}" draggable="false" aria-haspopup="dialog">${icon('book',20)}<span>Server rules</span></button></div></div></div><div class="uncategorized-channels" data-drop-category="">${server.channels.filter(channel => !categories.some(category => category.name === channel.category)).map(channelHtml).join('')}</div>${categories.map(categoryHtml).join('')}` : '';
  const serverRows = s.servers.map(space => uiHTML`<button class="channel server-link ${serverUnreadCount(space) ? 'unread' : ''}" data-action="server" data-id="${escape(space.id)}">${serverAvatar(space)}<span>${escape(space.name)}</span>${space.official ? icon('shield', 17) : ''}${unreadIndicator(serverUnreadCount(space))}</button>`).join('');
  const dms = s.dms.map(dm => { const user = userFor(s, dm.peerId); return uiHTML`<button class="channel dm-link ${s.activeConv === dm.id ? 'active' : ''}" data-action="conversation" data-id="${escape(dm.id)}">${avatar(user, { status: true })}<span class="dm-name"><span class="dm-display-name">${escape(user.displayName)}</span><small>${escape(messagePreview(dm.lastMessage))}</small></span>${dm.unread ? uiHTML`<span class="unread-badge">${dm.unread}</span>` : ''}</button>`; }).join('');
  return uiHTML`<button class="icon-button sidebar-dismiss ${server ? 'server-dismiss' : ''}" data-action="toggle-sidebar" aria-label="Close channels">${icon('close', 20)}</button>${header}<div class="sidebar-scroll" ${server?`data-server-channel-surface="${escape(server.id)}" tabindex="0" aria-label="Server channels"`:''}>${server ? channels : serversView ? `${serverRows || uiHTML`<p class="sidebar-empty">Create a server or join with an invite.</p>`}` : dms || uiHTML`<p class="sidebar-empty">Your conversations appear here.</p>`}</div>`;
}
export function userBarMarkup(s,callState) {
  return uiHTML`<button data-action="status-menu" aria-label="Change your status">${avatar(s.user, { status: true })}</button><button class="user-info" data-action="status-menu" title="Change status"><strong>${escape(s.user.displayName)}</strong><small title="${escape(s.user.customStatus || '')}">${statusContent(s.user,statusLabel(s.user.preferredStatus === 'online' ? s.user.status : s.user.preferredStatus || s.user.status))}</small></button><div class="user-controls">${userControls(callState)}</div>`;
}
export function renderSidebar(s,callState) { return uiHTML`${sidebarMainMarkup(s)}<div class="user-bar">${userBarMarkup(s,callState)}</div>`; }
export function userControls(call = {}) {
  return `${iconButton(call.muted ? 'micOff' : 'mic','mute',call.muted ? t('Unmute microphone') : t('Mute microphone'),`aria-pressed="${Boolean(call.muted)}" ${call.stageListener?'disabled':''}`)}${iconButton(call.deafened?'headphonesOff':'headphones','deafen',call.deafened ? t('Undeafen') : t('Deafen'),`aria-pressed="${Boolean(call.deafened)}"`)}${iconButton('settings','settings',t('Your settings'))}`;
}
export function channelGlyph(channel, size = 20) {
  return icon(channel.private ? 'lock' : channel.icon || ({ voice: 'voice', stage: 'mic', announcement: 'megaphone', forum: 'chat', media: 'image' })[channel.type] || 'hash', size);
}
export function badgesMarkup(user) {
  const definitions = { creator: ['crown', t('Project creator')], 'community-owner': ['people', t('Community owner · Owns at least one server')], 'early-member': ['sparkle', t('Early member · Joined during the launch window')] };
  return uiHTML`<div class="profile-badges" data-user-badges="${escape(user.id)}" aria-label="Nexus badges">${(user.badges || []).map(badge => definitions[badge] ? uiHTML`<span class="profile-badge ${badge}" title="${definitions[badge][1]}" role="img" tabindex="0" data-tooltip="${definitions[badge][1]}" aria-label="${definitions[badge][1]}">${icon(definitions[badge][0], 16)}</span>` : '').join('')}</div>`;
}
export function roleGlyph(role, size=16) {
  const fallback = role.ownerRole || role.id === '__owner__' ? 'crown' : 'shield';
  if (typeof role.icon !== 'string' || !role.icon) return icon(fallback, size);
  if (!/^\/files\/[a-zA-Z0-9_-]+$/.test(role.icon)) return icon(role.icon.startsWith('/') ? fallback : role.icon, size);
  return uiHTML`<span class="role-icon-art"><img data-role-fallback="${fallback}" src="${escape(role.icon)}" style="${cropStyle(role.iconCrop)}" alt="" decoding="async" draggable="false"></span>`;
}
export function rolesMarkup(server, member) {
  const roles=(server?.roles||[]).filter(role=>member?.roleIds?.includes(role.id));
  if(member?.role==='owner')roles.push(orderedRoles(server).find(role=>role.ownerRole));
  return uiHTML`<div class="profile-roles">${roles.map(role=>uiHTML`<span class="role-chip" style="--role-color:${color(role.color)}">${roleGlyph(role)}${escape(role.name)}</span>`).join('')}</div>`;
}

export function customStatusMarkup(user, { profile = false } = {}) {
  const message = user.customStatus || '',hasStatus=Boolean(message||user.customStatusEmoji);
  return uiHTML`<span class="${profile ? 'profile-custom-status' : 'custom-status-line'}" data-custom-status="${escape(user.id)}" title="${escape(message)}" aria-label="Custom status" ${hasStatus ? '' : 'hidden'}>${statusContent(user)}</span>`;
}
export function profileAvatarRow(user,{editable=false}={}) {
  return uiHTML`<div class="profile-avatar-row${editable?' profile-preview-identity-row':''}">${editable?uiHTML`<div class="profile-avatar-editor artwork-surface">${avatar(user,{status:true,focusable:true})}${artworkEditButton('profile','avatar',t('profile picture'))}</div>`:avatar(user,{status:true,focusable:true})}${customStatusMarkup(user,{profile:true})}</div>`;
}
export function statusMenuMarkup(user) {
  const selected = user.preferredStatus || user.status;
  return uiHTML`<div class="status-menu">${['online', 'idle', 'dnd', 'invisible'].map(status => uiHTML`<button class="popover-item ${selected === status ? 'selected' : ''}" data-action="set-status" data-status="${status}" aria-pressed="${selected === status}">${presenceSymbol(status)}<span>${statusLabel(status)}</span></button>`).join('')}<div class="popover-divider" role="separator"></div><button class="popover-item" data-action="custom-status">${icon('edit', 20)}<span><strong>${user.customStatus||user.customStatusEmoji ? t('Edit custom status') : t('Set a custom status')}</strong>${user.customStatus||user.customStatusEmoji ? uiHTML`<small>${statusContent(user)}</small>` : ''}</span></button></div>`;
}
export function customStatusFormMarkup(s) {
  const editor=statusEditorValue(s.user),message=editor.customStatus, maximum = s.config.maxCustomStatusLength || CONFIG.maxCustomStatusLength;
  return uiHTML`<h2 id="modal-title">Custom status</h2><p class="modal-description">Share what is on your mind.</p><form data-form="custom-status"><label for="custom-status-input">Your message</label><div class="status-compose-row">${statusEmojiEditor(editor,'custom-status-input')}<input id="custom-status-input" name="customStatus" value="${escape(message)}" maxlength="${maximum}" placeholder="What are you up to?" autocomplete="off" aria-describedby="custom-status-help custom-status-count"></div><div class="custom-status-meta"><p id="custom-status-help" class="field-hint">Leave it empty or reset to clear your status.</p><output id="custom-status-count" for="custom-status-input">${message.length}/${maximum}</output></div><div id="form-error"></div><div class="modal-footer"><button class="button-secondary" type="button" data-action="reset-custom-status">${icon('refresh', 16)}Reset</button><button class="button-primary" type="submit">Save ${icon('check', 16)}</button></div></form>`;
}
export function statusLabel(status) { return ({ online: t('Online'), idle: t('Away'), dnd: t('Do not disturb'), invisible: t('Invisible'), offline: t('Offline') })[status] || t('Online'); }
export function renderMembers(s) {
  const server = currentServer(s);
  if (!server) {
    const dm = s.dms.find(d => d.id === s.activeConv);
    if (!dm) return '';
    const user = userFor(s, dm.peerId);
    return uiHTML`<div class="members-header">Profile${iconButton('close', 'toggle-members', t('Close members'))}</div><div class="members-scroll profile-panel"><div class="profile-banner" ${bannerStyle(user)}></div>${profileAvatarRow(user)}<div class="profile-body">${profileName(user,'h2')}${profileIdentity(user)}${profileDetails(user)}<div class="dm-profile-actions"><button class="button-secondary" data-action="profile" data-id="${escape(user.id)}">View profile</button></div></div></div>`;
  }
  let remaining=s.memberWindow?.server===server.id?s.memberWindow.limit:MEMBER_LIST.page;
  const more=server.members.length>remaining;
  const groups=[];
  for(const group of memberGroups(server,s.users)) {
    if(remaining<=0) break;
    groups.push({...group,total:group.members.length,members:group.members.slice(0,remaining)});
    remaining-=group.members.length;
  }
  const ownerRole=orderedRoles(server).find(role=>role.ownerRole);
  const row = user => uiHTML`<button class="member-row" data-action="profile" data-id="${escape(user.id)}">${avatar(user, { status: true })}<span class="member-name"><span class="member-display-name">${escape(user.displayName)}</span>${customStatusMarkup(user)}</span>${user.role === 'owner' ? uiHTML`<span class="owner-crown" title="${escape(ownerRole.name)}" style="--role-color:${color(ownerRole.color)}" aria-hidden="true">${roleGlyph(ownerRole,16)}</span>` : ''}</button>`;
  return uiHTML`<div class="members-header">Members<span class="member-total">${server.members.length}</span>${iconButton('close', 'toggle-members', t('Close members'))}</div><div class="members-scroll">${groups.map(group=>uiHTML`<section data-render-key="member-group-${escape(group.key)}"><div class="member-section-title" ${group.role?`style="--role-color:${color(group.role.color)}"`:''}>${escape(group.label)} · ${group.total}</div>${group.members.map(row).join('')}</section>`).join('')}${more?uiHTML`<button class="button-secondary more-members" data-action="more-members">Show more members</button>`:''}</div>`;
}
export function pinButton(s) {
  const pins=activeConversation(s)?.pins || {},count=pins.count ?? s.pins?.length ?? 0;
  return uiHTML`<button class="icon-button pin-button ${pins.hasNew?'has-new':''}" data-action="pinned" aria-label="Pinned messages${count?` (${count})`:''}${pins.hasNew?t(' · New pins'):''}" title="Pinned messages">${icon('pin',20)}${pins.hasNew?uiHTML`<span class="pin-dot" aria-hidden="true"></span>`:''}</button>`;
}
export function chatHeader(s, title, { topic = '', dm = false, voice = false } = {}) {
  const peer = dm ? userFor(s, activeConversation(s)?.peerId) : null;
  if (peer) topic = peer.customStatus || topic || statusLabel(peer.status);
  return uiHTML`<header class="chat-header ${dm?'dm-header':''} ${voice?'voice-header':''}"><button class="icon-button mobile-menu" data-action="toggle-sidebar" aria-label="Toggle channels">${icon('menu')}</button>${dm ? avatar(userFor(s, activeConversation(s)?.peerId), { status: true }) : uiHTML`<span class="channel-symbol">${icon(voice ? 'voice' : 'hash', 22)}</span>`}<div class="header-title ${!dm?'channel-topic-trigger':''}" ${!dm?'role="button" tabindex="0" data-action="channel-topic" aria-label="Read channel topic"':''}><span class="header-name" ${dm?`data-user-name="${escape(activeConversation(s)?.peerId)}"`:''}>${escape(title)}</span>${topic ? uiHTML`<span class="header-topic" ${dm?`data-presence-label="${escape(activeConversation(s)?.peerId)}" data-custom-status-header="${Boolean(peer?.customStatus)}" title="${escape(peer?.customStatus || '')}"`:''}>${dm ? escape(topic) : serverMarkdown(s,topic.split('\n')[0],currentServer(s),{inline:true,interactive:false})}</span>` : ''}</div><div class="header-actions">${dm && !voice ? uiHTML`<button class="button-secondary call-button" data-action="start-call" aria-label="Call">${icon('phone', 20)}<span>Call</span></button>` : ''}${dm && !voice ? uiHTML`<button class="icon-button header-secondary" data-action="delete-dm" aria-label="Delete conversation for both people" data-id="${escape(s.activeConv)}">${icon('trash',20)}</button>` : ''}${dm ? uiHTML`<button class="icon-button header-secondary" data-action="block-user" aria-label="Block user" data-id="${escape(activeConversation(s)?.peerId)}">${icon('ban',20)}</button>` : ''}${!voice ? `${iconButton('search', 'search-messages', t('Search messages'))}${pinButton(s)}` : ''}${iconButton('people', 'toggle-members', dm ? t('View profile sidebar') : t('Toggle members'))}${dm&&!voice?uiHTML`<button class="icon-button conversation-more" data-action="conversation-menu" aria-label="More conversation actions">${icon('more',20)}</button>`:''}</div></header>`;
}
export function markdown(value) {return formatMarkdown(value);}
export { formatTime, formatDate } from './date-time.js';;
export const bytes = size => size >= 1024 ** 3 ? `${(size / 1024 ** 3).toFixed(1)} GB` : size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
export function canDownload(s,file) {
  if(!file||file.cover||file.expressionId)return false;
  const conversation=activeConversation(s),server=currentServer(s);
  if(server&&!hasServerPermission(server,'downloadFiles'))return false;
  return !file.type?.startsWith('image/') || Boolean(conversation?.peerId) || conversation?.type==='media';
}
export function canWrite(s) {
  const conversation=activeConversation(s),server=currentServer(s);
  if (activeTimeout(server)) return false;
  return !server || hasServerPermission(server,'sendMessages') && (!conversation?.readOnly || hasServerPermission(server,'bypassReadOnly') || conversation.type==='announcement'&&hasServerPermission(server,'publishAnnouncements')) && (conversation?.type!=='media'||hasServerPermission(server,'uploadMedia')) && (!isForum(conversation) || hasServerPermission(server,s.activeThread?'replyToTopics':'createTopics'));
}
export function canReply(s) { return canWrite(s)&&(!currentServer(s)||hasServerPermission(currentServer(s),'replyToMessages')); }
export const spoilerRevealed=(s,message,index)=>!message.attachments?.[index]?.spoiler||s.revealedSpoilers?.has(`${message.id}:${index}`);
const collectionHelpers=s=>({escape,bytes,avatar,formatDate,markdown:(text,message)=>serverMarkdown(s,text,currentServer(s),{expressions:message?.expressions||[]}),userFor:id=>userFor(s,id),canDownload:file=>canDownload(s,file),revealed:(message,index)=>spoilerRevealed(s,message,index)});
export function renderWelcomeMessage(s,message) {
  let data={};try{data=typeof message.systemData==='string'?JSON.parse(message.systemData):message.systemData||{};}catch{/* A malformed legacy row stays safely readable. */}
  const user={id:message.authorId,username:data.username||userFor(s,message.authorId).username,displayName:data.displayName||userFor(s,message.authorId).displayName};
  return uiHTML`<article class="message system-message ${message.mentions?.includes(s.user.id)?'mentioned':''}" id="message-${escape(message.id)}" data-message="${escape(message.id)}"><span class="system-message-symbol" aria-label="Automatic welcome">${welcomeIconMarkup(currentServer(s)||{},data)}</span><div class="message-content"><div class="message-meta"><span class="system-message-label">Welcome</span><time class="message-time" datetime="${escape(message.createdAt)}">${formatTime(message.createdAt)}</time></div><div class="message-text">${serverMarkdown(s,message.text,currentServer(s),{userOverride:user})}</div></div><div class="message-actions">${iconButton('more','message-menu',t('Welcome message options'),`data-id="${escape(message.id)}"`)}</div></article>`;
}
export function renderMessage(s, message, grouped = false, highlight = '') {
  if(message.systemKind==='member-joined')return renderWelcomeMessage(s,message);
  const u = userFor(s, message.authorId);
  const server = currentServer(s);
  const isOwner = server?.ownerId === message.authorId;
  const reactionGroups = [...new Set(message.reactions.map(r => r.emoji))];
  const reply = s.messages.find(m => m.id === message.replyTo)||(s.activeThread?.id===message.replyTo?s.activeThread:null);
  const attachments=(message.attachments || []).map((file,index)=>{
    const url=safeImage(file.url)||(String(file.url).startsWith('/files/')?file.url:'');if(!url)return '';
    if(!spoilerRevealed(s,message,index))return uiHTML`<button class="image-spoiler" data-render-key="attachment-${escape(message.id)}-${index}" data-action="reveal-image" data-id="${escape(message.id)}" data-index="${index}" aria-label="Spoiler attachment. Tap to reveal">${icon('eyeOff',28)}<strong>Spoiler attachment</strong><span>Tap to reveal</span></button>`;
    if(/^image\//.test(file.type))return isExpressionMedia(file)?uiHTML`<div data-render-key="attachment-${escape(message.id)}-${index}" class="message-media-button expression-media ${file.kind==='sticker'?'message-sticker':'message-gif'}"><img class="message-image" src="${escape(url)}" ${motionImageAttributes(file)} alt="${escape(file.name)}" loading="lazy" decoding="async" draggable="false"></div>`:uiHTML`<button data-render-key="attachment-${escape(message.id)}-${index}" class="message-media-button ${file.previewCrop?'cropped-preview':''}" data-action="view-image" data-id="${escape(message.id)}" data-index="${index}" aria-label="Open ${escape(file.name)}"><img class="message-image" ${file.previewCrop?`style="${cropStyle(file.previewCrop)}"`:''} src="${escape(url)}" ${motionImageAttributes(file)} alt="${escape(file.name)}" loading="lazy" decoding="async" draggable="false"></button>`;
    if(/^video\//.test(file.type))return uiHTML`<button class="message-video-preview" data-render-key="attachment-${escape(message.id)}-${index}" data-action="view-image" data-id="${escape(message.id)}" data-index="${index}" aria-label="Open video ${escape(file.name)}">${inlineVideoContents(file)}</button>`;
    return uiHTML`<button class="attachment-card" data-action="download-file" data-id="${escape(message.id)}" data-index="${index}" ${canDownload(s,file)?'':'disabled'}>${icon('folder',23)}<span class="file-info"><strong>${escape(file.name)}</strong><small>${bytes(file.size)}</small></span>${icon('download',18)}</button>`;
  }).join('');
  return uiHTML`<article class="message ${message.pinned ? 'pinned' : ''} ${grouped ? 'grouped' : ''} ${message.mentions?.includes(s.user.id) ? 'mentioned' : ''} ${highlight}" id="message-${escape(message.id)}" data-message="${escape(message.id)}"><button data-action="profile" data-id="${escape(u.id)}" aria-label="${escape(u.displayName)}'s profile" style="padding:0">${avatar(u)}</button><div class="message-content">${message.replyTo ? uiHTML`<button class="reply-snippet" data-action="jump-message" data-id="${escape(message.replyTo)}">${icon('reply', 12)}${reply ? `${escape(userFor(s, reply.authorId).displayName)}: ${escape(reply.text.slice(0, 65))}` : t('View replied message')}</button>` : ''}<div class="message-meta"><button class="author-name" data-action="profile" data-id="${escape(u.id)}">${escape(u.displayName)}</button>${isOwner ? uiHTML`<span class="message-role">OWNER</span>` : ''}<time class="message-time" datetime="${escape(message.createdAt)}" title="${escape(formatDateTime(message.createdAt))}">${formatTime(message.createdAt)}${message.editedAt ? t(' · edited') : ''}</time>${message.pinned ? uiHTML`<span class="message-time">${icon('pin', 18)}</span>` : ''}</div><div class="message-text">${mentionMarkup(s, message.text,message.expressions||[])}</div>${attachments}${reactionGroups.length ? uiHTML`<div class="reactions">${reactionGroups.map(emoji => uiHTML`<button class="reaction ${message.reactions.some(r => r.userId === s.user.id && r.emoji === emoji) ? 'mine' : ''}" data-action="reaction" data-id="${escape(message.id)}" data-emoji="${escape(emoji)}" aria-label="React ${escape(reactionLabel(emoji,message.expressions||server?.expressions||[]))}" aria-description="Right-click or press and hold to see who reacted" aria-pressed="${message.reactions.some(r=>r.userId===s.user.id&&r.emoji===emoji)}" ${server&&!hasServerPermission(server,'addReactions')?'aria-disabled="true"':''}><span class="reaction-emoji">${reactionArtwork(emoji,message.expressions||server?.expressions||[])}</span><span class="reaction-count">${message.reactions.filter(r => r.emoji === emoji).length}</span></button>`).join('')}</div>` : ''}</div><div class="message-actions">${!server||hasServerPermission(server,'addReactions')?iconButton('smile','react-menu',t('Add a reaction'),`data-id="${escape(message.id)}"`):''}${canReply(s)?iconButton('reply', 'reply', t('Reply'), `data-id="${escape(message.id)}"`):''}${iconButton('more', 'message-menu', t('Message options'), `data-id="${escape(message.id)}"`)}</div></article>`;
}
export function messagesMarkup(s) {
  if(isCollection(activeConversation(s)))return collectionMessages(s,collectionHelpers(s));
  if (isForum(activeConversation(s)) && !s.activeThread) return forumMarkup(s);
  let previousDate, previous;
  return `${s.activeThread ? renderMessage(s,s.activeThread) : ''}${s.hasMore ? uiHTML`<button class="load-earlier" data-action="load-earlier">Load earlier messages</button>` : ''}${s.messages.map((message,index) => {
    const date = new Date(message.createdAt).toDateString();
    const divider = previousDate !== date ? uiHTML`<div class="date-divider">${formatDate(message.createdAt)}</div>` : '';
    previousDate = date;
    const connected=other=>other&&message.mentions?.includes(s.user.id)&&other.mentions?.includes(s.user.id)&&new Date(other.createdAt).toDateString()===date&&Math.abs(Date.parse(other.createdAt)-Date.parse(message.createdAt))<=CHAT_CONFIG.groupMinutes*60000;
    const highlight=`${connected(previous)?'mention-connected-before':''} ${connected(s.messages[index+1])?'mention-connected-after':''} ${groupMessage(message,s.messages[index+1])?'continued':''}`;
    const grouped = groupMessage(previous, message); previous = message;
    return divider + renderMessage(s, message, grouped,highlight);
  }).join('')}${!s.messages.length ? uiHTML`<div class="empty-state"><h2>${s.activeThread?t('No replies yet'):t('No messages yet')}</h2><div class="prose">${serverMarkdown(s,s.activeThread?t('Write the first reply below.'):currentServer(s)?.welcomeMessage||t('Send the first message below.'))}</div></div>` : ''}`;
}
export function chatMarkup(s) {
  const channel=activeConversation(s);
  if(isForum(channel)&&!s.activeThread)return forumBoardMarkup(s);
  if(isCollection(channel))return collectionMarkup(s,{header:chatHeader(s,channel.name,{topic:channel.topic})+timeoutMarkup(currentServer(s)),messages:messagesMarkup(s),canWrite:canWrite(s)&&channel.allowAttachments!==false&&hasServerPermission(currentServer(s),'attachFiles'),channel});
  const conv = activeConversation(s);
  const dm = Boolean(conv?.peerId);
  const name = conversationName(s);
  const user = dm ? userFor(s, conv.peerId) : null;
  const readOnly = !canWrite(s),attachmentsAllowed=dm||hasServerPermission(currentServer(s),'attachFiles')&&(conv?.allowAttachments!==false||hasServerPermission(currentServer(s),'bypassAttachmentRestrictions'));

  return uiHTML`${chatHeader(s, name, { dm, topic: dm ? statusLabel(user.status) : conv?.topic })}${s.activeThread ? uiHTML`<div class="thread-heading"><button class="button-secondary" data-action="close-thread">${icon('back', 17)}All topics</button><strong>${escape(s.activeThread.text.split('\n')[0])}</strong></div>` : ''}<div class="message-scroll" id="message-scroll" tabindex="0" aria-label="Conversation history">${isForum(conv)&&!s.activeThread&&conv.cover?uiHTML`<button class="forum-cover" data-action="view-channel-cover" aria-label="Open forum cover"><img src="${escape(conv.cover)}" alt="" draggable="false"></button>`:''}<div id="message-list">${s.loadingMessages ? uiHTML`<div class="empty-state"><p>Loading messages…</p></div>` : messagesMarkup(s)}</div></div><button class="jump-latest" data-action="scroll-bottom" id="jump-latest" hidden>${icon('arrowDown', 18)}Jump to latest</button>${readOnly?(timeoutMarkup(currentServer(s)) || uiHTML`<div class="read-only-composer">${icon('lock',18)}This channel is read-only for your roles.</div>`):uiHTML`<div class="composer-area"><form id="composer" class="composer-box ${readOnly ? 'read-only' : ''}"><div id="reply-area"></div><div id="pending-area"></div><div class="composer-row">${attachmentsAllowed?uiHTML`<button type="button" class="icon-button attach-button" data-action="attach" aria-label="Attach a file">${icon('plus',14)}</button>`:''}<textarea id="message-input" enterkeyhint="enter" ${readOnly ? 'disabled' : ''} name="message" data-limit="${s.config.maxMessageLength || CONFIG.maxMessageLength}" rows="1" placeholder="${readOnly ? t('This channel is read-only') : dm ? `Message @${escape(user.username)}` : isForum(conv) && !s.activeThread ? t('Start a topic — first line is the title') : conv?.type === 'media' ? t('Add a caption and attach media') : `Message #${escape(name)}`}" aria-label="Message ${escape(name)}"></textarea><div class="composer-tools"><button type="button" class="icon-button" data-action="emoji" aria-label="Emoji, stickers and GIFs">${icon('smile', 19)}</button><button type="submit" class="icon-button send-button" aria-label="Send message">${icon('send', 16)}</button></div></div></form><div class="composer-hint" id="typing-hint"><span id="character-count"></span><span id="typing-status" class="typing-status" role="status" aria-live="polite" aria-atomic="true"></span><span class="composer-shortcuts" role="status" aria-live="polite" aria-atomic="true"><span class="hint-long"><strong>Enter</strong> to send &nbsp;·&nbsp; <strong>Shift + Enter</strong> for a new line</span><span class="hint-short"><strong>Enter</strong> ${t('Send')} · <strong>Shift+Enter</strong> ${t('New line')}</span></span></div></div>`}`;
}
export function homeMarkup(s) {
  const server = currentServer(s);
  const inbox = !server && s.homeTab === 'inbox',stats=server?serverMemberStats(server,s.users):null;
  if (!server && inbox) return uiHTML`<header class="chat-header"><button class="icon-button mobile-menu" data-action="toggle-sidebar" aria-label="Toggle channels">${icon('menu')}</button><h1 class="header-name">Messages</h1><div class="header-actions"><button class="button-primary compact-action" data-action="new-dm" aria-label="New message">${icon('plus',18)}<span>New message</span></button></div></header><div class="home-content empty-page"><div class="empty-state">${icon('chat', 42)}<h2>No conversation selected</h2><p>Select someone from the sidebar to open your private messages.</p>${s.dms.length ? '' : uiHTML`<button class="button-secondary" data-action="new-dm">Find someone</button>`}</div></div>`;
  if (!server) return uiHTML`<header class="chat-header discovery-header"><button class="icon-button mobile-menu" data-action="toggle-sidebar" aria-label="Toggle channels">${icon('menu')}</button><h1 class="header-name">Discover servers</h1><div class="header-actions">${iconButton('search','search-discovery',t('Search public servers'))}<button class="button-primary compact-action" data-action="create-server" aria-label="Create server">${icon('plus',18)}<span>Create server</span></button></div></header><div class="home-content"><div class="discovery-heading"><h2>Recommended for you</h2><p>Explore public communities on this Nexus service.</p></div>${s.discoveryLoading ? uiHTML`<p class="field-hint" role="status">Loading public servers…</p>` : s.discoveryError ? uiHTML`<div class="empty-state"><h2>Could not load servers</h2><p>Try again when your connection returns.</p><button class="button-secondary" data-action="refresh-discovery">Try again</button></div>` : s.discovery?.length ? uiHTML`<div class="server-grid">${s.discovery.map(server => serverCard(server, true)).join('')}</div>` : uiHTML`<div class="empty-state"><h2>No public servers yet</h2><p>Your joined servers are in the sidebar. Server owners can enable discovery in Server settings.</p></div>`}</div>`;
  return uiHTML`<header class="chat-header server-overview-header"><button class="icon-button mobile-menu" data-action="toggle-sidebar" aria-label="Toggle channels">${icon('menu')}</button><span class="channel-symbol">${icon('home',22)}</span><h1 class="header-name">Server overview</h1></header><div class="home-content"><section class="server-home-banner" ${bannerStyle(server)}></section><div class="server-home-identity">${serverAvatar(server)}<div class="server-home-copy"><div class="server-home-title"><h1>${escape(server.name)}</h1>${serverBadgeMarkup(server)}</div><div class="prose">${serverMarkdown(s,server.description,server)}</div></div><div class="server-overview-stats">${icon('people',20)}<span>Members</span><strong data-server-member-stats="${escape(server.id)}" role="status" aria-live="polite" aria-atomic="true" aria-label="${escape(stats.label)}" title="${escape(stats.label)}">${stats.text}</strong></div></div><div class="channel-cards">${server.channels.map(channel => uiHTML`<button class="channel-card" data-action="conversation" data-id="${escape(channel.id)}">${channelGlyph(channel,22)}<span><strong>${escape(channel.name)}</strong><small>${channel.type === 'text' ? t('Text channel') : channel.type === 'voice' ? t('Voice channel') : t(CHANNEL_TYPES[channel.type] || CHANNEL_TYPES.text)}</small></span>${icon('arrow', 16)}</button>`).join('') || uiHTML`<p class="field-hint">There are no channels available. A server manager can create one.</p>`}</div></div>`;
}
export function discoverySearchMarkup(page) {
  if(page.loading&&!page.servers.length)return uiHTML`<p class="field-hint" role="status">Searching public servers…</p>`;
  const error=page.error?uiHTML`<div class="discovery-error"><p role="alert">${escape(page.error)}</p><button class="button-secondary" data-action="retry-discovery">Try again</button></div>`:'';
  const results = page.servers.length ? uiHTML`<div class="server-grid discovery-results-grid">${page.servers.map(server=>serverCard(server,true)).join('')}</div>` : uiHTML`<div class="empty-state"><h3>${page.query ? t('No matching public servers') : t('No public servers yet')}</h3><p>${page.query ? t('Try another server name or description.') : t('Public communities appear here when discovery is enabled.')}</p></div>`;
  return `${error}${page.error&&!page.servers.length?'':results}${page.hasMore ? uiHTML`<button class="button-secondary discovery-more" data-action="more-discovery" ${page.loading?'disabled':''}>${page.loading?t('Loading…'):t('Load more servers')}</button>` : ''}`;
}
export function voiceTiles(s) {
  const participants = (s.voice || []).filter(participant => participant.conversationId === s.activeConv);
  return participants.map(participant => {
    const selected = s.mediaSources?.[voiceTileKey(participant)];
    return { ...participant, kind: participant.sharing && !(participant.camera && selected === 'camera') ? 'screen' : 'camera' };
  });
}
export function voiceTileKey(tile) { return `${tile.socketId}:participant`; }
export function voiceTileActionsMarkup(s, tile) {
  const user=userFor(s,tile.userId),key=voiceTileKey(tile);
  return uiHTML`<button type="button" class="icon-button tile-media-action" data-action="focus-media" data-key="${escape(key)}" aria-label="Focus ${escape(user.displayName)} ${tile.kind}" title="Focus">${icon('screen',20)}</button><button type="button" class="icon-button tile-media-action" data-action="fullscreen-media" data-key="${escape(key)}" aria-label="Fullscreen ${escape(user.displayName)} ${tile.kind}" title="Fullscreen">${icon('expand',20)}</button>${user.id!==s.user.id?uiHTML`<button type="button" class="icon-button participant-menu-button" data-action="participant-menu" data-id="${escape(user.id)}" aria-haspopup="dialog" aria-label="Options for ${escape(user.displayName)}" title="Member options">${icon('more',20)}</button>`:''}`;
}
export function voiceTileMarkup(s, tile, featured = false) {
  const user=userFor(s,tile.userId),key=voiceTileKey(tile),hasVideo=tile.kind==='screen'?tile.sharing:tile.camera;
  return uiHTML`<div class="voice-tile ${featured?'featured':''} ${hasVideo?'expects-video':''}" data-media-key="${escape(key)}" data-peer="${escape(tile.socketId)}" data-user-id="${escape(user.id)}" data-kind="${tile.kind}" tabindex="0" aria-label="${escape(user.displayName)} ${tile.kind==='screen'?t('screen share'):t('call tile')}"><span class="speaking-indicator" aria-label="Speaking" role="img" aria-hidden="true"><i></i><i></i><i></i></span><div class="tile-avatar">${avatar(user)}</div><span class="tile-name">${escape(user.displayName)}${tile.kind==='screen'?t(' · Screen'):user.id===s.user.id?t(' (you)'):''}</span><span class="tile-state">${voiceAudioStateMarkup(tile)}</span><div class="tile-actions" role="group" aria-label="Call tile actions for ${escape(user.displayName)}">${voiceTileActionsMarkup(s,tile)}</div></div>`;
}
export function voiceAudioStateMarkup(person,size=18) {
  return `${person.muted||person.deafened?uiHTML`<span class="voice-state-icon" role="img" aria-label="Microphone muted" title="Microphone muted">${icon('micOff',size)}</span>`:''}${person.deafened?uiHTML`<span class="voice-state-icon" role="img" aria-label="Deafened" title="Deafened">${icon('headphonesOff',size)}</span>`:''}`;
}
export function voiceLayout(s) {
  const tiles = voiceTiles(s);
  const focus = s.mediaFocus === 'grid' ? null : tiles.find(tile => voiceTileKey(tile) === s.mediaFocus) || tiles.find(tile => tile.sharing);
  return { tiles, focusKey: focus ? voiceTileKey(focus) : null };
}
export function voiceStatus(s, call) {
  if (call.connectionIssue) return call.connectionIssue;
  if (call.joining) return t('Connecting to the call…');
  if (!call.active || call.active.conversationId !== s.activeConv) return t('Join with your microphone. You can turn your camera on later.');
  const others = (s.voice || []).filter(participant => participant.conversationId === s.activeConv && participant.socketId !== s.socketId);
  const connected = [...call.peers.values()].filter(peer => peer.pc.connectionState === 'connected').length;
  return others.length && !connected ? t('Connecting audio and video…') : t('In call');
}
export function voiceMarkup(s, call) {
  const dm = Boolean(activeConversation(s)?.peerId);
  const layout = voiceLayout(s);
  return uiHTML`${chatHeader(s, conversationName(s), { dm, voice: true })}<div class="voice-view" data-conversation="${escape(s.activeConv)}"><div class="voice-info"><span id="voice-status" role="status">${escape(voiceStatus(s, call))}</span><button class="button-secondary" data-action="clear-media-focus">Grid view</button></div><div id="voice-grid" class="voice-grid ${layout.focusKey ? 'presentation-layout' : ''}">${layout.tiles.map(tile => voiceTileMarkup(s, tile, voiceTileKey(tile) === layout.focusKey)).join('') || uiHTML`<div class="voice-empty"><h2>No one is in this call yet</h2><p>Join to start talking.</p></div>`}</div><div class="voice-footer"><div id="voice-controls" class="voice-controls">${voiceControlMarkup(s, call)}</div><div id="voice-playback">${s.audioBlocked ? uiHTML`<button class="button-primary" data-action="enable-call-audio">Enable call audio</button>` : ''}</div></div></div>`;
}
export function voiceControlMarkup(s, call) {
  if(activeTimeout(currentServer(s)))return timeoutMarkup(currentServer(s));
  return call.active?.conversationId === s.activeConv ? voiceButtons(call, activeConversation(s), currentServer(s), s.screenCaptureAvailable) : uiHTML`<button class="button-primary" data-action="join-voice" ${call.joining ? 'disabled' : ''}>${icon('phone', 18)}${call.joining ? t('Connecting…') : activeConversation(s)?.type==='stage'&&!hasServerPermission(currentServer(s),'speakOnStage')?t('Listen to stage'):t('Join call')}</button>`;
}
export function voiceButtons(call, conversation, server, screenCaptureAvailable = true) {
  const btn = (name, action, label, active, extra = '') => uiHTML`<button class="icon-button ${active ? 'active' : ''} ${extra}" data-action="${action}" aria-label="${label}" aria-pressed="${Boolean(active)}" title="${label}" ${action === 'mute'&&call.stageListener || action === 'toggle-video' && (call.cameraPending || call.devicePending) || action === 'toggle-screen' && (call.screenPending || call.devicePending) ? 'disabled' : ''}>${icon(name, 20)}</button>`;
  const split = (kind, content, active = false) => uiHTML`<div class="call-control ${active ? 'active' : ''}" data-render-key="call-control-${kind}" role="group" aria-label="${kind === 'speaker' ? t('Audio output') : kind === 'screen' ? t('Screen sharing') : kind === 'camera' ? t('Camera') : t('Microphone')}">${content}<button type="button" class="call-control-menu" data-action="media-menu" data-kind="${kind}" aria-label="${kind === 'screen' ? t('Screen sharing options') : `Choose ${kind}`}" aria-haspopup="true" title="${kind === 'screen' ? t('Screen sharing options') : `Choose ${kind}`}">${icon('chevron',14)}</button></div>`;
  const mediaAllowed = (conversation?.type !== 'stage' || hasServerPermission(server,'speakOnStage')) && (!conversation?.serverId || conversation.allowMedia !== false || hasServerPermission(server, 'manageChannels'));
  return `${split('microphone',btn(call.muted ? 'micOff' : 'mic', 'mute', call.muted ? t('Unmute microphone') : t('Mute microphone'), call.muted),call.muted)}${split('speaker',btn(call.deafened?'headphonesOff':'headphones', 'deafen', call.deafened ? t('Undeafen') : t('Deafen'), call.deafened),call.deafened)}${mediaAllowed&&(!server||hasServerPermission(server,'useVideo'))?split('camera',btn('video','toggle-video',call.video?t('Turn camera off'):t('Turn camera on'),call.video),call.video):''}${screenCaptureAvailable!==false&&mediaAllowed&&(!server||hasServerPermission(server,'shareScreen'))?split('screen',btn('screen','toggle-screen',call.sharing?t('Stop sharing screen'):t('Share screen'),call.sharing),call.sharing):''}${btn('hangup', 'leave-voice', t('Leave call'), false, 'hangup')}`;
}
export function bannerStyle(user) {
  const image=safeImage(user.banner),crop=readCrop(user.bannerCrop);
  const cssImage=image.replace(/[\"'()\\\r\n]/g,char=>`%${char.charCodeAt(0).toString(16).padStart(2,'0')}`);
  return image?`data-artwork-banner style="--artwork-src:url('${escape(cssImage)}');--artwork-x:${crop.x}%;--artwork-y:${crop.y}%;--artwork-zoom:${crop.zoom}"`:`style="background-color:${color(user.accent)}33"`;
}
export function profileIdentity(user) {
  return uiHTML`<div class="profile-username">@${escape(user.username)}${user.pronouns?uiHTML`<span aria-hidden="true"> · </span><span class="profile-pronouns">${escape(user.pronouns)}</span>`:''}</div>`;
}
export function profileDetails(user,server,member) {
  return uiHTML`<div class="profile-bio prose">${markdown(user.bio||t('Every profile has a story. This one is just getting started.'))}</div>${identitySections(user,server,member)}${user.createdAt?uiHTML`<div class="profile-detail">HERE SINCE<strong>${formatMonthYear(user.createdAt)}</strong></div>`:''}`;
}
export function profileMarkup(s, user) {
  const self=user.id===s.user.id,server=currentServer(s),membership=server?.members.find(member=>member.userId===user.id);
  return uiHTML`<div class="profile-banner" ${bannerStyle(user)}></div>${profileAvatarRow(user)}<div class="profile-body">${profileName(user,'h2','modal-title')}${profileIdentity(user)}${profileDetails(user,server,membership)}<button class="button-primary full-width" data-action="${self?'edit-profile':'open-dm'}" data-id="${escape(user.id)}" style="margin-top:25px">${icon(self?'edit':'chat',18)}${self?t('Edit profile'):t('Start a conversation')}</button>${!self?uiHTML`<button class="button-secondary full-width block-profile-button" data-action="block-user" data-id="${escape(user.id)}">${icon('ban',18)}Block user</button>`:''}${membership&&!self&&membership.role!=='owner'&&['moderateMembers','kickMembers','banMembers','timeoutMembers','disconnectMembers'].some(key=>hasServerPermission(server,key))?uiHTML`<button class="button-secondary full-width" style="margin-top:10px" data-action="moderate-member" data-id="${escape(user.id)}">${icon('shield',18)}Moderate member</button>`:''}</div>`;
}
export function settingsMarkup(s,tab,prefs,draft) {
  return settingsShellMarkup({ title: t('Settings'), tabs: ACCOUNT_SETTINGS_TABS, active: tab, action: 'settings-tab', pageId: 'settings-page', support:true, content: settingsPageMarkup(s,tab,prefs,draft) });
}
export function settingsPageMarkup(s,tab,prefs,draft) {
  if(tab==='shortcuts')return shortcutSettingsMarkup(prefs.shortcuts);
  if (tab === 'media') return mediaSettingsMarkup(s.mediaSettings, s.screenCaptureAvailable);
  const isProfile=tab==='profile';
  return `${tab === 'appearance' ? appearanceMarkup(prefs) : tab === 'blocked' ? uiHTML`<h3>Blocked users</h3><p class="field-hint">Blocked users stay hidden in your conversations and shared servers. You cannot exchange direct messages or media while a block is active.</p>${peopleSearchMarkup('blocked')}<div id="blocked-users" aria-live="polite">Loading…</div>` : isProfile ? uiHTML`<form data-form="profile"><div class="settings-layout"><div><label for="profile-name">DISPLAY NAME</label><input id="profile-name" name="displayName" value="${escape(draft.displayName)}" maxlength="32" required><label for="profile-pronouns">PRONOUNS <span style="color:var(--subtle)">· optional</span></label><input id="profile-pronouns" name="pronouns" value="${escape(draft.pronouns)}" maxlength="24" placeholder="A little more you"><label for="profile-bio">ABOUT YOU</label><textarea id="profile-bio" name="bio" maxlength="190" rows="3" placeholder="A thought, a passion, a little personality.">${escape(draft.bio)}</textarea><label for="profile-custom-status">CUSTOM STATUS <span class="field-optional">· optional</span></label><div class="profile-status-field">${statusEmojiEditor(statusEditorValue(draft),'profile-custom-status')}<input id="profile-custom-status" name="customStatus" value="${escape(statusEditorValue(draft).customStatus)}" maxlength="${s.config.maxCustomStatusLength || CONFIG.maxCustomStatusLength}" placeholder="What are you up to?" autocomplete="off"><button type="button" class="button-secondary" data-action="reset-profile-status" aria-label="Clear custom status">Reset</button></div><p class="field-hint">Leave it empty to clear your custom status.</p><p class="field-hint">@${escape(s.user.username)} is your permanent username. Your display name can change.</p></div><aside><div class="profile-card" id="profile-card-content">${profileCard(draft,{editable:true})}</div><p class="field-hint artwork-help">Use the edit controls on your picture or banner. PNG, JPG, WebP or GIF · Up to ${bytes(s.config.maxProfileBytes)}.</p></aside></div><div id="form-error"></div><div class="modal-footer"><button class="button-secondary" type="button" data-action="close-modal">Cancel</button><button class="button-primary" type="submit">Save ${icon('check', 14)}</button></div></form>` : tab === 'preferences' ? preferenceSettingsMarkup(prefs,s.notificationSettings) : uiHTML`<div class="settings-row"><span><strong>@${escape(s.user.username)}</strong><small>Your account is connected to the Nexus server.</small></span>${icon('shield', 20)}</div><div class="account-identity"><label for="account-id">Account ID</label><div class="account-id-row"><input id="account-id" value="${escape(s.user.id)}" readonly><button class="button-secondary" type="button" data-action="copy-account-id">Copy ID</button></div><p class="field-hint">${s.user.badges?.includes('creator')?t('Creator status: Project creator · Linked permanently to this account.'):t('Creator status: This account is not linked as project creator.')}</p></div><div id="account-security-panel">${accountSecurityMarkup(s.accountSecurity,s.securityLoading)}</div><div class="account-actions"><button class="button-secondary" type="button" data-action="logout">${icon('logout',18)}Sign out</button><button class="button-danger" type="button" data-action="delete-account">${icon('trash',18)}Delete account</button></div><p class="client-version"><span>Nexus ${escape(s.clientVersion || s.config.version || '')}</span><span>${escape(CONFIG.projectCredit)}</span></p>`}`;
}
export function artworkEditButton(purpose,kind,label) {
  return uiHTML`<button type="button" class="artwork-edit" data-action="artwork-menu" data-purpose="${escape(purpose)}" data-kind="${escape(kind)}" aria-label="Edit ${escape(t(label))}" title="Edit ${escape(t(label))}">${icon('edit',18)}</button>`;
}
export function profileCard(draft,{editable=false}={}) {
  return uiHTML`<div class="profile-banner ${editable?'artwork-surface':''}" ${bannerStyle(draft)}>${editable?artworkEditButton('profile','banner',t('profile banner')):''}</div>${profileAvatarRow(draft,{editable})}<div class="profile-body">${profileName(draft,'h3')}${profileIdentity(draft)}${profileDetails(draft)}</div>`;
}
export function serverSettingsMarkup(server, draft, imageLimit, rulesLimit) {
  return uiHTML`<form data-form="server-settings" data-id="${escape(server.id)}"><div class="server-editor" id="server-image-preview">${serverImagePreview(draft,{editable:true})}</div><p class="field-hint">PNG, JPG, WebP or GIF, up to ${bytes(imageLimit)} each. Animated GIFs are supported.</p><label for="server-edit-name">Server name</label><input id="server-edit-name" name="name" value="${escape(draft.name)}" minlength="2" maxlength="60" required><label for="server-edit-description">Description</label><textarea id="server-edit-description" name="description" maxlength="180" rows="3">${escape(draft.description)}</textarea><label for="server-rules">Server rules</label><textarea id="server-rules" name="rules" maxlength="${rulesLimit}" rows="5" placeholder="Write the rules for this server.">${escape(draft.rules || '')}</textarea><section class="welcome-channel-settings"><h3>Member welcome messages</h3><label for="welcome-channel">Welcome text channel</label><select id="welcome-channel" name="welcomeChannelId"><option value="">Disabled</option>${(server.channels||[]).filter(channel=>channel.type==='text'&&!channel.private).map(channel=>uiHTML`<option value="${escape(channel.id)}" ${draft.welcomeChannelId===channel.id?'selected':''}>#${escape(channel.name)}</option>`).join('')}</select><p class="field-hint">Optional. A newcomer receives an automatic welcome only when they can view this channel.</p><label id="welcome-icon-label">Welcome icon</label><div id="welcome-icon-picker-root">${welcomeIconPickerMarkup(draft)}</div><label for="join-welcome-message">Join welcome message</label><textarea id="join-welcome-message" name="joinMessage" rows="4" maxlength="2000">${escape(draft.joinMessage||'Welcome {user} to {server}!')}</textarea><p class="field-hint">Use {user}, {server} and {memberCount}. Markdown and #channel references are supported. {user} mentions the new member and opens their profile.</p></section><label for="server-welcome">Empty channel message</label><textarea id="server-welcome" name="welcomeMessage" maxlength="500" rows="3">${escape(draft.welcomeMessage || '')}</textarea><label for="default-notifications">Default message alerts</label><select id="default-notifications" name="defaultNotifications"><option value="all" ${draft.defaultNotifications !== 'mentions' ? 'selected' : ''}>All messages</option><option value="mentions" ${draft.defaultNotifications === 'mentions' ? 'selected' : ''}>Mentions only</option></select><label class="checkbox-row"><input type="checkbox" name="publicListing" ${draft.publicListing ? 'checked' : ''}><span>List this server in discovery<small>Signed-in users can see its name, images and rules and join without an invitation.</small></span></label><div id="form-error"></div><div class="modal-footer settings-actions">${server.role==='owner'?uiHTML`<button type="button" class="button-danger compact-delete" data-action="delete-server" data-id="${escape(server.id)}" aria-label="Delete server" title="Delete server">${icon('trash',18)}<span>Delete server</span></button>`:''}<span class="action-spacer" aria-hidden="true"></span><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button type="submit" class="button-primary">Save changes</button></div></form>`;
}
export function serverImagePreview(draft,{editable=false,verified=false}={}) {
  return uiHTML`<div class="server-editor-banner ${editable?'artwork-surface':''}" ${bannerStyle(draft)}>${editable?artworkEditButton('server','banner',t('server banner')):''}</div><div class="server-editor-identity">${editable?uiHTML`<div class="server-icon-editor artwork-surface">${serverAvatar(draft)}${artworkEditButton('server','icon',t('server icon'))}</div>`:serverAvatar(draft)}${verified?uiHTML`<span class="server-reader-name"><strong>${escape(draft.name)}</strong>${serverBadgeMarkup(draft,{compact:true})}</span>`:uiHTML`<strong>${escape(draft.name)}</strong>`}</div>`;
}

export function serverMarkdown(s,text,server=currentServer(s),{inline=false,interactive=true,userOverride=null,document=false,expressions=[]}={}) {
  const options={interactive,resolveEmoji:id=>[...expressions,...(server?.expressions||[])].find(item=>item.id===id),...(document?{maxLength:32000}:{}),resolveChannel:channelResolver(server,{interactive}),resolveMention:username=>{
    if(username==='everyone'&&server||username==='here'&&activeConversation(s)?.peerId)return {group:true,label:username};
    const user=(userOverride?.username?.toLowerCase()===username?userOverride:null)||s.users?.find(user=>user.username.toLowerCase()===username);return user?{id:user.id,label:user.displayName}:null;
  }};
  return (inline?inlineMarkdown:formatMarkdown)(text,options);
}
export function mentionMarkup(s,text,expressions=[]) {return serverMarkdown(s,text,currentServer(s),{expressions});}

export function pinnedMarkup() {return '';}
export function forumBoardMarkup(s) {
  const channel=activeConversation(s),layout=s.forumLayout||'grid';
  return uiHTML`${chatHeader(s,channel.name,{topic:channel.topic})}${timeoutMarkup(currentServer(s))}<div class="collection-toolbar"><div><strong>Forum</strong><small>Start or reply to posts.</small></div><div class="collection-controls"><div class="view-switch" role="group" aria-label="Forum layout"><button data-action="forum-layout" data-layout="grid" aria-pressed="${layout!=='list'}" aria-label="Grid view">${icon('grid',20)}</button><button data-action="forum-layout" data-layout="list" aria-pressed="${layout==='list'}" aria-label="List view">${icon('list',20)}</button></div>${canWrite(s)?uiHTML`<button class="button-primary compact-action" data-action="forum-post" aria-label="New post">${icon('plus',20)}<span>New post</span></button>`:uiHTML`<span class="read-only-label">Read-only forum</span>`}</div></div><div class="message-scroll forum-scroll" id="message-scroll" tabindex="0" aria-label="Forum posts">${channel.cover?uiHTML`<button class="forum-cover" data-action="view-channel-cover" aria-label="Open forum cover"><img src="${escape(channel.cover)}" style="${cropStyle(channel.coverCrop)}" alt="" draggable="false"></button>`:''}<div id="message-list">${s.loadingMessages?uiHTML`<p class="field-hint">Loading posts…</p>`:forumMarkup(s)}</div></div>`;
}
export function forumMarkup(s) {
  return uiHTML`<div class="forum-topics ${s.forumLayout==='list'?'list':'grid'}">${s.hasMore?uiHTML`<button class="load-earlier" data-action="load-earlier">Load earlier posts</button>`:''}${s.messages.map(message=>{
    const coverIndex=(message.attachments||[]).findIndex(file=>/^image\/|^video\//.test(file.type||'')),cover=message.attachments?.[coverIndex],user=userFor(s,message.authorId);
    return uiHTML`<article class="forum-topic" id="topic-${escape(message.id)}" data-message="${escape(message.id)}" tabindex="0" aria-label="Forum post options">${cover&&!spoilerRevealed(s,message,coverIndex)?uiHTML`<button class="forum-topic-cover image-spoiler compact-spoiler" data-action="reveal-image" data-id="${escape(message.id)}" data-index="${coverIndex}" aria-label="Spoiler post image. Tap to reveal">${icon('eyeOff',24)}<small>Spoiler</small></button>`:cover?uiHTML`<button class="forum-topic-cover" data-action="open-thread" data-id="${escape(message.id)}" aria-label="Open post ${escape(message.text.split('\n')[0]||'with attachment')}">${cover.type?.startsWith('video/')?inlineVideoContents(cover):uiHTML`<img src="${escape(cover.url)}" ${motionImageAttributes(cover)} style="${cropStyle(cover.previewCrop)}" alt="" loading="lazy" decoding="async" draggable="false">`}</button>`:uiHTML`<button class="forum-topic-symbol" data-action="open-thread" data-id="${escape(message.id)}" aria-label="Open post">${icon('chat',28)}</button>`}<button class="forum-topic-copy" data-action="open-thread" data-id="${escape(message.id)}"><strong>${serverMarkdown(s,message.text.split('\n')[0]||t('A post with attachments'),currentServer(s),{inline:true,interactive:false,expressions:message.expressions||[]})}</strong><small>${escape(user.displayName)} · ${formatDate(message.createdAt)} · ${message.replyCount||0} replies${message.attachments?.length?` · ${message.attachments.length} attachments`:''}</small></button></article>`;
  }).join('')||uiHTML`<div class="empty-state"><h2>No posts yet</h2><p>Create a post to start a conversation.</p></div>`}</div>`;
}
export function profileName(user,tag='h2',id='') {
  return uiHTML`<div class="profile-name-line"><${tag}${id?` id="${escape(id)}"`:''} data-user-name="${escape(user.id)}">${escape(user.displayName)}</${tag}>${badgesMarkup(user)}</div>`;
}
export function identitySections(user,server,member) {
  const roles=(server?.roles || []).some(role=>member?.roleIds?.includes(role.id)) || member?.role==='owner';
  return roles?uiHTML`<section class="profile-identity-section"><h3>Server roles</h3>${rolesMarkup(server,member)}</section>`:'';
}
export function appearanceMarkup(prefs) {
  const selectedMode = normalizeColorMode(prefs.colorMode);
  const options = Object.entries(COLOR_MODES).map(([key, mode]) => {
    const selected = selectedMode === key;
    return uiHTML`<button type="button" class="color-mode-option ${selected ? 'selected' : ''}" data-action="set-color-mode" data-color-mode="${key}" aria-pressed="${selected}">
      <span class="color-mode-preview" data-preview-mode="${key}" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="color-mode-label"><strong>${t(mode.name)}</strong>${icon('check', 18)}</span>
    </button>`;
  }).join('');
  return uiHTML`<section aria-labelledby="color-mode-title"><h3 id="color-mode-title">Color mode</h3><p class="field-hint">Use a dark or light interface. Both modes use the original Nexus accent.</p><div class="color-mode-options" role="group" aria-labelledby="color-mode-title">${options}</div><p class="field-hint">Applied immediately and synced with your account. Offline changes sync when the connection returns.</p></section>${themeOptionsMarkup(prefs.theme || 'nexus')}`;
}

export function timeoutMarkup(server) {
  const entry=activeTimeout(server);if(!entry)return '';
  return uiHTML`<div class="moderation-notice" role="status">${icon('micOff',20)}<div tabindex="0" aria-label="Server mute details"><strong>You are muted in this server</strong><span>Messages, voice and stage are unavailable for <time data-moderation-countdown="${entry.expiresAt ?? ''}">${remainingTime(entry.expiresAt)}</time>.</span>${entry.reason?uiHTML`<small>Reason: ${escape(entry.reason)}</small>`:''}</div></div>`;
}

export function rulesMarkup(server) {
  const sections=[];
  const content=markdown(server.rules || t('The owner has not added rules yet.')).replace(/<h([123])>(.*?)<\/h\1>/g,(match,level,title)=>{
    const id=`rules-section-${sections.length}`;sections.push({id,title:title.replace(/<[^>]*>/g,'')});return uiHTML`<h${level} id="${id}">${title}</h${level}>`;
  });
  return uiHTML`<header class="rules-heading">${serverAvatar(server)}<div><h2 id="modal-title">Server rules</h2><p class="modal-description">${escape(server.name)}</p></div></header><div class="rules-reader">${sections.length>1?uiHTML`<details class="rules-sections" open><summary>Sections</summary><nav aria-label="Rule sections">${sections.map(section=>uiHTML`<button data-action="rules-section" data-id="${section.id}">${section.title}</button>`).join('')}</nav></details>`:''}<div class="rules-content" tabindex="0" aria-label="Server rules"><article class="server-rules prose">${content}</article></div></div>`;
}
