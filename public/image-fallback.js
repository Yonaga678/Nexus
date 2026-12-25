import { icon, nexusLogo } from './icons.js';
import { t } from './i18n.js';

// Remember a failure only on the affected DOM node. A new URL, remount or
// later refresh can recover without a permanent URL blacklist or polling.
const RETRY_AFTER_MS = 30_000;
const PLACEHOLDER = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="112" viewBox="0 0 160 112">' +
  '<g transform="translate(60 36)" color="#8992a2">' + icon('image',40) + '</g></svg>'
);

function posterError(image) {
  const motion = image?._nexusMotion;
  return motion?.active && motion.applied !== motion.source;
}
function remember(container, image) {
  container._nexusFailure = {
    source: image.getAttribute?.('src'), role: image.dataset?.roleFallback,
    label: container.getAttribute?.('aria-label'), initials: container.dataset?.avatarInitials || container.dataset?.serverInitials,
    until: Date.now() + RETRY_AFTER_MS
  };
}
function initials(image, selector, key) {
  const art = image?.parentElement;
  if (!art || !image.matches?.(selector) || posterError(image)) return false;
  remember(art, image);
  art.textContent = art.dataset[key] || '?';
  return true;
}
export function serverImageFailed(image) { return initials(image, '.server-art > img', 'serverInitials'); }
export function avatarImageFailed(image) { return initials(image, '.avatar-art > img', 'avatarInitials'); }
export function welcomeImageFailed(image) {
  if (!image?.parentElement || !image.matches?.('.welcome-icon-picture > img') || posterError(image)) return false;
  remember(image.parentElement, image);
  image.parentElement.innerHTML = nexusLogo();
  return true;
}

export function imageFailed(image) {
  if (image?.tagName !== 'IMG' || !image.parentElement || image.naturalWidth || posterError(image)) return false;
  if (avatarImageFailed(image) || serverImageFailed(image) || welcomeImageFailed(image)) return true;
  const parent = image.parentElement;
  const roleDefault = image.dataset.roleFallback === 'crown' ? 'crown' : 'shield';
  if (parent.matches('.role-icon-art')) {
    remember(parent, image);
    parent.innerHTML = icon(roleDefault, 16);
    return true;
  }
  if (parent.matches('.icon-choice[data-input="role-icon"]')) {
    const picker = parent.parentElement;
    // Show one selected built-in choice. Do not overwrite the saved URL or
    // change a choice the user made while the image was still loading.
    if (parent.getAttribute('aria-pressed') === 'true') {
      const fallback = picker.querySelector(`[data-icon="${roleDefault}"]`);
      fallback?.classList.add('selected');
      fallback?.setAttribute('aria-pressed', 'true');
      const notice = picker.parentElement?.querySelector('[data-role-image-error]');
      if (notice) notice.hidden = false;
    }
    parent.remove();
    return true;
  }
  if (parent.matches('.expression-server-chip')) {
    remember(parent, image);
    const label = image.ownerDocument.createElement('span');
    label.textContent = Array.from(parent.getAttribute('aria-label') || '?').slice(0,2).join('').toUpperCase();
    parent.replaceChildren(label);
    return true;
  }
  if (image.matches('.emoji-artwork:not(.custom-emoji)') && image.alt) {
    // Restore the original Unicode sequence when a bundled emoji file is lost.
    image.replaceWith(image.ownerDocument.createTextNode(image.alt));
    return true;
  }
  if (image.getAttribute('src') === PLACEHOLDER) {
    image.hidden = true;
    return true;
  }
  // Preserve native dimensions, captions, click handlers and the real attachment URL.
  remember(image, image);
  image.dataset.imageUnavailable = 'true';
  image.title = t('Image preview unavailable.');
  image.setAttribute('src', PLACEHOLDER);
  return true;
}

export function preserveImageFallback(current, desired) {
  const saved = current._nexusFailure;
  if (!saved) return false;
  const target = desired.tagName === 'IMG' ? desired : desired.firstElementChild;
  if (Date.now() >= saved.until || target?.tagName !== 'IMG' || !saved.source ||
      target.getAttribute('src') !== saved.source || target.dataset.roleFallback !== saved.role ||
      desired.getAttribute('aria-label') !== saved.label ||
      (desired.dataset.avatarInitials || desired.dataset.serverInitials) !== saved.initials) {
    delete current._nexusFailure;
    return false;
  }
  if (desired.tagName !== 'IMG') return true;
  desired.setAttribute('src', PLACEHOLDER);
  desired.dataset.imageUnavailable = 'true';
  desired.title = t('Image preview unavailable.');
  return false;
}
