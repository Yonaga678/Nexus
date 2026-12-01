import {html as uiHTML,t} from './i18n.js';
import {icon} from './icons.js';
// The native element owns decoding; account preferences own playback volume.
export const NATIVE_VIDEO_CONFIG=Object.freeze({seekStep:0.1,volumeStep:0.05,defaultVolume:1,precision:100});
export function normalizeVideoPreferences(value={}) {return {volume:typeof value.volume==='number'&&Number.isFinite(value.volume)?Math.round(Math.max(0,Math.min(1,value.volume))*NATIVE_VIDEO_CONFIG.precision)/NATIVE_VIDEO_CONFIG.precision:NATIVE_VIDEO_CONFIG.defaultVolume,muted:value.muted===true};}
export function nativeVideoMarkup(){return uiHTML`<div class="viewer-playback" role="group" aria-label="Video controls"><button type="button" class="icon-button" data-video-control="play" aria-label="Play">${icon('play',22)}</button><output class="viewer-video-time">0:00 / 0:00</output><input class="viewer-video-seek" type="range" min="0" max="0" step="${NATIVE_VIDEO_CONFIG.seekStep}" value="0" disabled aria-label="Video position"><button type="button" class="icon-button" data-video-control="mute" aria-label="Mute video">${icon('volume',20)}</button><input class="viewer-video-volume" type="range" min="0" max="1" step="${NATIVE_VIDEO_CONFIG.volumeStep}" value="1" aria-label="Video volume"><button type="button" class="icon-button" data-video-control="fullscreen" aria-label="Fullscreen">${icon('expand',20)}</button></div>`;}
const clock=value=>{const seconds=Math.max(0,Math.floor(Number(value)||0)),hours=Math.floor(seconds/3600);return `${hours?hours+':':''}${String(Math.floor(seconds/60)%60).padStart(hours?2:1,'0')}:${String(seconds%60).padStart(2,'0')}`;};
export class NativeVideoControls{
 constructor(video,root,{fullscreenRoot=video,onError=()=>{},preferences={},onPreferences=()=>{}}={}){
  Object.assign(this,{video,root,fullscreenRoot,onError,onPreferences});this.seeking=false;this.events=[];
  if(!video||!root)return;
  this.presentation={controls:video.controls,tabindex:video.getAttribute('tabindex'),role:video.getAttribute('role'),label:video.getAttribute('aria-label')};
  this.time=root.querySelector('.viewer-video-time');this.seek=root.querySelector('.viewer-video-seek');this.volume=root.querySelector('.viewer-video-volume');
  this.setPreferences(preferences);video.controls=false;video.setAttribute('tabindex','0');video.setAttribute('role','button');video.setAttribute('aria-label',t('Play or pause video')+(this.presentation.label?' · '+this.presentation.label:''));
  const listen=(target,name,handler)=>{target.addEventListener(name,handler);this.events.push(()=>target.removeEventListener(name,handler));};
  for(const name of ['loadedmetadata','durationchange','timeupdate','play','pause','ended','error'])listen(video,name,()=>this.update());
  listen(video,'volumechange',()=>this.changedVolume());
  listen(video,'click',event=>{if(!event.defaultPrevented)void this.toggle();});
  listen(video,'keydown',event=>{if(event.isComposing||!['Space','Enter'].includes(event.code))return;event.preventDefault();event.stopPropagation();if(!event.repeat)void this.toggle();});
  listen(root,'click',event=>{const action=event.target.closest('[data-video-control]')?.dataset.videoControl;if(action==='play')void this.toggle();if(action==='mute'){if(video.muted||video.volume===0){video.muted=false;if(video.volume===0)video.volume=this.previousVolume||NATIVE_VIDEO_CONFIG.defaultVolume;}else{this.previousVolume=video.volume;video.muted=true;}this.changedVolume();}if(action==='fullscreen')void this.fullscreen();});
  listen(root,'input',event=>{if(event.target.matches('.viewer-video-volume')){video.volume=Number(event.target.value);if(video.volume>0)this.previousVolume=video.volume;video.muted=video.volume===0;this.changedVolume();}if(event.target.matches('.viewer-video-seek')){this.seeking=true;this.time.textContent=clock(event.target.value)+' / '+clock(video.duration);}});
  listen(root,'change',event=>{if(event.target.matches('.viewer-video-seek')){try{video.currentTime=Number(event.target.value);}catch{/* Native error reporting remains visible. */}this.seeking=false;this.update();}});
  this.update();
 }
 setPreferences(value){
  this.preferences=normalizeVideoPreferences(value);const video=this.video;if(!video)return;
  if(video.volume!==this.preferences.volume)video.volume=this.preferences.volume;if(video.muted!==this.preferences.muted)video.muted=this.preferences.muted;
  this.volumeControllable=Math.abs(video.volume-this.preferences.volume)<1/NATIVE_VIDEO_CONFIG.precision;this.previousVolume=this.preferences.volume||this.previousVolume||NATIVE_VIDEO_CONFIG.defaultVolume;
  // Programmatic restore events may arrive later; matching observations are no-ops.
  this.observed={volume:video.volume,muted:video.muted};if(this.seek)this.update();
 }
 changedVolume(){
  const video=this.video;if(!video)return;const changed=!this.observed||this.observed.volume!==video.volume||this.observed.muted!==video.muted;
  this.observed={volume:video.volume,muted:video.muted};this.update();if(!changed)return;
  const next=normalizeVideoPreferences({volume:this.volumeControllable?video.volume:this.preferences.volume,muted:video.muted});
  if(next.volume!==this.preferences.volume||next.muted!==this.preferences.muted){this.preferences=next;this.onPreferences(next);}
 }
 update(){
  const v=this.video;if(!v||!this.root?.isConnected)return;
  const duration=Number.isFinite(v.duration)&&v.duration>0?v.duration:0;this.seek.disabled=!duration;this.seek.max=String(duration);if(!this.seeking){this.seek.value=String(v.currentTime||0);this.time.textContent=clock(v.currentTime)+' / '+clock(duration);}this.seek.setAttribute('aria-valuetext',this.time.textContent);
  const paused=v.paused||v.ended;v.setAttribute('aria-pressed',String(!paused));
  const play=this.root.querySelector('[data-video-control=play]'),label=t(paused?'Play':'Pause');if(play.getAttribute('aria-label')!==label){play.innerHTML=icon(paused?'play':'pause',22);play.setAttribute('aria-label',label);play.title=label;}
  const mute=this.root.querySelector('[data-video-control=mute]'),muted=v.muted||v.volume===0;mute.setAttribute('aria-label',t(muted?'Unmute video':'Mute video'));mute.setAttribute('aria-pressed',String(muted));this.volume.value=String(muted?0:v.volume);
 }
 async toggle(){if(!this.video)return;try{if(this.video.paused||this.video.ended)await this.video.play();else this.video.pause();}catch{this.onError();}this.update();}
 async fullscreen(){try{if(document.fullscreenElement){await document.exitFullscreen();return;}if(this.fullscreenRoot.requestFullscreen)await this.fullscreenRoot.requestFullscreen();else if(this.video.webkitEnterFullscreen)this.video.webkitEnterFullscreen();}catch{/* Unavailable native fullscreen does not interrupt playback. */}}
 destroy(){for(const remove of this.events)remove();this.events=[];if(this.video){this.video.controls=this.presentation.controls;for(const [attribute,key]of [['tabindex','tabindex'],['role','role'],['aria-label','label']])if(this.presentation[key]===null)this.video.removeAttribute(attribute);else this.video.setAttribute(attribute,this.presentation[key]);this.video.removeAttribute('aria-pressed');}this.video=null;this.root=null;}
}
