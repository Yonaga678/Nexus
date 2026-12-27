import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';
import { mediaError } from './media-devices.js';
import { audioMeterMarkup } from './media-ui.js';
import { CaptureAudioMeter } from './media-diagnostics.js';
import { CAPTURE, captureConstraints, captureFormat, checkCapture, inputs, release } from './capture-device.js';

function shareMarkup() {
  return uiHTML`<div class="share-picker">
    <h2 id="modal-title">Share screen</h2>
    <div class="share-tabs" role="group" aria-label="Share source">
      <button type="button" data-share="display">${icon('screen',18)}<span>Screen / Window</span></button>
      <button type="button" data-share="device">${icon('video',18)}<span>Capture Device</span></button>
    </div>
    <section class="share-desktop">
      <p>Choose a screen, window or tab in the browser. Enable sound in its picker if available.</p>
      <div class="share-actions"><button type="button" class="button-primary" data-share="system">Choose screen</button></div>
    </section>
    <section class="share-device" hidden>
      <div class="share-preview">
        <video playsinline muted autoplay hidden></video>
        <div class="share-empty">${icon('video',28)}<span>Preview before sharing</span></div>
        <span class="share-format" hidden></span>
      </div>
      <div class="share-meter" hidden>${audioMeterMarkup('game')}</div>
      <div class="share-inputs">
        <div><label for="share-video">Video input</label><select id="share-video"></select></div>
        <div><label for="share-audio">Audio input</label><select id="share-audio"></select></div>
        <div class="share-quality"><label for="share-height">Resolution</label><select id="share-height"></select></div>
        <div class="share-quality"><label for="share-fps">Frame rate</label><select id="share-fps"></select></div>
      </div>
      <p class="share-hint">Choose HDMI or USB inputs. Your active camera and mic are hidden. Find devices requests access to both.</p>
      <div class="share-actions">
        <button type="button" class="button-secondary" data-share="find">${icon('refresh',16)}<span>Find devices</span></button>
        <button type="button" class="button-secondary" data-share="preview">Preview</button>
        <button type="button" class="button-primary" data-share="start">Share</button>
        <button type="button" class="button-secondary" data-share="pause" hidden>Pause video</button>
        <button type="button" class="button-primary" data-share="apply" hidden>Apply audio</button>
        <button type="button" class="button-danger" data-share="stop" hidden>Stop sharing</button>
      </div>
    </section>
    <p class="share-status" role="status" hidden></p>
  </div>`;
}

