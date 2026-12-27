import { t } from './i18n.js';
import { microphoneConstraints, mediaError } from './media-devices.js';
import { inputLevel } from './voice-activity.js';

// Local RMS meters only. These graphs never connect captured sound to speakers.
export const DIAGNOSTIC_CONFIG = Object.freeze({ sampleMs: 80, fftSize: 1024, floorDb: -60, release: 0.72, refreshMs: 2500, testSeconds: 1.2, testGain: 0.2 });
export function meterLevel(samples) {
  const rms = inputLevel(samples);
  return rms <= 0 ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(rms) - DIAGNOSTIC_CONFIG.floorDb) / -DIAGNOSTIC_CONFIG.floorDb));
}
// Shared metering owns the analyser nodes only. The caller owns the media tracks.
class AudioLevelMeters {
  constructor(kinds, { getRoot, createContext = () => new (window.AudioContext || window.webkitAudioContext)(), document: doc = document }) {
    Object.assign(this,{kinds,getRoot,createContext,doc});
    this.context=null;this.timer=null;this.entries=new Map();this.levels={};this.active=false;
    this.visibility=()=>{if(doc.hidden)this.stop();else if(this.active)this.open();};
    doc.addEventListener('visibilitychange',this.visibility);
  }
  root() { return this.getRoot(); }
  contextReady() { this.context ||= this.createContext();if(this.context.state==='suspended')this.context.resume().catch(()=>{});return this.context; }
  open() {
    this.active=true;
    if(!this.root()||this.doc.hidden)return false;
    this.timer ||= setInterval(()=>this.sample(),DIAGNOSTIC_CONFIG.sampleMs);
    return true;
  }
  message(kind, value) { const node=this.root()?.querySelector(`[data-meter-status="${kind}"]`);if(node&&node.textContent!==value)node.textContent=value; }
  watch(key,stream,kind,muted=false) {
    const tracks=stream?.getAudioTracks().filter(track=>track.readyState==='live')||[],signature=tracks.map(track=>track.id).join(',');
    if(!signature){this.remove(key);return;}
    let entry=this.entries.get(key);
    if(entry?.signature!==signature){
      this.remove(key);
      try {const context=this.contextReady(),source=context.createMediaStreamSource(stream),analyser=context.createAnalyser();analyser.fftSize=DIAGNOSTIC_CONFIG.fftSize;source.connect(analyser);
        entry={source,analyser,samples:new Float32Array(analyser.fftSize),stream,signature,kind,muted};this.entries.set(key,entry);
      }catch{this.message(kind,t('Audio level display is unavailable in this browser.'));return;}
    }
    entry.muted=muted;
  }
  remove(key) {const entry=this.entries.get(key);if(!entry)return;entry.source.disconnect();entry.analyser.disconnect();this.entries.delete(key);}
  sample() {
    const root=this.root();
    if(!this.active||!root||this.doc.hidden){this.stop();return;}
    const next=Object.fromEntries(this.kinds.map(kind=>[kind,0]));
    for(const entry of this.entries.values())if(!entry.muted&&this.context?.state==='running'&&entry.stream.getAudioTracks().some(track=>track.readyState==='live'&&track.enabled&&!track.muted)){
      entry.analyser.getFloatTimeDomainData(entry.samples);next[entry.kind]=Math.max(next[entry.kind],meterLevel(entry.samples));
    }
    for(const kind of this.kinds){
      this.levels[kind]=Math.max(next[kind],(this.levels[kind]||0)*DIAGNOSTIC_CONFIG.release);const value=Math.round((this.levels[kind]||0)*100),meter=root.querySelector(`[data-audio-meter="${kind}"]`);
      if(meter && meter.value!==value)meter.value=value;
      const output=root.querySelector(`[data-meter-value="${kind}"]`);
      if(output && output.textContent!==`${value}%`)output.textContent=`${value}%`;
    }
  }
  stop() {
    clearInterval(this.timer);this.timer=null;
    for(const key of this.entries.keys())this.remove(key);
    this.context?.close().catch(()=>{});this.context=null;this.levels={};
    const root=this.root();
    for(const kind of this.kinds){
      const meter=root?.querySelector(`[data-audio-meter="${kind}"]`),output=root?.querySelector(`[data-meter-value="${kind}"]`);
      if(meter)meter.value=0;
      if(output)output.textContent='0%';
    }
  }
  close() {this.active=false;this.stop();}
  destroy() {this.close();this.doc.removeEventListener('visibilitychange',this.visibility);}
}

// The game input is already open for the preview or call. Never request another device.
export class CaptureAudioMeter extends AudioLevelMeters {
  constructor(stream, options) {super(['game'],options);this.stream=stream;}
  open() {if(super.open())this.watch('game',this.stream,'game');}
}

