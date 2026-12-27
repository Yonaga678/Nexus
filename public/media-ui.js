import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';
import { PARTICIPANT_AUDIO_CONFIG } from './participant-audio.js';
import { MEDIA_CONFIG, MEDIA_DEFAULTS, DEVICE_KINDS, normalizeMediaPreferences, videoEncoding } from './media-devices.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABELS = Object.freeze({ microphone: 'Microphone', speaker: 'Speakers', camera: 'Camera', screen: 'Screen sharing' });
const ICONS = Object.freeze({ microphone: 'mic', speaker: 'headphones', camera: 'video', screen: 'screen' });
const selection = (kind, model) => normalizeMediaPreferences(model?.preferences)[`${kind}Id`];
export function deviceOptions(kind, model = {}) {
  const selected = selection(kind, model), list = (model.devices || []).filter(device => device.kind === DEVICE_KINDS[kind]);
  const items = [{ deviceId: '', label: t('System default') }, ...list.filter(device => device.deviceId !== 'default').map((device, index) => ({ ...device, label: device.label || `${t(LABELS[kind])} ${index + 1}` }))];
  if (selected && !items.some(device => device.deviceId === selected)) items.push({ deviceId: selected, label: t('Saved device · unavailable or access required'), unavailable: true });
  return items;
}
export function deviceOptionsMarkup(kind, model) {
  const selected = selection(kind, model);
  return deviceOptions(kind, model).map(device => uiHTML`<option value="${escape(device.deviceId)}" ${device.deviceId === selected ? 'selected' : ''}>${escape(device.label)}</option>`).join('');
}
function deviceField(kind, model) {
  return uiHTML`<label for="media-${kind}">${t(LABELS[kind])}</label><select id="media-${kind}" data-media-setting="${kind}Id" data-media-device="${kind}" ${model.busy || kind === 'speaker' && !model.outputSupported || kind !== 'speaker' && !model.captureSupported ? 'disabled' : ''}>${deviceOptionsMarkup(kind, model)}</select>`;
}
export function qualitySummary(kind, value) {
  const prefs = normalizeMediaPreferences(value), rate = videoEncoding(kind, prefs).maxBitrate / 1000000;
  return t('{0}p · {1} FPS · up to {2} Mbps per viewer',[prefs[`${kind}Resolution`],prefs[`${kind}Fps`],Number(rate.toFixed(1))]);
}
function qualityFields(kind, model) {
  const prefs = normalizeMediaPreferences(model.preferences);
  const field = (suffix, label, options) => uiHTML`<div><label for="media-${kind}-${suffix}">${t(label)}</label><select id="media-${kind}-${suffix}" data-media-setting="${kind}${suffix}" ${model.busy ? 'disabled' : ''}>${options.map(([value, text]) => uiHTML`<option value="${value}" ${String(prefs[kind + suffix]) === String(value) ? 'selected' : ''}>${t(text)}</option>`).join('')}</select></div>`;
  return uiHTML`<div class="media-quality-fields">${field('Resolution', t('Resolution'), Object.keys(MEDIA_CONFIG.resolutions).map(value => [value, `${value}p${value === '2160' ? t(' · 4K') : ''}`]))}${field('Fps', t('Frame rate'), MEDIA_CONFIG.frameRates.map(value => [value, `${value} FPS`]))}${field('Bitrate', t('Video bitrate'), MEDIA_CONFIG.bitrates.map(value => [value, value ? t('Up to {0} Mbps',[value]) : t('Automatic · high quality')]))}</div><p class="media-quality-summary" data-quality-summary="${kind}">${qualitySummary(kind, prefs)}</p><p class="media-capture-status" data-capture-status="${kind}"></p>`;
}
function screenAudioField(model) {
  const prefs = normalizeMediaPreferences(model.preferences);
  return uiHTML`<div class="media-processing"><label class="checkbox-row"><input type="checkbox" data-media-setting="screenAudio" ${prefs.screenAudio ? 'checked' : ''} ${model.busy ? 'disabled' : ''}><span>Share screen audio</span></label></div><p class="field-hint">Select Share audio in your browser's source picker, when available. For videos, share the video tab to avoid sending call audio back to other people.</p><p class="media-capture-status" data-screen-audio-status role="status"></p>`;
}
export function audioMeterMarkup(kind) {
  const label=kind==='game'?t('Game audio input level'):kind==='microphone'?t('Microphone input level'):t('Nexus output level');
  const hint=kind==='game'?t('Play game audio to check the selected input.'):kind==='microphone'?t('Speak to check the selected microphone.'):t('Play a speaker test or listen to a call.');
  return uiHTML`<div class="audio-meter"><div class="audio-meter-label"><span>${label}</span><output data-meter-value="${kind}">0%</output></div><meter data-audio-meter="${kind}" min="0" max="100" value="0" aria-label="${label}">0%</meter><p class="field-hint" data-meter-status="${kind}">${hint}</p></div>`;
}
export function mediaSettingsMarkup(model = {}, screenAvailable = true) {
  model = { preferences: MEDIA_DEFAULTS, devices: [], captureSupported: true, outputSupported: false, ...model };
  const prefs = normalizeMediaPreferences(model.preferences);
  return uiHTML`<div class="media-settings" id="media-settings"><header class="media-settings-heading"><div><h3>Voice & video</h3><p class="field-hint">Choose your devices and streaming quality. Changes apply to your current call and stay on this device. Device lists update automatically.</p></div></header><div class="media-inline-error" role="status" ${model.error ? '' : 'hidden'}>${escape(model.error)}</div><div class="media-device-grid"><section class="media-setting-card"><h4>${icon('mic',20)}Microphone</h4>${deviceField('microphone', model)}${audioMeterMarkup('microphone')}<div class="media-processing">${[['echoCancellation', t('Echo cancellation')], ['noiseSuppression', t('Noise suppression')], ['autoGainControl', t('Automatic input volume')]].map(([key,label]) => uiHTML`<label class="checkbox-row"><input type="checkbox" data-media-setting="${key}" ${prefs[key] ? 'checked' : ''} ${model.busy ? 'disabled' : ''}><span>${t(label)}</span></label>`).join('')}</div></section><section class="media-setting-card"><h4>${icon('headphones',20)}Speakers</h4>${deviceField('speaker', model)}${audioMeterMarkup('speaker')}<div class="media-device-actions">${model.outputPromptSupported && model.outputSupported ? uiHTML`<button type="button" class="button-secondary" data-action="media-speaker-permission">Choose another output</button>` : ''}<button type="button" class="button-secondary" data-action="media-test-speaker" ${model.busy ? 'disabled' : ''}>Test speakers</button></div><p class="field-hint">${model.outputSupported ? t('Call audio and the speaker test use this output. New participants use the same selected speakers.') : t('This browser controls audio output through your system. Change speakers in your device sound settings.')}</p></section></div><section class="media-setting-card"><h4>${icon('video',20)}Camera</h4>${deviceField('camera', model)}${qualityFields('camera', model)}</section><section class="media-setting-card"><h4>${icon('screen',20)}Screen sharing</h4>${qualityFields('screen', model)}${screenAudioField(model)}<p class="field-hint">${screenAvailable ? t('Your browser asks which screen, window or tab to share when you start.') : t('This browser can watch shared screens but cannot broadcast its own screen.')}</p></section><p class="field-hint media-quality-help">Microphone and camera access is requested when you use them. Resolution, FPS and bitrate are upper targets. Your camera, chosen surface, browser and network can deliver less. Higher settings use more upload bandwidth for every person in the call.</p></div>`;
}
export function mediaMenuMarkup(kind, model = {}) {
  const prefs = normalizeMediaPreferences(model.preferences), disabled = model.busy ? 'disabled' : '';
  const quality = ['camera', 'screen'].includes(kind) ? uiHTML`<div class="media-menu-quality"><strong>Resolution</strong><div class="media-choice-grid">${Object.keys(MEDIA_CONFIG.resolutions).map(value => uiHTML`<button type="button" data-action="media-quality" data-key="${kind}Resolution" data-value="${value}" aria-pressed="${prefs[`${kind}Resolution`] === value}" ${disabled}>${value === '2160' ? '4K' : `${value}p`}</button>`).join('')}</div><strong>Frame rate</strong><div class="media-choice-grid frame-rates">${MEDIA_CONFIG.frameRates.map(value => uiHTML`<button type="button" data-action="media-quality" data-key="${kind}Fps" data-value="${value}" aria-pressed="${prefs[`${kind}Fps`] === value}" ${disabled}>${value} FPS</button>`).join('')}</div><p class="media-quality-summary" data-quality-summary="${kind}">${qualitySummary(kind, prefs)}</p><p class="media-capture-status" data-capture-status="${kind}"></p></div>` : '';
  const devices = kind === 'screen' ? '' : uiHTML`<div class="media-device-options" role="group" aria-label="${t(LABELS[kind])} devices">${deviceOptions(kind, model).map(device => uiHTML`<button class="popover-item media-device-option" data-action="media-device" data-kind="${kind}" data-device="${escape(device.deviceId)}" aria-pressed="${device.deviceId === selection(kind, model)}" ${disabled || device.unavailable || kind === 'speaker' && !model.outputSupported ? 'disabled' : ''}><span>${escape(device.label)}</span>${device.deviceId === selection(kind, model) ? icon('check',18) : uiHTML`<i aria-hidden="true"></i>`}</button>`).join('')}</div>${kind === 'speaker' ? model.outputSupported ? model.outputPromptSupported ? uiHTML`<button class="popover-item" data-action="media-speaker-permission">Choose another output…</button>` : '' : uiHTML`<p class="field-hint media-menu-hint">Choose speakers in your system sound settings; this browser does not expose output selection.</p>` : ''}`;
  return uiHTML`<section class="media-menu" data-media-menu="${escape(kind)}" aria-label="${t(LABELS[kind])} settings"><div class="picker-heading"><strong>${icon(ICONS[kind],18)}${t(LABELS[kind])}</strong><button class="icon-button" data-action="close-picker" aria-label="Close ${t(LABELS[kind])} settings">${icon('close',18)}</button></div><div class="media-inline-error" role="status" ${model.error ? '' : 'hidden'}>${escape(model.error)}</div>${devices}${quality}${kind === 'screen' ? screenAudioField(model) : ''}<div class="popover-divider"></div><button class="popover-item" data-action="media-settings">${icon('settings',18)}Voice & video settings</button></section>`;
}

