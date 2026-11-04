import { html as uiHTML, t, currentLanguage } from './i18n.js';
import { callPreviewSources } from './call-preview.js';
import { icon, nexusLogo } from './icons.js';
import { applyPalette } from './appearance.js';
import { applyTheme } from './themes.js';

// A second view borrows live video tracks; the call keeps capture and audio ownership.
export const CALL_WINDOW_CONFIG=Object.freeze({width:420,height:360,audioHeight:270,readyTimeoutMs:3500,font:'/assets/fonts/InterVariable.woff2'});
export function callWindowSupport(win=globalThis.window,doc=win?.document) {
  if(!win?.isSecureContext)return {document:false,video:false};
  let top=false;try{top=win.top===win;}catch{/* Embedded windows have no pop-out authority. */}
  const probe=doc?.createElement?.('video');
  return {document:Boolean(top&&win.documentPictureInPicture?.requestWindow),video:Boolean(top&&(doc?.pictureInPictureEnabled&&probe?.requestPictureInPicture||probe?.webkitSupportsPresentationMode?.('picture-in-picture')))};
}
export class CallWindow {
  constructor({getState,getCall,getSocketId,getAppearance=()=>({}),getLabel=()=> t('Nexus voice'),onAction=()=>{},onChange=()=>{},onError=()=>{},win=globalThis.window,nav=globalThis.navigator,streamFactory=track=>new MediaStream([track])}) {
    Object.assign(this,{getState,getCall,getSocketId,getAppearance,getLabel,onAction,onChange,onError,win,nav,streamFactory});
    this.doc=win.document;this.support=callWindowSupport(win,this.doc);this.window=null;this.mode='';this.callId=null;this.accountId=null;this.generation=0;this.pending=null;this.video=null;this.host=null;this.root=null;this.sourceKey=null;this.sourceTrack=null;this.selectedKey=null;this.automatic=false;this.watched=new Map();this.registered=false;this.pipRegistered=false;this.signature='';this.disposed=false;
    this.visibility=()=>{if(!this.doc.hidden&&this.automatic)this.close();};
    this.pagehide=()=>this.close();this.doc.addEventListener('visibilitychange',this.visibility);this.win.addEventListener('pagehide',this.pagehide);
  }
  sources() {return callPreviewSources(this.getState(),this.getCall(),this.getSocketId());}
  snapshot() {return {supported:Boolean(!this.disposed&&this.callId&&(this.support.document||this.support.video&&this.sources().length)),open:Boolean(this.window&&!this.window.closed||this.mode==='video'),mode:this.mode};}
  changed() {const value=this.snapshot(),signature=JSON.stringify(value);if(signature!==this.signature){this.signature=signature;this.onChange(value);}}
  sameCall(generation,accountId,callId) {return !this.disposed&&generation===this.generation&&this.getState().user?.id===accountId&&this.getCall().active?.conversationId===callId;}
  update() {
    if(this.disposed)return;
    const state=this.getState(),call=this.getCall(),id=state.user&&call.active?.conversationId||null,accountId=state.user?.id||null;
    if(id!==this.callId||accountId!==this.accountId){this.generation++;this.close();this.callId=id;this.accountId=accountId;this.selectedKey=null;}
    if(!id){this.watch([]);this.mediaSession(false);this.removeVideo();this.changed();return;}
    const sources=this.sources();this.watch(sources);this.mediaSession(true,this.support.document||this.support.video&&sources.length>0);
    if(this.window&&!this.window.closed){this.appearance();this.render(sources);}
    else if(!this.support.document&&this.support.video){if(sources.length)this.prepareVideo(this.pick(sources));else{this.close();this.removeVideo();}}
    this.changed();
  }
  pick(sources) {return sources.find(source=>source.key===this.selectedKey)||sources.find(source=>source.kind==='screen')||sources.find(source=>!source.local)||sources[0]||null;}
  watch(sources) {
    const tracks=new Set(sources.map(source=>source.track));
    for(const [track,changed] of this.watched)if(!tracks.has(track)){for(const event of ['ended','mute','unmute'])track.removeEventListener?.(event,changed);this.watched.delete(track);}
    for(const track of tracks)if(!this.watched.has(track)){const changed=()=>this.update();for(const event of ['ended','mute','unmute'])track.addEventListener?.(event,changed);this.watched.set(track,changed);}
  }
  mediaSession(active,canFloat=active) {
    const session=this.nav?.mediaSession;if(!session)return;
    const action=(name,handler)=>{try{session.setActionHandler(name,handler);}catch{/* Media session actions are optional. */}};
    if(active&&!this.registered){
      this.registered=true;this.previousMetadata=session.metadata;
      action('togglemicrophone',()=>this.perform('mute'));
      action('togglecamera',()=>this.perform('toggle-video'));
      action('hangup',()=>this.perform('leave-voice'));
    } else if(!active&&this.registered){
      this.registered=false;for(const name of ['togglemicrophone','togglecamera','hangup'])action(name,null);
      if(session.metadata===this.metadata)session.metadata=this.previousMetadata||null;this.metadata=null;
    }
    const pip=Boolean(active&&canFloat);if(pip!==this.pipRegistered){this.pipRegistered=pip;action('enterpictureinpicture',pip?()=>this.open({automatic:Boolean(this.doc.hidden)}):null);}
    const call=this.getCall();
    try {session.setMicrophoneActive?.(Boolean(active&&!call.muted&&!call.deafened&&!call.stageListener&&call.localStream?.getAudioTracks().some(track=>track.readyState==='live'&&track.enabled)));}catch{/* The browser owns media indicators. */}
    try {session.setCameraActive?.(Boolean(active&&call.video&&call.currentCameraTrack?.()));}catch{/* Optional media controls. */}
    if(active&&this.win.MediaMetadata){const title=this.getLabel();if(this.metadata?.title!==title){this.metadata=new this.win.MediaMetadata({title,artist:t('Nexus voice')});session.metadata=this.metadata;}}
  }
  async perform(action) {
    if(!this.getState().user||!this.getCall().active)return;
    try {await this.onAction(action);this.update();}catch(error){this.onError(error.message||t('The call control could not be changed.'));}
  }
  open({automatic=false}={}) {
    this.update();if(!this.snapshot().supported)return Promise.resolve(false);
    if(this.snapshot().open){if(!automatic)this.window?.focus();return Promise.resolve(true);}
    if(this.pending)return this.pending;
    const generation=this.generation,accountId=this.accountId,callId=this.callId;
    let task;
    // requestWindow is invoked directly in the browser/user action, before awaiting.
    if(this.support.document){
      let request;try{request=this.win.documentPictureInPicture.requestWindow({width:CALL_WINDOW_CONFIG.width,height:this.sources().length?CALL_WINDOW_CONFIG.height:CALL_WINDOW_CONFIG.audioHeight});}catch(error){request=Promise.reject(error);}
      task=Promise.resolve(request).then(pip=>{
        if(!this.sameCall(generation,accountId,callId)||automatic&&!this.doc.hidden){pip.close();return false;}
        this.window=pip;this.mode='document';this.automatic=automatic;
        this.mount(pip);pip.addEventListener('pagehide',()=>{if(this.window===pip)this.release();},{once:true});this.render(this.sources());this.changed();return true;
      });
    } else {
      task=this.openVideo({automatic,generation,accountId,callId});
    }
    this.pending=task.catch(error=>{if(this.sameCall(generation,accountId,callId)){this.close();if(!automatic)this.onError(error.name==='NotAllowedError'?t('Allow picture-in-picture in your browser to open the floating call.'):error.message||t('The floating call could not open.'));}return false;}).finally(()=>{if(this.pending===pending)this.pending=null;});
    const pending=this.pending;return pending;
  }
  mount(pip) {
    const doc=pip.document;doc.title=t('Nexus call');doc.documentElement.lang=currentLanguage();doc.documentElement.classList.add('pip-document');doc.documentElement.style.colorScheme='dark';doc.documentElement.style.background='#111216';doc.body.style.background='#111216';
    const viewport=doc.createElement('meta');viewport.name='viewport';viewport.content='width=device-width, initial-scale=1, viewport-fit=cover';doc.head.append(viewport);
    // Reuse the loaded build immediately, avoiding an unstyled first frame.
    for(const sheet of this.doc.styleSheets){try{const style=doc.createElement('style');style.textContent=[...sheet.cssRules].filter(rule=>rule.type!==5).map(rule=>rule.cssText).join('\n');doc.head.append(style);}catch{if(sheet.href){const link=doc.createElement('link');link.rel='stylesheet';link.href=sheet.href;doc.head.append(link);}}}
    const root=doc.createElement('main');root.className='floating-call';root.setAttribute('aria-label',t('Active Nexus call'));
    root.innerHTML=uiHTML`<header class="floating-call-header"><span class="floating-call-logo" aria-hidden="true">${nexusLogo()}</span><span class="floating-call-heading"><strong data-call-label></strong><small data-call-status></small></span><button type="button" class="icon-button" data-call-action="return" aria-label="Return to call" title="Return to call">${icon('arrow',18)}</button></header><div class="floating-call-stage"><video autoplay muted playsinline aria-label="Live call preview"></video><div class="floating-call-placeholder"><span aria-hidden="true">${icon('voice',30)}</span><strong>Voice connected</strong><span data-call-people></span></div><div class="floating-call-caption"><span data-source-label></span><button type="button" class="icon-button" data-call-action="next" aria-label="Next live preview" title="Next live preview">${icon('chevron',19)}</button></div></div><footer class="floating-call-controls"><button type="button" class="icon-button" data-call-action="mute"></button><button type="button" class="icon-button" data-call-action="deafen"></button><button type="button" class="icon-button hangup" data-call-action="leave-voice" aria-label="Leave call" title="Leave call">${icon('hangup',20)}</button></footer>`;
    doc.body.append(root);this.root=root;this.video=root.querySelector('video');this.video.muted=true;this.video.defaultMuted=true;this.video.disablePictureInPicture=true;
    root.addEventListener('click',event=>{const action=event.target.closest('[data-call-action]')?.dataset.callAction;if(action==='next')this.next();else if(action==='return'){this.win.focus();this.close();this.perform('return-to-call');}else if(action)this.perform(action);});
    this.appearance();this.loadFont(pip);
  }
  loadFont(pip) {
    if(!this.win.FontFace||!this.win.fetch||!pip.document.fonts)return;
    this.fontTask||=this.win.fetch(new URL(CALL_WINDOW_CONFIG.font,this.win.location.href).href,{credentials:'same-origin',cache:'force-cache'}).then(response=>{if(!response.ok)throw new Error('Font unavailable');return response.arrayBuffer();}).then(bytes=>new this.win.FontFace('Nexus Inter',bytes,{style:'normal',weight:'100 900',display:'swap'}).load()).catch(()=>null);
    this.fontTask.then(face=>{if(face&&this.window===pip&&!pip.closed)try{pip.document.fonts.add(face);}catch{/* The system typeface remains available. */}});
  }
  appearance() {
    if(!this.window||this.window.closed)return;const appearance=this.getAppearance(),doc=this.window.document;doc.documentElement.lang=currentLanguage();doc.title=t('Nexus call');this.root?.setAttribute('aria-label',t('Active Nexus call'));applyPalette(appearance.palette,doc.documentElement);applyTheme(appearance.theme,doc.documentElement);doc.body.classList.toggle('reduce-motion',appearance.motion===false);
  }
  render(sources) {
    if(!this.root)return;const call=this.getCall(),state=this.getState(),source=this.pick(sources);this.root.querySelector('[data-call-label]').textContent=this.getLabel();
    this.root.querySelector('[data-call-status]').textContent=call.connectionIssue||t('In call');
    const count=(state.voice||[]).filter(person=>person.conversationId===this.callId&&!state.blockedIds?.includes(person.userId)).length;
    this.root.querySelector('[data-call-people]').textContent=t(count===1?'{0} participant':'{0} participants',[count]);
    for(const [action,label]of Object.entries({return:'Return to call',next:'Next live preview','leave-voice':'Leave call'})){const button=this.root.querySelector('[data-call-action='+action+']');if(button){button.setAttribute('aria-label',t(label));button.title=t(label);}}
    this.video?.setAttribute('aria-label',t('Live call preview'));
    this.root.classList.toggle('has-video',Boolean(source&&!source.track.muted));this.root.classList.toggle('video-paused',Boolean(source?.track.muted));
    this.root.querySelector('.floating-call-placeholder strong').textContent=source?.track.muted?t('Video paused'):t('Voice connected');
    this.root.querySelector('[data-source-label]').textContent=source?`${source.name} · ${source.kind==='screen'?t('Screen sharing'):t('Camera')}`:'';
    this.root.querySelector('[data-call-action=next]').hidden=sources.length<2;
    this.bindVideo(source);
    for(const name of ['mute','deafen']){const button=this.root.querySelector('[data-call-action='+name+']'),active=name==='mute'?call.muted:call.deafened,label=name==='mute'?(call.muted?t('Unmute microphone'):t('Mute microphone')):(call.deafened?t('Undeafen'):t('Deafen'));button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-pressed',String(Boolean(active)));button.classList.toggle('active',Boolean(active));button.disabled=name==='mute'&&Boolean(call.stageListener);const markup=icon(name==='mute'?(call.muted?'micOff':'mic'):(call.deafened?'headphonesOff':'headphones'),20);if(button.innerHTML!==markup)button.innerHTML=markup;}
  }
  bindVideo(source) {
    if(!this.video)return;
    if(!source){this.video.pause();this.video.srcObject=null;this.sourceKey=null;this.sourceTrack=null;return;}
    this.sourceKey=source.key;
    if(this.sourceTrack!==source.track){this.sourceTrack=source.track;this.video.srcObject=this.streamFactory(source.track);this.video.play().catch(()=>{});}
    else if(this.video.paused)this.video.play().catch(()=>{});
  }
  next() {const sources=this.sources();if(sources.length<2)return;const at=sources.findIndex(source=>source.key===this.sourceKey);this.selectedKey=sources[(Math.max(0,at)+1)%sources.length].key;this.update();}
  prepareVideo(source) {
    if(!this.video){this.host=this.doc.createElement('div');this.host.className='floating-video-host';this.host.setAttribute('aria-hidden','true');this.video=this.doc.createElement('video');this.video.muted=true;this.video.defaultMuted=true;this.video.autoplay=true;this.video.playsInline=true;this.video.setAttribute('playsinline','');this.video.disableRemotePlayback=true;this.host.append(this.video);this.doc.body.append(this.host);
      const video=this.video,leave=()=>{if(this.video===video&&this.mode==='video'){this.mode='';this.automatic=false;this.changed();}};video.addEventListener('leavepictureinpicture',leave);video.addEventListener('webkitpresentationmodechanged',()=>{if(video.webkitPresentationMode!=='picture-in-picture')leave();});}
    this.bindVideo(source);
  }
  async openVideo({automatic,generation,accountId,callId}) {
    this.prepareVideo(this.pick(this.sources()));const video=this.video;
    if(video.readyState<1)await new Promise((resolve,reject)=>{let timer;const cleanup=()=>{this.win.clearTimeout(timer);video.removeEventListener('loadedmetadata',loaded);video.removeEventListener('error',failed);if(this.cancelVideoReady===loaded)this.cancelVideoReady=null;};const loaded=()=>{cleanup();resolve();},failed=()=>{cleanup();reject(new Error(t('The live preview is not ready yet.')));};this.cancelVideoReady=loaded;video.addEventListener('loadedmetadata',loaded,{once:true});video.addEventListener('error',failed,{once:true});timer=this.win.setTimeout(failed,CALL_WINDOW_CONFIG.readyTimeoutMs);});
    if(!this.sameCall(generation,accountId,callId)||automatic&&!this.doc.hidden)return false;
    if(video.requestPictureInPicture)await video.requestPictureInPicture();else video.webkitSetPresentationMode('picture-in-picture');
    if(!this.sameCall(generation,accountId,callId)){this.exitVideo(video);return false;}
    this.mode='video';this.automatic=automatic;this.changed();return true;
  }
  exitVideo(video=this.video) {if(!video)return;try{if(this.doc.pictureInPictureElement===video)this.doc.exitPictureInPicture()?.catch(()=>{});else if(video.webkitPresentationMode==='picture-in-picture')video.webkitSetPresentationMode('inline');}catch{/* The browser may already have closed its player. */}}
  removeVideo() {if(this.mode==='document')return;this.cancelVideoReady?.();this.exitVideo();if(this.video){this.video.pause();this.video.srcObject=null;}this.host?.remove();this.video=null;this.host=null;this.sourceTrack=null;this.sourceKey=null;}
  release() {if(this.video){this.video.pause();this.video.srcObject=null;}this.video=null;this.sourceKey=null;this.sourceTrack=null;this.root=null;this.window=null;this.mode='';this.automatic=false;this.changed();}
  close() {const pip=this.window;this.window=null;if(pip){this.release();if(!pip.closed)pip.close();}else if(this.mode==='video'){this.exitVideo();this.mode='';this.automatic=false;this.changed();}}
  dispose() {this.disposed=true;this.generation++;this.close();this.watch([]);this.mediaSession(false);this.removeVideo();this.doc.removeEventListener('visibilitychange',this.visibility);this.win.removeEventListener('pagehide',this.pagehide);}
}