export class MediaDiagnostics extends AudioLevelMeters {
  constructor({ getPreferences, getInputStream, getOutputs, refreshDevices, mediaDevices = navigator.mediaDevices, permissions = navigator.permissions, ...options }) {
    super(['microphone','speaker'],options);
    Object.assign(this,{getPreferences,getInputStream,getOutputs,refreshDevices,mediaDevices,permissions});
    this.revision=0;this.microphone=null;this.microphoneKey='';this.pendingKey=null;this.test=null;
  }
  async open({requestAccess=false}={}) {
    if(!super.open())return;
    this.refreshTimer ||= setInterval(()=>{if(!this.doc.hidden&&this.root())this.refreshDevices().catch(()=>{});},DIAGNOSTIC_CONFIG.refreshMs);
    let granted = false;
    try { granted = (await this.permissions?.query({name:'microphone'}))?.state === 'granted'; } catch { /* Safari requests permission on the explicit test action. */ }
    if (!this.active || !this.root()) return;
    if (this.getInputStream()?.getAudioTracks().length || granted || requestAccess) await this.startMicrophone(false);
    else this.message('microphone',t('Allow microphone access in your browser to see the selected input level.'));
  }
  async startMicrophone(requestAccess = true) {
    if (!this.active || !this.root() || this.doc.hidden) return;
    const preferences=this.getPreferences(), key=JSON.stringify(microphoneConstraints(preferences)), borrowed=this.getInputStream();
    if (this.pendingKey===key) return;
    if (this.microphoneKey===key && this.microphone?.getAudioTracks().some(track=>track.readyState==='live') && (!borrowed || this.microphone===borrowed)) return;
    const revision=++this.revision;this.pendingKey=key;
    this.releaseInput();this.message('microphone',t('Opening selected microphone…'));
    let stream;
    try {
      this.contextReady();
      stream=borrowed?.getAudioTracks().some(track=>track.readyState==='live') ? borrowed : await this.mediaDevices.getUserMedia({audio:microphoneConstraints(preferences),video:false});
      if(!this.active||!this.root()||this.doc.hidden||revision!==this.revision){if(stream!==borrowed)stream.getTracks().forEach(track=>track.stop());return;}
      this.microphone=stream;this.ownsInput=stream!==borrowed;this.microphoneKey=key;
      this.watch('microphone',stream,'microphone');
      this.message('microphone',this.ownsInput?t('Speak to check this microphone. This test is not sent to anyone.'):t('Showing your selected call microphone. Muting the call also mutes this signal.'));
      this.refreshDevices().catch(()=>{});
    } catch(error) {if(revision===this.revision){this.message('microphone',mediaError(error));if(requestAccess)throw new Error(mediaError(error));}}
    finally {if(revision===this.revision)this.pendingKey=null;}
  }
  releaseInput() {this.remove('microphone');if(this.ownsInput)this.microphone?.getTracks().forEach(track=>track.stop());this.microphone=null;this.ownsInput=false;this.microphoneKey='';}
  async testSpeakers(deviceId) {
    this.stopTest();const revision=this.revision,context=this.contextReady();await context.resume();
    const destination=context.createMediaStreamDestination(),gain=context.createGain(),oscillator=context.createOscillator(),audio=this.doc.createElement('audio');
    gain.gain.value=0;oscillator.frequency.value=440;oscillator.connect(gain);gain.connect(destination);audio.srcObject=destination.stream;audio.hidden=true;this.doc.body.append(audio);
    const test={audio,oscillator,gain,destination};this.test=test;
    try {
      if(audio.setSinkId)await audio.setSinkId(deviceId||'');else if(deviceId)throw new Error(t('Choose speakers in your system sound settings.'));
      if(this.test!==test||!this.active||!this.root()||revision!==this.revision){if(this.test===test)this.stopTest();return;}
      await audio.play();if(this.test!==test)return;
      const at=context.currentTime;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(DIAGNOSTIC_CONFIG.testGain,at+0.06);gain.gain.linearRampToValueAtTime(0,at+DIAGNOSTIC_CONFIG.testSeconds);
      this.watch('speaker-test',destination.stream,'speaker');oscillator.start();test.started=true;oscillator.stop(at+DIAGNOSTIC_CONFIG.testSeconds);oscillator.onended=()=>{if(this.test===test)this.stopTest();};
      this.message('speaker',t('Playing through the selected output.'));
    } catch(error) {if(this.test===test)this.stopTest();throw new Error(mediaError(error));}
  }
  stopTest() {const test=this.test;if(!test)return;this.test=null;test.audio.pause();test.audio.srcObject=null;test.audio.remove();test.oscillator.onended=null;try{test.oscillator.stop();}catch{/* It may not have started. */}test.oscillator.disconnect();test.gain.disconnect();test.destination.stream.getTracks().forEach(track=>track.stop());this.remove('speaker-test');}
  sample() {
    if(!this.active||!this.root()||this.doc.hidden){this.stop();return;}
    const live=new Set(['microphone','speaker-test']);
    const outputs=this.getOutputs();
    for(const output of outputs){live.add(output.key);this.watch(output.key,output.stream,'speaker',output.muted);}
    for(const key of this.entries.keys())if(!live.has(key))this.remove(key);
    super.sample();
    if(!this.test)this.message('speaker',outputs.some(item=>!item.muted)?t('Showing Nexus call audio sent to this output.'):t('Play the speaker test or listen to a call to see the output level.'));
  }
  stop() {
    ++this.revision;this.pendingKey=null;clearInterval(this.refreshTimer);this.refreshTimer=null;
    this.stopTest();this.releaseInput();super.stop();
  }
}
