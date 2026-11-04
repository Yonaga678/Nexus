import { t } from './i18n.js';
// Keep live events and persisted DM snapshots consistent without revealing spoilers.
const DOCUMENT_TYPES = /^(application\/(pdf|msword|vnd\.(?:openxmlformats|ms-|oasis)|rtf)|text\/)/i;
export function messagePreview(message) {
  if (!message) return t('No messages yet');
  if (message.text?.trim()) return message.text.replace(/\s+/g, ' ').trim();
  const files = Array.isArray(message.attachments) ? message.attachments : [];
  if (files.length > 1) return `${files.length} attachments`;
  const file = files[0];
  if (!file) return t('Message');
  if (file.spoiler) return t('Spoiler attachment');
  const type = file.type || file.mime || '';
  if (file.gifId || file.provider || type === 'image/gif') return 'GIF';
  if (type.startsWith('image/')) return t('Photo');
  if (type.startsWith('video/')) return t('Video');
  if (type.startsWith('audio/')) return t('Audio');
  return `${DOCUMENT_TYPES.test(type) ? t('Document') : t('File')}${file.name ? ` · ${file.name}` : ''}`;
}