// This dialog owns only a preview. Live tracks always belong to NexusCall.
export class ShareScreen {
  constructor({call,show,close,selectMenus,onError}) {
    Object.assign(this,{call,show,close,selectMenus,onError});
    this.devices=call.mediaDevices; this.revision=0; this.listRevision=0;
    this.refresh=()=>{
      const revision=this.revision;
      this.list().catch(error=>{if(revision===this.revision)this.status(mediaError(error));});
    };
    this.hide=()=>{if(this.root) this.close();};
  }
  open() {
    const {call,devices}=this;
    if(!call.active || call.screenPending || call.devicePending) return;
    if(!call.getMediaAllowed(call.active.conversationId,'screen')) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
    this.show(shareMarkup(),{type:'share-screen'});
    this.generation=call.generation; this.live=call.capture ? call.screenStream : null;
    this.root=document.querySelector('.share-picker');
    this.el=selector=>this.root.querySelector(selector);
    this.button=name=>this.el(`[data-share="${name}"]`);
    this.video=this.el('#share-video'); this.audio=this.el('#share-audio');
    this.height=this.el('#share-height'); this.fps=this.el('#share-fps');
    this.root.addEventListener('click',event=>{
      const button=event.target.closest('[data-share]');
      if(button && !button.disabled) this.action(button.dataset.share);
    });
    this.root.addEventListener('change',event=>{
      if(!event.target.matches('select')) return;
      if(!this.live) this.dropPreview();
      if(event.target===this.video) this.quality();
      this.status('');this.controls();
    });
    this.el('.share-tabs').hidden=Boolean(this.live);
    this.button('display').disabled=!devices?.getDisplayMedia;
    this.button('device').disabled=!(devices?.getUserMedia && devices?.enumerateDevices);
    this.button('system').disabled=this.button('display').disabled;
    for(const node of this.root.querySelectorAll('.share-quality,.share-hint,[data-share="find"],[data-share="preview"],[data-share="start"]')) node.hidden=Boolean(this.live);
    for(const name of ['apply','pause','stop']) this.button(name).hidden=!this.live;
    this.quality();
    this.tab(this.live || this.button('display').disabled ? 'device' : 'display');
    if(this.live) {
      this.el('#modal-title').textContent=t('Capture Device');
      this.attach(this.live,call.capture);
    }
    devices?.addEventListener?.('devicechange',this.refresh);
    window.addEventListener('pagehide',this.hide);
  }
  sync() {
    if(!this.root) return;
    const {call}=this;
    if(!call.active || this.generation!==call.generation || !call.getMediaAllowed(call.active.conversationId,'screen') || this.live && call.screenStream!==this.live) return this.close();
    if(this.live && !call.currentScreenAudioTrack() && this.meterTrack) {
      this.stopMeter(); this.audio.value='';this.selectMenus.sync(this.audio);
    }
    this.controls();
  }
  tab(name) {
    this.dropPreview(); this.status('');
    this.device=name==='device';
    this.el('.share-device').hidden=!this.device;
    this.el('.share-desktop').hidden=this.device;
    for(const key of ['display','device']) this.button(key).setAttribute('aria-pressed',String(key===name));
    if(this.device) this.refresh();
    this.controls();
  }
  quality(caps={}) {
    for(const [select,values,start,max,suffix] of [
      [this.height,CAPTURE.heights,CAPTURE.defaultHeight,Math.min(caps.height?.max || Infinity,(caps.width?.max || Infinity)*9/16),'p'],
      [this.fps,CAPTURE.rates,CAPTURE.defaultFps,caps.frameRate?.max ? Math.ceil(caps.frameRate.max) : Infinity,' FPS']
    ]) {
      const current=Number(select.value)||start;
      select.replaceChildren(...values.map(value=>{
        const option=new Option(value+suffix,String(value));
        option.disabled=value>max && value>values[0]; return option;
      }));
      select.value=String(current<=max ? current : values[0]); this.selectMenus.sync(select);
    }
  }
  async list(discovered=[]) {
    if(!this.root || !this.device) return;
    const revision=++this.listRevision,devices=await this.devices.enumerateDevices();
    if(revision!==this.listRevision || !this.root || !this.device) return;
    for(const [kind,select,fallback,empty] of [['video',this.video,t('Video input'),t('Select video input')],['audio',this.audio,t('Audio input'),t('No game audio')]]) {
      // A one-time permission may hide names as soon as the discovery track stops.
      const currentInputs=devices.filter(item=>item.kind===kind+'input');
      const available=inputs(currentInputs.some(item=>item.deviceId) ? currentInputs : discovered,this.call,kind);
      const current=select.options.length ? select.value : this.live ? this.call.capture?.[kind+'Id'] : '';
      const options=available.map((item,i)=>new Option(item.label || discovered.find(d=>d.deviceId===item.deviceId)?.label || fallback+' '+(i+1),item.deviceId));
      select.replaceChildren(new Option(empty,''),...options);
      if(available.some(item=>item.deviceId===current)) select.value=current;
      else if(this.live && kind==='video' && current)select.add(new Option(this.call.currentScreenTrack()?.label||fallback,current,true,true));
      else if(this.preview && current) { this.dropPreview();this.status(t('The selected device is unavailable.')); }
      this.selectMenus.sync(select);
    }
    this.controls();
  }
  controls() {
    if(!this.root) return;
    const busy=this.busy || this.call.screenPending;
    this.video.disabled=Boolean(this.live || busy);
    this.audio.disabled=this.height.disabled=this.fps.disabled=Boolean(busy);
    this.button('preview').disabled=Boolean(busy || !this.video.value);
    this.button('find').disabled=Boolean(busy);
    this.button('start').disabled=Boolean(busy || !this.preview);
    this.button('apply').disabled=Boolean(busy || this.audio.value===(this.call.capture?.audioId||''));
    if(this.live) {
      const pause=this.button('pause'),label=this.call.currentScreenTrack()?.enabled===false ? t('Resume video') : t('Pause video');
      if(pause.textContent!==label)pause.textContent=label;
    }
  }
  status(text) {
    if(!this.root) return;
    const node=this.el('.share-status');node.textContent=text;node.hidden=!text;
  }
  stopMeter() {
    this.meter?.destroy(); this.meter=null;this.meterTrack=null;
    this.el('.share-meter').hidden=true;
  }
  attach(stream,selection) {
    const video=this.el('video'),track=stream.getVideoTracks()[0],audio=stream.getAudioTracks()[0];
    video.muted=true;video.srcObject=stream;video.hidden=false;this.el('.share-empty').hidden=true;
    video.play().catch(()=>{if(video.srcObject===stream) video.controls=true;});
    const label=this.el('.share-format');
    label.textContent=captureFormat(track,selection).measured;label.hidden=!label.textContent;
    if(audio) {
      this.meterTrack=audio;
      const root=this.el('.share-meter');
      root.hidden=false;
      this.meter=new CaptureAudioMeter(stream,{getRoot:()=>root});
      this.meter.open();
    }
  }
  dropPreview() {
    ++this.revision;this.busy=false;
    this.stopMeter();
    const video=this.el('video');video.controls=false;video.pause();video.srcObject=null;video.hidden=true;
    this.el('.share-empty').hidden=false;this.el('.share-format').hidden=true;
    release(this.probe);this.probe=null;
    release(this.preview);this.preview=null;
  }
  async discover(revision) {
    // Ask separately so a missing microphone cannot prevent video-only capture.
    const discovered=[];
    let error;
    for(const kind of ['video','audio']) {
      if(revision!==this.revision) return;
      let probe;
      try {
        probe=await this.devices.getUserMedia({[kind]:true});
        if(revision!==this.revision) return;
        this.probe=probe;
        const visible=await this.devices.enumerateDevices();
        discovered.push(...visible.filter(item=>item.kind===kind+'input' && item.deviceId));
      } catch(reason) { error=reason; }
      finally {release(probe);if(this.probe===probe)this.probe=null;}
    }
    if(revision===this.revision) await this.list(discovered);
    if(error) throw error;
    if(revision===this.revision && this.video.options.length<2)
      this.status(t('No other video input found. Connect a capture device or change your camera.'));
  }
  async previewInput(revision) {
    const selection={videoId:this.video.value,audioId:this.audio.value,height:Number(this.height.value),fps:Number(this.fps.value)};
    const constraints=captureConstraints(selection);
    let stream;
    try { stream=await this.devices.getUserMedia(constraints); }
    catch(error) {
      if(revision!==this.revision || error.name!=='OverconstrainedError' || !['height','width','frameRate'].includes(error.constraint))throw error;
      // Some cards expose fixed modes only. Keep both exact IDs on the retry.
      for(const key of ['height','width','frameRate'])delete constraints.video[key].max;
      stream=await this.devices.getUserMedia(constraints);
    }
    try {
      if(revision!==this.revision) return;
      checkCapture(stream,selection,this.call);
      const video=stream.getVideoTracks()[0];
      this.quality(video.getCapabilities?.());
      this.selection=selection;
      for(const track of stream.getTracks()) track.onended=()=>{
        if(this.preview!==stream) return;
        this.dropPreview();this.status(t('The selected device is unavailable.'));this.controls();
      };
      this.attach(stream,selection);this.preview=stream;
      this.refresh();
    } finally { if(stream!==this.preview) release(stream); }
  }
  async action(name) {
    if(name==='display' || name==='device') return this.tab(name);
    if(name==='pause') {
      const video=this.call.currentScreenTrack();
      if(video) video.enabled=!video.enabled;
      this.controls();return;
    }
    if(name==='system' || name==='start' || name==='stop') {
      const {preview,selection,generation}=this;
      if(name==='start') { if(!preview) return; this.preview=null;for(const track of preview.getTracks()) track.onended=null; }
      this.close();
      try {
        if(name==='start') await this.call.startCaptureDevice(preview,selection,generation);
        else if(name==='stop') await this.call.stopScreen();
        else await this.call.toggleScreen();
      } catch(error) { this.onError(mediaError(error)); }
      return;
    }
    if(!this.live) this.dropPreview();
    const revision=this.revision;
    this.busy=true;this.status('');this.controls();
    try {
      if(name==='apply') {await this.call.setCaptureAudio(this.audio.value,()=>revision===this.revision); if(revision===this.revision) this.close();}
      if(name==='find') await this.discover(revision);
      if(name==='preview') await this.previewInput(revision);
    } catch(error) { if(revision===this.revision) this.status(mediaError(error)); }
    finally { if(revision===this.revision) { this.busy=false;this.controls(); } }
  }
  dispose() {
    if(!this.root) return;
    this.devices?.removeEventListener?.('devicechange',this.refresh);
    window.removeEventListener('pagehide',this.hide);
    ++this.listRevision;this.dropPreview();this.live=this.selection=this.root=null;
    this.video=this.audio=this.height=this.fps=null;
  }
}
