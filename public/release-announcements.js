import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';

// Announcements wait for an idle signed-in view; source data is loaded at most once.
export const RELEASE_ANNOUNCEMENT_CONFIG=Object.freeze({delayMs:700,retryMs:5000,maxItems:12,maxTitleLength:120,maxTextLength:600,versionPattern:/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function validateReleaseNotes(value,version) {
  const text=(value,limit)=>typeof value==='string'&&value.trim().length>0&&value.length<=limit;
  if(!value||value.version!==version||!RELEASE_ANNOUNCEMENT_CONFIG.versionPattern.test(version)||!text(value.summary,RELEASE_ANNOUNCEMENT_CONFIG.maxTextLength)||!Array.isArray(value.items)||!value.items.length||value.items.length>RELEASE_ANNOUNCEMENT_CONFIG.maxItems||value.items.some(item=>!item||!text(item.title,RELEASE_ANNOUNCEMENT_CONFIG.maxTitleLength)||!text(item.body,RELEASE_ANNOUNCEMENT_CONFIG.maxTextLength)))return null;
  return {version,summary:value.summary,items:value.items.map(({title,body})=>({title,body}))};
}
export function releaseNotesMarkup(notes) {
  return uiHTML`<header class="release-notes-header"><span class="release-notes-symbol" aria-hidden="true">${icon('sparkle',26)}</span><div><small>Nexus ${escape(notes.version)}</small><h2 id="modal-title">What's new</h2><p>${escape(t(notes.summary))}</p></div></header><div class="release-notes-body"><ul>${notes.items.map(item=>uiHTML`<li><span aria-hidden="true">${icon('check',18)}</span><div><strong>${escape(t(item.title))}</strong><p>${escape(t(item.body))}</p></div></li>`).join('')}</ul></div><footer class="modal-footer"><button type="button" class="button-primary" data-action="close-modal">Got it</button></footer>`;
}
export class ReleaseAnnouncements {
  constructor({getSession,canShow,load,show,markSeen,schedule=(callback,delay)=>setTimeout(callback,delay),cancel=timer=>clearTimeout(timer)}) {
    Object.assign(this,{getSession,canShow,load,show,markSeen,schedule,cancel});this.owner='';this.epoch=0;this.timer=null;this.loading=false;this.loaded=false;this.notes=null;this.shown=new Set();
  }
  session() {
    const value=this.getSession(),key=value?.userId&&RELEASE_ANNOUNCEMENT_CONFIG.versionPattern.test(value.version)?`${value.userId}:${value.version}`:'';
    if(key!==this.owner){if(this.timer!==null)this.cancel(this.timer);this.timer=null;this.owner=key;this.epoch++;this.loading=false;this.loaded=false;this.notes=null;}
    return {...value,key};
  }
  eligible(value) {return Boolean(value.key&&value.preferences?.updateAnnouncements!==false&&value.preferences?.seenReleaseVersion!==value.version&&!this.shown.has(value.key));}
  check(delay=RELEASE_ANNOUNCEMENT_CONFIG.delayMs) {
    const session=this.session();
    if(!this.eligible(session)){if(this.timer!==null)this.cancel(this.timer);this.timer=null;return;}
    if(this.timer!==null||this.loading||!this.canShow())return;
    this.timer=this.schedule(()=>{this.timer=null;this.open();},delay);
  }
  async open() {
    const session=this.session(),epoch=this.epoch;if(!this.eligible(session)||this.loading||!this.canShow())return;
    this.loading=true;
    try {
      const notes=this.loaded?this.notes:validateReleaseNotes(await this.load(session.version),session.version);
      if(epoch!==this.epoch||this.session().key!==session.key)return;
      this.loaded=true;this.notes=notes;if(!notes||!this.eligible(this.session())||!this.canShow())return;
      if(this.show(notes)===false)return;
      this.shown.add(session.key);this.markSeen(session.version);
    } catch {if(epoch===this.epoch)this.timer=this.schedule(()=>{this.timer=null;this.check(0);},RELEASE_ANNOUNCEMENT_CONFIG.retryMs);}
    finally {if(epoch===this.epoch)this.loading=false;}
  }
  dispose() {if(this.timer!==null)this.cancel(this.timer);this.timer=null;this.epoch++;this.owner='';this.loading=false;this.loaded=false;this.notes=null;}
}
