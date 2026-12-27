import { expandDirectory } from './role-display.js';
import { ShareScreen } from './share-screen.js';
import {shortcutBindings,shortcutLabel} from './shortcut-model.js';
import {KeyboardShortcuts,shortcutSettingsContent} from './shortcuts.js';
import { revealSidebarSelection } from './navigation.js';
import { configureLocale, html as uiHTML, t, normalizeLanguage, normalizeTimeFormat } from './i18n.js';
import { createSettingsSearch } from './settings-search.js';
import { formatDateTime } from './date-time.js';
import {ReactionDirectory,reactionDialogMarkup,reactionPeopleMarkup,reactionOptionsMarkup} from './reactions.js';
import { blockedResultsMarkup,moderationResultsMarkup } from './people-settings.js';
import { applyTheme,applyScrollbarVisibility } from './themes.js';
import { channelTopicMarkup, rulesDialogMarkup, scrollToRuleSection, JoinRuleReader } from './community-views.js';
import { channelMentionMatch,channelSuggestions,channelSlug } from './channel-links.js';
import { memberResultsMarkup } from './member-settings.js';
import { MessageCooldowns, cooldownLabel } from './message-cooldowns.js';
import { MediaDiagnostics } from './media-diagnostics.js';
import { createSettingsNavigation, syncSettingsNavigation } from './settings-navigation.js';
import { contextMenuModel, contextMenuMarkup, resolveContextTarget, CONTEXT_MENU_CONFIG } from './context-menu.js';
import { auditEntryMarkup } from './audit.js';
import { authScreenMarkup, accountSecurityMarkup, recoveryEmailFormMarkup, recoveryCodesFormMarkup, recoveryCodesMarkup, readRecoveryFragment, SECURITY_UI_CONFIG } from './security-ui.js';
import { ClientUpdates, CLIENT_METADATA } from './client-update.js';
import { ReleaseAnnouncements, releaseNotesMarkup } from './release-announcements.js';
import { DiscoverySearch } from './discovery.js';
import { Tooltips } from './tooltips.js';
import { CHAT_CONFIG, CHANNEL_TYPES, isVoice, isForum, isCollection, mentionMatch, uploadFile, normalizeUsernameQuery } from './chat-tools.js';
import { activeTimeout, remainingTime } from './moderation.js';
import { CONFIG } from './config.js';
import { syncMarkup } from './dom.js';
import { AnimatedMedia, motionImageAttributes } from './animated-media.js';
import { ChatScroll, showLatest } from './chat-scroll.js';
import { ComposerSizer, enterSendsMessage } from './composer-layout.js';
import { canDismissModal } from './modal-policy.js';
import { PreferenceSync, SYNC_DEFAULTS, enforcePreferences } from './preferences.js';
import { Notices } from './notices.js';
import { installGestures } from './gestures.js';
import { ArtworkEditor, cropStyle, readCrop } from './artwork.js';
import { SelectMenus } from './select-menus.js';
import { orderedRoles } from './role-display.js';
import { SidebarResize, memberPanelEnabled } from './layout.js';
import { NoticeLayout, ViewportLayout, overlayBounds } from './viewport.js';
import { BrowserNotifications, conversationIsInFocus, messageWantsAlert, messageIsOwn } from './notifications.js';
import { attachmentMenuMarkup, chooseAttachment, installComposerInteractions } from './composer-interactions.js';
import { finishStartup } from './startup.js';
import { NAVIGATION_CONFIG, validChannelHistory, lastServerChannel, readNavigation, saveNavigation } from './navigation.js';
import { VoiceSnapshots } from './voice-state.js';
import { ImageViewer } from './image-viewer.js';
import { applyColorMode, normalizeColorMode } from './appearance.js';
import { statusEmojiMarkup } from './status-emoji.js';
import { expressionPicker, expressionLibrary, serverEmoji, stickerGrid,updateExpressionRail,revealPickerSelection } from './expressions.js';
import { InlineVideoPreviews } from './inline-video.js';
import { EMOJI_SEARCH_CONFIG, emojiPicker, emojiGrid, searchEmoji, emojiCategories, searchGiphy, lookupGiphyStill } from './pickers.js';
import { icon, nexusLogo } from './icons.js';
import { NexusCall } from './rtc.js';
import { MediaPreferences, MEDIA_DEFAULTS, mediaError } from './media-devices.js';
import { PARTICIPANT_AUDIO_CONFIG } from './participant-audio.js';
import { deviceOptionsMarkup, mediaMenuMarkup, participantMenuMarkup, syncParticipantAudioControls, qualitySummary } from './media-ui.js';
import { NexusSounds } from './sounds.js';
import * as UI from './ui.js';
import * as CommunityUI from './community-ui.js';
import { NexusMediaView, toggleMediaFullscreen } from './media-view.js';
import { CallPreview, placeCallDock } from './call-preview.js';
import { AppInstall, installGuideMarkup } from './app-install.js';
import { CallWindow } from './call-window.js';

// Account preferences sync with the server; device layout and unsent drafts stay local.
const composerSizer = new ComposerSizer();
const desktopEnter = enterSendsMessage();
document.documentElement.dataset.messageEnter = desktopEnter ? 'send' : 'newline';
const DEFAULT_PREFERENCES = { ...SYNC_DEFAULTS, members: false, notifications: true, collapsedCategories: {}, voiceMembers: false, voiceMembersChosen: false };
const $ = selector => document.querySelector(selector);
const e = UI.escape;
const settingsNavigation = createSettingsNavigation($('#modal-root'), { beforeOpen: () => { closePopover(); tooltips.hide(); } });
const settingsSearch = createSettingsSearch($('#modal-root'), {navigate:tab=>{const button=[...$('#modal-root').querySelectorAll('[data-settings-key]')].find(item=>item.dataset.settingsKey===tab);button?.click();},onSelect:()=>settingsNavigation.close(),getExtraEntries:(scope,tabs)=>scope==='server-settings'?(state.config.permissionDefinitions||[]).flatMap(item=>/^[a-zA-Z]+$/.test(item.key)?tabs.filter(([tab])=>tab==='roles'||tab==='permissions'&&item.defaultEnabled).map(([tab,title])=>({tab,title,label:item.label,keywords:[item.description,item.group,t(item.description),t(item.group)].join(' '),selector:'[data-'+(tab==='permissions'?'default':'role')+'-permission='+item.key+']'})):[]):[]});
const readLocal = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
let preferences = enforcePreferences({ ...DEFAULT_PREFERENCES, ...readLocal(CONFIG.preferencesKey, {}), notifications:true });
// Retired density choices must not change the shared message layout.
delete preferences.compact;
configureLocale(preferences);
let localeRefreshQueued=false;
let state = {
  clientVersion: CLIENT_METADATA.version,
  screenCaptureAvailable: Boolean(navigator.mediaDevices?.getDisplayMedia || navigator.mediaDevices?.getUserMedia && navigator.mediaDevices?.enumerateDevices), user: null, users: [], blockedIds: [], servers: [], dms: [], voice: [], config: { ...CONFIG },
  forumLayout:preferences.forumLayout, revealedSpoilers:new Set(), collectionLayout: preferences.mediaLayout, lastDM: null, lastChannels: {}, activeThread: null, historyWindow: false, pins: [], collapsedCategories: preferences.collapsedCategories, activeServer: null, activeConv: null, view: 'home', homeTab: 'inbox', messages: [], hasMore: false,
  loadingMessages: false, discovery: [], discoveryLoading: false, discoveryError: false, mediaFocus: null, mediaSources: {}, audioBlocked: false, connected: false, sending: false, pending: [], replyTo: null,
};
let socket = null;
let followChat = true;
let unreadBelow = 0;
const settingsScroll = new Map();
const serverSettingsScroll = new Map();
let modalDirty = false;
let profileDirty = false;
let serverGeneralDirty = false;
let serverPoliciesDirty = false;
let roleDirty = false;
let memberRoleDrafts = {};
let composerResizeObserver;
let gifCatalog = [];
let gifRequest;
let gifSearchTimer;
let gifRevision = 0;
let gifPage = { query: '', nextOffset: 0, hasMore: false };
let popoverAnchor = null;
let popoverWidth = 205;
let popoverResizeObserver;
let reconnectTimer;
let connectionNoticeActive = false;
let connectionNoticeNode = null;
let activityAt = Date.now();
let lastActivitySent = 0;
let draggedItem = null;
let imageUploads = 0;
let imageUploadController;
const attachmentNodes = new WeakMap();
let messageRevision = 0;
let workspaceQueue = Promise.resolve();
let modalType = '';
let modalPreviousFocus = null;
let profileDraft = null;
let profileUploadKind = 'avatar';
let serverDraft = null;
let serverUploadKind = 'icon';
let serverSettingsTab = 'general';
let serverChildReturnTab = null;
let roleDraft = null;
let serverMemberId = null;
let memberSearch={query:'',page:0};
let blockedDirectory={userId:null,users:[],query:'',offset:0};
let moderationDirectory={serverId:null,query:'',kind:'',offset:0};
let moderationSearchTimer=0,moderationSearchRevision=0;
let discoveryUpdatedAt = 0;
let previousCallId = null;
let settingsTab = 'profile';
let securityRevision = 0;
let recoveryProof = null;
let displayedRecoveryCodes = [];
let contextSelection = null;
let notificationConversation = null;
let incomingCall = null;
let searchResults = [];
let searchRevision = 0;
let dmContactsPage = { users: [], cursor: null };
let searchTimer;
let lastTyping = 0;
const typingUsers = new Map();
const getCall = () => call;
const mediaPreferences = new MediaPreferences({
  storage: (() => { try { return localStorage; } catch { return null; } })(),
  onApply: async (next, previous, { keys }) => {
    if (keys.includes('speakerId')) await mediaView.output.setDevice(next.speakerId);
    else {
      if (keys.includes('microphoneId') && !call.active) await mediaPreferences.prepare('microphone', next);
      if (keys.includes('cameraId') && !call.video) await mediaPreferences.prepare('camera', next);
      await call.applyMediaPreferences(next, previous);
    }
  },
  onChange: snapshot => { state.mediaSettings = snapshot; refreshMediaControls(); },
});
state.mediaSettings = mediaPreferences.snapshot();
const voiceSnapshots=new VoiceSnapshots();
const call = new NexusCall({
  getSocket:()=>socket,getConfig:()=>state.config,
  getMediaSettings:()=>mediaPreferences.preferences,
  getMediaAllowed:(conversationId,kind='camera')=>{
    const server=state.servers.find(server=>server.channels.some(channel=>channel.id===conversationId)),channel=server?.channels.find(channel=>channel.id===conversationId);
    return !server || (channel.type!=='stage'||UI.hasServerPermission(server,'speakOnStage')) && (channel.allowMedia!==false||UI.hasServerPermission(server,'manageChannels')) && UI.hasServerPermission(server,kind==='screen'?'shareScreen':'useVideo');
  },
  getCanSpeak:conversationId=>{const server=state.servers.find(server=>server.channels.some(channel=>channel.id===conversationId)),channel=server?.channels.find(channel=>channel.id===conversationId);return !server||UI.hasServerPermission(server,'speak')&&(channel.type!=='stage'||UI.hasServerPermission(server,'speakOnStage'));},
  onAudioState:value=>{if(state.user)try{localStorage.setItem(`${CONFIG.audioStatePrefix}${state.user.id}`,JSON.stringify(value));}catch{/* Device choices can work without storage. */}},
  onParticipants:payload=>receiveVoiceState(payload,false),
  getPeerAllowed:userId=>!state.blockedIds.includes(userId),onChange:()=>renderCall(),onIncoming:payload=>showIncomingCall(payload),onError:message=>toast(message,true)
});
const sounds = new NexusSounds({ getSettings: () => preferences, isQuiet: () => call.deafened || state.user?.preferredStatus === 'dnd' || state.user?.status === 'dnd', isFeedbackQuiet: () => state.user?.preferredStatus === 'dnd' || state.user?.status === 'dnd' });
const mediaView = new NexusMediaView({ getState: () => ({ ...state, socketId: socket?.id }), getCall: () => call, getSocketId: () => socket?.id, getRoot: () => $('#main'), getMediaRoot: () => $('#media-root'), storage: (() => { try { return localStorage; } catch { return null; } })(), onOutputError: message => toast(message, true), onPlaybackBlocked: blocked => { state.audioBlocked = blocked; if (state.view === 'voice') mediaView.update(); } });
const mediaDiagnostics = new MediaDiagnostics({
  getRoot:()=>modalType==='settings'&&settingsTab==='media'?$('#media-settings'):null,
  getPreferences:()=>mediaPreferences.preferences,getInputStream:()=>call.localStream,
  getOutputs:()=>[...$('#media-root')?.querySelectorAll('audio')||[]].map(audio=>({key:`output:${audio.dataset.audioPeer}`,stream:audio.srcObject,muted:audio.muted||audio.paused||audio.volume===0||call.deafened})),
  refreshDevices:()=>mediaPreferences.refresh(),
});
window.addEventListener('focus',()=>{if(state.user)mediaPreferences.refresh().catch(()=>{});});
const callPreview = new CallPreview({ getState:()=>state, getCall:()=>call, getSocketId:()=>socket?.id, getRoot:()=>$('#call-preview'), onChange:()=>renderDock() });
const callWindow = new CallWindow({getState:()=>state,getCall:()=>call,getSocketId:()=>socket?.id,getAppearance:()=>preferences,getLabel:()=>UI.conversationName(state,call.active?.conversationId),onAction:handleFloatingCallAction,onError:message=>toast(message,true),onChange:value=>{state.callWindow=value;for(const button of document.querySelectorAll('.floating-call-button')){button.classList.toggle('active',value.open);button.setAttribute('aria-pressed',String(value.open));button.setAttribute('aria-label',value.open?t('Close floating call'):t('Open floating call'));button.title=value.open?t('Close floating call'):t('Open floating call');}}});
const appInstall = new AppInstall({onChange:value=>{state.appInstallation=value;if(state.user)syncMarkup($('#workspace-nav'),UI.renderNavigation(state));}});
appInstall.start();
const panels=new SidebarResize({getPreferences:()=>preferences,onSave:()=>savePreferences()});
const joinRuleReader=new JoinRuleReader(()=>$('#modal-root .rules-dialog'));
let joinPreview=null;
const reactionDirectory=new ReactionDirectory({request,getAccountId:()=>state.user?.id,isOpen:()=>modalType==='reactions',
  onResult:(result,view)=>{for(const user of result.users){const index=state.users.findIndex(item=>item.id===user.id);if(index<0)state.users.push(user);else state.users[index]={...state.users[index],...user};}const root=$('#reaction-people');if(root){const key=view.emoji+'/'+view.offset,reset=root.dataset.reactionPage!==key;syncMarkup(root,reactionPeopleMarkup(result));if(reset)root.querySelector('.reaction-person-list')?.scrollTo(0,0);root.dataset.reactionPage=key;}const filter=$('#reaction-emoji-filter');if(filter){const message=messageForUI(view.messageId),holder=filter.closest('[data-reaction-expressions]');if(holder)holder.dataset.reactionExpressions=JSON.stringify(message?.expressions||[]);syncMarkup(filter,reactionOptionsMarkup(message,view.emoji));filter.value=view.emoji;selectMenus.sync(filter);}},
  onLoading:busy=>{const root=$('#reaction-people');if(root){root.setAttribute('aria-busy',String(busy));for(const button of root.querySelectorAll('[data-action=reaction-page]')){if(busy){button.dataset.wasDisabled=String(button.disabled);button.disabled=true;}else if(button.dataset.wasDisabled!==undefined){button.disabled=button.dataset.wasDisabled==='true';delete button.dataset.wasDisabled;}}}},
  onError:error=>{const root=$('#reaction-people');if(root)syncMarkup(root,uiHTML`<p class="field-hint" role="alert">${e(error.message||t('Could not load reactions.'))}</p><button class="button-secondary" data-action="retry-reactions">Try again</button>`);}
});
function showReactions(messageId,emoji) {const message=messageForUI(messageId);emoji ||= message?.reactions?.[0]?.emoji;if(!message||!emoji)return false;showModal(reactionDialogMarkup(message,emoji),{type:'reactions'});reactionDirectory.open(messageId,emoji);return true;}

const imageViewer=new ImageViewer({getState:()=>state,showModal,request,toast,escape:e,canDownload:file=>UI.canDownload(state,file),getVideoPreferences:()=>({volume:preferences.videoVolume,muted:preferences.videoMuted}),onVideoPreferences:value=>{preferences.videoVolume=value.volume;preferences.videoMuted=value.muted;persistLocalPreferences();preferenceSync.queue({videoVolume:value.volume,videoMuted:value.muted});}});
const messageCooldowns=new MessageCooldowns({onChange:()=>updateComposerLimit()});
const noticeLayout=new NoticeLayout($('#toasts'),$('#app'));
const notices=new Notices($('#toasts'));
const browserNotifications=new BrowserNotifications({request,getPreferences:()=>preferences,isQuiet:()=>state.user?.preferredStatus==='dnd'||state.user?.status==='dnd',
  storage:(()=>{try{return localStorage;}catch{return null;}})(),
  onEnabled:()=>{preferences.notifications=true;savePreferences();refreshSettingsControls();},
  onChange:value=>{state.notificationSettings=value;refreshSettingsControls();},onOpen:openNotificationConversation,
});
const clientUpdates = new ClientUpdates({ onUpdate: () => {
  if (canRefreshClient()) location.reload();
  else notices.show(t('A new Nexus version is ready.'), false, { duration: 0, action: { name: 'reload-client', label: t('Reload') } });
} });
function canRefreshClient() { return !document.hidden && Boolean(state.user) && !call.active && !call.joining && !modalType && !state.sending && !state.pending.length && !imageUploads && document.activeElement?.id !== 'message-input' && !($('#message-input')?.value || ''); }
const artworkEditor=new ArtworkEditor();
const selectMenus=new SelectMenus($('#modal-root'),{extraRoots:[$('#popover-root')]});
const shareScreen=new ShareScreen({call,show:showModal,close:()=>closeModal(false,true),selectMenus,onError:message=>toast(message,true)});

const tooltips=new Tooltips();
const inlineVideos=new InlineVideoPreviews();
const animatedMedia=new AnimatedMedia({motion:preferences.motion!==false,providerStill:source=>lookupGiphyStill({key:state.config.giphyApiKey,source})});
const discoverySearch=new DiscoverySearch({request,onChange:()=>{if(modalType==='search:discovery')syncMarkup($('#search-results'),UI.discoverySearchMarkup(discoverySearch));}});
const chatScroll=new ChatScroll({getFollow:()=>followChat,setFollow:value=>{followChat=value;if(value)unreadBelow=0;},getHistory:()=>state.historyWindow,motion:()=>preferences.motion!==false&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches,onChange:()=>{updateScrollButton();if(UI.activeConversation(state)?.unread)markRead(state.activeConv);}});
const preferenceSync=new PreferenceSync({request,onApply:values=>{Object.assign(preferences,values);persistLocalPreferences();applyPreferences();refreshSettingsControls();releaseAnnouncements.check();},onStatus:()=>{}});

const releaseAnnouncements=new ReleaseAnnouncements({
  getSession:()=>({userId:state.user?.id,version:state.clientVersion||state.config.version,preferences}),
  canShow:()=>Boolean(state.user&&state.connected&&!document.hidden&&!$('#auth-screen')&&!$('#app').inert&&!modalType&&!call.active&&!call.joining&&!state.sending&&!state.pending.length&&!imageUploads&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]')&&!$('#popover-root').children.length&&!($('#message-input')?.value||'').trim()),
  load:()=>request('/release-notes.json?build='+encodeURIComponent(CLIENT_METADATA.buildId),{cache:'no-store'}),
  show:notes=>{showModal(releaseNotesMarkup(notes),{type:'release-notes'});return true;},
  markSeen:version=>{preferences.seenReleaseVersion=version;savePreferences();preferenceSync.flush();},
});
const keyboardShortcuts=new KeyboardShortcuts({getOverrides:()=>preferences.shortcuts||{},canRun:()=>Boolean(state.user&&!modalType&&!$('#app').inert),onChange:values=>{if(values!==null){preferences.shortcuts=values;savePreferences();}if($('#shortcut-settings'))syncMarkup($('#shortcut-settings'),shortcutSettingsContent(preferences.shortcuts,$('#shortcut-search')?.value||''));},run:async action=>{
 const click=key=>{const button=[...document.querySelectorAll('[data-action='+key+']')].find(item=>!item.disabled&&item.getClientRects().length);button?.click();};
 if(action==='search'){showSearch();return;}if(action==='settings'){showSettings();return;}if(action==='shortcuts'){showSettings('shortcuts');return;}
 if(action==='composer'){$('#message-input')?.focus();return;}
 if(action==='messages'){state.homeTab='inbox';selectHome();return;}if(action==='servers'){state.homeTab='spaces';selectHome();return;}
 if(action==='previousChannel'||action==='nextChannel'){const channels=UI.currentServer(state)?.channels||state.dms,at=channels.findIndex(channel=>channel.id===state.activeConv),next=channels[(at+(action==='nextChannel'?1:-1)+channels.length)%channels.length];if(next)await selectConversation(next.id,{autoJoin:false});return;}
 const actions={emoji:'emoji',latest:'scroll-bottom',pins:'pinned',sidebar:'toggle-sidebar',members:'toggle-members',microphone:'mute',deafen:'deafen',camera:'toggle-video',screen:'toggle-screen',returnCall:'return-to-call',disconnect:'leave-voice',newMessage:'new-dm'};if(actions[action])click(actions[action]);
}});
window.addEventListener('focus',()=>releaseAnnouncements.check());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)releaseAnnouncements.check();});

// Browsers permit audio after a deliberate user gesture. Never queue surprise audio.
for (const eventName of ['pointerdown', 'keydown']) document.addEventListener(eventName, () => {
  if (preferences.sounds) sounds.unlock();
}, { capture: true, passive: true });

function persistLocalPreferences() {
  try { const value=JSON.stringify(preferences);if(localStorage.getItem(CONFIG.preferencesKey)!==value)localStorage.setItem(CONFIG.preferencesKey,value); } catch { /* Browser storage is optional. */ }
}
function savePreferences() {
  persistLocalPreferences();applyPreferences();preferenceSync.queue(preferences);
  if (!preferences.sounds || !Number(preferences.soundVolume)) sounds.stopAll();
}
function refreshLocaleUI() {
  localeRefreshQueued=false;
  if(!state.user)return;
  const input=$('#message-input'),draft=input?.value,selection=input?[input.selectionStart,input.selectionEnd]:null;
  const modal=$('#modal-root'),content=modal.querySelector('.modal-content');
  const controls=[...modal.querySelectorAll('input,textarea,select')].map(node=>({id:node.id,name:node.name,value:node.value,checked:node.checked,selection:node.tagName==='TEXTAREA'?[node.selectionStart,node.selectionEnd]:null}));
  const page=modal.querySelector('[data-settings-page]'),scroll=page?.scrollTop||0,active=document.activeElement,focusId=active?.id,triggerId=active?.dataset?.selectTrigger;
  selectMenus.close();tooltips.hide();closePopover();
  renderAll({preservePosition:true});
  if(state.view==='voice'){
    const header=$('#main > .chat-header');if(header){const template=document.createElement('template');template.innerHTML=UI.chatHeader(state,UI.conversationName(state),{dm:Boolean(UI.activeConversation(state)?.peerId),voice:true});syncMarkup(header,template.content.firstElementChild.innerHTML);}
    const grid=$('#main [data-action=clear-media-focus]');if(grid)grid.textContent=t('Grid view');
  }
  callWindow.update();
  if(draft!==undefined&&$('#message-input')){$('#message-input').value=draft;if(selection)$('#message-input').setSelectionRange(...selection);resizeInput();}
  if(content&&['settings','server-settings','channel-settings'].includes(modalType)){
    // Reconcile labels while retaining unsaved values, the selected panel and scroll.
    const selected=modal.querySelector('[data-settings-shell]')?.dataset.settingsActive;
    const markup=modalType==='settings'?UI.settingsMarkup(state,settingsTab,preferences,profileDraft):modalType==='server-settings'?CommunityUI.serverAdminMarkup(state,UI.currentServer(state),serverDraft,serverSettingsTab,roleDraft,serverMemberId,memberRoleDrafts,false,memberSearch):(()=>{const server=state.servers.find(item=>item.channels.some(channel=>channel.id===modal.querySelector('[data-form=channel-settings]')?.dataset.id));return server?CommunityUI.channelSettingsMarkup(server,server.channels.find(channel=>channel.id===modal.querySelector('[data-form=channel-settings]')?.dataset.id)):null;})();
    if(markup){syncMarkup(content,markup);if(selected)syncSettingsNavigation(modal,selected);for(const saved of controls){const node=saved.id?modal.querySelector('#'+CSS.escape(saved.id)):saved.name?[...modal.querySelectorAll('[name]')].find(item=>item.name===saved.name&&item.value===saved.value):null;if(!node)continue;if(node.tagName!=='SELECT'||[...node.options].some(option=>option.value===saved.value))node.value=saved.value;if(['checkbox','radio'].includes(node.type))node.checked=saved.checked;if(saved.selection)node.setSelectionRange(...saved.selection);}selectMenus.enhance();for(const select of modal.querySelectorAll('select'))selectMenus.sync(select);settingsNavigation.refresh();settingsSearch.refresh();if(modal.querySelector('[data-settings-page]'))modal.querySelector('[data-settings-page]').scrollTop=scroll;}
  }
  if(modalType==='release-notes'&&content&&releaseAnnouncements.notes){const offset=content.scrollTop;syncMarkup(content,releaseNotesMarkup(releaseAnnouncements.notes));content.scrollTop=offset;}
  const focused=triggerId?modal.querySelector('[data-select-trigger="'+CSS.escape(triggerId)+'"]'):focusId?document.getElementById(focusId):active?.isConnected?active:null;focused?.focus({preventScroll:true});
  refreshSettingsControls();
}
function applyPreferences() {
  imageViewer.videoControls?.setPreferences({volume:preferences.videoVolume,muted:preferences.videoMuted});
  state.shortcuts=preferences.shortcuts;const searchHint=$('.navigation-search kbd');if(searchHint){const label=shortcutLabel(shortcutBindings(preferences.shortcuts).search);searchHint.textContent=label;searchHint.hidden=!label;}
  if(configureLocale(preferences)&&!localeRefreshQueued){localeRefreshQueued=true;queueMicrotask(refreshLocaleUI);}
  applyTheme(preferences.theme);applyScrollbarVisibility(preferences.showScrollbars);
  preferences=enforcePreferences({...preferences,notifications:true});
  document.body.classList.toggle('hide-message-times',preferences.showMessageTimestamps===false);
  const composerInput=$('#message-input');if(composerInput)composerInput.spellcheck=preferences.spellcheck!==false;
  renderTyping();
  if(document.documentElement.dataset.colorMode!==preferences.colorMode)applyColorMode(preferences.colorMode);
  document.body.classList.toggle('reduce-motion', preferences.motion === false);
  document.body.classList.toggle('gestures-enabled',preferences.gestures!==false);
  animatedMedia.setMotion(preferences.motion!==false);
  callWindow.appearance();
  const showMembers=Boolean(state.activeConv)&&memberPanelEnabled(state.view,preferences);
  $('#app').classList.toggle('no-members',!showMembers);
  if(!showMembers)$('#app').classList.remove('show-members');
  state.collectionLayout=preferences.mediaLayout;state.forumLayout=preferences.forumLayout;panels.apply();
  if(isForum(UI.activeConversation(state))&&!state.activeThread){const list=$('.forum-topics');if(list){list.classList.toggle('grid',preferences.forumLayout!=='list');list.classList.toggle('list',preferences.forumLayout==='list');}for(const node of document.querySelectorAll('[data-action=forum-layout]'))node.setAttribute('aria-pressed',String(node.dataset.layout===preferences.forumLayout));}
  if(UI.activeConversation(state)?.type==='media'){const list=$('#message-list');list?.classList.toggle('list',preferences.mediaLayout==='list');$('#message-scroll')?.classList.toggle('list-layout',preferences.mediaLayout==='list');for(const node of document.querySelectorAll('[data-action=collection-layout]'))node.setAttribute('aria-pressed',String(node.dataset.layout===preferences.mediaLayout));}
  if (!preferences.sounds || !Number(preferences.soundVolume)) sounds.stopAll();
  browserNotifications.quiet();
}
function refreshSettingsControls() {
  if($('#shortcut-settings')&&!keyboardShortcuts.recording)syncMarkup($('#shortcut-settings'),shortcutSettingsContent(preferences.shortcuts,$('#shortcut-search')?.value||''));
  if(modalType!=='settings')return;
  for(const [key,action] of Object.entries({motion:'pref-motion'})){
    const node=$(`#modal-root [data-action=${action}]`);if(node){node.classList.toggle('on',Boolean(preferences[key]));node.setAttribute('aria-checked',String(Boolean(preferences[key])));}
  }
  for(const node of document.querySelectorAll('#modal-root [data-action=pref-chat]')){const checked=Boolean(preferences[node.dataset.key]);node.classList.toggle('on',checked);node.setAttribute('aria-checked',String(checked));}
  for(const node of document.querySelectorAll('[data-preference-locale]')){node.value=preferences[node.dataset.preferenceLocale];selectMenus.sync(node);}
  for(const node of document.querySelectorAll('[data-preference-layout]')){node.value=preferences[node.dataset.preferenceLayout];selectMenus.sync(node);}
  for(const node of document.querySelectorAll('#modal-root [data-action=set-theme]')){const selected=node.dataset.theme===preferences.theme;node.classList.toggle('selected',selected);node.setAttribute('aria-pressed',String(selected));const indicator=node.querySelector('.theme-selection');if(indicator)indicator.textContent=selected?'✓':'';}
  for(const node of document.querySelectorAll('#modal-root [data-action=set-color-mode]')){const selected=node.dataset.colorMode===preferences.colorMode;node.classList.toggle('selected',selected);node.setAttribute('aria-pressed',String(selected));}
  const notifications=$('#notification-preferences');if(notifications)syncMarkup(notifications,UI.notificationPreferencesMarkup(preferences,state.notificationSettings));

}
function toast(message, error = false) {return notices.show(t(String(message)),error);}
async function request(endpoint, options = {}, refreshSource = true) {
  const opts = { credentials: 'same-origin', ...options, headers: { ...options.headers } };
  if (options.body && !((options.body instanceof FormData || options.body instanceof Blob))) { opts.body = JSON.stringify(options.body); opts.headers['Content-Type'] = 'application/json'; }
  if (!['GET', 'HEAD', 'OPTIONS'].includes((opts.method || 'GET').toUpperCase()) && state.config.csrfToken) opts.headers['X-Nexus-CSRF'] = state.config.csrfToken;
  let response;
  try { response = await fetch(endpoint, opts); } catch (error) { if(error.name==='AbortError')throw error; throw new Error(t('Nexus is unreachable. Check your connection and try again.')); }
  const result = await response.json().catch(() => ({}));
  if (response.status === 403 && result.code === 'SOURCE_VERIFICATION_FAILED' && refreshSource && endpoint !== '/api/config') {
    const configResponse = await fetch('/api/config', { credentials: 'same-origin', cache: 'no-store' });
    if (configResponse.ok) {
      Object.assign(state.config, await configResponse.json());
      return request(endpoint, options, false);
    }
  }
  if (!response.ok) {
    if (response.status === 401 && state.user && !endpoint.includes('/auth/')) { socket?.disconnect(); call.leave(false); state.user = null; showAuth(); }
    const error = new Error(result.error || t('This action could not be completed.')); error.status = response.status;error.code=result.code;error.moderation=result.moderation;error.messagePolicy=result.messagePolicy;error.retryAfterMs=result.retryAfterMs;error.ownedServers=result.ownedServers;throw error;
  }
  return result;
}
function messageForUI(id) {return state.messages.find(message=>message.id===id)||(state.activeThread?.id===id?state.activeThread:null)||state.pins.find(message=>message.id===id);}
function userFor(id) { return state.users.find(u => u.id === id) || { id, displayName: 'Nexus user', username: 'user', accent: '#b9a1f0' }; }
function rememberView() { saveNavigation(state); }

