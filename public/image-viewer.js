import {html as uiHTML,t} from './i18n.js';
import {icon} from './icons.js';
import {CONFIG} from './config.js';
import {markdown} from './message-format.js';
import {motionImageAttributes} from './animated-media.js';
import {videoPlaybackIssue,containedVideoSize} from './video-playback.js';
export {VIEWER_MEDIA_CONFIG,videoPlaybackIssue,containedVideoSize} from './video-playback.js';
import {ImageControls} from './image-controls.js';
import {isViewerAttachment} from './media-attachments.js';
import {nativeVideoMarkup,NativeVideoControls} from './native-video.js';

export class ImageViewer{
 constructor({getState,showModal,request,toast,escape,canDownload,getVideoPreferences=()=>({}),onVideoPreferences=()=>{}}){
  Object.assign(this,{getState,showModal,request,toast,escape,canDownload,getVideoPreferences,onVideoPreferences});this.items=[];this.index=0;this.zoom=1;this.mediaRevision=0;this.mediaEvents=[];this.mediaChanged=()=>this.fit();
  this.controls=new ImageControls({getZoom:()=>this.zoom,zoomTo:(zoom,pointer)=>this.setZoom(zoom,pointer)});
  this.resizeObserver=new ResizeObserver(()=>this.fit());window.addEventListener('resize',()=>this.fit());
 }
 entries(){const state=this.getState(),messages=[...(state.activeThread?[state.activeThread]:[]),...state.messages];return messages.flatMap(message=>(message.attachments||[]).map((file,index)=>({...file,messageId:message.id,attachmentIndex:index,caption:message.text,expressions:message.expressions||[]}))).filter(file=>(!file.spoiler||state.revealedSpoilers?.has(`${file.messageId}:${file.attachmentIndex}`))&&isViewerAttachment(file));}
 open(messageId,index=0){this.items=this.entries();this.index=this.items.findIndex(file=>file.messageId===messageId&&file.attachmentIndex===index);if(this.index<0)return;this.zoom=1;this.render();}
 cover(channel){if(!channel?.cover)return;this.items=[{url:channel.cover,type:'image/cover',name:`${channel.name} cover`,cover:true}];this.index=0;this.zoom=1;this.render();}
 render(){
  const file=this.items[this.index];if(!file)return;this.mediaRevision++;const e=this.escape,image=file.type.startsWith('image/');this.reportedIssue='';
  this.videoControls?.destroy();this.controls.detach();this.unwatchMedia();this.releaseMedia();this.resizeObserver.disconnect();
  const media=image?uiHTML`<img class="viewer-image" src="${e(file.url)}" ${motionImageAttributes(file)} alt="${e(file.name)}" draggable="false">`:uiHTML`<video class="viewer-video" src="${e(file.url)}" controls playsinline disablepictureinpicture controlsList="nodownload noremoteplayback" preload="metadata" aria-label="${e(file.name)}"></video>`;
  const navigation=this.items.length>1?uiHTML`<div class="viewer-navigation" role="group" aria-label="Media navigation"><button class="icon-button" data-action="viewer-previous" aria-label="Previous">${icon('back',20)}</button><span class="viewer-position">${this.index+1} / ${this.items.length}</span><button class="icon-button" data-action="viewer-next" aria-label="Next">${icon('arrow',20)}</button></div>`:'';
  const zoom=image?uiHTML`<div class="viewer-zoom-controls" role="group" aria-label="Image zoom"><button class="icon-button" data-action="viewer-zoom" data-delta="-1" aria-label="Zoom out">${icon('minus',20)}</button><button class="button-secondary" data-action="viewer-fit" aria-label="Fit">${icon('fit',20)}<span>Fit</span></button><button class="icon-button" data-action="viewer-zoom" data-delta="1" aria-label="Zoom in">${icon('plus',20)}</button></div>`:'';
  const caption=file.caption?uiHTML`<div class="media-caption prose">${markdown(file.caption,{resolveEmoji:id=>file.expressions?.find(item=>item.id===id)})}</div>`:'';
  const playback=image?'':nativeVideoMarkup();
  this.showModal(uiHTML`<header class="viewer-header"><div class="viewer-heading"><span class="viewer-kind" aria-hidden="true">${icon(image?'image':'video',22)}</span><div class="viewer-title"><small>${image?t('Image'):t('Video')}</small><h2 id="modal-title" title="${e(file.name)}">${e(file.name)}</h2></div></div><div class="viewer-tools">${!file.cover&&this.canDownload(file)?uiHTML`<button class="icon-button viewer-download" data-action="viewer-download" aria-label="Download file" title="Download file">${icon('download',20)}</button>`:''}</div><button class="icon-button viewer-close" data-action="close-modal" aria-label="Close dialog">${icon('close',20)}</button></header><div class="viewer-stage"><div class="viewer-stage-content">${media}</div></div>${playback||navigation||zoom||caption?uiHTML`<footer class="viewer-footer">${playback}${navigation||zoom?uiHTML`<div class="viewer-secondary-controls">${navigation}${zoom}</div>`:''}${caption}</footer>`:''}`,{type:'image-viewer',wide:true});
  this.stage=document.querySelector('.viewer-stage');this.media=this.stage?.querySelector('.viewer-image,.viewer-video');this.mediaEvents=image?['load']:['loadedmetadata','loadeddata','resize','error'];for(const event of this.mediaEvents)this.media?.addEventListener(event,this.mediaChanged);
  if(this.stage)this.resizeObserver.observe(this.stage);if(image)this.controls.attach(this.stage);else{const root=document.querySelector('.viewer-playback');if(root?.querySelector)this.videoControls=new NativeVideoControls(this.media,root,{fullscreenRoot:document.querySelector('.modal[data-modal-type=image-viewer]'),onError:()=>this.fit(),preferences:this.getVideoPreferences(),onPreferences:this.onVideoPreferences});}this.fit();
 }
 navigate(direction){if(!this.items.length)return;this.index=(this.index+direction+this.items.length)%this.items.length;this.zoom=1;this.render();}
 zoomBy(direction){this.setZoom(this.zoom+direction*CONFIG.viewerZoomStep);}
 setZoom(value,pointer){
  if(!this.items[this.index]?.type.startsWith('image/'))return;const zoom=Math.min(CONFIG.viewerMaxZoom,Math.max(1,value));if(zoom===this.zoom)return;
  let anchor;const stage=this.stage,media=this.media;if(pointer&&stage&&media){const box=media.getBoundingClientRect(),frame=stage.getBoundingClientRect();if(box.width&&box.height)anchor={x:Math.max(0,Math.min(1,(pointer.x-box.left)/box.width)),y:Math.max(0,Math.min(1,(pointer.y-box.top)/box.height)),localX:pointer.x-frame.left-(stage.clientLeft||0),localY:pointer.y-frame.top-(stage.clientTop||0)};}this.zoom=zoom;this.fit(anchor);
 }
 resetZoom(){this.controls.reset();this.zoom=1;this.fit();}
 releaseMedia(){this.media?.pause?.();if(this.media?.classList.contains('viewer-video')){this.media.removeAttribute?.('src');this.media.load?.();}}
 unwatchMedia(){for(const event of this.mediaEvents)this.media?.removeEventListener(event,this.mediaChanged);this.mediaEvents=[];}
 close(){this.mediaRevision++;this.videoControls?.destroy();this.videoControls=null;this.controls.detach();this.unwatchMedia();this.resizeObserver.disconnect();this.releaseMedia();this.stage=null;this.media=null;this.items=[];}
  fit(anchor) {
    const stage=this.stage,media=this.media;if(!stage?.isConnected||!media)return;
    const centerX=(stage.scrollLeft+stage.clientWidth/2)/Math.max(1,stage.scrollWidth),centerY=(stage.scrollTop+stage.clientHeight/2)/Math.max(1,stage.scrollHeight);
    stage.classList.toggle('swipe-navigation',this.zoom===1);
    const image=media.classList.contains('viewer-image'),enlarged=image&&this.zoom>1,content=stage.querySelector('.viewer-stage-content');
    if(media.classList.contains('viewer-video')){
      const issue=videoPlaybackIssue(media);let status=stage.previousElementSibling?.classList.contains('viewer-media-status')?stage.previousElementSibling:null;
      if(issue&&!status){status=document.createElement('p');status.className='viewer-media-status';status.setAttribute('role','status');stage.before(status);}
      if(status){status.hidden=!issue;const label=issue+(issue&&this.canDownload(this.items[this.index])?' '+t('Download the original to open it in a compatible player.'):'');if(status.textContent!==label)status.textContent=label;}
      if(issue&&issue!==this.reportedIssue){this.reportedIssue=issue;console.warn('[Nexus video]',{code:media.error?.code||'no-video-picture',type:this.items[this.index]?.type});}
      const style=getComputedStyle(content),size=containedVideoSize(media.videoWidth,media.videoHeight,stage.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),stage.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom));
      if(size){media.style.width=`${size.width}px`;media.style.height=`${size.height}px`;}else{media.style.width='';media.style.height='';}
      content.style.width='';content.style.height='';stage.classList.remove('is-zoomed');return;
    }
    stage.classList.toggle('is-zoomed',enlarged);
    const zoomOut=document.querySelector('[data-action=viewer-zoom][data-delta="-1"]'),zoomIn=document.querySelector('[data-action=viewer-zoom][data-delta="1"]');
    if(zoomOut)zoomOut.disabled=this.zoom<=1;if(zoomIn)zoomIn.disabled=this.zoom>=CONFIG.viewerMaxZoom;
    // CSS contains unzoomed media immediately, even while a resize callback is pending.
    if(!enlarged){media.style.width='';media.style.height='';content.style.width='';content.style.height='';stage.scrollLeft=0;stage.scrollTop=0;return;}
    const mediaWidth=(media._nexusMotion?.originalWidth||media.naturalWidth),mediaHeight=(media._nexusMotion?.originalHeight||media.naturalHeight);
    if(!mediaWidth||!mediaHeight)return;
    const style=getComputedStyle(content),horizontal=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight),vertical=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
    const scale=Math.min(1,Math.max(1,stage.clientWidth-horizontal)/mediaWidth,Math.max(1,stage.clientHeight-vertical)/mediaHeight)*this.zoom;
    const width=mediaWidth*scale,height=mediaHeight*scale,contentWidth=Math.max(stage.clientWidth,width+horizontal),contentHeight=Math.max(stage.clientHeight,height+vertical);
    media.style.width=`${width}px`;media.style.height=`${height}px`;
    content.style.width=`${contentWidth}px`;content.style.height=`${contentHeight}px`;
    const left=anchor?parseFloat(style.paddingLeft)+(contentWidth-horizontal-width)/2+anchor.x*width-anchor.localX:centerX*contentWidth-stage.clientWidth/2;
    const top=anchor?parseFloat(style.paddingTop)+(contentHeight-vertical-height)/2+anchor.y*height-anchor.localY:centerY*contentHeight-stage.clientHeight/2;
    stage.scrollLeft=Math.max(0,Math.min(contentWidth-stage.clientWidth,left));stage.scrollTop=Math.max(0,Math.min(contentHeight-stage.clientHeight,top));
  }
  async download(file=this.items[this.index]) {
    if(!file||file.cover||!this.canDownload(file))throw new Error(t('This image has no download action in this channel.'));
    let url=file.url,objectUrl;
    if(url.startsWith('/files/'))url=(await this.request(`${url}?download=1&info=1`)).url;
    else {
      if(file.provider!=='giphy'||!/^https:\/\/media[0-4]?\.giphy\.com\//.test(url))throw new Error(t('This media provider does not support downloads.'));
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok||!response.body)throw new Error(t('The media provider did not allow this download.'));
      const reader=response.body.getReader(),parts=[];let size=0;
      for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>CONFIG.providerDownloadMaxBytes){await reader.cancel();throw new Error(t('This provider image is too large to download here.'));}parts.push(value);}
      url=objectUrl=URL.createObjectURL(new Blob(parts,{type:'image/gif'}));
    }
    const link=document.createElement('a');link.href=url;link.download=file.name||'image.gif';document.body.append(link);link.click();link.remove();if(objectUrl)setTimeout(()=>URL.revokeObjectURL(objectUrl),CONFIG.downloadUrlLifetimeMs);
  }
}
