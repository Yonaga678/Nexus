import { t } from './i18n.js';
import { MEDIA_CONFIG } from './media-devices.js';

// Targets are requests. Only the live track describes the negotiated combination.
export const CAPTURE = Object.freeze({
  heights: [720,1080], rates: [30,60], defaultHeight: 1080, defaultFps: 30,
  deviceSettleMs: 350
});
const physical = id => typeof id === 'string' && id && !['default','communications'].includes(id);
export const release = stream => stream?.getTracks().forEach(track => { track.onended = null; track.stop(); });
export function captureAudio(id) {
  if (!physical(id)) throw new Error(t('Select a specific audio input.'));
  return { deviceId:{ exact:id }, echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:{ ideal:2 } };
}
export function captureConstraints({ videoId, audioId, height, fps }) {
  if (!physical(videoId) || !CAPTURE.heights.includes(height) || !CAPTURE.rates.includes(fps)) throw new Error(t('Select a video input and quality.'));
  const [width] = MEDIA_CONFIG.resolutions[height];
  return { video:{ deviceId:{exact:videoId}, width:{ideal:width,max:width}, height:{ideal:height,max:height},
    frameRate:{ideal:fps,max:fps} }, audio:audioId ? captureAudio(audioId) : false };
}
export function personalTrack(call,kind) {
  return kind === 'video' ? call.currentCameraTrack() : call.localStream?.getAudioTracks().find(track => track.readyState === 'live');
}
export function sameInput(a,b) {
  if (!a || !b || a.readyState === 'ended' || b.readyState === 'ended') return false;
  const x = a.getSettings?.() || a, y = b.getSettings?.() || b;
  return a === b || Boolean(x.deviceId && x.deviceId === y.deviceId || x.groupId && x.groupId === y.groupId);
}
export function checkInput(track,id,other) {
  const actual = track?.getSettings?.().deviceId;
  if (!track || track.readyState !== 'live' || id && actual !== id) throw new Error(t('The selected device is unavailable.'));
  if (sameInput(track,other)) throw new Error(t('This input is already in use. Choose another device.'));
}
export function checkCapture(stream,selection,call) {
  const video = stream.getVideoTracks(), audio = stream.getAudioTracks();
  if (!physical(selection.videoId) || video.length !== 1 || audio.length !== Number(Boolean(selection.audioId))) throw new Error(t('The selected device is unavailable.'));
  checkInput(video[0],selection.videoId,personalTrack(call,'video'));
  if (selection.audioId) {
    captureAudio(selection.audioId);
    checkInput(audio[0],selection.audioId,personalTrack(call,'audio'));
  }
}
export function inputs(devices,call,kind) {
  return devices.filter(item => item.kind === kind+'input' && physical(item.deviceId) && !sameInput(item,personalTrack(call,kind)));
}
export function captureFormat(track,selection) {
  const {width,height,frameRate} = track.getSettings?.() || {};
  const measured = [width && height ? width+' × '+height : '', frameRate ? Math.round(frameRate*10)/10+' FPS' : ''].filter(Boolean).join(' · ');
  return { measured, screenResolution:String(Math.min(selection.height, height && height<=720 ? 720 : 1080)),
    screenFps:Math.min(selection.fps,frameRate && frameRate<=30 ? 30 : 60) };
}