function setMarkup(node, html) {
  syncMarkup(node,html);
}
function renderMemberPanel() {
  const panel=$('#members');
  const changedServer=state.memberWindow?.server!==state.activeServer;
  if(changedServer)state.memberWindow={server:state.activeServer,limit:UI.MEMBER_LIST.page,scrollTop:0};
  if($('#app').classList.contains('no-members')) {
    // Clear the rendered markup and its cache together, including on overview.
    setMarkup(panel,'');
    return;
  }
  const restore=changedServer||!panel.firstChild;
  setMarkup(panel,UI.renderMembers(state));
  if(restore)panel.querySelector('.members-scroll')?.scrollTo(0,state.memberWindow.scrollTop);
}
function setMemberPanelEnabled(enabled) {
  if(state.view==='voice'){
    preferences.voiceMembers=enabled;
    preferences.voiceMembersChosen=true;
  }else preferences.members=enabled;
  savePreferences();
}
function growMembers() {
  const panel=$('#members'),server=UI.currentServer(state);
  if(!server || !panel.querySelector('[data-action="more-members"]'))return;
  const scroll=panel.querySelector('.members-scroll'),top=scroll.scrollTop;
  state.memberWindow.limit+=UI.MEMBER_LIST.page;
  setMarkup(panel,UI.renderMembers(state));
  panel.querySelector('.members-scroll').scrollTop=top;
}
$('#members').addEventListener('scroll',event=>{
  const list=event.target;
  if(!list.matches('.members-scroll') || !state.activeServer || state.memberWindow?.server!==state.activeServer)return;
  state.memberWindow.scrollTop=list.scrollTop;
  if(list.scrollHeight-list.clientHeight-list.scrollTop<UI.MEMBER_LIST.preloadPx)growMembers();
},{capture:true,passive:true});
function renderChrome() {
  if (!state.user) return;
  setMarkup($('#workspace-nav'), UI.renderNavigation(state));
  setMarkup($('#sidebar-content'), UI.sidebarMainMarkup(state));
  setMarkup($('#user-bar'), UI.userBarMarkup(state, getCall()));
  applyPreferences();
  renderMemberPanel();
  const selection=state.activeServer+':'+(state.activeConv||state.view);if(renderChrome.lastSelection!==selection){renderChrome.lastSelection=selection;revealSidebarSelection($('#sidebar-content'),state.activeConv,state.view==='home'&&Boolean(state.activeServer));}
  const unread = UI.totalUnreadCount(state);
  browserNotifications.badge(unread);
  document.title = `${unread ? `(${unread}) ` : ''}${state.activeConv ? `${UI.conversationName(state)} · ` : ''}Nexus`;
}
async function openNotificationConversation(id) {
  if(typeof id!=='string'||!/^[a-zA-Z0-9_.:-]{1,128}$/.test(id))return;
  if(!state.user){notificationConversation=id;return;}
  try {
    if(!state.servers.flatMap(server=>server.channels).concat(state.dms).some(item=>item.id===id))await refreshWorkspace();
    if(state.servers.flatMap(server=>server.channels).concat(state.dms).some(item=>item.id===id))await selectConversation(id,{autoJoin:false});
    else toast(t('This conversation is no longer available.'),true);
  }catch(error){toast(error.message,true);}
}
window.addEventListener('storage',event=>{
  if(event.key!==CONFIG.preferencesKey)return;const saved=readLocal(CONFIG.preferencesKey,{});
  if(typeof saved.notifications==='boolean'&&saved.notifications!==preferences.notifications){preferences.notifications=saved.notifications;if(saved.notifications)browserNotifications.reconcile();else browserNotifications.disable();refreshSettingsControls();}
});
function draftKey() { return `${CONFIG.draftPrefix}${state.user?.id}.${state.activeConv}${state.activeThread?`.${state.activeThread.id}`:''}`; }
function restoreComposer() {
  const input = $('#message-input');
  if (!input) return;
  try { input.value = localStorage.getItem(draftKey()) || ''; } catch { /* Drafts are optional. */ }
  resizeInput(); renderPending();
}
function renderMain({ bottom = false, preservePosition = false } = {}) {
  const oldTop=preservePosition?$('#message-scroll')?.scrollTop:null;
  if (!state.user) return;
  document.body.classList.toggle('has-composer', state.view === 'chat' && !isCollection(UI.activeConversation(state)));
  if (state.view === 'voice' && mediaView.update()) return;
  composerResizeObserver?.disconnect();
  const main=$('#main'),viewKey=JSON.stringify([state.user.id,state.view,state.activeConv,state.activeServer,state.homeTab,state.activeThread?.id]);
  const markup=state.view === 'home' ? UI.homeMarkup(state) : state.view === 'voice' ? UI.voiceMarkup({ ...state, socketId: socket?.id }, getCall()) : UI.chatMarkup(state);
  if(main.dataset.viewKey!==viewKey){mediaView.releaseVideoTiles();delete main._nexusMarkup;}
  // Reuse the header, scroller and editor across navigation instead of clearing
  // their painted surfaces, keyboard focus and image decoders.
  syncMarkup(main,markup);main.dataset.viewKey=viewKey;
  if (state.view === 'chat') { restoreComposer();watchComposer();renderTyping(); bindChatScroll(); if (bottom) scrollBottom();else if(oldTop!=null&&$('#message-scroll'))$('#message-scroll').scrollTop=oldTop; }
  if (state.view === 'voice') mediaView.update();
}
function renderAll(options) { renderChrome(); renderMain(options); renderDock(); releaseAnnouncements.check(); }
function isBoard(){return isCollection(UI.activeConversation(state))||isForum(UI.activeConversation(state))&&!state.activeThread;}
function scrollBottom(smooth=false) {if(!isBoard())chatScroll.bottom({smooth});}
function updateScrollButton() {const button=$('#jump-latest'),node=$('#message-scroll');if(button){button.hidden=isBoard()||!showLatest({following:followChat,history:state.historyWindow,loading:state.loadingMessages,distance:chatScroll.distance(),unread:unreadBelow,scrollable:node&&node.scrollHeight>node.clientHeight+1});button.innerHTML=`${icon('arrowDown',18)}${unreadBelow?`${unreadBelow} new · `:''}Jump to latest`;}}
function renderMessages(forceBottom = false, animateId = null) {
  const list = $('#message-list'), scroller = $('#message-scroll');
  if (!list || !scroller) return;
  const atBottom = followChat;
  const oldTop = scroller.scrollTop;
  if (state.messages.length > CHAT_CONFIG.maxRenderedMessages && atBottom) {state.messages=state.messages.slice(-CHAT_CONFIG.maxRenderedMessages);state.hasMore=true;}
  syncMarkup(list, UI.messagesMarkup(state));
  if (animateId) document.getElementById(`message-${animateId}`)?.classList.add('new-message');
  if (forceBottom || atBottom) scrollBottom(); else { scroller.scrollTop = oldTop; updateScrollButton(); }
}
function refreshWorkspace() {
  // Serialize snapshots so a late response cannot restore stale membership data.
  const task = workspaceQueue.catch(() => {}).then(async () => {
    const signature=()=>{const c=UI.activeConversation(state);return JSON.stringify([UI.currentServer(state)?.permissions,c&&[c.id,c.type,c.name,c.topic,c.readOnly,c.allowAttachments,c.allowMedia,c.cover,c.coverCrop,c.userLimit,c.slowmodeSeconds],UI.currentServer(state)?.moderation?.expiresAt]);};
    const before=signature();
    const accountId=state.user?.id,ticket=voiceSnapshots.begin(accountId);
    let result;
    try {
      result=await request('/api/bootstrap?directory=columns');
      result.users=await expandDirectory(result.users,()=>state.user?.id===accountId && voiceSnapshots.current(ticket));
      // The first bootstrap supplies the signed-in account; later refreshes must retain it.
      if(state.user?.id!==accountId||(accountId&&result.user?.id!==accountId)||!voiceSnapshots.current(ticket))return;
      if(!result.user?.id)throw new Error(t('Your account could not be loaded. Sign in again.'));
      const allowed=new Set(result.servers.flatMap(server=>server.channels).concat(result.dms).map(conversation=>conversation.id));
      result={...result,voice:voiceSnapshots.merge(ticket,result.voice,state.voice,allowed)};
    } finally { voiceSnapshots.finish(ticket); }
    Object.assign(state,result);
    // Rebuild message proof URLs when a source-server membership changes.
    const joined=new Set(state.servers.map(server=>server.id));
    for(const message of state.messages||[]){for(const item of message.expressions||[])item.url=item.url.split('?')[0]+(joined.has(item.serverId)?'':'?message='+encodeURIComponent(message.id));for(const file of message.attachments||[])if(file.expressionId){const item=message.expressions?.find(item=>item.id===file.expressionId);if(item)file.url=item.url;}}
    messageCooldowns.attach(state.user.id);for(const server of state.servers)for(const channel of server.channels)messageCooldowns.accept(channel.id,channel.messagePolicy,false);messageCooldowns.update();
    const history = validChannelHistory(state.servers, state.lastChannels);
    const historyChanged = Object.keys(state.lastChannels).some(id => history[id] !== state.lastChannels[id]);
    state.lastChannels = history;
    preferenceSync.attach(state.user.id,result.accountPreferences,preferences);
    const policyChanged=before!==signature();
    if(policyChanged&&state.activeConv&&state.view==='voice')mediaView.update();
    if(policyChanged&&state.activeConv&&state.view==='chat'){if(modalType==='collection-upload'&&(!UI.canWrite(state)||!UI.hasServerPermission(UI.currentServer(state),'attachFiles')))closeModal(true,true);renderMain({preservePosition:true});const download=$('[data-action=viewer-download]');if(download)download.hidden=!UI.canDownload(state,imageViewer.items[imageViewer.index]);}
    if (state.activeConv && !state.servers.flatMap(server => server.channels).concat(state.dms).some(conversation => conversation.id === state.activeConv)) {
      ++messageRevision; state.activeConv = null; state.view = 'home'; state.messages = []; state.pending = []; state.replyTo = null;
      if (!state.servers.some(server => server.id === state.activeServer)) state.activeServer = null;
      renderMain();
    }
    if (historyChanged) rememberView();
    renderChrome();if(call.active||call.joining)renderCall();
  });
  workspaceQueue = task;
  return task;
}
async function loadWorkspace() {
  voiceSnapshots.reset();
  ++securityRevision;state.accountSecurity=null;state.securityLoading=false;displayedRecoveryCodes=[];
  state.lastChannels = {};
  state.config = await request('/api/config');
  await refreshWorkspace();
  browserNotifications.attach(state.user.id,state.config.webPush);
  mediaPreferences.attach(state.user.id);
  mediaView.audio.attach(state.user.id);
  // A revoked saved output stays silent until selected again; never leak call audio to another device.
  mediaView.output.restore(mediaPreferences.preferences.speakerId);
  call.setAudioState(readLocal(`${CONFIG.audioStatePrefix}${state.user.id}`,{}));
  state.connected = false;
  $('#auth-screen')?.remove();
  $('#app').inert = false; $('#app').removeAttribute('aria-hidden');
  const previous=readNavigation(state.user.id);
  state.lastChannels = validChannelHistory(state.servers, previous?.lastChannels);
  state.lastDM = state.dms.some(dm => dm.id === previous?.lastDM) ? previous.lastDM : null;
  if (previous?.homeTab === 'spaces' || previous?.homeTab === 'inbox') state.homeTab = previous.homeTab;
  const conversations = state.servers.flatMap(s => s.channels).concat(state.dms);
  const requestedConversation=new URLSearchParams(location.search).get('conversation')||notificationConversation;
  const startConversation=conversations.some(c=>c.id===requestedConversation)?requestedConversation:previous?.conversation;
  notificationConversation=null;
  if (startConversation && conversations.some(c => c.id === startConversation)) {
    await selectConversation(startConversation,{autoJoin:false});
  } else {
    state.activeServer=state.servers.some(server=>server.id===previous?.server)?previous.server:null;state.activeConv=null;state.view='home';
    if(state.activeServer&&state.homeTab==='spaces')await selectServer(state.activeServer);else renderAll();
  }
  await connectRealtime();
  if(new URLSearchParams(location.search).has('conversation')){const url=new URL(location.href);url.searchParams.delete('conversation');history.replaceState(null,'',url.pathname+url.search+url.hash);}
  if (state.view === 'home' && !state.activeServer && state.homeTab === 'spaces') refreshDiscovery();
  const invite = new URLSearchParams(location.search).get('invite');
  if (invite) { showJoinServer(invite); history.replaceState(null, '', location.pathname); }
}
async function connectRealtime() {
  if (!window.io) await new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = '/socket.io/socket.io.js';
    script.onload = resolve; script.onerror = () => reject(new Error(t('Live connection could not be loaded. Refresh to try again.'))); document.head.append(script);
  });
  socket?.disconnect();
  socket = window.io({ withCredentials: true, reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 15000, randomizationFactor: 0.4, auth: { csrfToken: state.config.csrfToken } });
  let sourceRetries = 0;
  call.bind(socket);
  socket.on('connect', async () => {
    clearTimeout(reconnectTimer); sourceRetries = 0; console.info('[Nexus] Live connection restored.'); state.connected = true; state.socketId = socket.id;
    try {
      await refreshWorkspace();
      if (state.view === 'chat'&&followChat) await loadMessages(state.activeConv, true);
      renderChrome();syncConnectionBanner();preferenceSync.flush();sendActivity(true);
      clientUpdates.check();browserNotifications.reconcile();releaseAnnouncements.check();
      if (call.resumeAfterReconnect) await call.reconnect();
    } catch (error) { toast(error.message, true); }
  });
  socket.on('disconnect', reason => { console.info('[Nexus] Live connection interrupted:', reason); state.connected = false; sounds.stopRing(); if(incomingCall){if(modalType==='incoming')closeModal(true);else{sounds.stopRing();incomingCall=null;}} if (state.user) {renderChrome();syncConnectionBanner();} });
  socket.on('connect_error', async error => {
    state.connected = false;
    if (error.data?.code === 'SOURCE_VERIFICATION_FAILED' && sourceRetries++ < 1) {
      try {
        Object.assign(state.config, await request('/api/config'));
        socket.auth = { csrfToken: state.config.csrfToken }; socket.connect(); return;
      } catch (refreshError) { toast(refreshError.message, true); }
    }
    if (error.message === 'Sign in to connect.') { clearTimeout(reconnectTimer); showAuth(); }
    else if (state.user) { renderChrome(); syncConnectionBanner(); clearTimeout(reconnectTimer); reconnectTimer = setTimeout(() => { if (state.user && navigator.onLine) socket.connect(); }, 5000); console.warn('[Nexus] Reconnecting:', error.message); }
  });
  socket.on('account:deleted',finishAccountDeletion);
  socket.on('session:expired', () => { sounds.stopAll(); state.user = null; call.leave(false); showAuth(); toast(t('Your session expired. Sign in again.')); });
  socket.on('blocks:updated', () => refreshBlockedView().catch(error=>toast(error.message,true)));
  socket.on('discovery:updated', () => { discoveryUpdatedAt = 0; if (state.homeTab === 'spaces' && state.view === 'home' && !state.activeServer) refreshDiscovery(true); });
  socket.on('conversation:deleted', async ({id}) => { if (state.lastDM === id) state.lastDM = null; if (state.activeConv === id) { state.activeConv = null; state.activeThread = null; state.messages = []; state.pending = []; state.view = 'home'; } await refreshWorkspace(); renderAll(); });
  socket.on('workspace:updated', () => refreshWorkspace().then(() => { if (state.view === 'home') renderMain(); }).catch(error => toast(error.message, true)));
  socket.on('preferences:updated',snapshot=>preferenceSync.accept(snapshot));
  socket.on('preferences:status',({status})=>{if(!state.user)return;state.user.preferredStatus=status;if(status==='dnd')sounds.stopAll();renderChrome();});
  socket.on('pins:updated',payload=>{updatePinState(payload);if(payload.conversationId===state.activeConv&&$('#popover-root .pins-panel'))loadPins().then(()=>renderPinPanel()).catch(error=>toast(error.message,true));});
  socket.on('pins:read',updatePinState);
  socket.on('server:presence',({serverId,memberCount,onlineCount})=>{const server=state.servers.find(server=>server.id===serverId);if(!server||!Number.isInteger(memberCount)||!Number.isInteger(onlineCount))return;Object.assign(server,{memberCount,onlineCount});const node=document.querySelector(`[data-server-member-stats="${CSS.escape(serverId)}"]`);if(node){const stats=UI.serverMemberStats(server,state.users);node.textContent=stats.text;node.title=stats.label;node.setAttribute('aria-label',stats.label);}});
  socket.on('user:updated', user => {
    if(state.blockedIds.includes(user.id))return;
    const previous=state.users.find(item=>item.id===user.id);const identityChanged=previous&&['displayName','username','avatar','banner','avatarCrop','bannerCrop','bio','pronouns'].some(key=>JSON.stringify(previous[key])!==JSON.stringify(user[key]));
    const at = state.users.findIndex(u => u.id === user.id);
    if (at >= 0) state.users[at] = user; else state.users.push(user);
    if (state.user?.id === user.id) state.user = { ...state.user, ...user };
    renderChrome();patchUserPresence(user);if(identityChanged&&state.view==='chat')renderMessages();
  });
  socket.on('message:new', message => {
    if(state.blockedIds.includes(message.authorId))return;
    if (message.conversationId === state.activeConv && typingUsers.delete(message.authorId)) renderTyping();
    const alreadyVisible = state.messages.some(item => item.id === message.id);
    const conversation = state.servers.flatMap(server => server.channels).concat(state.dms).find(item => item.id === message.conversationId);
    if (conversation && !alreadyVisible && !messageIsOwn(message,state.user?.id)) conversation.unread = (conversation.unread || 0) + 1;
    if (!alreadyVisible && !messageIsOwn(message,state.user?.id) && shouldSound(message)) sounds.play(message.mentions?.includes(state.user.id) ? 'mention' : 'message');
    if (message.conversationId === state.activeConv && state.view === 'chat') {
      if (!state.historyWindow && (message.threadId || null) === (state.activeThread?.id || null)) { if (!state.messages.some(m => m.id === message.id)) state.messages.push(message); } else { const root = state.messages.find(item => item.id === message.threadId); if (root) root.replyCount = (root.replyCount || 0) + 1; }
      if (!followChat && !messageIsOwn(message,state.user.id)) unreadBelow++;
      renderMessages(messageIsOwn(message,state.user?.id), alreadyVisible ? null : message.id);
      if (isReadingConversation(message.conversationId)) markRead(message.conversationId);
    }
    const dm = state.dms.find(d => d.id === message.conversationId);
    if (dm) {
      dm.lastMessage = message;
      state.dms = [dm, ...state.dms.filter(d => d !== dm)];
    }
    if(!alreadyVisible&&!messageIsOwn(message,state.user?.id)&&shouldSound(message)&&!isReadingConversation(message.conversationId))browserNotifications.live(message);
    renderChrome();
  });
  socket.on('message:updated', message => {reactionDirectory.refresh(message.id); if(!state.blockedIds.includes(message.authorId)){const dm=state.dms.find(dm=>dm.id===message.conversationId);if(dm?.lastMessage?.id===message.id){dm.lastMessage=message;renderChrome();}upsertMessage(message);} });
  socket.on('message:deleted', payload => {reactionDirectory.refresh(payload.id);
    if(state.dms.some(dm=>dm.id===payload.conversationId&&dm.lastMessage?.id===payload.id))refreshWorkspace().catch(error=>toast(error.message,true));
    if (payload.conversationId === state.activeConv && state.activeThread?.id===payload.id) {state.activeThread=null;loadMessages(state.activeConv).then(()=>renderMain({bottom:true}));}
    if (payload.conversationId === state.activeConv) { state.messages = state.messages.filter(m => m.id !== payload.id); state.pins = state.pins.filter(m => m.id !== payload.id); refreshPinButton(); renderMessages(); }
  });
  socket.on('conversation:read', ({ conversationId }) => { clearUnread(conversationId); });
  socket.on('message:policy',payload=>messageCooldowns.accept(payload.conversationId,payload.messagePolicy));
  socket.on('typing', ({ userId, conversationId }) => {
    if (!state.blockedIds.includes(userId) && userId !== state.user?.id && conversationId === state.activeConv) { typingUsers.set(userId, Date.now()); renderTyping(); }
  });
  socket.on('voice:state', payload=>receiveVoiceState(payload));
}
function receiveVoiceState({conversationId,participants},playSound=true) {
  if(typeof conversationId!=='string'||!Array.isArray(participants))return;
  voiceSnapshots.changed(conversationId);
  if(playSound&&call.active?.conversationId===conversationId){
    const previous=state.voice.filter(person=>person.conversationId===conversationId&&person.socketId!==socket.id),current=participants.filter(person=>person.socketId!==socket.id);
    if(current.some(person=>!previous.some(old=>old.socketId===person.socketId)))sounds.play('join');
    else if(previous.some(person=>!current.some(next=>next.socketId===person.socketId)))sounds.play('leave');
  }
  state.voice=state.voice.filter(person=>person.conversationId!==conversationId).concat(participants);
  renderChrome();renderCall();
  if(incomingCall?.conversationId===conversationId&&!participants.some(person=>person.userId===incomingCall.user.id)){if(modalType==='incoming')closeModal(true);else{sounds.stopRing();incomingCall=null;}}
}
function shouldSound(message) {
  return messageWantsAlert(message,{userId:state.user?.id,dms:state.dms,servers:state.servers});
}
function upsertMessage(message) {
  if (message.conversationId !== state.activeConv) return;
  if (message.pinned) { const index = state.pins.findIndex(pin => pin.id === message.id); if (index >= 0) state.pins[index] = message; else state.pins.push(message); } else state.pins = state.pins.filter(pin => pin.id !== message.id);
  refreshPinButton();
  if (message.conversationId !== state.activeConv) return;
  if(state.activeThread?.id===message.id){state.activeThread=message;const heading=$('.thread-heading > strong');if(heading)heading.textContent=message.text.split('\n')[0];renderMessages();return;}
  const at = state.messages.findIndex(m => m.id === message.id);
  if (at >= 0) state.messages[at] = message;
  renderMessages();
}
function clearUnread(conversationId) {
  const item = state.servers.flatMap(s => s.channels).concat(state.dms).find(c => c.id === conversationId);
  if (item) item.unread = 0; renderChrome();
}
function isReadingConversation(conversationId) {
  return conversationIsInFocus({ conversationId, activeConversationId:state.activeConv, view:state.view, hidden:document.hidden, focused:document.hasFocus(), following:followChat, history:state.historyWindow, loading:state.loadingMessages, modal:Boolean(modalType) });
}
async function markRead(conversationId) {
  if (!isReadingConversation(conversationId)) return;
  clearUnread(conversationId);
  try { await request(`/api/conversations/${encodeURIComponent(conversationId)}/read`, { method: 'POST', body: {} }); } catch { /* Reconnection reloads the authoritative unread counts. */ }
}
async function selectConversation(conversationId, {autoJoin=true} = {}) {
  const channel = state.servers.flatMap(s => s.channels).find(c => c.id === conversationId);
  const dm = state.dms.find(d => d.id === conversationId);
  if(channel){const category=state.servers.find(item=>item.id===channel.serverId)?.categories?.find(item=>item.name===channel.category);if(category&&preferences.collapsedCategories[category.id]){delete preferences.collapsedCategories[category.id];state.collapsedCategories=preferences.collapsedCategories;persistLocalPreferences();}}
  if (!channel && !dm) return;
  if(state.activeConv===conversationId&&state.view==='chat'&&!state.activeThread&&$('#main').dataset.viewKey===JSON.stringify([state.user.id,state.view,state.activeConv,state.activeServer,state.homeTab,undefined])){
    renderChrome();revealSidebarSelection($('#sidebar-content'),conversationId);$('#app').classList.remove('sidebar-open','show-members');closePopover();return;
  }
  ++messageRevision;
  state.activeConv = conversationId; state.activeServer = channel?.serverId || null;
  state.homeTab = dm ? 'inbox' : 'spaces'; if (dm) state.lastDM = conversationId;
  if (channel) state.lastChannels[channel.serverId] = channel.id;
  state.activeThread = null;state.revealedSpoilers.clear(); state.historyWindow=false; state.pins = []; followChat = true; unreadBelow = 0;
  state.view = isVoice(channel) ? 'voice' : 'chat';
  state.messages = []; state.hasMore = false; state.replyTo = null; clearPending(); typingUsers.clear();
  state.loadingMessages = state.view === 'chat';
  $('#app').classList.remove('sidebar-open', 'show-members');
  $('#attachment-input').accept='';
  rememberView(); closePopover(); renderAll({ bottom: true });revealSidebarSelection($('#sidebar-content'),conversationId);
  if (state.view === 'chat') { await Promise.all([loadMessages(conversationId), loadPins(conversationId)]); markRead(conversationId); }
  else if (autoJoin && call.active?.conversationId !== conversationId) await joinVoice(false, false);
}
async function loadMessages(conversationId, quiet = false) {
  const revision = ++messageRevision;
  try {
    const query=new URLSearchParams(state.activeThread?{threadId:state.activeThread.id}:{});
    const result = await request(`/api/conversations/${encodeURIComponent(conversationId)}/messages?${query}`);
    if (revision !== messageRevision || conversationId !== state.activeConv) return;
    messageCooldowns.accept(conversationId,result.messagePolicy);
    state.messages = result.messages; state.hasMore = result.hasMore; state.historyWindow=false; state.loadingMessages = false;
    renderMessages(!quiet);
    if (!quiet) scrollBottom();
  } catch (error) {
    if (revision === messageRevision) { state.loadingMessages = false; renderMessages(); toast(error.message, true); }
  }
}
function selectServer(serverId) {
  const server = state.servers.find(v => v.id === serverId);
  if (!server) return;
  const c = lastServerChannel(server, state.lastChannels);
  if (c) return selectConversation(c.id,{autoJoin:false});
  return selectServerOverview(serverId);
}
function selectServerOverview(serverId=state.activeServer) {
  if(!state.servers.some(server=>server.id===serverId))return;
  state.lastChannels[serverId]=NAVIGATION_CONFIG.overviewId;
  state.activeServer=serverId;state.activeThread=null;state.homeTab='spaces';selectHome(true);
}
function selectHome(keepServer = false) {
  if (!keepServer && state.homeTab === 'inbox' && state.lastDM && state.dms.some(dm => dm.id === state.lastDM)) return selectConversation(state.lastDM);
  ++messageRevision;
  if (!keepServer) state.activeServer = null;
  state.activeConv = null; state.view = 'home'; clearPending(); state.replyTo = null; rememberView(); renderAll();
  if (!state.activeServer && state.homeTab === 'spaces') refreshDiscovery();
  $('#app').classList.remove('sidebar-open', 'show-members');
}
function watchComposer() {
  const input=$('#main .composer-row textarea');if(!input)return;
  composerResizeObserver ||= new ResizeObserver(resizeInput);
  composerResizeObserver.observe(input);syncComposerPlaceholder();
}
function syncComposerPlaceholder() {
  const input=$('#main .composer-row textarea');if(!input)return;
  input.dataset.contextPlaceholder ||= input.getAttribute('placeholder') || t('Message');
  const value=input.clientWidth<CONFIG.composerContextMinWidth?t('Message'):input.dataset.contextPlaceholder;
  if(input.placeholder!==value)input.placeholder=value;
}
function resizeInput() {
  const input = $('#message-input');
  if (!input) return;
  syncComposerPlaceholder();
  composerSizer.resize(input, update => {
    if (input.closest('#main .composer-area')) chatScroll.preserveLayout(update);
    else update();
  });
}

