import { t } from './i18n.js';

// Native decoding remains browser-owned; never leave audio-only decode as a black video.
export const VIEWER_MEDIA_CONFIG=Object.freeze({readyState:2,minimumSize:1});
export function videoPlaybackIssue(media) {
  if(media?.error?.code===2)return t('The video could not load. Check your connection and reopen it.');
  if([3,4].includes(media?.error?.code))return t('This browser cannot decode the original video.');
  if(media?.readyState>=VIEWER_MEDIA_CONFIG.readyState&&(!media.videoWidth||!media.videoHeight))return t('The audio is available, but this browser cannot decode the original video picture.');
  return '';
}
export function containedVideoSize(width,height,availableWidth,availableHeight) {
  if(![width,height,availableWidth,availableHeight].every(value=>Number.isFinite(value)&&value>0))return null;
  const scale=Math.min(availableWidth/width,availableHeight/height);
  return {width:Math.max(VIEWER_MEDIA_CONFIG.minimumSize,width*scale),height:Math.max(VIEWER_MEDIA_CONFIG.minimumSize,height*scale)};
}

