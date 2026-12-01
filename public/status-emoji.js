import { escapeText as e } from './message-format.js';
import { emojiArtwork, customEmojiArtwork, nativeEmojiAt } from './emoji-artwork.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
// Older text-only statuses are split only in the editor, and saved on user action.
export function statusEditorValue(user={}) {
 const value={...user,customStatus:user.customStatus||'',customStatusEmoji:user.customStatusEmoji||''};
 if(!value.customStatusEmoji){const first=nativeEmojiAt(value.customStatus);if(first&&(first.length===value.customStatus.length||/^\s/.test(value.customStatus.slice(first.length)))){value.customStatusEmoji=first;value.customStatus=value.customStatus.slice(first.length).trimStart();}}
 return value;
}
export function statusEmojiMarkup(user={}) {
 const value=user.customStatusEmoji||'';if(!value)return '';
 return `<span class="status-emoji" aria-label="${e(t('Status emoji'))}">${value.startsWith('custom:')?customEmojiArtwork(user.customStatusEmojiAsset):emojiArtwork(value)}</span>`;
}
export function statusContent(user={},fallback='') {const icon=statusEmojiMarkup(user),text=user.customStatus||(icon?'':fallback);return icon?icon+`<span class="status-text">${e(text)}</span>`:e(text);}
export function statusEmojiEditor(user,inputId) {
 const value=statusEditorValue(user);
 return `<div class="status-emoji-control"><button type="button" class="icon-button status-emoji-choice" data-action="status-emoji-picker" data-status-target="${e(inputId)}" aria-label="${e(t('Choose status emoji'))}" title="${e(t('Choose status emoji'))}">${statusEmojiMarkup(value)||icon('smile',22)}</button><input type="hidden" name="customStatusEmoji" id="${e(inputId)}-emoji" value="${e(value.customStatusEmoji)}"><button type="button" class="icon-button status-emoji-clear" data-action="clear-status-emoji" data-status-target="${e(inputId)}" aria-label="${e(t('Remove status emoji'))}" title="${e(t('Remove status emoji'))}" ${value.customStatusEmoji?'':'hidden'}>${icon('close',14)}</button></div>`;
}