function clearPending() { for (const file of state.pending) if (file.localUrl) {if(file.uploading)file.controller?.abort();URL.revokeObjectURL(file.localUrl);} state.pending = []; }
function renderPending() {
  const reply = $('#reply-area'), pending = $('#pending-area');
  if (reply) {
    const message = messageForUI(state.replyTo);
    reply.innerHTML = message ? uiHTML`<div class="reply-bar">${icon('reply', 13)}Replying to <strong>${e(userFor(message.authorId).displayName)}</strong><button type="button" class="icon-button" data-action="cancel-reply" aria-label="Cancel reply">${icon('close', 13)}</button></div>` : '';
  }
  if (pending) {
    if(!state.pending.length)pending.replaceChildren();
    else {
      let list=pending.querySelector('.pending-files');if(!list){list=document.createElement('div');list.className='pending-files';pending.append(list);}
      const live=new Set();
      state.pending.forEach((file,index)=>{
        let card=attachmentNodes.get(file);
        if(!card){card=document.createElement('div');card.className='pending-file';card.innerHTML=uiHTML`${/^image\//.test(file.type)||file.gifId?uiHTML`<button type="button" class="pending-thumbnail" data-action="position-attachment" aria-label="Position image preview" title="Position image preview"><img src="${e(file.localUrl||file.url)}" ${motionImageAttributes(file)} alt="${e(file.name)}"></button>`:icon('attachment',24)}<div><strong>${e(file.name)}</strong><small></small><progress max="100" aria-label="Upload progress"></progress></div><div class="pending-actions"><button type="button" data-action="toggle-attachment-spoiler" class="icon-button" aria-label="Mark as spoiler">${icon('eyeOff',18)}</button><button type="button" data-action="remove-attachment" class="icon-button" aria-label="Remove ${e(file.name)}">${icon('close',18)}</button></div>`;attachmentNodes.set(file,card);}
        card.classList.toggle('uploading',Boolean(file.uploading));card.querySelector('small').textContent=file.uploading?`${file.paused?t('Reconnecting · '):''}${file.progress||0}%`:(file.gifId||file.provider)?'GIF':UI.bytes(file.size||0);const progress=card.querySelector('progress');progress.hidden=!file.uploading;progress.value=file.progress||0;for(const button of card.querySelectorAll('[data-index], [data-action=remove-attachment], [data-action=toggle-attachment-spoiler], [data-action=position-attachment]'))button.dataset.index=index;const spoiler=card.querySelector('[data-action=toggle-attachment-spoiler]');spoiler.hidden=Boolean(UI.currentServer(state)&&!UI.hasServerPermission(UI.currentServer(state),'useSpoilers')&&!file.spoiler);spoiler.setAttribute('aria-pressed',String(Boolean(file.spoiler)));spoiler.setAttribute('aria-label',file.spoiler?t('Remove spoiler'):t('Mark as spoiler'));card.classList.toggle('spoiler-pending',Boolean(file.spoiler));const preview=card.querySelector('.pending-thumbnail img');if(preview)preview.style.cssText=cropStyle(file.previewCrop);
        live.add(card);if(list.children[index]!==card)list.insertBefore(card,list.children[index]||null);
      });
      for(const child of [...list.children])if(!live.has(child))child.remove();
    }
  }
  updateComposerLimit();
}
// Picking media sends that item alone; unfinished text/uploads remain untouched.
async function sendPickedExpression(file) {
 const input=$('#message-input'),conversationId=state.activeConv,threadId=state.activeThread?.id||null;
 if(!input||input.disabled||state.sending||state.loadingMessages||!UI.canWrite(state)||!canAttachExpressions())return;
 if(file.provider&&UI.currentServer(state)&&!UI.hasServerPermission(UI.currentServer(state),'useExternalGifs'))return;
 if(!state.connected){toast(t('Wait for your connection to return before sending.'),true);return;}
 if(messageCooldowns.remaining(conversationId).milliseconds>0){updateComposerLimit();return;}
 state.sending=true;updateComposerLimit();closePopover(true);
 try{
  const body={text:'',attachments:[],stickers:file.expressionId?[file.expressionId]:[],gifs:file.provider||file.expressionId?[]:[file.gifId||file.id],providerGifs:file.provider?[Object.fromEntries(['provider','providerId','url','title','still'].filter(key=>file[key]!==undefined).map(key=>[key,file[key]]))]:[],replyTo:state.replyTo,threadId};
  const result=await request(`/api/conversations/${encodeURIComponent(conversationId)}/messages${threadId?'?threadId='+encodeURIComponent(threadId):''}`,{method:'POST',body});
  messageCooldowns.accept(conversationId,result.messagePolicy);sounds.play('sent');
  if(conversationId===state.activeConv&&threadId===(state.activeThread?.id||null)){if(!state.messages.some(message=>message.id===result.message.id))state.messages.push(result.message);renderMessages(true,result.message.id);markRead(conversationId);}
 }catch(error){if(error.messagePolicy)messageCooldowns.accept(conversationId,error.messagePolicy);toast(error.message,true);}
 finally{state.sending=false;updateComposerLimit();}
}
async function sendMessage() {
  const input = $('#message-input');
  if (!input || input.disabled || state.sending || state.loadingMessages) return;
  const body = input.value.trim(), conversationId = state.activeConv;
  if (!body && !state.pending.length) return;
  if (body.length > state.config.maxMessageLength) { toast(`Messages can contain up to ${state.config.maxMessageLength.toLocaleString('en-US')} characters.`, true); return; }
  if (state.pending.some(file => file.uploading || !file.id && !file.gifId && !file.provider)) { toast(t('Wait for your attachments to finish uploading.'), true); return; }
  if (!state.connected) { toast(t('Wait for your connection to return before sending.'), true); return; }
  if(messageCooldowns.remaining(conversationId).milliseconds>0){updateComposerLimit();return;}
  state.sending = true;updateComposerLimit();
  const submit=$('#composer button[type="submit"]');submit.disabled = true;
  try {
    const result = await request(`/api/conversations/${encodeURIComponent(conversationId)}/messages${state.activeThread ? `?threadId=${encodeURIComponent(state.activeThread.id)}` : ''}`, { method: 'POST', body: {
      text:body,attachmentCrops:Object.fromEntries(state.pending.filter(file=>file.previewCrop).map(file=>[attachmentKey(file),file.previewCrop])),spoilers:state.pending.filter(file=>file.spoiler).map(attachmentKey), attachments: state.pending.filter(f => !f.gifId && !f.provider && !f.expressionId).map(f => f.id), stickers:state.pending.filter(f=>f.expressionId).map(f=>f.expressionId), gifs: state.pending.filter(f => f.gifId).map(f => f.gifId), providerGifs: state.pending.filter(f=>f.provider).map(({provider,providerId,url,title,still})=>({provider,providerId,url,title,still})), replyTo: state.replyTo, threadId: state.activeThread?.id || null,
    } });
    messageCooldowns.accept(conversationId,result.messagePolicy);
    sounds.play('sent');
    if (conversationId === state.activeConv) {
      if (!state.messages.some(m => m.id === result.message.id)) state.messages.push(result.message);
      input.value = ''; input.style.height = `${CONFIG.composerMinHeight}px`; clearPending(); state.replyTo = null;
      try { localStorage.removeItem(draftKey()); } catch { /* Draft storage can be unavailable. */ }
      renderMessages(true, result.message.id); renderPending(); if(['collection-upload','forum-post'].includes(modalType))closeModal(false,true);else if(!navigator.maxTouchPoints&&document.activeElement===submit&&input.isConnected)input.focus({preventScroll:true}); markRead(conversationId);
    }
  } catch (error) { if(error.messagePolicy)messageCooldowns.accept(conversationId,error.messagePolicy);toast(error.message, true); }
  finally { state.sending = false;updateComposerLimit(); }
}
function renderTyping() {
  const hint = $('#typing-status'); if (!hint) return;
  for (const [id, time] of typingUsers) if (Date.now() - time > CONFIG.typingExpiryMs) typingUsers.delete(id);
  const users = [...typingUsers.keys()].filter(id => id !== state.user?.id && !state.blockedIds.includes(id)).map(userFor);
  const markup = preferences.showTypingIndicators===false ? '' : UI.typingMarkup(users);
  if (hint._typingMarkup !== markup) { hint.innerHTML = markup; hint._typingMarkup = markup; }
}
setInterval(renderTyping, 1500);
function showModal(content, { type = 'generic', wide = false, profile = false, profileUserId = '' } = {}) {
  shareScreen.dispose();mediaDiagnostics.close();joinRuleReader.detach();
  dismissConfirmation();closePopover();tooltips.hide();
  if(modalType==='image-viewer'&&type!==modalType)imageViewer.close();
  if(modalType==='recovery-codes'&&type!==modalType)displayedRecoveryCodes=[];
  if(modalType==='server-settings'&&$('#server-settings-page'))serverSettingsScroll.set(serverSettingsTab,$('#server-settings-page').scrollTop);
  if (modalType !== type) modalDirty = false;
  $('#app').inert = true; $('#app').setAttribute('aria-hidden', 'true');
  const existing = $('#modal-root .modal');
  const stable = existing && modalType === type && ['settings', 'server-settings','image-viewer'].includes(type);
  const focused = document.activeElement;
  const focusTab = focused?.dataset?.tab;
  if (!existing) modalPreviousFocus = focused;
  if (stable) {
    existing.querySelector('.modal-content').innerHTML = content;
    existing.querySelector('.modal-content').scrollTop = 0;
  } else {
    $('#modal-root').innerHTML = uiHTML`<div class="modal-overlay"><section class="modal ${wide ? 'wide' : ''} ${profile ? 'profile-modal' : ''} ${['settings', 'server-settings', 'channel-settings'].includes(type) ? 'settings-dialog' : ''} ${['join-preview','server-rules'].includes(type)?'rules-dialog':''} ${type==='channel-topic'?'topic-dialog':''} ${type==='reactions'?'reactions-dialog':''}" data-modal-type="${e(type)}"${profileUserId?` data-profile-user-id="${e(profileUserId)}"`:''} role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="modal-title">${type==='image-viewer'?'':uiHTML`<button class="icon-button modal-close" data-action="close-modal" aria-label="Close dialog">${icon('close', 18)}</button>`}<div class="modal-drag-handle" aria-hidden="true"><span></span></div><div class="modal-content">${content}</div></section></div>`;
  }
  if(type!=='reactions')reactionDirectory.close();
  modalType = type;
  settingsNavigation.refresh();settingsSearch.refresh();joinRuleReader.attach();
  if(['server-rules','join-preview'].includes(type)&&window.innerWidth<=CONFIG.mobileBreakpoint)$('#modal-root .community-rule-sections')?.removeAttribute('open');
  if (stable && focusTab) { settingsNavigation.focusTab(focusTab); return; }
  if (!stable) $('#modal-root .modal')?.focus({preventScroll:true});
}
function requestModalClose(reason = 'explicit') {
  const form = $('#modal-root form');
  const busy = Boolean(imageUploads || $('#modal-root form[data-submitting=true], #modal-root form[data-saving=true]') || ['collection-upload','forum-post'].includes(modalType) && state.sending);
  const dirty = modalDirty || profileDirty || serverGeneralDirty || serverPoliciesDirty || roleDirty || Object.keys(memberRoleDrafts).length > 0 || ['collection-upload','forum-post'].includes(modalType) && state.pending.length > 0;
  if (!canDismissModal({type:modalType,hasForm:Boolean(form),dirty,busy},reason)) {
    if (busy && ['explicit','escape'].includes(reason)) toast(t('Wait for the current save or upload to finish.'));
    return;
  }
  closeModal(false, false, true);
}
function closeModal(keepCall = false, force = false, protectDraft = false) {
  if($('#dialog-guard-root')){dismissConfirmation();if(!force)return;}
  if (imageUploads && !force) {toast(t('Wait for the image upload to finish before closing settings.'));return;}
  if ((modalDirty || modalType==='settings'&&profileDirty || modalType==='server-settings'&&(serverGeneralDirty||serverPoliciesDirty||roleDirty||Object.keys(memberRoleDrafts).length) || protectDraft&&['collection-upload','forum-post'].includes(modalType)&&state.pending.length) && !force && (protectDraft || ['settings', 'server-settings', 'channel-settings', 'create-channel', 'category'].includes(modalType))) {
    showConfirmation(uiHTML`<div class="modal-emblem">${icon('edit',24)}</div><h2 id="confirmation-title">Save your changes?</h2><p class="modal-description">Your edits have not been saved. Save them before leaving, or keep editing.</p><div class="confirmation-actions"><button class="button-primary" data-action="save-modal-drafts">Save changes</button><button class="button-secondary" data-action="keep-editing">Keep editing</button><button class="button-danger" data-action="discard-changes">Discard changes</button></div>`, 'unsaved');return;
  }
  if(serverChildReturnTab && state.user){const tab=serverChildReturnTab;serverChildReturnTab=null;modalDirty=false;showServerSettings(tab,true);return;}
  if(['collection-upload','forum-post'].includes(modalType))clearPending();
  shareScreen.dispose();selectMenus.close();joinRuleReader.detach();reactionDirectory.close();
  stopSpeakerTest();
  modalDirty = false; profileDirty=false;serverGeneralDirty=false;serverPoliciesDirty=false;roleDirty=false;memberRoleDrafts={};
  if (modalType === 'incoming') { sounds.stopRing(); if(keepCall)incomingCall = null; }
  if (modalType === 'image-viewer') imageViewer.close();
  if (modalType === 'recovery-codes') displayedRecoveryCodes=[];
  const closedType = modalType;
  if(closedType==='join-preview')joinPreview=null;
  $('#modal-root').innerHTML = ''; settingsNavigation.refresh();settingsSearch.refresh(); modalType = ''; ++searchRevision; discoverySearch.cancel();tooltips.hide();
  const authenticating = Boolean($('#auth-screen')); $('#app').inert = authenticating;
  if (authenticating) $('#app').setAttribute('aria-hidden', 'true'); else $('#app').removeAttribute('aria-hidden');
  if (modalPreviousFocus?.isConnected) modalPreviousFocus.focus({preventScroll:true});
  if (state.user && incomingCall && closedType !== 'incoming') { const pending=incomingCall;incomingCall=null;showIncomingCall(pending); }
  releaseAnnouncements.check();
}
function formError(message) { message=t(message);toast(message, true); const node = $('#dialog-guard-root #form-error') || $('#form-error'); if (node) node.innerHTML = uiHTML`<p class="form-error" role="alert">${e(message)}</p>`; }
function closePopover(restoreComposer = false) { const restore = $('#popover-root [data-participant-menu], #popover-root [data-context-menu]') && $('#popover-root').contains(document.activeElement) ? popoverAnchor : null; const editor=restoreComposer&&document.activeElement?.matches('#gif-search,#emoji-search,#sticker-search')?$('#message-input'):null; if(editor&&!editor.disabled)editor.focus({preventScroll:true}); clearTimeout(gifSearchTimer); gifRequest?.abort(); gifRequest=null; ++gifRevision; popoverResizeObserver?.disconnect(); popoverAnchor=null; contextSelection=null; $('#popover-root').innerHTML = ''; if(restore?.isConnected)restore.focus?.({preventScroll:true}); }
function popover(content, anchor, width = 205) {
  closePopover();
  popoverAnchor=anchor;popoverWidth=width;
  $('#popover-root').innerHTML = uiHTML`<div class="popover" style="width:${Math.min(width,window.innerWidth - 24)}px">${content}</div>`;
  positionPopover();
  popoverResizeObserver=new ResizeObserver(positionPopover);
  popoverResizeObserver.observe($('#popover-root .popover'));
}
function positionPopover() {
  const node = $('#popover-root .popover');
  if(!node || !popoverAnchor?.isConnected)return;
  const rect = popoverAnchor.getBoundingClientRect();
  const bounds = overlayBounds(window, CONFIG.overlayEdge);
  const picker = node.querySelector('.expression-picker,.emoji-picker');
  const available = Math.min(picker ? CONFIG.expressionPickerMaxHeight : CONFIG.popoverMaxHeight, bounds.height);
  node.style.width = `${Math.min(popoverWidth, bounds.width)}px`;
  node.style.maxHeight = `${available}px`;
  node.style.setProperty('--picker-available-height', `${Math.max(0, available - 14)}px`);
  node.classList.toggle('picker-tight', available < CONFIG.pickerCompactHeight);
  const height = node.offsetHeight;
  const left = Math.max(bounds.left, Math.min(rect.left, bounds.left + bounds.width - node.offsetWidth));
  const below = rect.bottom + CONFIG.overlayGap;
  const bottom = bounds.top + bounds.height;
  const desired = below + height <= bottom ? below : rect.top - height - CONFIG.overlayGap;
  node.style.left = `${left}px`;
  node.style.top = `${Math.max(bounds.top, Math.min(desired, bottom - height))}px`;
  updateExpressionRail($('#popover-root'));
}
function showAbout() {
  showModal(uiHTML`<div class="modal-emblem">${nexusLogo()}</div><h2 id="modal-title">Nexus connects your world.</h2><p class="modal-description">Communities, direct conversations and shared voice rooms, connected through your Nexus server.</p><div class="check-list"><div>${icon('check')}Your account and conversations are saved on the server.</div><div>${icon('check')}Invite people to a space or reach someone by username.</div><div>${icon('check')}Make your identity yours with animated profile images.</div><div>${icon('check')}Voice, video and screen sharing use real device connections.</div></div><p class="field-hint">Nexus uses authenticated sessions and conversation permissions. Stored messages are not end-to-end encrypted. <a href="/third-party-notices.txt" target="_blank" rel="noopener noreferrer">Third-party licenses</a>.</p><button class="button-primary full-width" style="margin-top:24px" data-action="close-modal">Back to Nexus ${icon('arrow', 14)}</button>`);
}
function showAddServer() {
  showModal(uiHTML`<div class="modal-emblem">${icon('people', 25)}</div><h2 id="modal-title">Add a server</h2><p class="modal-description">Create a server or join one with an invite.</p><button class="option-card" data-action="create-server">${icon('plus', 23)}<span><strong>Create server</strong><small>Add text and voice channels.</small></span>${icon('arrow', 16)}</button><button class="option-card" data-action="join-server">${icon('link', 23)}<span><strong>Join server</strong><small>Use an invitation link or code.</small></span>${icon('arrow', 16)}</button>`);
}
function showCreateServer() {
  showModal(uiHTML`<div class="modal-emblem">${icon('sparkle', 25)}</div><h2 id="modal-title">Create server</h2><p class="modal-description">Add a name and an optional description. You can upload an icon and banner in Server settings.</p><form data-form="create-server"><label for="server-name">SERVER NAME</label><input name="name" id="server-name" maxlength="60" minlength="2" placeholder="Server name" required><label for="server-description">Description</label><textarea name="description" id="server-description" maxlength="180" placeholder="What is this server for?"></textarea><div id="form-error"></div><div class="modal-footer"><button type="button" class="button-secondary" data-action="add-server">Back</button><button class="button-primary">Create your server ${icon('arrow', 14)}</button></div></form>`);
}
function showJoinServer(value = '') {
  showModal(uiHTML`<div class="modal-emblem">${icon('link', 25)}</div><h2 id="modal-title">Join server</h2><p class="modal-description">Paste an invite link or code.</p><form data-form="join-server"><label for="invite-code">INVITE LINK OR CODE</label><input id="invite-code" name="invite" value="${e(value)}" placeholder="Paste your invitation here" required maxlength="300"><div id="form-error"></div><div class="modal-footer"><button class="button-primary full-width">Review server ${icon('arrow', 14)}</button></div></form>`);
}
function showAddChannel(categoryId='') {
  if(modalType==='server-settings')serverChildReturnTab=serverSettingsTab;
  const server=UI.currentServer(state);if(!server||!UI.hasServerPermission(server,'createChannels'))return;
  showModal(CommunityUI.createChannelMarkup(server,server.categories.find(category=>category.id===categoryId)?.name||''),{type:'create-channel'});
}
async function showInvite() {
  const server = UI.currentServer(state); if (!server) { showAddServer(); return; }
  if (!UI.hasServerPermission(server, 'inviteMembers')) { toast(t('Ask a server manager for an invite link.')); return; }
  const { invite } = await request(`/api/servers/${encodeURIComponent(server.id)}/invite`, { method: 'POST', body: {} });
  const link = `${location.origin}/?invite=${invite}`;
  showModal(uiHTML`<div class="modal-emblem">${icon('people', 25)}</div><h2 id="modal-title">Invite people</h2><p class="modal-description">Invite someone to ${e(server.name)}. Copy the link below to invite someone.</p><label for="share-invite">YOUR INVITE LINK</label><input id="share-invite" value="${e(link)}" readonly><div class="modal-footer"><button class="button-primary full-width" data-action="copy-invite">${icon('copy', 15)}Copy invitation</button></div><p class="field-hint">Anyone with this link can join your server. Share it with people you want to invite.</p>${UI.hasServerPermission(server,'manageInvites')?uiHTML`<button class="button-secondary" style="margin-top:15px" data-action="rotate-invite">Replace invite link</button>`:''}`);
}
function showServerSettings(tab = 'general', keepDraft = false) {
  const server = UI.currentServer(state);
  if (!server || !CommunityUI.MANAGEMENT_KEYS.some(key=>UI.hasServerPermission(server,key))) return;
  if (!keepDraft || serverDraft?.id !== server.id) { serverDraft = { ...server }; roleDraft = null; serverMemberId = null; memberSearch={query:'',page:0}; serverGeneralDirty=false;serverPoliciesDirty=false;roleDirty=false;memberRoleDrafts={};serverSettingsScroll.clear(); }
  const available=CommunityUI.serverTabs(server);if(!available.some(([key])=>key===tab))tab=available[0]?.[0];
  const page=modalType==='server-settings'&&$('#server-settings-page');
  if(page){serverSettingsScroll.set(serverSettingsTab,page.scrollTop);serverSettingsTab=tab;page.innerHTML=CommunityUI.serverAdminMarkup(state,server,serverDraft,tab,roleDraft,serverMemberId,memberRoleDrafts,true,memberSearch);syncSettingsNavigation($('#modal-root'),tab);page.scrollTop=serverSettingsScroll.get(tab)||0;settingsNavigation.focusTab(tab);}
  else{serverSettingsTab=tab;showModal(CommunityUI.serverAdminMarkup(state,server,serverDraft,tab,roleDraft,serverMemberId,memberRoleDrafts,false,memberSearch),{type:'server-settings',wide:true});$('#server-settings-page').scrollTop=serverSettingsScroll.get(tab)||0;}
  settingsSearch.refresh();
  if (tab === 'moderation' || tab === 'audit') loadAdministration(tab, server.id).catch(error => toast(error.message,true));
}
function showChannelSettings(channelId) {
  if(modalType==='server-settings')serverChildReturnTab=serverSettingsTab;
  const server = state.servers.find(server => server.channels.some(channel => channel.id === channelId));
  const channel = server?.channels.find(channel => channel.id === channelId);
  if (!channel || !['editChannels','manageChannelPermissions','deleteChannels'].some(key=>UI.hasServerPermission(server,key))) return;
  showModal(CommunityUI.channelSettingsMarkup(server, channel), { type: 'channel-settings', wide: true });
}
async function refreshDiscovery(force = false) {
  if (state.discoveryLoading || !force && Date.now() - discoveryUpdatedAt < CONFIG.discoveryRefreshMs) return;
  state.discoveryLoading = true; state.discoveryError = false;
  if (state.view === 'home' && !state.activeServer && state.homeTab === 'spaces') renderMain();
  try { state.discovery = (await request('/api/discovery')).servers; discoveryUpdatedAt = Date.now(); }
  catch { state.discoveryError = true; }
  finally { state.discoveryLoading = false; if (state.view === 'home' && !state.activeServer && state.homeTab === 'spaces') renderMain(); }
}
async function showPublicServer(serverId,invite='') {
  const endpoint=invite?`/api/invites/${encodeURIComponent(invite)}`:`/api/servers/${encodeURIComponent(serverId)}/join-preview`;
  const {server}=await request(endpoint);joinPreview={server,invite};
  if(server.joined){closeModal();await selectServer(server.id);return;}
  showModal(rulesDialogMarkup(state,server,{join:true,invite}),{type:'join-preview',wide:true});
}
async function confirmServerJoin(button) {
  if(!joinPreview||joinPreview.server.rules?.trim()&&!joinRuleReader.accepted())throw new Error(t('Read the rules and check the confirmation before joining.'));
  const {server,invite}=joinPreview;button.disabled=true;
  const body={rulesAccepted:true,rulesVersion:server.rulesVersion,...(invite?{invite}:{})};
  try {const result=await request(invite?'/api/servers/join':`/api/servers/${encodeURIComponent(server.id)}/join-public`,{method:'POST',body});await refreshWorkspace();discoveryUpdatedAt=0;closeModal();selectServerOverview(result.id);}
  catch(error){if(error.code==='RULES_ACCEPTANCE_REQUIRED'){await showPublicServer(server.id,invite);toast(t('The rules changed. Read the updated rules before joining.'),true);return;}throw error;}
  finally {if(button.isConnected)button.disabled=Boolean(server.rules?.trim()&&!joinRuleReader.accepted());}
}
function updateServerImages() {
  for(const button of document.querySelectorAll('[data-action=server-crop], [data-action=remove-server-image]'))button.disabled=!serverDraft?.[button.dataset.kind];
  const node = $('#server-image-preview');
  if (node && serverDraft) syncMarkup(node,UI.serverImagePreview(serverDraft,{editable:true}));
  const welcomeIcon=$('.welcome-icon-picker [data-icon=server] .welcome-icon-art');if(welcomeIcon&&serverDraft)syncMarkup(welcomeIcon,UI.welcomeIconMarkup({...serverDraft,joinMessageIcon:'server'}));
}
function showCollectionUpload() {
  if(!UI.canWrite(state)||!UI.hasServerPermission(UI.currentServer(state),'attachFiles')){toast(t('You cannot publish attachments in this channel.'),true);return;}
  showModal(uiHTML`<h2 id="modal-title">Add media or files</h2><p class="modal-description">Share images, video, audio or documents. Nothing is published until you select Publish.</p><form id="composer" class="collection-upload-form"><div id="pending-area"></div><button type="button" class="upload-dropzone" data-action="attach">${icon('attachment',28)}<strong>Choose media or files</strong><small>Up to ${UI.bytes(state.config.maxUploadBytes)} per file</small></button><label for="message-input">Caption <span class="field-hint">· optional · Markdown supported</span></label><textarea id="message-input" rows="2" aria-label="Optional caption" placeholder="Add context to your files"></textarea><div id="typing-hint"><span id="character-count"></span></div><div class="modal-footer"><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button type="button" class="button-secondary" data-action="gif">Choose GIF</button><button type="submit" class="button-primary" disabled>Publish</button></div></form>`,{type:'collection-upload',wide:true});
  renderPending();
}
function showForumPost() {
  if(!isForum(UI.activeConversation(state))||state.activeThread||!UI.canWrite(state))return;
  const attachments=UI.hasServerPermission(UI.currentServer(state),'attachFiles')&&UI.activeConversation(state).allowAttachments!==false;
  showModal(uiHTML`<h2 id="modal-title">New forum post</h2><p class="modal-description">The first line is your title. Add more text, Markdown and optional attachments below.</p><form id="composer" class="forum-post-form"><label for="message-input">Post</label><textarea id="message-input" rows="6" aria-label="Forum post" placeholder="Give your post a title&#10;Share what you have in mind…"></textarea><div id="pending-area"></div><div id="typing-hint"><span id="character-count"></span></div><div class="modal-footer">${attachments?uiHTML`<button type="button" class="button-secondary" data-action="attach">${icon('attachment',20)}Add files</button><button type="button" class="button-secondary" data-action="gif">Choose GIF</button>`:''}<button type="button" class="button-secondary" data-action="emoji">${icon('smile',20)}Emoji</button><button type="submit" class="button-primary">Create post</button></div></form>`,{type:'forum-post',wide:true});
  restoreComposer();updateComposerLimit();
}