// Mixed form controls use a labelled dialog region rather than ARIA menu roles.
export function participantMenuMarkup(user, audio, { canAdjust = false, canModerate = false, self = false, maximum = PARTICIPANT_AUDIO_CONFIG.maximum, screenAudio = { volume: PARTICIPANT_AUDIO_CONFIG.defaultVolume } } = {}) {
  const id = escape(user.id), name = escape(user.displayName);
  const slider = (source, label, setting) => {
    const inputId = source === 'screen' ? 'participant-screen-volume' : 'participant-volume', volume = Math.min(maximum, Number(setting.volume));
    return uiHTML`<div class="participant-volume-field"><label for="${inputId}">${t(label)}<output id="${inputId}-value" for="${inputId}">${volume}%</output></label><input id="${inputId}" type="range" min="${PARTICIPANT_AUDIO_CONFIG.minimum}" max="${maximum}" step="${PARTICIPANT_AUDIO_CONFIG.step}" value="${volume}" data-participant-volume="${id}" data-participant-source="${source}" aria-label="${t(label)} for ${name}" aria-valuetext="${volume} percent"></div>`;
  };
  return uiHTML`<section class="participant-menu" data-participant-menu="${id}" role="dialog" aria-label="Options for ${name}"><div class="picker-heading"><strong>${name}</strong><button class="icon-button" data-action="close-picker" aria-label="Close member options">${icon('close',18)}</button></div>${canAdjust ? uiHTML`<div class="participant-audio-controls">${slider('microphone', t('Voice volume'), audio)}${slider('screen', t('Screen share volume'), screenAudio)}<p>Only you hear this change.</p><div class="participant-audio-actions"><button type="button" class="button-secondary" data-action="participant-mute" data-id="${id}" aria-pressed="${audio.muted}">${icon(audio.muted?'voice':'micOff',18)}${audio.muted?t('Unmute for me'):t('Mute for me')}</button><button type="button" class="button-secondary" data-action="participant-reset" data-id="${id}" title="Reset voice and screen share volume">Reset both</button></div></div><div class="popover-divider"></div>` : ''}<button class="popover-item" data-action="profile" data-id="${id}">${icon('user',20)}<span>View profile</span></button><button class="popover-item" data-action="copy-user-username" data-id="${id}">${icon('copy',20)}<span>Copy username</span></button>${self?uiHTML`<button class="popover-item" data-action="settings">${icon('settings',20)}<span>Your settings</span></button>`:''}${!self ? uiHTML`<button class="popover-item" data-action="open-dm" data-id="${id}">${icon('chat',20)}<span>Message</span></button><button class="popover-item" data-action="context-call-user" data-id="${id}">${icon('phone',20)}<span>Start voice call</span></button>${canModerate?uiHTML`<button class="popover-item" data-action="moderate-member" data-id="${id}">${icon('shield',20)}<span>Moderate member</span></button>`:''}<div class="popover-divider"></div><button class="popover-item danger" data-action="block-user" data-id="${id}">${icon('ban',20)}<span>Block user</span></button>` : ''}</section>`;
}

// A dragged range has a dirty live value; updating its HTML attribute cannot reset it.
export function syncParticipantAudioControls(root, audio, screenAudio = { volume: PARTICIPANT_AUDIO_CONFIG.defaultVolume }) {
  for (const [selector, id, setting] of [['#participant-volume', 'participant-volume', audio], ['#participant-screen-volume', 'participant-screen-volume', screenAudio]]) {
    const input = root?.querySelector(selector);
    if (!input) continue;
    const volume = Math.min(Number(input.max), setting.volume);
    input.value = String(volume);
    input.setAttribute('aria-valuetext', t('{0} percent',[volume]));
    const output = root.querySelector(`#${id}-value`);
    if (output) output.textContent = `${volume}%`;
  }
}
