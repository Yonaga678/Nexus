import { icon } from './icons.js';
import { notificationPreferencesMarkup } from './notification-ui.js';

// These controls have an immediate, synced effect; device permissions stay local.
export const CHAT_PREFERENCES = Object.freeze([
  ['showTypingIndicators', 'Show typing indicators', 'See who is writing without moving your conversation.'],
  ['sendTypingIndicators', 'Share typing activity', 'Let other people see when you are writing. Message drafts are never shared.'],
  ['showMessageTimestamps', 'Show message times', 'Display the send time next to message authors.'],
  ['spellcheck', 'Spell checking', 'Use your device spelling suggestions in the message box.'],
  ['spoilerUploads', 'Mark new uploads as spoilers', 'Hide newly attached files until each viewer chooses to reveal them. You can change this before sending.'],
]);
export function preferenceSettingsMarkup(preferences, notificationSettings) {
  const toggle = (key, label, hint) => `<div class="settings-row"><span><strong>${label}</strong><small>${hint}</small></span><button type="button" class="toggle ${preferences[key] !== false && (key !== 'spoilerUploads' || preferences[key]) ? 'on' : ''}" role="switch" aria-checked="${Boolean(preferences[key])}" aria-label="${label}" data-action="pref-chat" data-key="${key}"></button></div>`;
  const layout = (key, label) => `<div class="preference-layout"><label for="pref-${key}">${label}</label><select id="pref-${key}" data-preference-layout="${key}"><option value="grid" ${preferences[key] !== 'list' ? 'selected' : ''}>Grid</option><option value="list" ${preferences[key] === 'list' ? 'selected' : ''}>List</option></select></div>`;
  return `<section class="preference-section" aria-label="Notifications"><div id="notification-preferences">${notificationPreferencesMarkup(preferences,notificationSettings)}</div></section><section class="preference-section" aria-labelledby="chat-preferences-title"><h3 id="chat-preferences-title">Chat</h3>${CHAT_PREFERENCES.map(args=>toggle(...args)).join('')}</section><section class="preference-section" aria-labelledby="content-preferences-title"><h3 id="content-preferences-title">Content & motion</h3><div class="settings-row"><span><strong>Animations</strong><small>Transitions and animated images. When off, GIFs play only while you hover, focus or press them.</small></span><button type="button" class="toggle ${preferences.motion ? 'on' : ''}" role="switch" aria-checked="${Boolean(preferences.motion)}" aria-label="Animations" data-action="pref-motion"></button></div>${toggle('showScrollbars','Show scrollbars','Turn off to hide scrollbars throughout Nexus. Touch, wheel and keyboard scrolling stay available.')}<div class="preference-layouts">${layout('mediaLayout','Media gallery layout')}${layout('forumLayout','Forum layout')}</div></section>`;
}