function syncChannelType() {
  const select=$('#channel-type')||$('#edit-channel-type');if(!select)return;
  const hint=$('#channel-type-hint'),fields=$('#channel-cover-fields');if(hint)hint.textContent=CommunityUI.CHANNEL_DESCRIPTIONS[select.value];if(fields)fields.hidden=!isForum({type:select.value});
}
function showProfile(userId) { if(state.blockedIds.includes(userId))return;showModal(UI.profileMarkup(state, userFor(userId)), { type: 'profile', profile: true, profileUserId:userId }); }
function showSettings(tab = 'profile', keepDraft = false) {
  if(tab!=='media')mediaDiagnostics.close();
  if (!keepDraft) {profileDraft={...state.user};profileDirty=false;settingsScroll.clear();}
  const stable=modalType==='settings'&&$('#settings-page');
  if(stable) {
    if(settingsTab===tab){refreshSettingsControls();if(tab==='account')loadAccountSecurity();return;}
    settingsScroll.set(settingsTab,$('#settings-page').scrollTop);
    settingsTab=tab;$('#settings-page').innerHTML=UI.settingsPageMarkup(state,tab,preferences,profileDraft);
    syncSettingsNavigation($('#modal-root'),tab);
    $('#settings-page').scrollTop=settingsScroll.get(tab)||0;
    settingsNavigation.focusTab(tab);
  } else {settingsTab=tab;showModal(UI.settingsMarkup(state,tab,preferences,profileDraft),{type:'settings',wide:true});}
  refreshSettingsControls();settingsSearch.refresh();
  if (tab === 'media') { refreshMediaControls(); mediaPreferences.refresh().catch(error => toast(mediaError(error), true)); mediaDiagnostics.open({requestAccess:true}).catch(error=>toast(mediaError(error),true)); }
  if (tab === 'account') loadAccountSecurity();
}
function refreshMediaControls() {
  const model = state.mediaSettings; if (!model) return;
  const menu = $('#popover-root [data-media-menu]');
  if (menu) { syncMarkup($('#popover-root .popover'), mediaMenuMarkup(menu.dataset.mediaMenu, model)); positionPopover(); }
  for (const select of document.querySelectorAll('#settings-page [data-media-device]')) {
    const markup = deviceOptionsMarkup(select.dataset.mediaDevice, model);
    if (select._deviceOptions !== markup) { select.innerHTML = markup; select._deviceOptions = markup; }
  }
  for (const input of document.querySelectorAll('#settings-page [data-media-setting], #popover-root [data-media-setting]')) {
    const value = model.preferences[input.dataset.mediaSetting];
    if (input.type === 'checkbox') input.checked = value; else input.value = value;
    input.disabled = model.busy || input.dataset.mediaDevice === 'speaker' && !model.outputSupported || ['microphone','camera'].includes(input.dataset.mediaDevice) && !model.captureSupported;
    if (input.tagName === 'SELECT') selectMenus.sync(input);
  }
  for (const button of document.querySelectorAll('#settings-page [data-action^=media-]')) {
    button.disabled = model.busy || button.dataset.action==='media-test-microphone'&&!model.captureSupported;
  }
  for (const node of document.querySelectorAll('.media-inline-error')) { node.hidden = !model.error; node.textContent = model.error; }
  for (const node of document.querySelectorAll('[data-quality-summary]')) node.textContent = qualitySummary(node.dataset.qualitySummary, model.preferences);
  refreshCaptureStatus();
  if(mediaDiagnostics?.active && !model.busy)mediaDiagnostics.open().catch(()=>{});
}
function refreshCaptureStatus() {
  for (const node of document.querySelectorAll('[data-capture-status]')) {
    const track = node.dataset.captureStatus === 'camera' ? call.currentCameraTrack() : call.currentScreenTrack(), actual = track?.getSettings?.();
    node.textContent = actual?.width && actual?.height ? `Capture: ${actual.width} × ${actual.height}${actual.frameRate ? ` · ${Math.round(actual.frameRate)} FPS` : ''}` : '';
  }
  for (const node of document.querySelectorAll('[data-screen-audio-status]')) {
    const track = call.currentScreenAudioTrack();
    node.textContent = !call.sharing ? '' : track ? track.enabled ? t('Screen audio is being shared.') : t('Screen audio is muted.') : t('This source has no shared audio. Stop sharing and select a source with Share audio enabled.');
  }
}
async function playSpeakerTest() { await mediaDiagnostics.testSpeakers(mediaPreferences.preferences.speakerId); }
function stopSpeakerTest() { mediaDiagnostics.close(); }
function updateProfileCard() {
  for(const button of document.querySelectorAll('[data-action=profile-crop], [data-action=remove-profile-image]'))button.disabled=!profileDraft?.[button.dataset.kind];
  const profileCard = $('#profile-card-content'); if (profileCard) syncMarkup(profileCard,UI.profileCard(profileDraft,{editable:true}));
}
function showSearch(kind = 'quick') {
  const messageSearch = kind === 'messages' || kind === 'pinned';
  if (messageSearch && !state.activeConv) { toast(t('Open a conversation to search its messages.')); return; }
  if (kind === 'new-dm') dmContactsPage = { users: [], cursor: null };
  const title = kind === 'discovery' ? t('Search public servers') : kind === 'new-dm' ? t('New message') : kind === 'pinned' ? t('Pinned messages') : messageSearch ? t('Search messages') : t('Search Nexus');
  showModal(uiHTML`<h2 id="modal-title">${title}</h2><p class="modal-description">${kind === 'discovery' ? t('Find public communities by name or description.') : kind === 'new-dm' ? t('Your previous conversations. Search a username to find someone new.') : kind === 'pinned' ? t('Pinned messages in this conversation.') : messageSearch ? `Search in ${e(UI.conversationName(state))}.` : t('Search your channels, communities, and people.')}</p>${kind !== 'pinned' ? uiHTML`<input id="workspace-search" type="search" placeholder="${kind === 'discovery' ? t('Search public servers…') : kind === 'new-dm' ? t('Type a username…') : messageSearch ? t('Search messages…') : t('Search channels or people…')}" autocomplete="off" aria-label="Search">` : ''}<div class="search-results" id="search-results"></div>`, { type: `search:${kind}`,wide:kind==='discovery' });
  if(kind!=='pinned')$('#workspace-search')?.focus({preventScroll:true});
  runSearch('', kind).catch(error => toast(error.message, true));
}
async function runSearch(query, kind, { append = false } = {}) {
  if (kind === 'new-dm') { await searchDMContacts(query, { append }); return; }
  if(kind==='discovery'){await discoverySearch.search(query);return;}
  const revision = ++searchRevision;
  let html = '';
  if (kind === 'messages' || kind === 'pinned') {
    const result = await request(`/api/conversations/${encodeURIComponent(state.activeConv)}/messages?${new URLSearchParams(kind === 'pinned' ? { pinned: 'true' } : { q: query })}`);
    searchResults = result.messages;
    html = searchResults.map(m => uiHTML`<button class="search-item" data-action="search-result-message" data-id="${e(m.id)}">${UI.avatar(userFor(m.authorId))}<span><strong>${e(userFor(m.authorId).displayName)} <small style="display:inline;margin-left:8px">${UI.formatTime(m.createdAt)}</small></strong><small>${e(m.text || t('An attachment worth keeping.'))}</small></span>${icon('arrow', 13)}</button>`).join('');
  } else {
    const q = query.toLowerCase();
    if (kind === 'quick') {
      html = state.servers.flatMap(s => s.channels.map(c => ({ ...c, serverName: s.name }))).filter(c => `${c.name} ${c.serverName}`.toLowerCase().includes(q)).slice(0, 8).map(c => uiHTML`<button class="search-item" data-action="conversation" data-id="${e(c.id)}">${icon(c.type === 'voice' ? 'voice' : 'hash', 20)}<span><strong>${e(c.name)}</strong><small>${e(c.serverName)}</small></span>${icon('arrow', 13)}</button>`).join('');
    }
    const usernameQuery = normalizeUsernameQuery(query);
    let users = state.users.filter(u => u.id !== state.user.id && u.username.toLowerCase().includes(usernameQuery.toLowerCase()));
    if (usernameQuery.length >= CONFIG.usernameSearchMinLength) {
      const result = await request(`/api/users?q=${encodeURIComponent(query)}`); users = result.users;
      for (const user of users) if (!state.users.some(u => u.id === user.id)) state.users.push(user);
    }
    html += users.slice(0, 10).map(u => uiHTML`<button class="search-item" data-action="open-dm" data-id="${e(u.id)}">${UI.avatar(u, { status: true })}<span><strong>${e(u.displayName)}</strong><small>@${e(u.username)}</small></span>${icon('chat', 15)}</button>`).join('');
  }
  if (revision !== searchRevision || modalType !== `search:${kind}`) return;
  syncMarkup($('#search-results'),html || uiHTML`<div class="empty-state">${icon(kind === 'pinned' ? 'pin' : 'search')}<p>${kind === 'pinned' ? t('No pinned messages yet. Keep a good one using the pin button on a message.') : query ? t('Nothing here yet. Try a different name or word.') : kind === 'new-dm' ? t('Search for a username to start your first conversation.') : t('A little quiet here. Start something good.')}</p></div>`);
}
async function searchDMContacts(query, { append = false } = {}) {
  const revision = ++searchRevision, normalized = normalizeUsernameQuery(query);
  const current = () => revision === searchRevision && modalType === 'search:new-dm' && normalizeUsernameQuery($('#workspace-search')?.value || '') === normalized;
  if (normalized && normalized.length < CONFIG.usernameSearchMinLength) {
    if (current()) syncMarkup($('#search-results'), uiHTML`<div class="empty-state">${icon('search')}<p>Type at least ${CONFIG.usernameSearchMinLength} characters of a username.</p></div>`);
    return;
  }
  const results = $('#search-results');
  if (!append) syncMarkup(results, uiHTML`<p class="search-loading" role="status">Loading…</p>`);
  try {
    const response = await request(normalized ? `/api/users?q=${encodeURIComponent(query)}` : `/api/dms/contacts${append && dmContactsPage.cursor ? `?cursor=${encodeURIComponent(dmContactsPage.cursor)}` : ''}`);
    if (!current()) return;
    const users = response.users.filter(user => user.id !== state.user.id && !state.blockedIds.includes(user.id));
    for (const user of users) { const at=state.users.findIndex(item=>item.id===user.id);if(at>=0)state.users[at]=user;else state.users.push(user); }
    if (!normalized) dmContactsPage = { users: append ? [...new Map([...dmContactsPage.users,...users].map(user=>[user.id,user])).values()] : users, cursor:response.nextCursor || null };
    const visible = (normalized ? users : dmContactsPage.users).filter(user=>!state.blockedIds.includes(user.id));
    const top = append ? results.scrollTop : 0;
    const markup = visible.map(user=>uiHTML`<button class="search-item" data-action="open-dm" data-id="${e(user.id)}">${UI.avatar(user,{status:true})}<span><strong>${e(user.displayName)}</strong><small>@${e(user.username)}</small></span>${icon('chat',15)}</button>`).join('');
    syncMarkup(results, (markup || uiHTML`<div class="empty-state">${icon(normalized?'search':'chat')}<p>${normalized?t('No users found. Try a different username.'):t('No previous conversations yet. Search a username to start one.')}</p></div>`) + (!normalized && dmContactsPage.cursor ? uiHTML`<button type="button" class="button-secondary dm-contacts-more" data-action="more-dm-contacts">Show more conversations</button>` : ''));
    results.scrollTop = top;
  } catch (error) {
    if (current()) {if(!append)syncMarkup(results,uiHTML`<div class="empty-state">${icon('search')}<p>Could not load ${normalized?t('search results'):t('previous conversations')}.</p><button type="button" class="button-secondary" data-action="retry-dm-contacts">Try again</button></div>`);toast(error.message,true);}
  }
}
async function openDM(userId) {
  const { id } = await request('/api/dms', { method: 'POST', body: { userId } });
  await refreshWorkspace(); modalDirty = false; closeModal(); state.homeTab = 'inbox'; await selectConversation(id);
}
async function react(messageId, emoji) {
  const result = await request(`/api/messages/${encodeURIComponent(messageId)}/reactions`, { method: 'POST', body: { emoji } });
  upsertMessage(result.message);
}
function renderDock() {
  callWindow.update();state.callWindow=callWindow.snapshot();
  const dock = $('#call-dock'), inCallView = state.view === 'voice' && state.activeConv === call.active?.conversationId;
  const sources = inCallView ? [] : callPreview.sources(), markup = UI.callDockMarkup(state, getCall(),{previewCount:sources.length});
  placeCallDock({dock,app:$('#app'),sidebar:$('#sidebar'),userBar:$('#user-bar'),width:window.innerWidth});
  dock.hidden = !markup;
  syncMarkup($('#call-dock-controls'), markup);
  dock.classList.toggle('has-preview',callPreview.update(Boolean(markup),sources));
}
window.matchMedia(`(max-width:${CONFIG.mobileBreakpoint}px)`).addEventListener('change',()=>renderDock());
function renderCall() {
  shareScreen.sync();
  releaseAnnouncements.check();refreshCaptureStatus();
  callWindow.update();state.callWindow=callWindow.snapshot();
  if(state.user){const controls=$('#sidebar .user-controls');if(controls)syncMarkup(controls,UI.userControls(call));}
  const activeId = call.active?.conversationId || null;
  if (activeId !== previousCallId) {
    state.mediaSources = {};
    if (state.user) sounds.play(activeId ? 'join' : 'leave');
    previousCallId = activeId;
  }
  if (state.user && state.view === 'voice' && !mediaView.update()) renderMain();
  mediaView.bind(); renderDock();
  if (!getCall().active) $('#media-root').innerHTML = '';
}
function bindMedia() { mediaView.bind(); }
async function changeCallControl(action) {
  const current=getCall();
  if(!current.active&&!['mute','deafen'].includes(action)){toast(t('Join a voice room or start a call to use these controls.'));return;}
  const before=action==='mute'?current.muted:current.deafened;
  if(action==='mute')call.toggleMute();else if(action==='deafen')call.toggleDeafen();else if(action==='toggle-video'){await call.toggleVideo();await mediaPreferences.refresh();}else if(action==='toggle-screen'){if(call.sharing)await call.stopScreen();else shareScreen.open();}
  const after=action==='mute'?current.muted:current.deafened;
  if(['mute','deafen'].includes(action)&&before!==after)await sounds.feedback(action==='mute'?(after?'mute':'unmute'):(after?'deafen':'undeafen'));
  bindMedia();renderChrome();
}
async function handleFloatingCallAction(action) {
  if(['mute','deafen','toggle-video'].includes(action))await changeCallControl(action);
  else if(action==='leave-voice'){call.leave();renderCall();toast(t('You left the conversation.'));}
  else if(action==='return-to-call'){const conversation=call.active?.conversationId;if(conversation){await selectConversation(conversation);state.view='voice';renderAll();}}
}
async function joinVoice(video = false, invite = false) {
  if (!state.activeConv || call.joining || mediaView.preparingAudio) return;
  const target = state.activeConv;
  const timeout=activeTimeout(UI.currentServer(state));if(timeout){showModerationRestriction({...timeout,serverName:UI.currentServer(state).name});return;}
  mediaView.preparingAudio=true;mediaView.audio.unlock();
  try {
    Object.assign(state.config, await request('/api/config'));
    toast(call.getCanSpeak(target) ? t('Waiting for microphone access…') : t('Joining as a stage listener…'));
    await call.join(target, { video, invite });
    await mediaPreferences.refresh();
    if (target === state.activeConv) state.view = 'voice';
    renderAll();
  } finally { mediaView.preparingAudio=false;if(!call.active)mediaView.bind(); }
}
function showIncomingCall(payload) {
  if(state.blockedIds.includes(payload.user.id))return;
  if (call.active || incomingCall) return;
  incomingCall = payload;
  sounds.startRing();
  if (!state.users.some(u => u.id === payload.user.id)) state.users.push(payload.user);
  if (modalType && !canDismissModal({type:modalType,hasForm:Boolean($('#modal-root form')),dirty:modalDirty,busy:Boolean(imageUploads)},'backdrop')) { toast(`Incoming call from ${payload.user.displayName}. Close this dialog to answer.`); return; }
  showModal(uiHTML`<div style="text-align:center;padding-top:12px">${UI.avatar(payload.user, { status: true })}<h2 id="modal-title" style="margin:20px 0 10px">${e(payload.user.displayName)}</h2><p class="modal-description">${payload.video ? t('Incoming video call.') : t('Incoming voice call.')}</p><div class="modal-footer" style="justify-content:center"><button class="button-danger" data-action="decline-call">${icon('hangup', 17)}Decline</button><button class="button-primary" data-action="accept-call">${icon(payload.video ? 'video' : 'phone', 17)}Answer</button></div></div>`, { type: 'incoming' });
}
function showAuth(mode = 'login', error = '', notice = '') {
  if(!state.user)messageCooldowns.attach(null);
  browserNotifications.detach();
  animatedMedia.reset();inlineVideos.reset();
  composerResizeObserver?.disconnect();preferenceSync.detach();clearTimeout(reconnectTimer);
  if(!['reset-password','verify-email'].includes(mode))recoveryProof=null;
  document.title = mode==='register'?t('Nexus · Create account'):mode==='login'?t('Nexus · Sign in'):t('Nexus · Account recovery');
  closeModal(true,true);closePopover();
  $('#app').inert=true;$('#app').setAttribute('aria-hidden','true');$('#auth-screen')?.remove();
  const node=document.createElement('div');node.id='auth-screen';node.className='auth-screen';
  node.innerHTML=authScreenMarkup(mode,state.config,{error,notice,emailMode:Boolean(state.config.passwordRecovery?.emailAvailable)});
  document.body.append(node);syncConnectionBanner();
}
function enterRecoveryLink() {
  const proof=readRecoveryFragment(location.hash);if(!proof)return false;
  recoveryProof=proof;history.replaceState(null,'',location.pathname+location.search);
  sounds.stopAll();socket?.disconnect();call.leave(false);state.user=null;state.connected=false;
  showAuth(proof.mode);return true;
}
async function loadAccountSecurity() {
  if(!state.user)return;
  const revision=++securityRevision,userId=state.user.id;
  state.securityLoading=true;
  try {
    const value=await request('/api/account/security');
    if(revision!==securityRevision||state.user?.id!==userId)return;
    state.accountSecurity=value;state.securityLoading=false;
    const panel=$('#account-security-panel');if(modalType==='settings'&&settingsTab==='account'&&panel)syncMarkup(panel,accountSecurityMarkup(value));
  } catch(error) {
    if(revision!==securityRevision||state.user?.id!==userId)return;
    state.securityLoading=false;const panel=$('#account-security-panel');
    if(panel)syncMarkup(panel,uiHTML`<section class="account-security"><h3>Account recovery</h3><p class="form-error" role="alert">${e(error.message)}</p><button class="button-secondary" data-action="refresh-account-security">Try again</button></section>`);
  }
}
function returnAccountSecurity() { modalDirty=false;displayedRecoveryCodes=[];showSettings('account',true); }
function downloadRecoveryCodes() {
  if(!displayedRecoveryCodes.length||!state.user)return;
  const text=`Nexus recovery codes\nAccount: @${state.user.username}\n\nEach code can reset your password. Keep these private.\nNew codes and password recovery invalidate previous codes.\n\n${displayedRecoveryCodes.join('\n')}\n`;
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=SECURITY_UI_CONFIG.codeFilename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),CONFIG.downloadUrlLifetimeMs);
}
async function uploadFiles(files, purpose = 'attachment', serverId = null, onProgress, signal) {
  const uploaded = [];
  for (const file of files) uploaded.push(await uploadFile(file, { request, config: state.config, purpose, serverId, onProgress, signal }));
  return uploaded;
}
async function jumpMessage(messageId) {
  chatScroll.history();
  const conversationId=state.activeConv,threadId=state.activeThread?.id||null,revision=++messageRevision;
  if (!state.messages.some(message=>message.id===messageId)&&state.activeThread?.id!==messageId) {
    const result=await request(`/api/conversations/${conversationId}/messages?around=${encodeURIComponent(messageId)}${threadId?`&threadId=${encodeURIComponent(threadId)}`:''}`);
    if(revision!==messageRevision||conversationId!==state.activeConv||threadId!==(state.activeThread?.id||null))return;
    state.messages=result.messages;state.hasMore=result.hasMore;state.historyWindow=Boolean(result.hasNewer);state.loadingMessages=false;renderMessages();
  }
  const node=document.getElementById(`message-${messageId}`)||document.querySelector(`[id^="collection-${CSS.escape(messageId)}-"]`)||document.getElementById(`topic-${messageId}`);
  if(node){chatScroll.jump(node);node.classList.remove('highlight-message');void node.offsetWidth;node.classList.add('highlight-message');}
  else if(state.activeThread?.id===messageId)chatScroll.jump($('#message-list'));
  else toast(t('That message is no longer available in this conversation.'));
  updateScrollButton();
}
const historyRequests=new Set();
async function loadEarlier() {
  if (!state.hasMore || !state.messages.length) return;
  const conv=state.activeConv,thread=state.activeThread?.id || '',before=state.messages[0].id;
  const key=JSON.stringify([conv,thread,before]);
  if(historyRequests.has(key)) return;
  historyRequests.add(key);
  try {
    const result=await request(`/api/conversations/${encodeURIComponent(conv)}/messages?before=${encodeURIComponent(before)}${thread ? `&threadId=${encodeURIComponent(thread)}` : ''}`);
    if(conv!==state.activeConv || thread!==(state.activeThread?.id||'') || before!==state.messages[0]?.id) return;
    const scroller=$('#message-scroll'),height=scroller?.scrollHeight||0,top=scroller?.scrollTop||0;
    state.messages=result.messages.concat(state.messages);state.hasMore=result.hasMore;
    chatScroll.history();renderMessages();if(scroller)scroller.scrollTop=top+scroller.scrollHeight-height;
  } finally {historyRequests.delete(key);}
}

