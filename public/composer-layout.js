import { t } from './i18n.js';
import { CONFIG } from './config.js';

// Mirror only properties that affect text wrapping and the measured box.
export const COMPOSER_LAYOUT_CONFIG = Object.freeze({
  tolerance: 0.5,
  mobilePlatforms: /Android|iPhone|iPad|iPod/i,
  desktopPlatforms: /Windows|Macintosh|MacIntel|Linux|CrOS/i,
  metricProperties: Object.freeze(['box-sizing', 'font-family', 'font-size', 'font-style', 'font-weight', 'font-stretch', 'font-variant', 'letter-spacing', 'line-height', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'border-top-width', 'border-bottom-width', 'border-left-width', 'border-right-width', 'tab-size', 'text-indent', 'text-transform', 'word-spacing', 'white-space', 'word-break', 'overflow-wrap', 'direction']),
});

export function enterSendsMessage(nav = globalThis.navigator) {
  if (!nav) return true;
  const platform = `${nav.userAgent || ''} ${nav.platform || ''}`;
  if (nav.userAgentData?.mobile || nav.userAgentData?.platform === 'Android' || COMPOSER_LAYOUT_CONFIG.mobilePlatforms.test(platform)) return false;
  // iPadOS can advertise a desktop Mac user agent, including in an installed PWA.
  if ((nav.platform === 'MacIntel' || /Macintosh/i.test(platform)) && nav.maxTouchPoints > 1) return false;
  if (COMPOSER_LAYOUT_CONFIG.desktopPlatforms.test(platform)) return true;
  return !(nav.maxTouchPoints > 0);
}

export class ComposerSizer {
  constructor({ document: doc = document, window: win = doc.defaultView } = {}) {
    this.doc = doc; this.win = win; this.mirror = null;
  }
  measure(input, { minHeight = CONFIG.composerMinHeight, maxHeight = CONFIG.composerMaxHeight } = {}) {
    if (!input || input.clientWidth <= 0) return null;
    const style = this.win.getComputedStyle(input);
    if (!this.mirror?.isConnected) {
      this.mirror = this.doc.createElement('textarea');
      this.mirror.setAttribute('data-composer-measure', '');
      this.mirror.setAttribute('aria-hidden', 'true');
      this.mirror.tabIndex = -1; this.mirror.readOnly = true; this.mirror.inert = true;
      this.doc.body.append(this.mirror);
    }
    const mirror = this.mirror;
    for (const property of COMPOSER_LAYOUT_CONFIG.metricProperties) mirror.style.setProperty(property, style.getPropertyValue(property));
    Object.assign(mirror.style, { position: 'fixed', top: '0', left: '0', visibility: 'hidden', pointerEvents: 'none', height: '0px', minHeight: '0px', maxHeight: 'none', overflow: 'hidden', resize: 'none', contain: 'layout style paint' });
    const borderX = (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
    const borderY = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    mirror.style.width = `${input.clientWidth + borderX}px`;
    mirror.wrap = input.wrap || 'soft'; mirror.value = input.value;
    const minimum = Math.max(minHeight, parseFloat(style.minHeight) || 0);
    const cssMaximum = parseFloat(style.maxHeight);
    const maximum = Number.isFinite(cssMaximum) ? Math.min(maxHeight, cssMaximum) : maxHeight;
    return Math.max(minimum, Math.min(maximum, Math.ceil(mirror.scrollHeight + borderY)));
  }
  resize(input, preserve = update => update()) {
    const height = this.measure(input);
    if (height === null) return false;
    const next = `${height}px`;
    if (input.style.height === next) return false;
    const update = () => { input.style.height = next; };
    // The visible editor never collapses for measurement. Only an actual size
    // change needs to preserve the history position or follow the latest message.
    if (Math.abs(input.getBoundingClientRect().height - height) > COMPOSER_LAYOUT_CONFIG.tolerance) preserve(update);
    else update();
    return true;
  }
  destroy() { this.mirror?.remove(); this.mirror = null; }
}
