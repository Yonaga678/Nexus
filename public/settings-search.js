import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';

// Search only source-owned setting names, never form values or member content.
export const SETTINGS_SEARCH_CONFIG = Object.freeze({ maxResults:24, maxQueryLength:100, highlightMs:2200, navigationTimeoutMs:5000 });
const OPTIONS = Object.freeze({
  settings: {
    profile: [
      ['Display name','#profile-name','name identity'],['Pronouns','#profile-pronouns','he she they'],
      ['About me','#profile-bio','bio biography'],['Custom status','#profile-custom-status','status'],
      ['Profile image','[data-action=artwork-menu][data-kind=avatar]','avatar picture photo pfp'],['Profile banner','[data-action=artwork-menu][data-kind=banner]','cover image'],
    ],
    media: [
      ['Microphone','[data-media-setting=microphoneId]','input device voice'],['Speaker','[data-media-setting=speakerId]','output device headphones'],
      ['Camera','[data-media-setting=cameraId]','video device'],['Microphone test','[data-action=media-test-microphone]','input level'],
      ['Noise suppression','[data-media-setting=noiseSuppression]','audio noise'],['Echo cancellation','[data-media-setting=echoCancellation]','audio echo'],
      ['Automatic gain control','[data-media-setting=autoGainControl]','audio volume'],['Camera quality','[data-quality-summary=camera]','resolution fps bitrate video'],
      ['Screen share quality','[data-quality-summary=screen]','resolution fps bitrate streaming'],
    ],
    preferences: [
      ['Notifications','#notification-preferences','alerts always on push'],['Language','#pref-language','English Română romana Romanian Magyar Hungarian Polski Polish 简体中文 Chinese limba nyelv język 语言'],
      ['Time format','#pref-timeFormat','12h 24h system clock hour ora oră idő czas 时间'],
      ['Update announcements','[data-key=updateAnnouncements]','updates what is new changelog release dialog announcement'],
      ['Show typing indicators','[data-key=showTypingIndicators]','writing chat'],['Share typing activity','[data-key=sendTypingIndicators]','writing privacy'],
      ['Show message times','[data-key=showMessageTimestamps]','timestamp chat'],['Spell checking','[data-key=spellcheck]','spelling chat'],
      ['Mark new uploads as spoilers','[data-key=spoilerUploads]','attachments privacy files'],['Animations','[data-action=pref-motion]','motion gif'],
      ['Show scrollbars','[data-key=showScrollbars]','scrolling'],['Media gallery layout','#pref-mediaLayout','grid list files'],['Forum layout','#pref-forumLayout','grid list posts'],
    ],
    shortcuts: [['Keyboard shortcuts','#shortcut-settings','keybind keyboard hotkey keys mute deafen camera screen navigation shortcuts']],
    appearance: [['Interface theme','.interface-theme-options','Nexus Orbit layout'],['Color mode','.color-mode-options','dark light mode appearance theme colors']],
    blocked: [['Blocked users','#blocked-users','privacy block unblock']],
    account: [['Account ID','#account-id','copy identity'],['Recovery email','#account-security-panel','security password login recovery codes email sessions']],
  },
  'server-settings': {
    expressions: [['Emoji & stickers','#expression-name','custom emoji emote sticker upload image gif community']],
    general: [
      ['Server name','#server-edit-name','community title'],['Description','#server-edit-description','community about'],['Server icon','[data-action=artwork-menu][data-purpose=server][data-kind=icon]','image photo avatar pfp'],
      ['Server banner','[data-action=artwork-menu][data-purpose=server][data-kind=banner]','image cover'],['Server rules','#server-rules','guidelines markdown'],['Empty channel message','#server-welcome','welcome greeting'],
      ['Welcome text channel','#welcome-channel','join newcomers members'],['Welcome icon','#welcome-icon-picker-root','join server icon upload custom'],
      ['Join welcome message','#join-welcome-message','join newcomers greeting'],['Default notifications','#default-notifications','messages mentions alerts'],
      ['Public server','[name=publicListing]','discovery visibility'],
    ],
    permissions: [['Default member permissions','#permission-search-input','allow deny access roles']],
    channels: [['Channels','.admin-list','order edit text voice forum media announcements stage']],
    categories: [['Categories','.admin-list','folders order organize']],
    roles: [['Server roles','.admin-list','order role edit'],['Role name','#role-name','create role'],['Role color','#role-color','colour'],['Role icon','[data-action=role-icon-upload]','image custom upload'],['Role permissions','#permission-search-input','allow deny access'],['Display separately in the member list','[name=displayMembers]','group members']],
    members: [['Members','#member-search-input','search roles assign membership']],
    moderation: [['Member moderation','#moderation-list','bans mute restrictions revoke']],
    audit: [['Server activity','#audit-list','history log administrative audit']],
  },
  'channel-settings': {
    general: [['Channel name','#edit-channel-name','title'],['Topic','#edit-channel-topic','description markdown'],['Channel type','#edit-channel-type','text voice forum media announcements stage'],['Icon','[name=icon]','image symbol'],['Category','#channel-category','folder'],['Forum cover','#channel-cover-editor','image post']],
    permissions: [['Private channel','[name=private]','privacy access'],['Allowed roles','.role-checks','permissions members access']],
    behavior: [['Allow camera and screen sharing','[name=allowMedia]','video streaming'],['Participant limit','#voice-limit','voice members users'],['Read-only channel','[name=readOnly]','messages publish'],['Allow attachments and GIFs','[name=allowAttachments]','media files upload'],['Slowmode in seconds','#slowmode','messages cooldown interval']],
  },
});
const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const normalizeSettingsQuery = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase().trim().replace(/\s+/g,' ');
export function settingsSearchEntries(scope,tabs) {
  return tabs.flatMap(([tab,title])=>[
    {tab,title,label:title,selector:'',keywords:''},
    ...(OPTIONS[scope]?.[tab]||[]).map(([label,selector,keywords])=>({tab,title,label,selector,keywords})),
  ]);
}
export function findSettings(entries,query) {
  const normalized=normalizeSettingsQuery(query),words=normalized.split(' ');
  if(!normalized)return [];
  return entries.map((entry,index)=>{
    const label=normalizeSettingsQuery(t(entry.label)),original=normalizeSettingsQuery(entry.label);
    const haystack=normalizeSettingsQuery([label,original,t(entry.title),entry.title,entry.keywords].join(' '));
    if(!words.every(word=>haystack.includes(word)))return null;
    return {...entry,score:label===normalized||original===normalized?0:label.startsWith(normalized)||original.startsWith(normalized)?1:2,index};
  }).filter(Boolean).sort((a,b)=>a.score-b.score||a.index-b.index).slice(0,SETTINGS_SEARCH_CONFIG.maxResults);
}
export function settingsSearchMarkup() {
  return uiHTML`<div class="settings-search"><label class="sr-only" for="settings-option-search">Search settings</label><div class="settings-search-field">${icon('search',18)}<input id="settings-option-search" type="search" data-settings-option-search placeholder="Search settings…" autocomplete="off" spellcheck="false" maxlength="${SETTINGS_SEARCH_CONFIG.maxQueryLength}" aria-controls="settings-option-results"><button type="button" class="icon-button settings-search-clear" data-settings-search-clear aria-label="Clear search" hidden>${icon('close',16)}</button></div></div><div class="settings-search-results" id="settings-option-results" hidden><p class="settings-search-status" role="status" aria-live="polite"></p><div class="settings-search-items"></div></div>`;
}
export function createSettingsSearch(root,{navigate,onSelect=()=>{},getExtraEntries=()=>[]}={}) {
  let shell=null,entries=[],matches=[],ticket=0,highlightTimer=0;
  function refresh() {
    const next=root.querySelector('[data-settings-shell]');
    if(next!==shell){shell=next;ticket++;}
    if(!shell)return;
    const tabs=[...shell.querySelectorAll('[data-settings-key]')].map(node=>[node.dataset.settingsKey,node.dataset.settingsLabel]);
    const allowed=new Set(tabs.map(([key])=>key));
    entries=[...settingsSearchEntries(shell.dataset.settingsScope,tabs),...getExtraEntries(shell.dataset.settingsScope,tabs).filter(item=>allowed.has(item.tab))];
    render();
  }
  function render() {
    if(!shell)return;
    const input=shell.querySelector('[data-settings-option-search]'),query=input.value;
    const searching=Boolean(query.trim()),results=shell.querySelector('.settings-search-results');
    results.hidden=!searching;shell.querySelector('.settings-navigation').hidden=searching;
    shell.querySelector('[data-settings-search-clear]').hidden=!query;
    matches=findSettings(entries,query);
    const status=results.querySelector('[role=status]');status.textContent=t(matches.length?'Matching settings: {0}':t('No matching settings.'),[matches.length]);
    results.querySelector('.settings-search-items').innerHTML=matches.map((item,index)=>uiHTML`<button type="button" class="settings-search-result" data-settings-search-result="${index}"><strong>${escape(t(item.label))}</strong><small>${escape(t(item.title))}</small>${icon('arrow',16)}</button>`).join('');
  }
  function reveal(item,attempt,started) {
    if(attempt!==ticket||!shell?.isConnected)return;
    if(shell.dataset.settingsActive!==item.tab){if(performance.now()-started<SETTINGS_SEARCH_CONFIG.navigationTimeoutMs)requestAnimationFrame(()=>reveal(item,attempt,started));return;}
    const page=shell.querySelector('[data-settings-page]'),panel=page.querySelector('[data-settings-panel="'+item.tab+'"]');
    const candidate=item.selector?page.querySelector(item.selector):null;
    const found=candidate?.matches('select[hidden]')&&candidate.nextElementSibling?.matches('.menu-select')?candidate.nextElementSibling:candidate;
    const target=found?.closest('.settings-row,.preference-layout,.permission-row,.settings-search-target')||found?.closest('label')||found||panel||page;
    for(let node=target;node&&node!==page;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
    onSelect();
    if(target!==page){const top=target.getBoundingClientRect().top-page.getBoundingClientRect().top+page.scrollTop;page.scrollTop=Math.max(0,top-20);}
    shell.querySelectorAll('.settings-search-highlight').forEach(node=>node.classList.remove('settings-search-highlight'));
    target.classList.add('settings-search-highlight');clearTimeout(highlightTimer);highlightTimer=setTimeout(()=>target.classList.remove('settings-search-highlight'),SETTINGS_SEARCH_CONFIG.highlightMs);
    // Focusing the row dismisses a phone keyboard without changing a setting.
    const focusTarget=target.matches('input,textarea,select,button')?(target.closest('.preference-layout,.settings-row')||page):target;
    if(!focusTarget.hasAttribute('tabindex'))focusTarget.setAttribute('tabindex','-1');focusTarget.focus({preventScroll:true});
  }
  function select(index) {
    const item=matches[index];if(!item)return;
    const attempt=++ticket;navigate(item.tab);requestAnimationFrame(()=>reveal(item,attempt,performance.now()));
  }
  function onInput(event){if(event.target.matches('[data-settings-option-search]')){event.stopPropagation();render();}}
  function onClick(event){const button=event.target.closest('[data-settings-search-result],[data-settings-search-clear]');if(!button||!root.contains(button))return;event.preventDefault();event.stopPropagation();if(button.hasAttribute('data-settings-search-clear')){const input=shell.querySelector('[data-settings-option-search]');input.value='';render();input.focus();}else select(Number(button.dataset.settingsSearchResult));}
  function onKey(event){const input=event.target.matches('[data-settings-option-search]'),button=event.target.closest('[data-settings-search-result]');if(!input&&!button)return;if(event.key==='Escape'&&shell.querySelector('[data-settings-option-search]').value){event.preventDefault();event.stopPropagation();const field=shell.querySelector('[data-settings-option-search]');field.value='';render();field.focus();return;}if(input&&event.key==='Enter'){event.preventDefault();event.stopPropagation();select(0);return;}if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){const buttons=[...shell.querySelectorAll('[data-settings-search-result]')];if(!buttons.length)return;event.preventDefault();event.stopPropagation();const at=buttons.indexOf(button),next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+(event.key==='ArrowDown'?1:-1)));buttons[next].focus();}}
  root.addEventListener('input',onInput);root.addEventListener('click',onClick);root.addEventListener('keydown',onKey,true);
  return {refresh,destroy(){ticket++;clearTimeout(highlightTimer);root.removeEventListener('input',onInput);root.removeEventListener('click',onClick);root.removeEventListener('keydown',onKey,true);}};
}