// One delegated interaction layer keeps freshly rendered views consistent.
document.addEventListener('error', event => { UI.imageFailed(event.target); }, true);
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if(event.composedPath().some(node=>node?.id==='select-menu-root'))return;
  if (!event.target.closest('#toasts') && !$('#popover-root').contains(event.target)) closePopover();
  if (event.target.classList.contains('modal-overlay')) { requestModalClose('backdrop'); return; }
  if (!button || button.disabled) return;
  let action = button.dataset.action, id = button.dataset.id, actionAnchor=button;
  if(button.closest('[data-participant-menu]')&&!['participant-mute','participant-reset','close-picker'].includes(action))closePopover();
  if(!button.dataset.contextKey&&['profile-upload','server-upload','profile-crop','server-crop','remove-profile-image','remove-server-image'].includes(action))closePopover();
  try {
    if(button.dataset.contextKey){
      const selection=contextSelection;
      const option=contextMenuModel(contextMenuState(),selection,contextCapabilities())?.items.find(item=>item.key===button.dataset.contextKey);
      if(!option){closePopover();return;}
      const source=selection.node,rect=button.getBoundingClientRect();
      actionAnchor={get isConnected(){return source?.isConnected;},focus:options=>source?.focus?.(options),getBoundingClientRect:()=>rect};
      action=option.action;id=option.id;
      for(const key of ['id','serverId','value','kind','index','direction','status','category','emoji'])if(option[key]!==undefined)button.dataset[key]=String(option[key]);
      closePopover();
      if(option.serverId&&state.activeServer!==option.serverId)await selectServer(option.serverId);
    }
    switch (action) {
      case 'reload-client':
        notices.dismissAction('reload-client');
        if (canRefreshClient()) location.reload();
        else { const effects = [call.active || call.joining ? 'end your current call' : '', modalDirty || profileDirty ? 'discard unsaved settings' : '', state.pending.length || imageUploads ? 'discard pending uploads' : '', state.sending ? 'interrupt the message being sent' : ''].filter(Boolean);
          showConfirmation(uiHTML`<h2 id="confirmation-title">Reload Nexus?</h2><p class="modal-description">${effects.length ? `Reloading will ${e(effects.join(' and '))}.` : t('The interface will reload to the current version.')} Sent messages remain saved.</p><div class="confirmation-actions"><button class="button-secondary" data-action="dismiss-confirmation">Keep using Nexus</button><button class="button-primary" data-action="confirm-client-reload">Reload Nexus</button></div>`, 'client-update'); }
        break;
      case 'confirm-client-reload': location.reload(); break;
      case 'home': state.homeTab = 'spaces'; state.activeThread = null; selectHome(); break;
      case 'inbox': state.homeTab = 'inbox'; selectHome(); break;
      case 'community-home': closePopover();selectServerOverview(button.dataset.serverId||state.activeServer);break;
      case 'server': await selectServer(id); break;
      case 'conversation': closeModal(); await selectConversation(id); break;
      case 'toggle-sidebar': $('#app').classList.toggle('sidebar-open');requestAnimationFrame(()=>revealSidebarSelection($('#sidebar-content'),state.activeConv,state.view==='home'&&Boolean(state.activeServer)));break;
      case 'more-members': growMembers(); break;
      case 'toggle-members': {
        const enabled=memberPanelEnabled(state.view,preferences);
        if(window.innerWidth<=CONFIG.membersOverlayBreakpoint){
          const open=$('#app').classList.toggle('show-members');
          if(open&&!enabled)setMemberPanelEnabled(true);
        }else setMemberPanelEnabled(!enabled);
        renderMemberPanel();break; }
      case 'about': showAbout(); break;
      case 'add-server': showAddServer(); break;
      case 'create-server': showCreateServer(); break;
      case 'join-server': showJoinServer(); break;
      case 'add-channel': showAddChannel(button.dataset.category||''); break;
      case 'server-settings': showServerSettings(); break;
      case 'server-tab': showServerSettings(button.dataset.tab, true); settingsNavigation.close({restoreFocus:true}); break;
      case 'edit-channel': showChannelSettings(id); break;
      case 'rules-section': scrollToRuleSection($('#modal-root'),id,{smooth:preferences.motion!==false&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches});break;
      case 'channel-topic': {const server=UI.currentServer(state),channel=UI.activeConversation(state);if(server&&channel)showModal(channelTopicMarkup(state,server,channel),{type:'channel-topic',wide:true});break;}
      case 'channel-link': {if(modalDirty||imageUploads){toast(t('Save or close your current edits before opening another channel.'));break;}if(!state.servers.some(server=>server.channels.some(channel=>channel.id===id))){toast(t('This channel is not available to your account.'),true);break;}closeModal();await selectConversation(id);break;}
      case 'insert-channel-reference': insertChannelReference(id);break;
      case 'server-rules': {
        const server = state.servers.find(server=>server.id===(button.dataset.serverId||state.activeServer)); if (!server) break;
        closePopover();showModal(rulesDialogMarkup(state,server),{type:'server-rules',wide:true}); break;
      }
      case 'edit-role': {
        const role=orderedRoles(UI.currentServer(state)).find(role=>role.id===id); if (!role) break;
        roleDraft = { ...role }; showServerSettings('roles', true); break;
      }
      case 'new-role': roleDraft = null; showServerSettings('roles', true); break;
      case 'delete-role':
        showModal(uiHTML`<h2 id="modal-title">Delete role?</h2><p class="modal-description">This removes the role from every assigned member and updates private channel access.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-delete-role" data-id="${e(id)}">Delete role</button></div>`); break;
      case 'confirm-delete-role':
        await request(`/api/servers/${encodeURIComponent(state.activeServer)}/roles/${encodeURIComponent(id)}`, { method: 'DELETE' });
        await refreshWorkspace(); modalDirty=false;roleDirty=false; roleDraft = null; showServerSettings('roles', true); break;
      case 'delete-channel':
        showModal(uiHTML`<h2 id="modal-title">Delete channel?</h2><p class="modal-description">The channel, its messages and attached files will be permanently removed.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-delete-channel" data-id="${e(id)}">Delete channel</button></div>`); break;
      case 'confirm-delete-channel':
        await request(`/api/channels/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refreshWorkspace(); closeModal(); renderAll(); toast(t('Channel deleted.')); break;
      case 'refresh-discovery': await refreshDiscovery(true); break;
      case 'discover-server': await showPublicServer(id); break;
      case 'confirm-server-join': await confirmServerJoin(button);break;
      case 'switch-media-source': {
        const tile = UI.voiceTiles(state).find(tile => UI.voiceTileKey(tile) === button.dataset.key);
        if (!tile?.camera || !tile.sharing) break;
        state.mediaSources[button.dataset.key] = tile.kind === 'screen' ? 'camera' : 'screen';
        state.mediaFocus = button.dataset.key; renderCall(); break;
      }
      case 'focus-media': state.mediaFocus = button.dataset.key; renderCall(); break;
      case 'clear-media-focus': state.mediaFocus = 'grid'; renderCall(); break;
      case 'fullscreen-media': await toggleMediaFullscreen(button.closest('[data-media-key]')); break;
      case 'enable-call-audio': await mediaView.enableAudio(); break;

      case 'server-upload': serverUploadKind = button.dataset.kind; $('#server-image-input').click(); break;
      case 'remove-server-image': if (serverDraft) { modalDirty=true;serverGeneralDirty=true; serverDraft[button.dataset.kind] = ''; updateServerImages(); } break;
      case 'invite': await showInvite(); break;
      case 'copy-invite':
        try { await navigator.clipboard.writeText($('#share-invite').value); toast(t('Invitation copied. Good company is on its way.')); }
        catch { $('#share-invite').select(); toast(t('Select and copy this invitation link.')); }
        break;
      case 'rotate-invite':
        await request(`/api/servers/${encodeURIComponent(state.activeServer)}/invite`, { method: 'POST', body: { rotate: true } }); await showInvite(); toast(t('New invitation created. The previous link no longer works.')); break;
      case 'workspace-menu': {
        popover(uiHTML`${state.servers.length ? state.servers.map(server => uiHTML`<button class="popover-item" data-action="server" data-id="${e(server.id)}">${icon('folder')}${e(server.name)}</button>`).join('') : uiHTML`<p class="field-hint" style="padding:8px">Your first community starts here.</p>`}<div class="popover-divider"></div><button class="popover-item" data-action="create-server">${icon('plus')}Create a space</button><button class="popover-item" data-action="join-server">${icon('link')}Join with an invite</button>`, button, 250); break;
      }
      case 'server-menu': {
        const server = UI.currentServer(state);if(!server)break;
        const hasActions=['inviteMembers','createChannels','manageCategories',...CommunityUI.MANAGEMENT_KEYS].some(key=>UI.hasServerPermission(server,key));
        popover(uiHTML`${UI.hasServerPermission(server,'inviteMembers') ? uiHTML`<button class="popover-item" data-action="invite">${icon('link')}Invite people</button>` : ''}${UI.hasServerPermission(server,'createChannels') ? uiHTML`<button class="popover-item" data-action="add-channel">${icon('plus')}Create channel</button>` : ''}${UI.hasServerPermission(server,'manageCategories') ? uiHTML`<button class="popover-item" data-action="new-category">${icon('folder')}Create category</button>` : ''}${CommunityUI.MANAGEMENT_KEYS.some(key=>UI.hasServerPermission(server,key)) ? uiHTML`<button class="popover-item" data-action="server-settings">${icon('settings')}Server settings</button>` : ''}${hasActions?uiHTML`<div class="popover-divider"></div>`:''}${server.role==='owner'?uiHTML`<button class="popover-item danger" data-action="delete-server" data-id="${e(server.id)}">${icon('trash')}Delete server</button>`:uiHTML`<button class="popover-item danger" data-action="leave-server">${icon('logout')}Leave server</button>`}`,button,250); break;
      }
      case 'context-copy': await navigator.clipboard.writeText(button.dataset.value);toast(t('Copied.'));break;
      case 'copy-user-username': {const user=state.users.find(user=>user.id===id)||(state.user.id===id?state.user:null);if(user){await navigator.clipboard.writeText('@'+user.username);toast(t('Username copied.'));}break;}
      case 'context-call-user': await openDM(id);state.view='voice';renderAll();await joinVoice(false,true);break;
      case 'context-start-call': closeModal();await selectConversation(id);state.view='voice';renderAll();await joinVoice(false,true);break;
      case 'context-mark-read': {
        const conversations=button.dataset.kind==='server'?state.servers.find(server=>server.id===id)?.channels.filter(channel=>channel.unread):[state.servers.flatMap(server=>server.channels).concat(state.dms).find(conversation=>conversation.id===id)];
        try{for(const conversation of conversations||[]){if(!conversation)continue;await request(`/api/conversations/${encodeURIComponent(conversation.id)}/read`,{method:'POST',body:{}});conversation.unread=0;}}
        finally{renderChrome();}break;
      }
      case 'profile': showProfile(id); break;
      case 'dismiss-toast': notices.dismiss(button.closest('.toast'));break;
      case 'position-attachment': {const file=state.pending[Number(button.dataset.index)];if(file){const crop=await artworkEditor.open({url:file.localUrl||file.url,crop:file.previewCrop,kind:'attachment',title:t('Position image preview')});if(crop&&state.pending.includes(file)){file.previewCrop=crop;renderPending();}}break;}
      case 'toggle-attachment-spoiler': {const file=state.pending[Number(button.dataset.index)];if(file&&(file.spoiler||!UI.currentServer(state)||UI.hasServerPermission(UI.currentServer(state),'useSpoilers'))){file.spoiler=!file.spoiler;renderPending();}break;}
      case 'reveal-image': {const message=messageForUI(id),index=Number(button.dataset.index);if(message?.attachments?.[index]?.spoiler){state.revealedSpoilers.add(`${id}:${index}`);renderMessages();}break;}
      case 'conversation-menu': {const peer=UI.activeConversation(state)?.peerId;popover(uiHTML`<button class="popover-item" data-action="start-call">${icon('phone',20)}Start voice call</button><button class="popover-item danger" data-action="delete-dm" data-id="${e(state.activeConv)}">${icon('trash',20)}Delete conversation</button><button class="popover-item danger" data-action="block-user" data-id="${e(peer)}">${icon('ban',20)}Block user</button>`,button,260);break;}
      case 'view-image': imageViewer.open(id,Number(button.dataset.index)); break;
      case 'view-channel-cover': imageViewer.cover(UI.activeConversation(state)); break;
      case 'viewer-next': imageViewer.navigate(1); break;
      case 'viewer-previous': imageViewer.navigate(-1); break;
      case 'viewer-zoom': imageViewer.zoomBy(Number(button.dataset.delta)); break;
      case 'viewer-fit': imageViewer.resetZoom();break;
      case 'viewer-download': await imageViewer.download(); break;
      case 'download-file': {const file=messageForUI(id)?.attachments?.[Number(button.dataset.index)];if(file)await imageViewer.download(file);break;}
      case 'collection-upload': showCollectionUpload();break;
      case 'forum-layout': preferences.forumLayout=button.dataset.layout==='list'?'list':'grid';savePreferences();break;
      case 'forum-post': showForumPost();break;
      case 'collection-layout': preferences.mediaLayout=button.dataset.layout==='list'?'list':'grid';savePreferences();renderMain();break;
      case 'channel-cover-upload': $('#channel-cover-input').click();break;
      case 'remove-channel-cover': {const input=$('#channel-cover-value');if(input){input.value='';$('#channel-cover-preview').innerHTML=uiHTML`<span>${icon('image',28)}Optional forum cover</span>`;for(const control of document.querySelectorAll('[data-action=channel-cover-crop], [data-action=remove-channel-cover]'))control.disabled=true;modalDirty=true;}break;}
      case 'open-dm': await openDM(id); break;
      case 'new-dm': showSearch('new-dm'); break;
      case 'more-dm-contacts': button.disabled=true;try{await runSearch('', 'new-dm', {append:true});}finally{if(button.isConnected)button.disabled=false;}break;
      case 'retry-dm-contacts': await runSearch($('#workspace-search')?.value || '', 'new-dm');break;
      case 'quick-search': showSearch('quick'); break;
      case 'search-discovery': showSearch('discovery'); break;
      case 'more-discovery': await discoverySearch.more(); break;
      case 'retry-discovery': await discoverySearch.search(discoverySearch.query); break;
      case 'search-messages': showSearch('messages'); break;
      case 'pinned': await showPins(); break;
      case 'search-result-message': {
        const message = searchResults.find(m => m.id === id); closeModal(); if(message && isForum(UI.activeConversation(state))) await openThread(message.threadId || message.id);
        await jumpMessage(id); break;
      }
      case 'jump-message': await jumpMessage(id); break;
      case 'load-earlier': button.disabled = true; await loadEarlier(); break;
      case 'expression-server': {const root=$('#popover-root .expression-picker');showExpressionPicker(popoverAnchor,{tab:root?.dataset.expressionTab||'emoji',serverId:button.dataset.serverId,category:button.dataset.serverId==='all'?$('#popover-root .emoji-picker')?.dataset.category||'Faces':'Server'});revealPickerSelection($('#popover-root [data-action=expression-server][aria-pressed=true]'));break;}
      case 'emoji-category-rail':
      case 'expression-rail': {const rail=button.closest('.expression-server-navigation,.emoji-category-navigation')?.querySelector('.expression-server-list,.emoji-category-bar');if(rail){rail.scrollLeft+=Number(button.dataset.direction)*Math.max(100,rail.clientWidth*.8);updateExpressionRail($('#popover-root'));}break;}
      case 'expression-tab': showExpressionPicker(popoverAnchor,{tab:button.dataset.tab,keyboard:event.detail===0,focusTab:event.detail===0});break;
      case 'attach':
        if (state.pending.length >= state.config.maxAttachments) { toast(`Up to ${state.config.maxAttachments} files per message.`, true); break; }
        popover(attachmentMenuMarkup({camera:Boolean(navigator.maxTouchPoints)}),button,292);break;
      case 'attachment-source':
        if(!UI.canWrite(state)||state.pending.length>=state.config.maxAttachments)break;
        chooseAttachment($('#attachment-input'),button.dataset.source);closePopover();break;
      case 'remove-attachment': { const [file] = state.pending.splice(Number(button.dataset.index), 1); if(file?.uploading)file.controller?.abort();if (file?.localUrl) URL.revokeObjectURL(file.localUrl); if(file?.id&&!file.gifId&&!file.provider&&!file.expressionId)request(`/api/files/${file.id}`,{method:'DELETE'}).catch(()=>{}); } renderPending(); break;
      case 'reply': replyToMessage(id);break;
      case 'cancel-reply': state.replyTo = null; renderPending(); break;
      case 'emoji': showExpressionPicker(actionAnchor,{keyboard:event.detail===0});break;
      case 'react-menu':
        popover(emojiPicker('reaction',id||'',pickerEmoji()),actionAnchor,380);
        if(event.detail===0)$('#emoji-search')?.focus({preventScroll:true});break;
      case 'pick-sticker': {
        if(!canAttachExpressions()||!UI.canWrite(state))break;
        const sticker=expressionLibrary(state).expressions.find(item=>item.id===id&&item.kind==='sticker');
        if(!sticker)throw new Error(t('This sticker is no longer available.'));
        await sendPickedExpression({...sticker,id:sticker.fileId,expressionId:sticker.id});break;
      }
      case 'delete-expression':
        if(imageUploads)break;
        await request(`/api/servers/${encodeURIComponent(state.activeServer)}/expressions/${encodeURIComponent(id)}`,{method:'DELETE'});await refreshWorkspace();modalDirty=false;showServerSettings('expressions',true);toast(t('Emoji or sticker removed.'));break;
      case 'emoji-category': changeEmojiCategory(button.dataset.category); break;
      case 'emoji-more': updateEmojiSearch(Number(button.dataset.limit));break;
      case 'close-picker': closePopover(true); break;
      case 'gif-more': await loadGifResults(true); break;
      case 'gif-retry': await loadGifResults(); break;
      case 'set-theme': preferences.theme=button.dataset.theme;savePreferences();refreshSettingsControls();break;
      case 'set-color-mode': preferences.colorMode=normalizeColorMode(button.dataset.colorMode); savePreferences(); refreshSettingsControls(); break;
      case 'block-user': showBlockConfirmation(id); break;
      case 'confirm-block-user': await request(`/api/blocks/${encodeURIComponent(id)}`,{method:'PUT',body:{}}); closeModal(false,true); await refreshBlockedView(); toast(t('User blocked. Their messages and media are hidden.')); break;
      case 'unblock-user': await request(`/api/blocks/${encodeURIComponent(id)}`,{method:'DELETE'}); await refreshBlockedView(); if(modalType==='settings'&&settingsTab==='blocked')await showBlockedUsers(); toast(t('User unblocked.')); break;
      case 'insert-emoji': {
        if(button.dataset.expressionId&&!pickerEmoji().some(item=>item.id===button.dataset.expressionId))throw new Error(t('This emoji is no longer available.'));
        const input = $('#message-input'); if (input) { input.setRangeText(button.dataset.emoji, input.selectionStart, input.selectionEnd, 'end'); input.dispatchEvent(new Event('input', { bubbles: true })); input.focus({preventScroll:true}); } closePopover(true); break;
      }
      case 'reaction': if(button.getAttribute('aria-disabled')==='true'){toast(t('You can view reactions but cannot change them in this channel.'));break;}closePopover(); await react(id, button.dataset.emoji); break;
      case 'view-reactions': showReactions(id,button.dataset.emoji);break;
      case 'reaction-page': await reactionDirectory.load(Number(button.dataset.offset));break;
      case 'retry-reactions': await reactionDirectory.load();break;
      case 'message-menu': showMessageOptions(id,button);break;
      case 'pin-message': {
        const message = messageForUI(id); await request(`/api/messages/${encodeURIComponent(id)}/pin`, { method: 'POST', body: {} });
        toast(message?.pinned ? t('Message unpinned.') : t('Message pinned.')); break;
      }
      case 'edit-message': {
        const message = messageForUI(id);
        showModal(uiHTML`<h2 id="modal-title">Edit message</h2><p class="modal-description">Update your message below.</p><form data-form="edit-message" data-id="${e(id)}"><label for="edit-text">YOUR MESSAGE</label><textarea name="text" id="edit-text" maxlength="${state.config.maxMessageLength}" rows="5">${e(message.text)}</textarea><div id="form-error"></div><div class="modal-footer"><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button class="button-primary">Save changes</button></div></form>`); break;
      }
      case 'delete-message':
        showModal(uiHTML`<div class="modal-emblem">${icon('trash', 24)}</div><h2 id="modal-title">Delete message?</h2><p class="modal-description">This message and its attachments will be permanently removed from the conversation.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-delete" data-id="${e(id)}">Delete message</button></div>`); break;
      case 'confirm-delete':
        button.disabled = true; await request(`/api/messages/${encodeURIComponent(id)}`, { method: 'DELETE' }); state.messages = state.messages.filter(m => m.id !== id); renderMessages(); closeModal(); toast(t('Message removed.')); break;
      case 'settings': case 'edit-profile': showSettings(); break;
      case 'media-settings': showSettings('media'); break;
      case 'install-app': {
        if(!appInstall.snapshot().ready){showModal(installGuideMarkup(appInstall.snapshot()),{type:'app-install'});break;}
        try {await appInstall.prompt();}catch{showModal(installGuideMarkup(appInstall.snapshot()),{type:'app-install'});}break;
      }
      case 'participant-menu': showParticipantMenu(id,button); break;
      case 'participant-mute': mediaView.audio.unlock();mediaView.audio.setMuted(id,!mediaView.audio.get(id).muted);mediaView.bind();refreshParticipantMenu();break;
      case 'participant-reset': mediaView.audio.unlock();mediaView.audio.reset(id);mediaView.bind();refreshParticipantMenu();break;
      case 'media-menu': {
        if(button.dataset.kind==='screen' && call.capture){shareScreen.open();break;}
        if (!['microphone','speaker','camera','screen'].includes(button.dataset.kind)) break;
        popover(mediaMenuMarkup(button.dataset.kind, state.mediaSettings), button, 340);
        refreshCaptureStatus();
        if(['microphone','camera'].includes(button.dataset.kind))await mediaPreferences.prepare(button.dataset.kind);else await mediaPreferences.refresh(); break;
      }
      case 'media-speaker-permission': await mediaPreferences.requestSpeaker(); break;
      case 'media-device': {
        const kind = button.dataset.kind;
        if (kind === 'speaker') await mediaPreferences.chooseSpeaker(button.dataset.device);
        else if (['microphone','camera'].includes(kind)) await mediaPreferences.update({ [`${kind}Id`]: button.dataset.device }, { force: true });
        await mediaPreferences.refresh(); if (button.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true }); break;
      }
      case 'media-quality': if (Object.hasOwn(MEDIA_DEFAULTS, button.dataset.key)) await mediaPreferences.update({ [button.dataset.key]: button.dataset.value }); break;
      case 'media-test-speaker': await playSpeakerTest(); break;
      case 'settings-tab': {
        const loading=button.dataset.tab==='blocked'?showBlockedUsers():null;
        if(!loading)showSettings(button.dataset.tab,true);
        settingsNavigation.close({restoreFocus:true});
        if(loading)await loading;
        break;
      }
      case 'choose-icon': {
        const input = document.getElementById(button.dataset.input);
        if (!input) break;
        input.value = button.dataset.icon;
        for (const choice of button.parentElement.querySelectorAll('[data-action=choose-icon]')) {
          const selected = choice === button;
          choice.classList.toggle('selected', selected);
          choice.setAttribute('aria-pressed', String(selected));
        }
        if (input.id === 'role-icon' || input.id === 'join-welcome-icon') {
          const action = input.id === 'role-icon' ? 'role-icon-crop' : 'welcome-icon-crop';
          const adjust = input.form?.querySelector(`[data-action="${action}"]`);
          if (adjust) adjust.disabled = !input.value.startsWith('/files/');
          const notice = input.form?.querySelector('[data-role-image-error]');
          if (notice) notice.hidden = true;
        }
        input.dispatchEvent(new Event('input',{bubbles:true}));
        break;
      }
      case 'profile-crop': await adjustArtwork(profileDraft,button.dataset.kind,'profile');break;
      case 'server-crop': await adjustArtwork(serverDraft,button.dataset.kind,'server');break;
      case 'channel-cover-crop': await adjustCover();break;
      case 'welcome-icon-upload': if(modalType==='server-settings'&&serverDraft&&!imageUploads)$('#welcome-icon-input').click();break;
      case 'welcome-icon-crop': await adjustWelcomeIcon();break;
      case 'role-icon-crop': await adjustRoleIcon();break;
      case 'select-role-member': serverMemberId=id;showServerSettings('members',true);$('#member-search-input')?.focus({preventScroll:true});break;
      case 'settings-list-page': {const offset=Math.max(0,Number(button.dataset.offset)||0);if(button.dataset.list==='blocked'){blockedDirectory.offset=offset;renderBlockedDirectory();}else{moderationDirectory.offset=offset;await loadAdministration('moderation',state.activeServer);}break;}
      case 'member-search-page': memberSearch.page=Math.max(0,Number(button.dataset.page)||0);syncMarkup($('#member-search-results'),memberResultsMarkup(state,UI.currentServer(state),serverMemberId,memberSearch));break;
      case 'move-role': await moveRole(id,Number(button.dataset.direction));break;
      case 'copy-account-id': await navigator.clipboard.writeText(state.user.id);toast(t('Account ID copied.'));break;
      case 'copy-message': {const message=messageForUI(id);if(message){await navigator.clipboard.writeText(message.text);toast(t('Message text copied.'));}break;}
      case 'artwork-menu': {
        if(imageUploads){toast(t('Wait for the image upload to finish.'));break;}
        const purpose=button.dataset.purpose,kind=button.dataset.kind,draft=purpose==='profile'?profileDraft:serverDraft;
        if(!draft||!['profile','server'].includes(purpose))break;
        const label=purpose==='profile'?(kind==='avatar'?'profile picture':'profile banner'):(kind==='icon'?'server icon':'server banner');
        popover(uiHTML`<button class="popover-item" data-action="${purpose}-upload" data-kind="${e(kind)}">${icon('image',19)}Upload ${label}</button><button class="popover-item" data-action="${purpose}-crop" data-kind="${e(kind)}" ${draft[kind]?'':'disabled'}>${icon('edit',19)}Adjust position</button><button class="popover-item danger" data-action="remove-${purpose}-image" data-kind="${e(kind)}" ${draft[kind]?'':'disabled'}>${icon('trash',19)}Remove image</button>`,button,CONFIG.artworkMenuWidth);break;
      }
      case 'profile-upload': profileUploadKind = button.dataset.kind; $('#profile-image-input').click(); break;
      case 'remove-profile-image': {
        const kind = button.dataset.kind; modalDirty=true;profileDirty=true; profileDraft[kind] = ''; const input = $(`#profile-${kind}-url`); if (input) input.value = ''; updateProfileCard(); break;
      }
      case 'pref-chat': if(['showTypingIndicators','sendTypingIndicators','showMessageTimestamps','spellcheck','spoilerUploads','showScrollbars','updateAnnouncements'].includes(button.dataset.key)){preferences[button.dataset.key]=!preferences[button.dataset.key];savePreferences();refreshSettingsControls();}break;
      case 'pref-motion': preferences.motion = !preferences.motion; savePreferences(); refreshSettingsControls(); break;
      case 'pref-notifications':
        await browserNotifications.enable();break;
      case 'retry-notifications': await browserNotifications.reconcile();break;
      case 'status-menu':
        popover(UI.statusMenuMarkup(state.user), button, CONFIG.statusMenuWidth); break;
      case 'status-emoji-picker': {popover(emojiPicker('set-status-emoji','',serverEmoji(expressionLibrary(state))),button,380);$('#popover-root .emoji-picker').dataset.statusTarget=button.dataset.statusTarget;break;}
      case 'set-status-emoji': {const target=$('#popover-root .emoji-picker')?.dataset.statusTarget,asset=button.dataset.expressionId?expressionLibrary(state).expressions.find(item=>item.id===button.dataset.expressionId):null;if(button.dataset.expressionId&&!asset)throw new Error(t('This emoji is no longer available.'));chooseStatusEmoji(target,asset?'custom:'+asset.id:button.dataset.emoji,asset);closePopover();document.getElementById(target)?.focus({preventScroll:true});break;}
      case 'clear-status-emoji':chooseStatusEmoji(button.dataset.statusTarget,'');break;
      case 'custom-status':
        showModal(UI.customStatusFormMarkup(state), { type: 'custom-status' }); break;
      case 'reset-profile-status': {const input=$('#profile-custom-status');if(input){input.value='';chooseStatusEmoji('profile-custom-status','');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true});}break;}
      case 'reset-custom-status':
        await saveCustomStatus('', button.closest('form'),''); break;
      case 'set-status': {
        const status = button.dataset.status;
        const { user } = await request('/api/profile', { method: 'PATCH', body: { status } });
        state.user = { ...state.user, ...user, preferredStatus: status }; state.users = state.users.map(u => u.id === user.id ? state.user : u); closePopover(); if (status === 'dnd') sounds.stopAll(); sendActivity(true); renderChrome(); break;
      }
      case 'join-voice': await joinVoice(false, Boolean(UI.activeConversation(state)?.peerId)); break;
      case 'start-call': state.view = 'voice'; renderAll(); await joinVoice(false, true); break;
      case 'mute': case 'deafen': case 'toggle-video': case 'toggle-screen': {
        await changeCallControl(action);
        break;
      }
      case 'floating-call': if(callWindow.snapshot().open)callWindow.close();else await callWindow.open();break;
      case 'leave-voice':
        call.leave(); renderCall(); toast(t('You left the conversation.')); break;
      case 'return-to-call': { const conv = getCall().active?.conversationId; if (conv) { await selectConversation(conv); state.view = 'voice'; renderAll(); } break; }
      case 'next-call-preview': callPreview.next();renderDock();break;
      case 'decline-call': if(incomingCall)socket?.emit('call:decline',{conversationId:incomingCall.conversationId});closeModal(true);break;
      case 'accept-call': {
        const incoming = incomingCall; closeModal(true); if (!incoming) break;
        await refreshWorkspace(); await selectConversation(incoming.conversationId); state.view = 'voice'; renderAll(); await joinVoice(incoming.video, false); break;
      }
      case 'save-modal-drafts': dismissConfirmation();await saveModalDrafts(); break;
      case 'keep-editing': case 'dismiss-confirmation': dismissConfirmation();break;
      case 'discard-changes': dismissConfirmation();closeModal(false,true); break;
      case 'scroll-bottom': if(state.historyWindow){await loadMessages(state.activeConv,true);}scrollBottom(true);markRead(state.activeConv);break;
      case 'toggle-category': preferences.collapsedCategories[id] = !preferences.collapsedCategories[id]; state.collapsedCategories = preferences.collapsedCategories; savePreferences(); renderChrome(); break;
      case 'new-category': if(modalType==='server-settings')serverChildReturnTab=serverSettingsTab;showModal(CommunityUI.categoryMarkup(),{type:'category'}); break;
      case 'edit-category': if(modalType==='server-settings')serverChildReturnTab=serverSettingsTab;showModal(CommunityUI.categoryMarkup(UI.currentServer(state)?.categories.find(category=>category.id===id)),{type:'category'}); break;
      case 'delete-category': showModal(uiHTML`<h2 id="modal-title">Delete category?</h2><p class="modal-description">Its channels and messages stay available outside categories.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-delete-category" data-id="${e(id)}">Delete category</button></div>`,{type:'delete-category'});break;
      case 'confirm-delete-category': await request(`/api/categories/${encodeURIComponent(id)}`,{method:'DELETE'});await refreshWorkspace();modalDirty=false;closeModal();renderAll();break;
      case 'move-category': case 'move-channel': await moveLayout(action==='move-category'?'category':'channel',id,Number(button.dataset.direction)); break;
      case 'open-thread': await openThread(id); break;
      case 'close-thread': clearPending();state.activeThread=null; await loadMessages(state.activeConv); renderMain({bottom:true}); break;
      case 'jump-pin': {closePopover();const pin=state.pins.find(item=>item.id===id); if (pin && isForum(UI.activeConversation(state))) await openThread(pin.threadId || pin.id); await jumpMessage(id); break; }
      case 'pick-gif': {const gif=gifCatalog.find(item=>item.id===id);if(gif)await sendPickedExpression({...gif,name:gif.title,type:'image/gif'});break;}
      case 'insert-mention': insertMention(button.dataset.username); break;
      case 'delete-dm': showModal(uiHTML`<h2 id="modal-title">Delete this conversation for both people?</h2><p class="modal-description">Every message and attachment in this DM will be permanently removed for you and the other person. This cannot be undone.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-delete-dm" data-id="${e(id)}">Delete for both people</button></div>`); break;
      case 'confirm-delete-dm': await request(`/api/dms/${encodeURIComponent(id)}`,{method:'DELETE'}); if(state.lastDM===id)state.lastDM=null; await refreshWorkspace(); closeModal(); state.homeTab='inbox'; state.activeServer=null; state.activeConv=null;state.view='home';renderAll(); break;
      case 'delete-server': showDeleteServer(id || state.activeServer);break;
      case 'delete-account': showDeleteAccount();break;
      case 'leave-server': showModal(uiHTML`<h2 id="modal-title">Leave this server?</h2><p class="modal-description">You can rejoin with an invite unless you are banned. Owners must transfer ownership first.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-leave-server">Leave server</button></div>`);break;
      case 'confirm-leave-server': await request(`/api/servers/${state.activeServer}/leave`,{method:'POST',body:{}});await refreshWorkspace();closeModal();state.homeTab='spaces';selectHome();break;
      case 'moderate-member': showModal(CommunityUI.moderationMarkup(state,id),{type:'moderate'});syncModerationFields();break;
      case 'revoke-moderation': await request(`/api/servers/${state.activeServer}/moderation`,{method:'POST',body:{userId:id,kind:button.dataset.kind}});await loadAdministration('moderation',state.activeServer);break;
      case 'transfer-owner': showModal(uiHTML`<h2 id="modal-title">Transfer ownership?</h2><p class="modal-description">This member will control the server, including your permissions.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-transfer-owner" data-id="${e(id)}">Transfer ownership</button></div>`);break;
      case 'confirm-transfer-owner':await request(`/api/servers/${state.activeServer}/transfer`,{method:'POST',body:{userId:id}});await refreshWorkspace();closeModal();renderAll();break;
      case 'cancel-image-upload':imageUploadController?.abort();break;
      case 'role-icon-upload': $('#role-icon-input').click();break;
      case 'close-modal': requestModalClose(); break;
      case 'auth-switch': showAuth(button.dataset.mode); break;
      case 'forgot-password': if(state.config.passwordRecovery?.emailAvailable)showAuth('forgot');else showAuth('recovery-code','',t('The host has not enabled email recovery. Use a saved code or choose recovery help below.'));break;
      case 'use-recovery-code': showAuth('recovery-code');break;
      case 'recovery-support': showAuth('support');break;
      case 'refresh-account-security': await loadAccountSecurity();break;
      case 'return-account-security': returnAccountSecurity();break;
      case 'setup-recovery-email': showModal(recoveryEmailFormMarkup(state.accountSecurity||{}),{type:'security-email',wide:true});break;
      case 'remove-recovery-email': showModal(recoveryEmailFormMarkup(state.accountSecurity||{},true),{type:'security-email',wide:true});break;
      case 'generate-recovery-codes': showModal(recoveryCodesFormMarkup(),{type:'security-codes-form',wide:true});break;
      case 'download-recovery-codes': downloadRecoveryCodes();break;
      case 'logout':
        await request('/api/auth/logout', { method: 'POST', body: {} }); sounds.stopAll(); socket?.disconnect(); call.leave(false); state.user = null; state.lastChannels = {}; showAuth(); break;

    }
  } catch (error) { button.disabled = false;if(error.moderation)showModerationRestriction(error.moderation);else toast(error.message || t('Please try again.'), true); }
});

