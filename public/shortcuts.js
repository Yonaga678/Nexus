import {SHORTCUT_ACTIONS,normalizeShortcuts,shortcutBindings,shortcutFromEvent,matchesShortcut,validShortcut,shortcutLabel} from './shortcut-model.js';
import {html as uiHTML,t} from './i18n.js';
import {escapeText as e} from './message-format.js';
import {icon} from './icons.js';

// Search remains local to this settings view; bindings still follow the account.
export const SHORTCUT_SEARCH_CONFIG=Object.freeze({maxQueryLength:80});
const searchText=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/\+/g,' ').replace(/\s+/g,' ').trim();
export function findShortcuts(query='',overrides={}){
 const words=searchText(String(query).slice(0,SHORTCUT_SEARCH_CONFIG.maxQueryLength)).split(' '),values=shortcutBindings(overrides);
 return SHORTCUT_ACTIONS.filter(item=>{const binding=values[item.id],terms=searchText([item.id,item.label,t(item.label),binding,shortcutLabel(binding),binding?'':t('Not assigned')].join(' '));return words.every(word=>terms.includes(word));});
}
export function shortcutSettingsContent(overrides={},query=''){
 query=String(query).slice(0,SHORTCUT_SEARCH_CONFIG.maxQueryLength);const values=shortcutBindings(overrides),matches=new Set(findShortcuts(query,overrides).map(item=>item.id));
 return uiHTML`<h3>Keyboard shortcuts</h3><p class="field-hint">Choose a shortcut for the actions you use. Changes follow your account.</p><div class="shortcut-search-toolbar"><div class="settings-search-field">${icon('search',18)}<input id="shortcut-search" type="search" value="${e(query)}" maxlength="${SHORTCUT_SEARCH_CONFIG.maxQueryLength}" placeholder="Search shortcuts" aria-label="Search shortcuts" aria-controls="shortcut-list" autocomplete="off" spellcheck="false"><button type="button" class="icon-button settings-search-clear" data-action="clear-shortcut-search" aria-label="Clear search" ${query?'':'hidden'}>${icon('close',16)}</button></div><output id="shortcut-search-count" for="shortcut-search" aria-live="polite">${t('Shortcuts: {0}',[matches.size])}</output></div><details class="shortcut-help"><summary>Shortcut help</summary><p class="field-hint">Shortcuts work while Nexus is focused. Some combinations are reserved by your browser or operating system.</p><p class="field-hint">Select an action, then press Control, Alt or Command with a key. Press Backspace to disable it, or Escape to cancel.</p></details><p class="shortcut-hint" id="shortcut-hint" role="status" hidden></p><div class="shortcut-list" id="shortcut-list">${SHORTCUT_ACTIONS.map(item=>uiHTML`<div class="shortcut-row" data-shortcut-id="${item.id}" ${matches.has(item.id)?'':'hidden'}><strong>${t(item.label)}</strong><button type="button" class="button-secondary shortcut-record" data-action="record-shortcut" data-shortcut="${item.id}" aria-label="${e(t('Set shortcut for {0}',[t(item.label)]))}">${values[item.id]?uiHTML`<kbd>${e(shortcutLabel(values[item.id]))}</kbd>`:t('Not assigned')}</button><button type="button" class="icon-button" data-action="reset-shortcut" data-shortcut="${item.id}" aria-label="${e(t('Reset shortcut for {0}',[t(item.label)]))}" title="Reset">${icon('refresh',17)}</button></div>`).join('')}</div><p class="field-hint shortcut-search-empty" id="shortcut-search-empty" ${matches.size?'hidden':''}>No matching shortcuts.</p><div class="shortcut-footer"><button type="button" class="button-secondary" data-action="reset-all-shortcuts">Restore defaults</button></div>`;
}
export function shortcutSettingsMarkup(overrides){return `<section id="shortcut-settings">${shortcutSettingsContent(overrides)}</section>`;}
export class KeyboardShortcuts{
 constructor({getOverrides,canRun,run,onChange,doc=document,win=window}){Object.assign(this,{getOverrides,canRun,run,onChange,doc,win});this.recording=null;this.click=event=>this.handleClick(event);this.key=event=>this.handleKey(event);this.input=event=>{if(event.target.id==='shortcut-search')this.filter(event.target.value);};this.blur=()=>this.cancel();doc.addEventListener('click',this.click);doc.addEventListener('keydown',this.key,true);doc.addEventListener('input',this.input);win.addEventListener('blur',this.blur);}
 hint(value){const node=this.doc.getElementById('shortcut-hint');if(node){node.textContent=t(value);node.hidden=!value;}}
 cancel(){if(this.recording){this.recording.button.classList.remove('recording');this.recording.button.innerHTML=this.recording.markup;this.recording=null;this.hint('');}}
 filter(query){
  this.cancel();const root=this.doc.getElementById('shortcut-settings');if(!root)return;
  const matches=new Set(findShortcuts(query,this.getOverrides()).map(item=>item.id));
  for(const row of root.querySelectorAll('[data-shortcut-id]'))row.hidden=!matches.has(row.dataset.shortcutId);
  root.querySelector('#shortcut-search-count').textContent=t('Shortcuts: {0}',[matches.size]);root.querySelector('#shortcut-search-empty').hidden=matches.size>0;root.querySelector('[data-action=clear-shortcut-search]').hidden=!query;
 }
 handleClick(event){
  if(event.target.id==='shortcut-search'){this.cancel();return;}
  if(event.target.closest('[data-action=clear-shortcut-search]')){const input=this.doc.getElementById('shortcut-search');input.value='';this.filter('');input.focus({preventScroll:true});return;}
  const button=event.target.closest('[data-shortcut],[data-action=reset-all-shortcuts]');if(!button)return;const id=button.dataset.shortcut,action=button.dataset.action,values=normalizeShortcuts(this.getOverrides());
  if(action==='record-shortcut'){this.cancel();this.recording={id,button,markup:button.innerHTML};button.classList.add('recording');button.textContent=t('Press a shortcut…');this.hint('Press Backspace to disable this shortcut, or Escape to cancel.');}
  if(action==='reset-shortcut'){this.recording=null;delete values[id];this.onChange(values);}
  if(action==='reset-all-shortcuts'){this.recording=null;this.onChange({});}
 }
 handleKey(event){
  if(event.defaultPrevented||event.isComposing||event.key==='Dead'||event.getModifierState?.('AltGraph'))return;
  if(event.target?.id==='shortcut-search'&&event.key==='Escape'&&event.target.value){event.preventDefault();event.stopImmediatePropagation();event.target.value='';this.filter('');return;}
  if(this.recording&&!this.recording.button.isConnected)this.recording=null;
  if(this.recording){
   event.preventDefault();event.stopImmediatePropagation();if(event.repeat)return;
   if(event.key==='Escape'){this.cancel();return;}if(/^(Control|Alt|Shift|Meta)$/.test(event.key))return;
   const binding=['Backspace','Delete'].includes(event.key)&&!event.ctrlKey&&!event.metaKey&&!event.altKey?null:shortcutFromEvent(event);
   if(!validShortcut(binding)){this.hint('Use Control, Alt or Command with a key. This combination may be reserved.');return;}
   const current=normalizeShortcuts(this.getOverrides()),all=shortcutBindings(current),conflict=binding&&Object.entries(all).find(([id,value])=>id!==this.recording.id&&value===binding);
   if(conflict){this.hint('This shortcut is already assigned. Change or disable the other action first.');return;}
   current[this.recording.id]=binding;this.recording=null;this.onChange(current);return;
  }
  const values=shortcutBindings(this.getOverrides()),action=SHORTCUT_ACTIONS.find(item=>matchesShortcut(event,values[item.id]));
  if(!action||!this.canRun(action.id))return;event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)Promise.resolve(this.run(action.id)).catch(()=>{});
 }
 destroy(){this.doc.removeEventListener('click',this.click);this.doc.removeEventListener('keydown',this.key,true);this.doc.removeEventListener('input',this.input);this.win.removeEventListener('blur',this.blur);this.recording=null;}
}
