import { icon } from './icons.js';
import { escapeText as e } from './message-format.js';
import { t } from './i18n.js';

// Originals remain unchanged. Reading metadata never starts a conversion job.
export const INLINE_VIDEO=Object.freeze({concurrency:3,timeoutMs:45000,rootMargin:'240px',frameSeconds:0.001});
export function inlineVideoContents(file){
 if(!/^\/files\/[a-zA-Z0-9_-]+$/.test(file.url||''))return '';
 return `<video class="inline-video" data-inline-video-src="${e(file.url)}" muted playsinline preload="metadata" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"></video><span class="inline-video-play" aria-hidden="true">${icon('play',26)}</span><span class="inline-video-name">${e(file.name)}</span><span class="inline-video-error">${e(t('Preview unavailable on this device. Open original video.'))}</span>`;
}
export function preserveInlineVideo(current,desired){
 if(current.tagName!=='VIDEO'||!current.dataset.inlineVideoSrc||current.dataset.inlineVideoSrc!==desired.dataset.inlineVideoSrc)return;
 for(const name of ['src','data-preview-state'])if(current.hasAttribute(name))desired.setAttribute(name,current.getAttribute(name));
}
export class InlineVideoPreviews{
 constructor({root=document.body,win=window}={}){
  this.root=root;this.win=win;this.records=new Map();this.active=0;this.closed=false;
  if(win.IntersectionObserver)this.intersection=new win.IntersectionObserver(entries=>{
   for(const entry of entries){const record=this.records.get(entry.target);if(record)record.visible=entry.isIntersecting;}
   for(const entry of entries){const record=this.records.get(entry.target);if(record&&!record.visible&&record.started)this.unload(entry.target,record);}
   this.pump();
  },{rootMargin:INLINE_VIDEO.rootMargin});
  this.observer=new win.MutationObserver(changes=>{let removed=false;for(const change of changes){if(change.removedNodes.length)removed=true;for(const node of change.addedNodes)if(node.nodeType===1)this.scan(node);}if(removed)this.prune();});
  this.observer.observe(root,{childList:true,subtree:true});this.scan(root);
 }
 scan(root){for(const node of [...(root.matches?.('video[data-inline-video-src]')?[root]:[]),...root.querySelectorAll('video[data-inline-video-src]')])if(!this.records.has(node)){this.records.set(node,{visible:!this.intersection,started:false,finish:null});this.intersection?.observe(node);}this.pump();}
 pump(){if(this.closed)return;for(const [node,record] of this.records){if(this.active>=INLINE_VIDEO.concurrency)break;if(record.visible&&!record.started&&node.isConnected)this.load(node,record);}}
 load(node,record){
  record.started=true;this.active++;node.muted=true;let timer,sought=false;
  const events=['loadedmetadata','loadeddata','canplay','seeked','resize','error'];
  const finish=state=>{
   if(!record.finish)return;record.finish=null;this.win.clearTimeout(timer);for(const event of events)node.removeEventListener(event,event==='error'?error:progress);
   if(node.isConnected){if(state==='idle')delete node.dataset.previewState;else node.dataset.previewState=state;}
   if(state==='error'){record.failed=true;node.removeAttribute('src');node.load();}this.active--;this.pump();
  };
  const error=()=>{if(node.error?.code===1)return;finish('error');};
  const progress=()=>{
   // Some engines report dimensions after metadata. Wait for a decoded frame.
   if(node.readyState>=2&&node.videoWidth&&node.videoHeight!==0){finish('ready');return;}
   if(!sought&&node.readyState>=1&&node.videoWidth){sought=true;try{node.currentTime=Math.min(INLINE_VIDEO.frameSeconds,Number.isFinite(node.duration)&&node.duration>0?node.duration/2:INLINE_VIDEO.frameSeconds);}catch{/* Native decoding may still provide the first frame. */}}
  };
  record.finish=finish;for(const event of events)node.addEventListener(event,event==='error'?error:progress);
  timer=this.win.setTimeout(()=>finish('error'),INLINE_VIDEO.timeoutMs);node.src=node.dataset.inlineVideoSrc;node.load();
 }
 unload(node,record){if(record.failed)return;record.started=false;node.removeAttribute('src');node.load();delete node.dataset.previewState;record.finish?.('idle');}
 prune(){for(const [node,record] of this.records)if(!node.isConnected){this.records.delete(node);this.intersection?.unobserve(node);this.unload(node,record);}}
 reset(){const records=[...this.records];this.records.clear();for(const [node,record] of records){this.intersection?.unobserve(node);this.unload(node,record);}}
 destroy(){this.closed=true;this.observer.disconnect();this.intersection?.disconnect();this.reset();}
}