document.addEventListener('submit', async event => {
  if (event.target.id === 'composer') { event.preventDefault(); if (desktopEnter || event.submitter?.matches('button[type=submit],input[type=submit]')) await sendMessage(); return; }
  const form = event.target.closest('[data-form]'); if (!form) return;
  event.preventDefault(); const kind = form.dataset.form, body = Object.fromEntries(new FormData(form));
  if (form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  const submit = form.querySelector('button[type=submit], button.button-primary:not([type=button])'); if (submit) submit.disabled = true;
  try {
    if (imageUploads) throw new Error(t('Wait for the image upload to finish before saving.'));
    if (kind === 'login' || kind === 'register') {
      await request(`/api/auth/${kind}`, { method: 'POST', body }); await loadWorkspace();
    } else if (kind === 'forgot-password') {
      const result=await request('/api/auth/forgot-password',{method:'POST',body:{identifier:body.identifier}});
      showAuth('forgot','',result.message);
    } else if (kind === 'reset-password') {
      const result=await request('/api/auth/reset-password',{method:'POST',body:{...body,...(recoveryProof?.mode==='reset-password'?{token:recoveryProof.token}:{})}});
      recoveryProof=null;showAuth('login','',result.message);
    } else if (kind === 'verify-recovery-email') {
      if(recoveryProof?.mode!=='verify-email')throw new Error(t('This verification link is missing. Open the link from your email again.'));
      await request('/api/auth/verify-email',{method:'POST',body:{token:recoveryProof.token}});recoveryProof=null;showAuth('login','',t('Your recovery email is verified. You can sign in.'));
    } else if (kind === 'recovery-email' || kind === 'remove-recovery-email') {
      const result=await request('/api/account/recovery-email',{method:kind==='recovery-email'?'POST':'DELETE',body});
      state.accountSecurity=result;returnAccountSecurity();toast(kind==='remove-recovery-email'?t('Recovery email removed.'):result.alreadyVerified?t('This recovery email is already verified.'):result.verificationSent?t('Verification requested. Check your inbox.'):t('Email saved, but not verified. The host must enable email delivery before you can verify it.'));
    } else if (kind === 'generate-recovery-codes') {
      const result=await request('/api/account/recovery-codes',{method:'POST',body:{password:body.password}});
      state.accountSecurity={...result,codes:undefined};modalDirty=false;displayedRecoveryCodes=result.codes;showModal(recoveryCodesMarkup(displayedRecoveryCodes),{type:'recovery-codes',wide:true});
    } else if (kind === 'add-expression') {
      await uploadExpression(form,body);
    } else if (kind === 'rename-expression') {
      await request(`/api/servers/${encodeURIComponent(state.activeServer)}/expressions/${encodeURIComponent(form.dataset.id)}`,{method:'PATCH',body:{name:body.name}});await refreshWorkspace();modalDirty=false;showServerSettings('expressions',true);toast(t('Name saved.'));
    } else if (kind === 'create-server') {
      const result = await request('/api/servers', { method: 'POST', body }); await refreshWorkspace(); closeModal(); await selectServer(result.id); toast(t('Server created.'));
    } else if (kind === 'delete-server') {
      await request(`/api/servers/${encodeURIComponent(form.dataset.id)}`,{method:'DELETE',body:{confirmName:body.confirmName}});dismissConfirmation();modalDirty=false;closeModal(true,true);await refreshWorkspace();state.homeTab='spaces';state.activeServer=null;selectHome();toast(t('Server permanently deleted.'));
    } else if (kind === 'delete-account') {
      await request('/api/account',{method:'DELETE',body:{password:body.password,confirmUsername:body.confirmUsername,deleteOwnedServers:form.elements.deleteOwnedServers?.checked===true}});finishAccountDeletion();
    } else if (kind === 'server-settings') {
      if (!serverDraft || serverDraft.id !== form.dataset.id) throw new Error(t('Open Server settings again.'));
      await request(`/api/servers/${encodeURIComponent(form.dataset.id)}`, { method: 'PATCH', body: { name: body.name, description: body.description, icon:serverDraft.icon,iconCrop:serverDraft.iconCrop,banner:serverDraft.banner,bannerCrop:serverDraft.bannerCrop,accent: serverDraft.accent, welcomeMessage: body.welcomeMessage,welcomeChannelId:body.welcomeChannelId,joinMessage:body.joinMessage,joinMessageIcon:body.joinMessageIcon,joinMessageIconCrop:readCrop(body.joinMessageIconCrop), defaultNotifications: body.defaultNotifications, rules: body.rules, publicListing: form.elements.publicListing.checked } });
      await refreshWorkspace(); modalDirty=false;serverGeneralDirty=false; discoveryUpdatedAt=0; closeModal(); renderAll(); toast(t('Server updated.'));
    } else if (kind === 'server-role') {
      const roleId = form.dataset.id;
      await saveRole(roleBody(form),roleId);
      await refreshWorkspace(); modalDirty=false;roleDirty=false; roleDraft = null; showServerSettings('roles', true); toast(t('Role saved.'));
    } else if(kind==='server-permissions'){
      const defaults=Object.fromEntries([...form.querySelectorAll('[data-default-permission]')].map(select=>[select.dataset.defaultPermission,select.value==='allow']));
      await request(`/api/servers/${state.activeServer}/permissions`,{method:'PATCH',body:{defaultPermissions:defaults}});serverDraft.defaultPermissions=defaults;serverPoliciesDirty=false;modalDirty=false;await refreshWorkspace();showServerSettings('permissions',true);toast(t('Permissions saved.'));
    } else if (kind === 'member-roles') {
      await request(`/api/servers/${encodeURIComponent(state.activeServer)}/members/${encodeURIComponent(body.userId)}/roles`, { method: 'PUT', body: { roleIds: new FormData(form).getAll('roleIds') } });
      serverMemberId = body.userId;delete memberRoleDrafts[body.userId]; await refreshWorkspace(); modalDirty=false; showServerSettings('members', true); toast(t('Member roles saved.'));
    } else if (kind === 'channel-settings') {
      const server=UI.currentServer(state),patch={};
      if(UI.hasServerPermission(server,'editChannels'))Object.assign(patch,{name:body.name,topic:body.topic,type:body.type,cover:body.cover||'',coverCrop:readCrop(body.coverCrop),icon:body.icon,slowmodeSeconds:Number(body.slowmodeSeconds||0),userLimit:Number(body.userLimit||0),...(form.elements.allowAttachments?{allowAttachments:form.elements.allowAttachments.checked}:{}),...(form.elements.readOnly?{readOnly:form.elements.readOnly.checked}:{}),...(form.elements.allowMedia?{allowMedia:form.elements.allowMedia.checked}:{})});
      if(UI.hasServerPermission(server,'manageChannelOrder'))patch.category=body.category;
      if(UI.hasServerPermission(server,'manageChannelPermissions'))Object.assign(patch,{private:form.elements.private.checked,allowedRoleIds:new FormData(form).getAll('allowedRoleIds')});
      await request(`/api/channels/${encodeURIComponent(form.dataset.id)}`,{method:'PATCH',body:patch});
      await refreshWorkspace();modalDirty=false; closeModal(); renderAll(); toast(t('Channel updated.'));
    } else if (kind === 'category') {
      await request(form.dataset.id ? `/api/categories/${form.dataset.id}` : `/api/servers/${state.activeServer}/categories`, {method:form.dataset.id?'PATCH':'POST',body}); await refreshWorkspace();modalDirty=false;closeModal();renderAll();
    } else if (kind === 'moderate') {
      await request(`/api/servers/${state.activeServer}/moderation`,{method:'POST',body:{...body,userId:form.dataset.id,hours:Number(body.hours)}});await refreshWorkspace();closeModal();toast(t('Moderation applied.'));
    } else if (kind === 'join-server') {
      let invite=body.invite.trim();try{const url=new URL(invite);invite=url.searchParams.get('invite')||url.pathname.split('/').filter(Boolean).pop();}catch{/* Plain invite codes are supported. */}
      await showPublicServer('',invite);
    } else if (kind === 'create-channel') {
      const result = await request(`/api/servers/${encodeURIComponent(state.activeServer)}/channels`, { method: 'POST',body:{...body,coverCrop:readCrop(body.coverCrop)} }); await refreshWorkspace(); modalDirty=false;closeModal(); await selectConversation(result.id,{autoJoin:false});
    } else if (kind === 'custom-status') {
      await saveCustomStatus(body.customStatus, form,body.customStatusEmoji||'');
    } else if (kind === 'profile') {
      const result = await request('/api/profile', { method: 'PATCH', body: {
        displayName: body.displayName, bio: body.bio, pronouns: body.pronouns, customStatus:body.customStatus,customStatusEmoji:body.customStatusEmoji,
        avatar:profileDraft.avatar,avatarCrop:profileDraft.avatarCrop,banner:profileDraft.banner,bannerCrop:profileDraft.bannerCrop,accent: profileDraft.accent,
      } });
      state.user = { ...state.user, ...result.user }; state.users = state.users.map(u => u.id === state.user.id ? state.user : u);
      modalDirty=false;profileDirty=false;closeModal(); renderAll(); toast(t('Profile saved.'));
    } else if (kind === 'edit-message') {
      const { message } = await request(`/api/messages/${encodeURIComponent(form.dataset.id)}`, { method: 'PATCH', body }); upsertMessage(message); closeModal(); toast(t('Message edited.'));
    }
  } catch (error) { if(error.moderation)showModerationRestriction(error.moderation);else formError(error.message); }
  finally { delete form.dataset.submitting; if (submit?.isConnected) submit.disabled = false; }
});

document.addEventListener('input', event => {
  const input = event.target;
  if(input.closest('#dialog-guard-root'))return;
  if(input.id==='reaction-emoji-filter'){reactionDirectory.select(input.value);return;}
  if(input.id==='emoji-search'){updateEmojiSearch();return;}
  if(input.id==='sticker-search'){const grid=$('#sticker-grid');if(grid)grid.innerHTML=stickerGrid(pickerLibrary(),input.value,canAttachExpressions());return;}
  if(input.id==='custom-status-input'){
    const counter=$('#custom-status-count');
    if(counter)counter.textContent=`${input.value.length}/${input.maxLength}`;
  }
  if(input.dataset.settingsSearch==='blocked'){blockedDirectory.query=input.value;blockedDirectory.offset=0;renderBlockedDirectory();return;}
  if(input.dataset.settingsSearch==='moderation'||input.dataset.settingsSearch==='moderation-kind'){moderationDirectory={...moderationDirectory,serverId:state.activeServer,offset:0,[input.dataset.settingsSearch==='moderation-kind'?'kind':'query']:input.value};++moderationSearchRevision;clearTimeout(moderationSearchTimer);moderationSearchTimer=setTimeout(()=>loadAdministration('moderation',state.activeServer).catch(error=>toast(error.message,true)),CONFIG.searchDebounceMs);return;}
  if(input.dataset.settingsSearch==='members'){memberSearch={query:input.value,page:0};syncMarkup($('#member-search-results'),memberResultsMarkup(state,UI.currentServer(state),serverMemberId||$('#role-member')?.value,memberSearch));return;}
  if(input.dataset.settingsSearch==='permissions'){
    const query=input.value.trim().toLowerCase();for(const group of document.querySelectorAll('#modal-root .permission-group')){let visible=0;for(const row of group.querySelectorAll('[data-permission-label]')){row.hidden=query&&!row.dataset.permissionLabel.toLowerCase().includes(query);if(!row.hidden)visible++;}group.hidden=!visible;if(query){group.dataset.wasOpen ??= String(group.open);group.open=true;}else if(group.dataset.wasOpen){group.open=group.dataset.wasOpen==='true';delete group.dataset.wasOpen;}}return;
  }
  if(input.id==='moderation-action')syncModerationFields();
  if (input.id === 'message-input') {
    resizeInput(); updateComposerLimit(); showMentions(input);
    try { localStorage.setItem(draftKey(), input.value); } catch { /* Draft storage is best effort. */ }
    if (preferences.sendTypingIndicators!==false && socket?.connected && Date.now() - lastTyping > CONFIG.typingThrottleMs) {
      socket.emit('typing', { conversationId: state.activeConv }); lastTyping = Date.now();
    }
  }
  if (input.dataset.participantVolume) {
    mediaView.audio.unlock();mediaView.audio.setVolume(input.dataset.participantVolume,input.value,input.dataset.participantSource);mediaView.bind();
    syncParticipantAudioControls($('#popover-root'),mediaView.audio.get(input.dataset.participantVolume),mediaView.audio.get(input.dataset.participantVolume,'screen'));
  }
  if (modalType === 'server-settings' && serverDraft && input.closest('[data-form=server-settings]') && ['name', 'description', 'rules', 'publicListing', 'welcomeMessage','welcomeChannelId','joinMessage','joinMessageIcon','joinMessageIconCrop', 'defaultNotifications'].includes(input.name)) {
    serverDraft[input.name] = input.name==='joinMessageIconCrop'?readCrop(input.value):input.type==='checkbox'?input.checked:input.value; if (input.name === 'name') updateServerImages();
    if(input.name==='joinMessageIcon'){const adjust=$('[data-action=welcome-icon-crop]');if(adjust)adjust.disabled=!input.value.startsWith('/files/');}
  }
  if (input.closest('[data-form=server-role]')) {
    const form = input.closest('form'); roleDraft={id:form.dataset.id,...roleBody(form)};
  }
  if (input.closest('#modal-root form') && !input.closest('.auth-form') && input.id!=='role-member') modalDirty=true;
  if (input.closest('[data-form=profile]')) profileDirty=true;
  if (input.closest('[data-form=server-settings]')) serverGeneralDirty=true;
  if (input.closest('[data-form=server-role]')) roleDirty=true;
  if(input.closest('[data-form=server-permissions]')&&input.dataset.defaultPermission){serverPoliciesDirty=true;serverDraft.defaultPermissions={...serverDraft.defaultPermissions,[input.dataset.defaultPermission]:input.value==='allow'};}
  if(input.id==='channel-type'||input.id==='edit-channel-type')syncChannelType();
  if (input.closest('[data-form=member-roles]') && input.name==='roleIds') { const form=input.closest('form');memberRoleDrafts[form.elements.userId.value]=new FormData(form).getAll('roleIds'); }
  if (input.id === 'auth-user') { const visible = input.value.toLowerCase() === state.config.creatorUsername && state.config.creatorClaimAvailable; const claim=$('#creator-claim'); if(claim) { claim.hidden=!visible; $('.creator-claim-label').hidden=!visible; } }
  if (input.id === 'workspace-search') {
    ++searchRevision;clearTimeout(searchTimer); const kind = modalType.split(':')[1];
    searchTimer = setTimeout(() => runSearch(input.value.trim(), kind).catch(error => toast(error.message, true)), CONFIG.searchDebounceMs);
  }
  if (modalType === 'settings' && profileDraft && input.closest('[data-form=profile]') && input.name) {
    profileDraft[input.name] = input.value; updateProfileCard();
  }
});
document.addEventListener('change', async event => {
  const input = event.target;
  if(input.dataset.settingsSearch)return;
  if(input.dataset.preferenceLocale){const key=input.dataset.preferenceLocale;if(key==='language')preferences.language=normalizeLanguage(input.value);else if(key==='timeFormat')preferences.timeFormat=normalizeTimeFormat(input.value);else return;savePreferences();return;}
  if(input.dataset.preferenceLayout){preferences[input.dataset.preferenceLayout]=input.value==='list'?'list':'grid';savePreferences();return;}
  if (input.dataset.mediaSetting) {
    const key = input.dataset.mediaSetting, value = input.type === 'checkbox' ? input.checked : input.value;
    if (!Object.hasOwn(MEDIA_DEFAULTS, key)) return;
    const trigger = input.nextElementSibling;
    try { if (key === 'speakerId') await mediaPreferences.chooseSpeaker(value); else await mediaPreferences.update({ [key]: value }); }
    catch (error) { refreshMediaControls(); toast(mediaError(error), true); }
    finally { if (trigger?.matches('.menu-select') && trigger.isConnected && document.activeElement === document.body) trigger.focus({ preventScroll: true }); }
    return;
  }
  if (input.id === 'role-member') { serverMemberId = input.value; showServerSettings('members', true); }
});
$('#popover-root').addEventListener('scroll',event=>{if(event.target.matches?.('.expression-server-list,.emoji-category-bar'))updateExpressionRail($('#popover-root'));},true);
$('#popover-root').addEventListener('wheel',event=>{const rail=event.target.closest('.expression-server-list,.emoji-category-bar');if(!rail||Math.abs(event.deltaX)>Math.abs(event.deltaY)||rail.scrollWidth<=rail.clientWidth)return;event.preventDefault();rail.scrollLeft+=event.deltaY*(event.deltaMode===1?16:1);updateExpressionRail($('#popover-root'));},{passive:false});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.querySelectorAll('.media-expanded').forEach(tile => tile.classList.remove('media-expanded')); });
document.addEventListener('keydown', event => {
  if(event.target.matches?.('[data-action=channel-topic]')&&['Enter',' '].includes(event.key)){event.preventDefault();event.target.click();return;}
  if(modalType==='image-viewer'&&!event.target.matches('input,textarea,video,[contenteditable=true]')&&['ArrowLeft','ArrowRight','+','-'].includes(event.key)){event.preventDefault();if(event.key==='ArrowLeft'||event.key==='ArrowRight')imageViewer.navigate(event.key==='ArrowRight'?1:-1);else imageViewer.zoomBy(event.key==='+'?1:-1);return;}
  if(modalType==='image-viewer'&&event.code==='Space'&&!event.target.matches('button,input,textarea')){event.preventDefault();void imageViewer.videoControls?.toggle();return;}
  const mediaTab=event.target.closest('[data-action=expression-tab]');
  if(mediaTab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const tabs=[...mediaTab.parentElement.querySelectorAll('[data-action=expression-tab]')],at=tabs.indexOf(mediaTab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(at+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;showExpressionPicker(popoverAnchor,{tab:tabs[next].dataset.tab,focusTab:true});return;}
  const category=event.target.closest('[data-action=emoji-category]');
  if(category&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){
    event.preventDefault();const buttons=[...category.parentElement.querySelectorAll('[data-action=emoji-category]')],at=buttons.indexOf(category),step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[event.key],next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+step));changeEmojiCategory(buttons[next].dataset.category);buttons[next].focus({preventScroll:true});revealPickerSelection(buttons[next]);return;
  }
  const serverFilter=event.target.closest('[data-action=expression-server]');
  if(serverFilter&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
    event.preventDefault();const buttons=[...serverFilter.parentElement.querySelectorAll('[data-action=expression-server]')],at=buttons.indexOf(serverFilter),next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+(event.key==='ArrowRight'?1:-1)));buttons[next].focus({preventScroll:true});revealPickerSelection(buttons[next]);return;
  }
  const emoji=event.target.closest('#emoji-category-grid button');
  if(emoji && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
    event.preventDefault();const grid=emoji.parentElement,buttons=[...grid.querySelectorAll('button[data-emoji]')],at=buttons.indexOf(emoji),columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns})[event.key]));buttons[next]?.focus();return;
  }
  if (event.key === 'Escape' && document.querySelector('.media-expanded')) { document.querySelectorAll('.media-expanded').forEach(tile => tile.classList.remove('media-expanded')); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); return; }
  if (event.target.id === 'message-input' && event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) return;
  if (event.target.id === 'message-input' && event.key === 'Enter' && !desktopEnter) closePopover();
  if (event.target.id === 'message-input' && $('#popover-root .mention-options') && ['ArrowDown','ArrowUp','Enter','Tab'].includes(event.key)) { event.preventDefault(); const buttons=[...$('#popover-root').querySelectorAll('[data-action=insert-mention]')];let index=buttons.findIndex(button=>button.classList.contains('selected'));if(event.key==='Enter'||event.key==='Tab'){buttons[Math.max(0,index)]?.click();return;} buttons.forEach(button=>button.classList.remove('selected'));index=(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[index]?.classList.add('selected');return; }
  if (event.target.id === 'message-input' && event.key === 'Enter' && desktopEnter && !event.shiftKey && !event.isComposing) { event.preventDefault(); sendMessage(); }
  if (event.key === 'Escape') {
    if ($('#popover-root').children.length) closePopover(true); else if ($('#modal-root').children.length) requestModalClose('escape'); else $('#app').classList.remove('sidebar-open', 'show-members');
  }
  if (event.key === 'Tab' && $('#modal-root').children.length) {
    const nodes = [...($('#dialog-guard-root')||$('#modal-root')).querySelectorAll('button:not([disabled]), input:not([hidden]), textarea, select, a[href], summary')].filter(n => n.getClientRects().length && !n.closest('[inert]') && n.tabIndex >= 0);
    const first = nodes[0], last = nodes.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
});
$('#attachment-input').addEventListener('change',event=>{ const files=[...event.target.files];event.target.value='';queueAttachments(files).catch(error=>toast(error.message,true)); });
document.addEventListener('paste',event=>{if(event.target.id!=='message-input'&&(!isCollection(UI.activeConversation(state))||modalType))return;const files=[...(event.clipboardData?.items||[])].filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean);if(files.length){event.preventDefault();queueAttachments(files).catch(error=>toast(error.message,true));}});
$('#server-image-input').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = '';
  if (!file || modalType !== 'server-settings' || !serverDraft || imageUploads) return;
  const draft = serverDraft, kind = serverUploadKind;
  const buttons = [...document.querySelectorAll('[data-action=server-upload], [data-form=server-settings] button[type=submit]')];
  buttons.forEach(button => { button.disabled = true; });
  try {
    imageUploads++;imageUploadController=new AbortController();setImageProgress(t('Server image'),{percent:0});
    const [uploaded] = await uploadFiles([file], 'server', draft.id,progress=>setImageProgress(t('Server image'),progress),imageUploadController.signal);
    if (modalType !== 'server-settings' || serverDraft !== draft) return;
    const crop=await artworkEditor.open({url:uploaded.url,kind,title:`Position server ${kind}`});if(!crop)return;draft[kind]=uploaded.url;draft[`${kind}Crop`]=crop;modalDirty=true;serverGeneralDirty=true; updateServerImages(); toast(t('Image uploaded. Save changes to apply it.'));
  } catch (error) { if(error.moderation)showModerationRestriction(error.moderation);else formError(error.message); }
  finally { imageUploads=Math.max(0,imageUploads-1);$('#image-upload-progress')?.remove();buttons.forEach(button => { if (button.isConnected) button.disabled = false; }); }
});
$('#profile-image-input').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = ''; if (!file) return;
  const kind = profileUploadKind, draft=profileDraft;
  if(modalType!=='settings'||!draft||imageUploads)return;
  try {
    imageUploads++;imageUploadController=new AbortController();setImageProgress(kind==='avatar'?t('Avatar'):t('Banner'),{percent:0});
    const [uploaded] = await uploadFiles([file], 'profile',null,progress=>setImageProgress(kind==='avatar'?t('Avatar'):t('Banner'),progress),imageUploadController.signal);
    if (modalType !== 'settings' || profileDraft!==draft) return;
    const crop=await artworkEditor.open({url:uploaded.url,kind,title:t('Position {0}',[t(kind)])});if(!crop)return;profileDraft[kind]=uploaded.url;profileDraft[`${kind}Crop`]=crop;modalDirty=true;profileDirty=true;
    const input = $(`#profile-${kind}-url`); if (input) input.value = /^https:\/\//.test(uploaded.url) ? uploaded.url : '';
    updateProfileCard(); toast(`${kind === 'avatar' ? t('Avatar') : t('Banner')} ready. Save your profile to apply it.`);
  } catch (error) { toast(error.message, true); }
  finally { imageUploads=Math.max(0,imageUploads-1);$('#image-upload-progress')?.remove(); }
});
document.addEventListener('visibilitychange', () => { if (state.user) markRead(state.activeConv); });
window.addEventListener('pagehide', () => { sounds.stopAll(); call.leave(); });
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  clientUpdates.check();
  if (!state.user) return;
  if (socket && !socket.connected) socket.connect();
  else refreshWorkspace().catch(error => { if (error.status !== 401) console.warn('[Nexus] Restored page will refresh when the connection returns.'); });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) clientUpdates.check(); });
window.addEventListener('resize', positionPopover);
window.visualViewport?.addEventListener('resize',positionPopover);
window.addEventListener('online', () => {preferenceSync.flush(); if (state.user && !socket?.connected) socket?.connect(); if (call.active) call.retryConnections().catch(error => toast(error.message, true)); });
installInteractionHelpers();
installComposerInteractions();
applyPreferences();
clientUpdates.start();
(async function init() {
  try {
    const health = await fetch('/api/health', { credentials: 'same-origin' });
    if (!health.ok || !(await health.json()).ok) throw new Error(t('The Nexus server is unavailable. Start it with bun start and reconnect.'));
    state.config = { ...CONFIG, ...await request('/api/config') };
    if(enterRecoveryLink())return;
    await loadWorkspace();
  } catch (error) {
    if (error.status === 401) showAuth('login');
    else { console.error('[Nexus] Startup failed:',error); showAuth('login', error.message); }
  } finally { await finishStartup(); releaseAnnouncements.check(); }
})();

function updatePinState({conversationId,pins}) {
  const conversation=state.servers.flatMap(server=>server.channels).concat(state.dms).find(item=>item.id===conversationId);
  if(conversation)conversation.pins=pins;if(conversationId===state.activeConv)refreshPinButton();
}
function refreshPinButton() {
  const node=$('#main .pin-button');if(!node)return;
  const wrapper=document.createElement('div');wrapper.innerHTML=UI.pinButton(state);const desired=wrapper.firstElementChild;
  node.className=desired.className;node.setAttribute('aria-label',desired.getAttribute('aria-label'));syncMarkup(node,desired.innerHTML);
}
async function loadPins(conversationId = state.activeConv) {
  if(!conversationId)return;const result=await request(`/api/conversations/${encodeURIComponent(conversationId)}/messages?pinned=true`);
  if(conversationId!==state.activeConv)return;state.pins=result.messages;refreshPinButton();
}
function pinPanelMarkup() {
  return uiHTML`<section class="pins-panel" aria-label="Pinned messages"><header><strong>${icon('pin',20)}Pinned messages</strong><button class="icon-button" data-action="close-picker" aria-label="Close pinned messages">${icon('close',20)}</button></header><div class="pins-list">${state.pins.length?state.pins.slice().reverse().map(message=>uiHTML`<button class="pin-item" data-action="jump-pin" data-id="${e(message.id)}">${UI.avatar(userFor(message.authorId))}<span><strong>${e(userFor(message.authorId).displayName)}</strong><small>${e(message.text.slice(0,150)||(message.attachments?.some(file=>file.spoiler)?t('Spoiler image'):message.attachments?.[0]?.name||t('Attachment')))}</small><time>${e(UI.formatDate(message.createdAt))}</time></span>${icon('arrow',18)}</button>`).join(''):uiHTML`<div class="picker-empty">No pinned messages yet.</div>`}</div></section>`;
}
async function renderPinPanel() {
  const panel=$('#popover-root .pins-panel');if(!panel)return;
  const wrapper=document.createElement('div');wrapper.innerHTML=pinPanelMarkup();syncMarkup(panel,wrapper.firstElementChild.innerHTML);positionPopover();
  const conversationId=state.activeConv,revision=Math.max(0,...state.pins.map(message=>message.pinRevision||0));
  const result=await request(`/api/conversations/${conversationId}/pins/read`,{method:'POST',body:{revision}});updatePinState({conversationId,pins:result.pins});
}
async function showPins() {
  if(!state.activeConv)return;popover(pinPanelMarkup(),$('#main .pin-button'),420);await loadPins();await renderPinPanel();
}
// Disable the entire results fieldset so search and pagination cannot re-enable
// individual send buttons. Emoji insertion and writing a draft remain available.
function updatePickerLimit(cooldown) {
  const panel=$('#popover-root .expression-panel');
  const results=panel?.querySelector('fieldset'),timer=panel?.querySelector('.picker-cooldown');
  if(!results||!timer)return;
  const waiting=cooldown.milliseconds>0;
  const blocked=waiting||state.sending;
  if(results.disabled!==blocked)results.disabled=blocked;
  timer.hidden=!waiting;
  const label=waiting?cooldownLabel(cooldown.milliseconds,cooldown.account,true):'';
  if(timer.textContent!==label)timer.textContent=label;
}
function updateComposerLimit() {
  const input = $('#message-input'); if (!input) return;
  const length = input.value.length, limit = state.config.maxMessageLength;
  const over = length > limit, uploading = state.pending.some(file => file.uploading);
  input.setAttribute('aria-invalid', String(over));
  const count = $('#character-count');
  if (count) { count.textContent = length > limit * .75 ? `${length.toLocaleString('en-US')} / ${limit.toLocaleString('en-US')}${over ? t(' — message too long') : ''}` : ''; count.classList.toggle('over-limit',over); }
  const cooldown=messageCooldowns.remaining(state.activeConv);
  updatePickerLimit(cooldown);
  const shortcuts=$('.composer-shortcuts');if(shortcuts){shortcuts._normalMarkup ??= shortcuts.innerHTML;const active=cooldown.milliseconds>0;shortcuts.classList.toggle('cooldown-active',active);if(active){const label=cooldownLabel(cooldown.milliseconds,cooldown.account,!desktopEnter);if(shortcuts.textContent!==label)shortcuts.textContent=label;}else if(shortcuts.innerHTML!==shortcuts._normalMarkup)shortcuts.innerHTML=shortcuts._normalMarkup;}
  if(input.spellcheck!==(preferences.spellcheck!==false))input.spellcheck=preferences.spellcheck!==false;
  const send = $('#composer button[type=submit]'); if (send) send.disabled = over || uploading || state.sending || cooldown.milliseconds>0 || isCollection(UI.activeConversation(state))&&!state.pending.length;
}
async function queueAttachments(files) {
  if(!files.length)return;
  const server=UI.currentServer(state),conversation=UI.activeConversation(state);
  if(server&&(!UI.hasServerPermission(server,'attachFiles')||conversation?.allowAttachments===false&&!UI.hasServerPermission(server,'bypassAttachmentRestrictions')))throw new Error(t('Attachments are disabled for your roles in this channel.'));
  if(isCollection(UI.activeConversation(state))&&!$('#message-input'))showCollectionUpload();
  if(!$('#message-input')||$('#message-input').disabled||!UI.canWrite(state))return;
  if (state.pending.length + files.length > state.config.maxAttachments) throw new Error(`Up to ${state.config.maxAttachments} attachments per message.`);
  for (const file of files) if (file.size > state.config.maxUploadBytes) throw new Error(`Files can be up to ${UI.bytes(state.config.maxUploadBytes)} each.`);
  const conversationId = state.activeConv;
  const pending = files.map(file => ({ name:file.name || 'Screenshot.png',type:file.type,size:file.size,spoiler:Boolean(preferences.spoilerUploads)&&(!server||UI.hasServerPermission(server,'useSpoilers')),localUrl:URL.createObjectURL(file),uploading:true,progress:0,controller:new AbortController() }));
  state.pending.push(...pending); renderPending();
  for (let index=0;index<files.length;index++) {
    const item=pending[index];
    if (conversationId!==state.activeConv || !state.pending.includes(item)) { URL.revokeObjectURL(item.localUrl); continue; }
    try {
      const uploaded=await uploadFile(files[index],{request,config:state.config,signal:item.controller.signal,onProgress:progress=>{Object.assign(item,progress);if(conversationId===state.activeConv && state.pending.includes(item))renderPending();}});
      if (conversationId!==state.activeConv || !state.pending.includes(item)) { request(`/api/files/${uploaded.id}`,{method:'DELETE'}).catch(()=>{}); URL.revokeObjectURL(item.localUrl); continue; }
      Object.assign(item,uploaded,{uploading:false});
    } catch(error) {state.pending=state.pending.filter(file=>file!==item);URL.revokeObjectURL(item.localUrl);if(error.name!=='AbortError')toast(error.message,true);}
    if(conversationId===state.activeConv)renderPending();
  }
}
function canAttachExpressions() {
  const server=UI.currentServer(state),channel=UI.activeConversation(state);
  return !server||UI.hasServerPermission(server,'attachFiles')&&(channel?.allowAttachments!==false||UI.hasServerPermission(server,'bypassAttachmentRestrictions'));
}
function pickerLibrary(serverId=$('#popover-root .expression-picker')?.dataset.expressionServer||'all') {
  const library=expressionLibrary(state);return serverId==='all'?library:{...library,expressions:library.expressions.filter(item=>item.serverId===serverId)};
}
function pickerEmoji(){return serverEmoji(pickerLibrary());}
function showExpressionPicker(anchor,{tab='emoji',keyboard=false,focusTab=false,serverId=$('#popover-root .expression-picker')?.dataset.expressionServer||'all',category=$('#popover-root .emoji-picker')?.dataset.category||'Faces'}={}) {
  if(!UI.canWrite(state))return;
  const server=UI.currentServer(state),canUseGifs=canAttachExpressions()&&(!server||UI.hasServerPermission(server,'useExternalGifs'));
  clearTimeout(gifSearchTimer);gifRequest?.abort();gifRequest=null;++gifRevision;gifCatalog=[];gifPage={query:'',nextOffset:0,hasMore:false};
  const markup=expressionPicker({tab,server:expressionLibrary(state),serverId,category,canAttach:canAttachExpressions(),canUseGifs,giphyKey:state.config.giphyApiKey});
  const existing=$('#popover-root .expression-picker');
  if(existing){
    const template=document.createElement('template');template.innerHTML=markup;const desired=template.content.firstElementChild;
    existing.dataset.expressionTab=desired.dataset.expressionTab;existing.dataset.expressionServer=desired.dataset.expressionServer;
    syncMarkup(existing.querySelector('.expression-tabs'),desired.querySelector('.expression-tabs').innerHTML);
    const panel=existing.querySelector('.expression-panel'),next=desired.querySelector('.expression-panel');syncMarkup(panel,next.innerHTML);panel.setAttribute('aria-labelledby',next.getAttribute('aria-labelledby'));
    const filter=existing.querySelector('.expression-server-filter'),nextFilter=desired.querySelector('.expression-server-filter');if(filter&&nextFilter){syncMarkup(filter,nextFilter.innerHTML);filter.hidden=nextFilter.hidden;}
    positionPopover();
  }
  else popover(markup,anchor,CONFIG.expressionPickerWidth);
  if(focusTab)$(`#expression-tab-${tab}`)?.focus({preventScroll:true});
  else if(keyboard||!navigator.maxTouchPoints)$(tab==='gifs'?'#gif-search':tab==='stickers'?'#sticker-search':'#emoji-search')?.focus({preventScroll:true});
  updateExpressionRail($('#popover-root'));
  updateComposerLimit();
  if(tab==='gifs'&&canUseGifs&&state.config.giphyApiKey)loadGifResults();
}
function chooseStatusEmoji(target,value,asset=null) {
  const input=document.getElementById(target),hidden=document.getElementById(target+'-emoji');if(!input||!hidden)return;
  hidden.value=value;const control=hidden.closest('.status-emoji-control'),user={customStatusEmoji:value,customStatusEmojiAsset:asset};
  syncMarkup(control.querySelector('.status-emoji-choice'),statusEmojiMarkup(user)||icon('smile',22));control.querySelector('.status-emoji-clear').hidden=!value;
  if(profileDraft&&input.closest('[data-form=profile]')){profileDraft.customStatus=input.value;profileDraft.customStatusEmoji=value;profileDraft.customStatusEmojiAsset=asset;updateProfileCard();}
  hidden.dispatchEvent(new Event('input',{bubbles:true}));modalDirty=true;
}
async function uploadExpression(form,body) {
  const serverId=state.activeServer,file=body.image,maximum=state.config.expressionLimits?.[body.kind+'Bytes']||(body.kind==='emoji'?8:32)*1024**2;
  if(!(file instanceof File)||!file.size)throw new Error(t('Choose an image.'));
  if(file.size>maximum)throw new Error(t(body.kind==='emoji'?'Choose an image up to 2 MB.':'Choose an image up to 8 MB.'));
  const status=form.querySelector('#expression-upload-status');imageUploads++;imageUploadController=new AbortController();
  try {
    const uploaded=await uploadFile(file,{request,config:state.config,purpose:'expression',serverId,signal:imageUploadController.signal,onProgress:({progress})=>{if(status?.isConnected)status.textContent=`${t('Uploading')} · ${progress}%`;}});
    await request(`/api/servers/${encodeURIComponent(serverId)}/expressions`,{method:'POST',body:{kind:body.kind,name:body.name,fileId:uploaded.id}});
    await refreshWorkspace();modalDirty=false;
    if(modalType==='server-settings'&&state.activeServer===serverId)showServerSettings('expressions',true);
    toast(t('Emoji or sticker uploaded.'));
  } finally {imageUploads--;imageUploadController=null;}
}
async function loadGifResults(append=false) {
  const input=$('#gif-search'),results=$('#popover-root .gif-results');
  if(!input || !results || !state.config.giphyApiKey)return;
  gifRequest?.abort();gifRequest=new AbortController();const revision=++gifRevision;
  const query=input.value.trim();if(append&&query!==gifPage.query)append=false;
  const offset=append?gifPage.nextOffset:0;
  const more=$('#popover-root .gif-more');more.hidden=true;
  results.setAttribute('aria-busy','true');
  if(!append){gifCatalog=[];results.innerHTML=uiHTML`<p class="picker-empty">Loading GIFs…</p>`;}
  try {
    const page=await searchGiphy({key:state.config.giphyApiKey,query,offset,signal:gifRequest.signal});
    if(revision!==gifRevision || !results.isConnected)return;
    const known=new Set(append?gifCatalog.map(gif=>gif.id):[]),fresh=page.gifs.filter(gif=>{if(known.has(gif.id))return false;known.add(gif.id);return true;});
    gifCatalog=append?[...gifCatalog,...fresh]:fresh;
    if(append){if(fresh.length)results.insertAdjacentHTML('beforeend',gifMarkup(fresh));}else results.innerHTML=gifMarkup(fresh);
    gifPage={query,nextOffset:page.nextOffset,hasMore:page.hasMore&&page.nextOffset>offset};more.hidden=!gifPage.hasMore;
  } catch(error) {
    if(error.name==='AbortError' || revision!==gifRevision)return;
    if(!append)results.innerHTML=uiHTML`<p class="picker-empty">${e(error.message)}<button class="button-secondary" data-action="gif-retry">Try again</button></p>`;
    else {more.hidden=false;toast(error.message,true);}
  } finally {if(revision===gifRevision)results.removeAttribute('aria-busy');}
}
function gifMarkup(gifs) {return gifs.map(gif=>uiHTML`<button data-action="pick-gif" data-id="${e(gif.id)}" aria-label="Send ${e(gif.title)}"><img src="${e(gif.preview)}" ${motionImageAttributes({...gif,url:gif.preview})} alt="${e(gif.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="160" height="104"><span>${e(gif.title)}</span></button>`).join('') || uiHTML`<p class="picker-empty">No GIFs found. Try another search.</p>`;}
function changeEmojiCategory(category) {
  const picker=$('#popover-root .emoji-picker');if(!picker || !emojiCategories(pickerEmoji(),picker.dataset.includeCustom==='true').includes(category))return;
  picker.dataset.category=category;$('#emoji-search').value='';$('#emoji-result-status').textContent='';picker.querySelector('.emoji-category-name').textContent=t(category==='Server'?'Custom':category);
  for(const button of picker.querySelectorAll('[data-action=emoji-category]')){const selected=button.dataset.category===category;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;}
  const grid=$('#emoji-category-grid');syncMarkup(grid,emojiGrid(category,picker.dataset.emojiAction,picker.dataset.messageId,'',pickerEmoji()));grid.removeAttribute('aria-label');grid.setAttribute('aria-labelledby','emoji-tab-'+category);grid.scrollTop=0;
}
function updateEmojiSearch(limit=EMOJI_SEARCH_CONFIG.pageSize) {
  const picker=$('#popover-root .emoji-picker'),input=$('#emoji-search'),grid=$('#emoji-category-grid');if(!picker||!input||!grid)return;
  const query=input.value.trim(),category=picker.dataset.category||t('Faces'),count=(category==='Server'&&!query?0:searchEmoji(query,category).length)+(query||category==='Server'?pickerEmoji().filter(item=>!query||query.toLowerCase().split(/\s+/).every(term=>item.name.includes(term))).length:0);
  syncMarkup(grid,emojiGrid(category,picker.dataset.emojiAction,picker.dataset.messageId,query,pickerEmoji(),limit));if(limit===EMOJI_SEARCH_CONFIG.pageSize)grid.scrollTop=0;
  if(query){grid.removeAttribute('aria-labelledby');grid.setAttribute('aria-label',t('Emoji search results'));}else{grid.removeAttribute('aria-label');grid.setAttribute('aria-labelledby','emoji-tab-'+category);}
  picker.querySelector('.emoji-category-name').textContent=t(query?'Search results':category==='Server'?'Custom':category);
  $('#emoji-result-status').textContent=query?`${count} ${count===1?'emoji':'emojis'} found`:'';
}
function showBlockConfirmation(id) {
  const user=userFor(id);
  showModal(uiHTML`<h2 id="modal-title">Block ${e(user.displayName)}?</h2><p class="modal-description">Their DMs, server messages and profile will be hidden from you. Direct calls and voice, camera and screen connections between you will stop. You can unblock them in Settings.</p><div class="modal-footer"><button class="button-secondary" data-action="close-modal">Cancel</button><button class="button-danger" data-action="confirm-block-user" data-id="${e(id)}">Block user</button></div>`);
}
async function refreshBlockedView() {
  if(!state.user)return;
  await refreshWorkspace();
  if(modalType==='profile')closeModal(true,true);
  for(const userId of typingUsers.keys())if(state.blockedIds.includes(userId))typingUsers.delete(userId);
  state.users=state.users.filter(user=>!state.blockedIds.includes(user.id));
  if(state.activeThread && state.blockedIds.includes(state.activeThread.authorId))state.activeThread=null;
  if(state.activeConv && state.view==='chat')await loadMessages(state.activeConv,true);
  if(state.activeConv)await loadPins();
  if(incomingCall && state.blockedIds.includes(incomingCall.user.id)){if(modalType==='incoming')closeModal(true,true);sounds.stopRing();incomingCall=null;}
  renderAll({bottom:followChat});
}
async function showBlockedUsers() {
  showSettings('blocked',true);const accountId=state.user.id;
  if(blockedDirectory.userId!==accountId)blockedDirectory={userId:accountId,users:[],query:'',offset:0};
  const input=$('#blocked-people-search');if(input)input.value=blockedDirectory.query;
  const {users}=await request('/api/blocks');
  if(modalType!=='settings'||settingsTab!=='blocked'||state.user?.id!==accountId)return;
  blockedDirectory.users=users;renderBlockedDirectory();
}
function renderBlockedDirectory(){const root=$('#blocked-users');if(root)syncMarkup(root,blockedResultsMarkup(blockedDirectory.users,blockedDirectory));}
function showMentions(input) {
  const channelMatch=channelMentionMatch(input),serverForChannels=UI.currentServer(state);
  if(channelMatch&&serverForChannels){const choices=channelSuggestions(serverForChannels,channelMatch[1]);if(!choices.length){closePopover();return;}popover(uiHTML`<div class="mention-options" role="listbox" aria-label="Channel reference">${choices.map(channel=>uiHTML`<button type="button" class="popover-item" role="option" data-action="insert-channel-reference" data-id="${e(channel.id)}">${UI.channelGlyph(channel,22)}<span><strong>${e(channel.name)}</strong><small>Open channel reference</small></span></button>`).join('')}</div>`,input,340);return;}
  const match=mentionMatch(input);
  if (!match) {if($('#popover-root .mention-options'))closePopover();return;}
  const server=UI.currentServer(state),dm=state.dms.find(dm=>dm.id===state.activeConv);
  const eligible=server?server.members.map(member=>member.userId):[dm?.peerId,state.user.id];
  const users=state.users.filter(user=>eligible.includes(user.id)&&`${user.username} ${user.displayName}`.toLowerCase().includes(match[1].toLowerCase())).slice(0,8);
  const group=server&&UI.hasServerPermission(server,'mentionEveryone')?{name:'everyone',description:t('Members who can view this channel')}:dm?{name:'here',description:t('Everyone in this DM')}:null;
  const groupMarkup=group&&group.name.includes(match[1].toLowerCase())?uiHTML`<button class="popover-item" role="option" data-action="insert-mention" data-username="${group.name}">${icon('people',24)}<span><strong>@${group.name}</strong><small>${group.description}</small></span></button>`:'';
  if(!users.length&&!groupMarkup){closePopover();return;}
  popover(uiHTML`<div class="mention-options" role="listbox" aria-label="Mention someone">${groupMarkup}${users.map((user,index)=>uiHTML`<button class="popover-item ${!index?'selected':''}" role="option" data-action="insert-mention" data-username="${e(user.username)}">${UI.avatar(user)}<span><strong>${e(user.displayName)}</strong><small>@${e(user.username)}</small></span></button>`).join('')}</div>`,input,340);
}
function insertChannelReference(id) {
  const input=$('#message-input'),server=UI.currentServer(state),channel=server?.channels.find(channel=>channel.id===id);if(!input||!channel)return;
  const match=channelMentionMatch(input);if(!match)return;const start=input.selectionStart-match[1].length-1;
  const slug=channelSlug(channel.name),unique=server.channels.filter(item=>channelSlug(item.name)===slug).length===1;
  input.setRangeText((slug&&unique?'#'+slug:'<#'+channel.id+'>')+' ',start,input.selectionStart,'end');input.dispatchEvent(new Event('input',{bubbles:true}));closePopover();input.focus({preventScroll:true});
}
function insertMention(username) {
  const input=$('#message-input');if(!input)return;const match=mentionMatch(input);if(!match)return;
  const start=input.selectionStart-match[1].length-1;
  input.setRangeText(`@${username} `,start,input.selectionStart,'end');closePopover();input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));
}
async function openThread(id) {
  let root=state.messages.find(message=>message.id===id)||state.pins.find(message=>message.id===id);
  if(!root){root=(await request(`/api/messages/${encodeURIComponent(id)}`)).message;}
  if(root.conversationId!==state.activeConv)throw new Error(t('This topic belongs to another channel.'));
  state.activeThread=root;state.revealedSpoilers.clear();state.historyWindow=false;state.messages=[];state.loadingMessages=true;followChat=true;clearPending();renderMain();await loadMessages(state.activeConv);
}
async function saveLayout(channels,categories) {
  const server=UI.currentServer(state);if(!server)return;
  await request(`/api/servers/${server.id}/layout`,{method:'PUT',body:{channels:channels.map(channel=>({id:channel.id,category:channel.category})),categories:categories.map(category=>({id:category.id}))}});
  await refreshWorkspace();renderChrome();if(modalType==='server-settings')showServerSettings(serverSettingsTab,true);
}
async function moveLayout(kind,id,direction) {
  const server=UI.currentServer(state);if(!server)return;
  const categories=[...server.categories],channels=[...server.channels],items=kind==='category'?categories:channels;
  const index=items.findIndex(item=>item.id===id),next=index+direction;if(index<0||next<0||next>=items.length)return;
  [items[index],items[next]]=[items[next],items[index]];await saveLayout(channels,categories);
}
async function loadAdministration(tab,serverId) {
  if(tab==='audit'){const result=await request(`/api/servers/${serverId}/audit`);if(modalType!=='server-settings'||serverSettingsTab!==tab||state.activeServer!==serverId)return;const node=$('#audit-list');if(node)node.innerHTML=result.entries.map(auditEntryMarkup).join('')||uiHTML`<p class="field-hint">No activity yet.</p>`;return;}
  if(moderationDirectory.serverId!==serverId)moderationDirectory={serverId,query:'',kind:'',offset:0};
  const accountId=state.user?.id,revision=++moderationSearchRevision;
  const query=new URLSearchParams({q:moderationDirectory.query,kind:moderationDirectory.kind,offset:moderationDirectory.offset});
  const result=await request(`/api/servers/${serverId}/moderation?${query}`);
  if(revision!==moderationSearchRevision||state.user?.id!==accountId||modalType!=='server-settings'||serverSettingsTab!==tab||state.activeServer!==serverId)return;
  if(!result.entries.length&&result.total&&result.offset>=result.total){moderationDirectory.offset=Math.floor((result.total-1)/result.pageSize)*result.pageSize;return loadAdministration(tab,serverId);}
  const input=$('#moderation-people-search'),filter=$('#moderation-kind-filter');if(input&&document.activeElement!==input)input.value=moderationDirectory.query;if(filter){filter.value=moderationDirectory.kind;selectMenus.sync(filter);}
  const node=$('#moderation-list');if(node)syncMarkup(node,moderationResultsMarkup(UI.currentServer(state),result));
}

function sendActivity(force=false) {
  if(!state.user||!socket?.connected)return;
  const away=document.hidden||!document.hasFocus()||Date.now()-activityAt>state.config.idleAfterMs;
  if(!force&&Date.now()-lastActivitySent<30000)return;
  lastActivitySent=Date.now();socket.emit('presence:activity',{away,notificationDevice:browserNotifications.deviceId,foreground:!document.hidden&&document.hasFocus()});
}
function installInteractionHelpers() {
  const coverInput=document.createElement('input');coverInput.type='file';coverInput.accept='image/png,image/jpeg,image/gif,image/webp';coverInput.id='channel-cover-input';coverInput.hidden=true;document.body.append(coverInput);
  coverInput.addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file||!['create-channel','channel-settings'].includes(modalType)||imageUploads)return;
    try{imageUploads++;imageUploadController=new AbortController();setImageProgress(t('Channel cover'),{percent:0});const [uploaded]=await uploadFiles([file],'channel',state.activeServer,progress=>setImageProgress(t('Channel cover'),progress),imageUploadController.signal);const crop=await artworkEditor.open({url:uploaded.url,kind:'cover',title:t('Position forum cover')});if(crop)setCover(uploaded.url,crop);}
    catch(error){if(error.name!=='AbortError')formError(error.message);}
    finally{imageUploads=Math.max(0,imageUploads-1);$('#image-upload-progress')?.remove();}
  });
  const welcomeInput=document.createElement('input');welcomeInput.type='file';welcomeInput.accept='image/png,image/jpeg,image/gif,image/webp';welcomeInput.id='welcome-icon-input';welcomeInput.hidden=true;document.body.append(welcomeInput);
  welcomeInput.addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file||modalType!=='server-settings'||!serverDraft||imageUploads)return;
    const serverId=serverDraft.id,accountId=state.user?.id;
    const controls=[...document.querySelectorAll('.welcome-icon-picker button,.welcome-image-controls button,[data-form=server-settings] button[type=submit]')].map(button=>[button,button.disabled]);
    controls.forEach(([button])=>button.disabled=true);
    try {
      imageUploads++;imageUploadController=new AbortController();setImageProgress(t('Welcome icon'),{percent:0});
      const [uploaded]=await uploadFiles([file],'server',serverId,progress=>setImageProgress(t('Welcome icon'),progress),imageUploadController.signal);
      if(state.user?.id!==accountId||serverDraft?.id!==serverId||modalType!=='server-settings')return;
      const crop=await artworkEditor.open({url:uploaded.url,kind:'icon',title:t('Position welcome icon')});
      if(crop&&state.user?.id===accountId&&serverDraft?.id===serverId&&modalType==='server-settings')setWelcomeIcon(uploaded.url,crop);
    } catch(error){if(error.name!=='AbortError')formError(error.message);}
    finally{imageUploads=Math.max(0,imageUploads-1);$('#image-upload-progress')?.remove();for(const [button,disabled] of controls)if(button.isConnected)button.disabled=disabled;const adjust=$('[data-action=welcome-icon-crop]');if(adjust)adjust.disabled=!$('#join-welcome-icon')?.value.startsWith('/files/');}
  });
  const roleInput=document.createElement('input');roleInput.type='file';roleInput.accept='image/png,image/jpeg,image/gif,image/webp';roleInput.id='role-icon-input';roleInput.hidden=true;document.body.append(roleInput);
  roleInput.addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file||modalType!=='server-settings'||imageUploads)return;
    const input = $('#role-icon'), serverId = serverDraft?.id, accountId = state.user?.id;
    const current = () => input?.isConnected && input === $('#role-icon') && serverDraft?.id === serverId && state.user?.id === accountId;
    if (!current()) return;
    try {
      imageUploads++; imageUploadController = new AbortController();
      setImageProgress(t('Role icon'), {percent:0});
      const [uploaded] = await uploadFiles([file],'role',serverId,progress=>setImageProgress(t('Role icon'),progress),imageUploadController.signal);
      if (!current()) return;
      const crop = await artworkEditor.open({url:uploaded.url,kind:'icon',title:t('Position role icon')});
      if (crop && current()) setRoleIcon(uploaded.url,crop);
    }
    catch(error){if(error.name!=='AbortError')formError(error.message);}
    finally{imageUploads=Math.max(0,imageUploads-1);$('#image-upload-progress')?.remove();}
  });
  document.addEventListener('input',event=>{if(event.target.id==='gif-search'){clearTimeout(gifSearchTimer);gifRequest?.abort();++gifRevision;gifSearchTimer=setTimeout(()=>loadGifResults(),350);}});
  for(const eventName of ['pointerdown','keydown','touchstart'])document.addEventListener(eventName,()=>{activityAt=Date.now();sendActivity();},{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>sendActivity(true));window.addEventListener('focus',()=>{activityAt=Date.now();sendActivity(true);if(state.user)markRead(state.activeConv);});window.addEventListener('blur',()=>sendActivity(true));setInterval(()=>sendActivity(true),30000);
  document.addEventListener('change',event=>{if(event.target.closest('#modal-root form')&&!event.target.dataset.settingsSearch&&!event.target.closest('#dialog-guard-root')){modalDirty=true;event.target.dispatchEvent(new Event('input',{bubbles:true}));}});
  document.addEventListener('dragstart',event=>{const channel=event.target.closest('[data-drag-channel]'),category=event.target.closest('[data-drag-category]');if(channel)draggedItem={kind:'channel',id:channel.dataset.dragChannel};else if(category)draggedItem={kind:'category',id:category.dataset.dragCategory};else return;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedItem.id);});
  document.addEventListener('dragover',event=>{if(draggedItem&&event.target.closest('[data-drop-channel],[data-drop-category]')){event.preventDefault();event.dataTransfer.dropEffect='move';}});
  document.addEventListener('drop',async event=>{if(!draggedItem)return;const targetChannel=event.target.closest('[data-drop-channel]'),targetCategory=event.target.closest('[data-drop-category]'),server=UI.currentServer(state);if(!server||!targetChannel&&!targetCategory)return;event.preventDefault();const dragged=draggedItem;draggedItem=null;const channels=server.channels.map(channel=>({...channel})),categories=[...server.categories];try{if(dragged.kind==='channel'){const index=channels.findIndex(channel=>channel.id===dragged.id);if(index<0)return;const [channel]=channels.splice(index,1);channel.category=targetCategory?.dataset.dropCategory??channels.find(channel=>channel.id===targetChannel?.dataset.dropChannel)?.category??'';const target=channels.findIndex(channel=>channel.id===targetChannel?.dataset.dropChannel);channels.splice(target<0?channels.length:target,0,channel);}else if(targetCategory){const index=categories.findIndex(category=>category.id===dragged.id),target=categories.findIndex(category=>category.name===targetCategory.dataset.dropCategory);if(index<0||target<0)return;const [category]=categories.splice(index,1);categories.splice(target,0,category);}await saveLayout(channels,categories);}catch(error){toast(error.message,true);}});
  document.addEventListener('dragend',()=>{draggedItem=null;});
  window.addEventListener('error',event=>{console.error('[Nexus UI]',event.error||event.message);if(state.user)toast(t('An unexpected error occurred. Details are in the console.'),true);});
  window.addEventListener('unhandledrejection',event=>{console.error('[Nexus async]',event.reason);if(state.user)toast(event.reason?.message||t('An action could not be completed. See the console for details.'),true);});
}

function bindChatScroll() {chatScroll.bind(isBoard()?null:$('#message-scroll'));updateScrollButton();}

async function saveModalDrafts() {
  if(modalType==='settings') {
    const {user}=await request('/api/profile',{method:'PATCH',body:{displayName:profileDraft.displayName,bio:profileDraft.bio,pronouns:profileDraft.pronouns,customStatus:profileDraft.customStatus||'',customStatusEmoji:profileDraft.customStatusEmoji||'',avatar:profileDraft.avatar,avatarCrop:profileDraft.avatarCrop,banner:profileDraft.banner,bannerCrop:profileDraft.bannerCrop}});
    state.user={...state.user,...user};state.users=state.users.map(item=>item.id===user.id?state.user:item);profileDirty=false;
  } else if(modalType==='server-settings') {
    if(serverGeneralDirty) {await request(`/api/servers/${serverDraft.id}`,{method:'PATCH',body:{name:serverDraft.name,description:serverDraft.description,rules:serverDraft.rules,welcomeMessage:serverDraft.welcomeMessage,welcomeChannelId:serverDraft.welcomeChannelId,joinMessage:serverDraft.joinMessage,joinMessageIcon:serverDraft.joinMessageIcon,joinMessageIconCrop:serverDraft.joinMessageIconCrop,defaultNotifications:serverDraft.defaultNotifications,icon:serverDraft.icon,iconCrop:serverDraft.iconCrop,banner:serverDraft.banner,bannerCrop:serverDraft.bannerCrop,publicListing:Boolean(serverDraft.publicListing)}});serverGeneralDirty=false;}
    if(serverPoliciesDirty){await request(`/api/servers/${serverDraft.id}/permissions`,{method:'PATCH',body:{defaultPermissions:serverDraft.defaultPermissions}});serverPoliciesDirty=false;}
    if(roleDirty&&roleDraft) {await saveRole(roleDraft,roleDraft.id);roleDirty=false;}
    for(const [userId,roleIds] of Object.entries(memberRoleDrafts)){await request(`/api/servers/${serverDraft.id}/members/${userId}/roles`,{method:'PUT',body:{roleIds}});delete memberRoleDrafts[userId];}
    await refreshWorkspace();discoveryUpdatedAt=0;
  } else { $('#modal-root form')?.requestSubmit();return; }
  modalDirty=false;closeModal();renderAll();toast(t('Changes saved.'));
}

function setImageProgress(label,{percent=0,paused=false}) {
  if(!$('#modal-root .modal-content'))return;
  let node=$('#image-upload-progress');
  if(!node){node=document.createElement('div');node.id='image-upload-progress';node.className='image-upload-progress';node.innerHTML=uiHTML`<div><span></span><button class="button-secondary" data-action="cancel-image-upload" type="button">Cancel upload</button></div><progress max="100" aria-label="Image upload progress"></progress>`;const page=$('#modal-root [data-settings-page]'),description=$('#modal-root .modal-description');if(page)page.prepend(node);else if(description)description.after(node);else $('#modal-root .modal-content').prepend(node);}
  node.querySelector('span').textContent=`${label} · ${paused?t('Reconnecting · '):''}${percent}%`;
  node.querySelector('progress').value=percent;
}

window.addEventListener('storage',event=>{if(event.key===CONFIG.preferencesKey){preferences={...DEFAULT_PREFERENCES,...readLocal(CONFIG.preferencesKey,{})};state.collapsedCategories=preferences.collapsedCategories;applyPreferences();if(state.user)renderMemberPanel();refreshSettingsControls();}});


async function saveCustomStatus(customStatus, form,customStatusEmoji) {
  if (!form || form.dataset.saving === 'true') return;
  form.dataset.saving = 'true';
  const controls = [...form.querySelectorAll('input, button')];
  for (const control of controls) control.disabled = true;
  try {
    const { user } = await request('/api/profile', { method: 'PATCH', body: { customStatus,...(customStatusEmoji===undefined?{}:{customStatusEmoji}) } });
    state.user = { ...state.user, ...user };
    const at = state.users.findIndex(item => item.id === user.id);
    if (at >= 0) state.users[at] = user; else state.users.push(user);
    if (form.isConnected && modalType === 'custom-status') { modalDirty = false; closeModal(); }
    renderChrome(); patchUserPresence(user);
    toast(user.customStatus||user.customStatusEmoji ? t('Custom status updated.') : t('Custom status cleared.'));
  } finally {
    delete form.dataset.saving;
    for (const control of controls) control.disabled = false;
  }
}

function patchUserPresence(user) {
  const status=user.status||'offline';
  for(const node of document.querySelectorAll(`.avatar[data-user-id="${CSS.escape(user.id)}"]`)){
    if(!node.querySelector('.presence-ring'))continue;
    for(const value of ['online','idle','dnd','invisible','offline'])node.classList.toggle(`presence-${value}`,value===status);
    node.dataset.tooltip=`${user.displayName || user.username || t('Nexus user')} · ${UI.statusLabel(status)}`;node.querySelector('.presence-ring').setAttribute('aria-label',UI.statusLabel(status));if(node.hasAttribute('tabindex'))node.setAttribute('aria-label',node.dataset.tooltip);
  }
  for(const node of document.querySelectorAll(`[data-presence-label="${CSS.escape(user.id)}"]`)){if(user.customStatusEmoji)syncMarkup(node,UI.statusContent(user,UI.statusLabel(status)));else node.textContent=user.customStatus||UI.statusLabel(status);node.title=user.customStatus || '';node.dataset.customStatusHeader=String(Boolean(user.customStatus||user.customStatusEmoji));}
  for(const node of document.querySelectorAll(`[data-custom-status="${CSS.escape(user.id)}"]`)){
    if(node.closest('#profile-card-content'))continue;
    if(user.customStatusEmoji)syncMarkup(node,UI.statusContent(user));else node.textContent=user.customStatus||'';node.title=user.customStatus||'';node.hidden=!(user.customStatus||user.customStatusEmoji);
  }
  for(const node of document.querySelectorAll(`[data-user-badges="${CSS.escape(user.id)}"]`)){if(node.closest('#profile-card-content'))continue;const template=document.createElement('template');template.innerHTML=UI.badgesMarkup(user);syncMarkup(node,template.content.firstElementChild.innerHTML);}
  for(const node of document.querySelectorAll(`[data-user-name="${CSS.escape(user.id)}"]`))if(!node.closest('#profile-card-content'))node.textContent=user.displayName;
}
function syncConnectionBanner() {
  $('#main .connection-bar')?.remove();
  if (state.connected || !state.user || $('#auth-screen')) { connectionNoticeActive = false; notices.dismiss(connectionNoticeNode); connectionNoticeNode = null; return; }
  if (!connectionNoticeActive && state.user) { connectionNoticeActive = true; connectionNoticeNode = toast(t('Connection lost. Reconnecting… Please wait before sending messages.'), true); }
}

const viewportLayout=new ViewportLayout({onLayout:()=>{noticeLayout.sync();syncComposerPlaceholder();positionPopover();selectMenus.position();}});
installGestures({enabled:()=>preferences.gestures!==false&&!artworkEditor.active,dismissToast:node=>notices.dismiss(node),closeModal:()=>requestModalClose('gesture'),canSwipeModal:()=>canDismissModal({type:modalType,hasForm:Boolean($('#modal-root form')),dirty:modalDirty||profileDirty||serverGeneralDirty||roleDirty,busy:Boolean(imageUploads||state.sending)},'gesture'),closePopover,viewerNavigate:direction=>imageViewer.navigate(direction),viewerReady:()=>modalType==='image-viewer'&&imageViewer.zoom===1&&imageViewer.items.length>1,hasConversation:()=>Boolean(state.activeConv),canReply:()=>Boolean($('#message-input'))&&UI.canReply(state),reply:replyToMessage,messageOptions:id=>showMessageOptions(id,document.getElementById(`message-${id}`)),userOptions:showParticipantMenu,contextTarget:target=>resolveContextTarget(target,state.activeServer),contextOptions:target=>showContextMenu(target),openMembers:()=>{if(!memberPanelEnabled(state.view,preferences))setMemberPanelEnabled(true);renderMemberPanel();$('#app').classList.add('show-members');}});

function roleBody(form){return {name:form.elements.name.value,color:form.elements.color.value,icon:form.elements.icon.value,iconCrop:readCrop(form.elements.iconCrop?.value),displayMembers:Boolean(form.elements.displayMembers?.checked),...CommunityUI.rolePermissionValues(form)};}
async function saveRole(body,id){return request(`/api/servers/${state.activeServer}/${id==='__owner__'?'owner-role':`roles${id?`/${id}`:''}`}`,{method:id?'PATCH':'POST',body});}
async function moveRole(id,direction){
  const server=UI.currentServer(state),roles=orderedRoles(server),index=roles.findIndex(role=>role.id===id),next=index+direction;if(index<0||next<0||next>=roles.length)return;
  if(roleDirty)throw new Error(t('Save your role changes before rearranging roles.'));
  [roles[index],roles[next]]=[roles[next],roles[index]];await request(`/api/servers/${server.id}/role-order`,{method:'PUT',body:{roleIds:roles.map(role=>role.id)}});await refreshWorkspace();renderChrome();showServerSettings('roles',true);
}
function replyToMessage(id){if(!messageForUI(id)||!UI.canReply(state)||!$('#message-input'))return;state.replyTo=id;renderPending();$('#message-input').focus();}
async function adjustArtwork(draft,kind,purpose){
  if(!draft?.[kind]||imageUploads)return;const crop=await artworkEditor.open({url:draft[kind],crop:draft[`${kind}Crop`],kind,title:t('Position {0}',[t(kind)])});if(!crop)return;
  draft[`${kind}Crop`]=crop;modalDirty=true;if(purpose==='profile'){profileDirty=true;updateProfileCard();}else{serverGeneralDirty=true;updateServerImages();}
}
function setCover(url,crop){
  const input=$('#channel-cover-value');if(!input)return;input.value=url;$('#channel-cover-crop').value=JSON.stringify(crop);$('#channel-cover-preview').innerHTML=uiHTML`<img src="${e(url)}" style="${cropStyle(crop)}" alt="Channel cover" draggable="false">`;for(const control of document.querySelectorAll('[data-action=channel-cover-crop], [data-action=remove-channel-cover]'))control.disabled=!url;modalDirty=true;
}
async function adjustCover(){const url=$('#channel-cover-value')?.value;if(!url)return;const crop=await artworkEditor.open({url,crop:readCrop($('#channel-cover-crop').value),kind:'cover',title:t('Position forum cover')});if(crop)setCover(url,crop);}
function setWelcomeIcon(url,crop) {
  const input=$('#join-welcome-icon'),position=$('#join-welcome-icon-crop');if(!input||!position||!serverDraft)return;
  serverDraft.joinMessageIconCrop=readCrop(crop);input.value=url;position.value=JSON.stringify(serverDraft.joinMessageIconCrop);input.dispatchEvent(new Event('input',{bubbles:true}));
  const root=$('#welcome-icon-picker-root');if(root)syncMarkup(root,UI.welcomeIconPickerMarkup(serverDraft));
}
async function adjustWelcomeIcon() {
  const url=$('#join-welcome-icon')?.value;if(!url?.startsWith('/files/')||imageUploads||!serverDraft)return;
  const serverId=serverDraft.id,accountId=state.user?.id;
  const crop=await artworkEditor.open({url,crop:readCrop($('#join-welcome-icon-crop').value),kind:'icon',title:t('Position welcome icon')});
  if(crop&&state.user?.id===accountId&&serverDraft?.id===serverId&&modalType==='server-settings')setWelcomeIcon(url,crop);
}
function setRoleIcon(url,crop){const input=$('#role-icon');if(!input)return;input.value=url;$('#role-icon-crop').value=JSON.stringify(crop);input.dispatchEvent(new Event('input',{bubbles:true}));showServerSettings('roles',true);}
async function adjustRoleIcon(){
  const input=$('#role-icon'),url=input?.value;
  if(!url?.startsWith('/files/'))return;
  const crop=await artworkEditor.open({url,crop:readCrop($('#role-icon-crop').value),kind:'icon',title:t('Position role icon')});
  if(crop && input === $('#role-icon') && input.value === url)setRoleIcon(url,crop);
}

function contextMenuState(){return {...state,discovery:[...state.discovery,...discoverySearch.servers]};}
function contextCapabilities(){return {call:getCall(),profileDraft,serverDraft};}
function showContextMenu(target,anchor=target?.node){
  if(target?.kind==='reaction')return showReactions(target.id,target.emoji);
  if(target?.kind==='person'){showParticipantMenu(target.id,anchor);return true;}
  const model=contextMenuModel(contextMenuState(),target,contextCapabilities());if(!model?.items.length)return false;
  popover(contextMenuMarkup(model),anchor,CONTEXT_MENU_CONFIG.width);contextSelection=target;
  $('#popover-root [data-context-key]')?.focus({preventScroll:true});return true;
}
function showMessageOptions(id,anchor){return showContextMenu({kind:'message',id,node:anchor},anchor);}

function attachmentKey(file){return file.provider?`giphy:${file.providerId}`:file.id||file.gifId;}


function dismissConfirmation() {
  const root=$('#dialog-guard-root');if(!root)return;
  const previous=root._previousFocus;root.remove();
  const modal=$('#modal-root > .modal-overlay');if(modal){modal.inert=false;modal.removeAttribute('aria-hidden');}else if(!$('#auth-screen')){$('#app').inert=false;$('#app').removeAttribute('aria-hidden');}
  if(previous?.isConnected)previous.focus({preventScroll:true});
}
function showConfirmation(content,type='confirmation') {
  dismissConfirmation();closePopover();selectMenus.close();
  const previous=document.activeElement,modal=$('#modal-root > .modal-overlay');
  if(modal){modal.inert=true;modal.setAttribute('aria-hidden','true');}else{$('#app').inert=true;$('#app').setAttribute('aria-hidden','true');}
  const root=document.createElement('div');root.id='dialog-guard-root';root.className='confirmation-overlay';root.dataset.confirmationType=type;root._previousFocus=previous;
  root.innerHTML=uiHTML`<section class="confirmation-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmation-title" tabindex="-1"><button type="button" class="icon-button modal-close" data-action="dismiss-confirmation" aria-label="${type==='unsaved'?t('Keep editing and close confirmation'):t('Close confirmation')}">${icon('close',20)}</button>${content}</section>`;
  $('#modal-root').append(root);root.querySelector('.confirmation-dialog').focus({preventScroll:true});
}
function showDeleteServer(id) {
  const server=state.servers.find(server=>server.id===id);if(!server||server.role!=='owner')return;
  showConfirmation(uiHTML`<div class="modal-emblem danger">${icon('trash',24)}</div><h2 id="confirmation-title">Delete ${e(server.name)}?</h2><p class="modal-description">This permanently deletes the server for every member, including all channels, messages, files and invitations. This cannot be undone.</p><form data-form="delete-server" data-id="${e(id)}"><label for="delete-server-name">Type the exact server name</label><input id="delete-server-name" name="confirmName" autocomplete="off" required placeholder="${e(server.name)}"><div id="form-error"></div><div class="modal-footer"><button class="button-secondary" type="button" data-action="dismiss-confirmation">Cancel</button><button class="button-danger" type="submit">Delete server permanently</button></div></form>`,'delete-server');
}
function showDeleteAccount() {
  const owned=state.servers.filter(server=>server.ownerId===state.user.id);
  showConfirmation(uiHTML`<div class="modal-emblem danger">${icon('trash',24)}</div><h2 id="confirmation-title">Delete your account?</h2><p class="modal-description">Your profile, messages and uploads will be removed permanently. Your DMs are deleted for both people, and replies to your forum posts are removed with those posts. All your sessions will end. This cannot be undone.</p><form data-form="delete-account"><label for="delete-account-username">Type your permanent username</label><input id="delete-account-username" name="confirmUsername" autocomplete="off" required placeholder="${e(state.user.username)}"><label for="delete-account-password">Current password</label><input id="delete-account-password" type="password" name="password" autocomplete="current-password" required>${owned.length?uiHTML`<div class="owned-server-warning"><strong>You own ${owned.length} ${owned.length===1?'server':'servers'}</strong><ul>${owned.map(server=>uiHTML`<li>${e(server.name)}</li>`).join('')}</ul><p>Transfer ownership before deleting your account, or confirm that every server in this list should also be permanently deleted.</p><label class="checkbox-row"><input type="checkbox" name="deleteOwnedServers"><span>Also permanently delete all servers I own and their contents</span></label></div>`:''}<div id="form-error"></div><div class="modal-footer"><button class="button-secondary" type="button" data-action="dismiss-confirmation">Cancel</button><button class="button-danger" type="submit">Delete account permanently</button></div></form>`,'delete-account');
}
function finishAccountDeletion() {
  if(!state.user)return;
  const userId=state.user.id;sounds.stopAll();incomingCall=null;call.leave(false);socket?.disconnect();preferenceSync.detach();clearPending();
  for(const storage of [localStorage,sessionStorage])try{for(const key of Object.keys(storage))if(key.includes(userId))storage.removeItem(key);}catch{/* Local storage is optional. */}
  try{if(readLocal(CONFIG.preferenceOwnerKey,null)===userId)localStorage.removeItem(CONFIG.preferenceOwnerKey);}catch{/* Optional migration marker. */}
  state.user=null;state.users=[];state.servers=[];state.dms=[];state.voice=[];state.messages=[];state.discovery=[];state.revealedSpoilers.clear();state.activeConv=null;state.activeServer=null;state.lastDM=null;state.lastChannels={};profileDraft=null;serverDraft=null;roleDraft=null;modalDirty=false;closeModal(true,true);for(const selector of ['#main','#sidebar-content','#user-bar','#members','#workspace-nav']){const node=$(selector);node.replaceChildren();delete node._nexusMarkup;}showAuth();toast(t('Your account was permanently deleted.'));
}
function syncModerationFields() {
  const action=$('#moderation-action'),duration=$('#moderation-duration'),field=$('#moderation-duration-field');if(!action||!duration)return;
  const timed=['mute','ban'].includes(action.value);field.hidden=!timed;duration.disabled=!timed;
  const permanent=duration.querySelector('[value="0"]');permanent.hidden=action.value!=='ban';permanent.disabled=action.value!=='ban';
  if(action.value==='mute'&&duration.value==='0')duration.value='0.1666666667';selectMenus.sync(duration);
}
function showModerationRestriction(entry) {
  showConfirmation(uiHTML`<div class="modal-emblem danger">${icon(entry.kind==='ban'?'ban':'micOff',24)}</div><h2 id="confirmation-title">${entry.kind==='ban'?t('You are banned'):t('You are muted')}</h2><p class="modal-description">${e(entry.serverName || t('This server'))}</p><dl class="restriction-details"><div><dt>Reason</dt><dd>${e(entry.reason || t('No reason was provided.'))}</dd></div><div><dt>${entry.expiresAt===null?t('Duration'):t('Time remaining')}</dt><dd><time data-moderation-countdown="${entry.expiresAt ?? ''}">${remainingTime(entry.expiresAt)}</time></dd></div>${entry.expiresAt?uiHTML`<div><dt>Ends</dt><dd>${e(formatDateTime(entry.expiresAt))}</dd></div>`:''}</dl><div class="modal-footer"><button class="button-primary" data-action="dismiss-confirmation">Close</button></div>`,'moderation');
}
setInterval(()=>{
  for(const node of document.querySelectorAll('[data-moderation-countdown]'))node.textContent=remainingTime(node.dataset.moderationCountdown===''?null:Number(node.dataset.moderationCountdown));
  let expired=false;for(const server of state.servers)if(server.moderation?.expiresAt&&server.moderation.expiresAt<=Date.now()){server.moderation=null;if(server.id===state.activeServer)expired=true;}
  if(expired&&state.user)renderMain({preservePosition:true});
},1000);

function participantOptions(userId) {
  const server=UI.currentServer(state),membership=server?.members.find(member=>member.userId===userId);
  return {self:userId===state.user?.id,maximum:mediaView.audio.maximum,screenAudio:mediaView.audio.get(userId,'screen'),
    canAdjust:Boolean(call.active&&userId!==state.user?.id&&state.voice.some(peer=>peer.userId===userId&&peer.conversationId===call.active.conversationId)),
    canModerate:Boolean(membership&&membership.role!=='owner'&&userId!==state.user?.id&&['moderateMembers','kickMembers','banMembers','timeoutMembers','disconnectMembers'].some(key=>UI.hasServerPermission(server,key)))};
}
function showParticipantMenu(userId,anchor) {
  if(!state.user||state.blockedIds.includes(userId))return;
  const user=userFor(userId);if(!user?.id)return;
  if(call.active)mediaView.audio.unlock();
  popover(participantMenuMarkup(user,mediaView.audio.get(userId),participantOptions(userId)),anchor,PARTICIPANT_AUDIO_CONFIG.menuWidth);
  ($('#popover-root input')||$('#popover-root button'))?.focus({preventScroll:true});
}
function refreshParticipantMenu() {
  const menu=$('#popover-root [data-participant-menu]');if(!menu)return;
  const id=menu.dataset.participantMenu;
  syncMarkup($('#popover-root .popover'),participantMenuMarkup(userFor(id),mediaView.audio.get(id),participantOptions(id)));positionPopover();
  syncParticipantAudioControls($('#popover-root'),mediaView.audio.get(id),mediaView.audio.get(id,'screen'));
}
function openContextOptions(event) {
  if(!state.user||document.getSelection()?.isCollapsed===false)return false;
  const target=resolveContextTarget(event.target,state.activeServer);if(!target)return false;
  const node=target.node;
  const anchor=event.clientX||event.clientY?{get isConnected(){return node.isConnected;},focus:options=>node.focus?.(options),getBoundingClientRect:()=>({left:event.clientX,top:event.clientY,bottom:event.clientY})}:node;
  if(!showContextMenu(target,anchor))return false;event.preventDefault();return true;
}
document.addEventListener('contextmenu',openContextOptions);
document.addEventListener('keydown',event=>{
  const menu=event.target.closest?.('[data-context-menu]');
  if(menu&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
    event.preventDefault();const options=[...menu.querySelectorAll('[role=menuitem]:not([disabled])')],index=options.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;options[next]?.focus({preventScroll:true});return;
  }
  if(menu&&event.key==='Tab'){closePopover();return;}
  if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')openContextOptions(event);
});
document.addEventListener('scroll',event=>{if(contextSelection&&!$('#popover-root').contains(event.target)&&!$('#toasts').contains(event.target))closePopover();},{capture:true,passive:true});
document.addEventListener('pointerdown',()=>{if(call.active)mediaView.audio.resume();},{passive:true});
window.addEventListener('pagehide',()=>mediaView.audio.flush());

window.addEventListener('hashchange',enterRecoveryLink);
