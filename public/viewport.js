// One viewport owner for keyboard animation, browser chrome and orientation.
// Focus may disappear before the keyboard closes; geometry must not depend on it.
export const VIEWPORT_CONFIG = Object.freeze({ scaleTolerance: 0.02, compactOverlayHeight: 340, minDimension: 1, rootScrollTolerance: 1 });
const positive = value => Number.isFinite(value) && value >= VIEWPORT_CONFIG.minDimension;
const pixels = value => `${Math.round(value * 100) / 100}px`;

export function viewportFrame({ layoutHeight, visual, previous } = {}) {
  const layout = positive(layoutHeight) ? layoutHeight : null;
  if (visual && !positive(visual.height) && previous) return previous;
  // Some engines dispatch layout/visual resize events in different frames.
  // Never expand the app beyond the smaller valid viewport during that gap.
  const height = positive(visual?.height) ? layout ? Math.min(visual.height, layout) : visual.height : layout;
  if (!height) return previous || { height: '100dvh', top: '0px', visualHeight: '100dvh' };
  const scale = Number.isFinite(visual?.scale) ? visual.scale : 1;
  // Do not reflow a zoomed page to the smaller magnified viewport.
  const zoomed = Math.abs(scale - 1) > VIEWPORT_CONFIG.scaleTolerance;
  const rawTop = Number.isFinite(visual?.offsetTop) ? Math.max(0, visual.offsetTop) : 0;
  const top = zoomed ? 0 : Math.min(rawTop, layout ? Math.max(0, layout - height) : rawTop);
  return { height: zoomed ? '100dvh' : pixels(height), top: pixels(top), visualHeight: pixels(height) };
}

// Floating controls follow the visible area even when pinch zoom keeps the workspace full size.
export function overlayFrame({ layoutWidth, layoutHeight, visual, previous } = {}) {
  const size = (layout, measured, last) => {
    if (measured !== undefined && !positive(measured) && positive(last)) return last;
    if (!positive(layout)) return positive(measured) ? measured : last;
    return positive(measured) ? Math.min(layout, measured) : layout;
  };
  const width = size(layoutWidth, visual?.width, previous?.width);
  const height = size(layoutHeight, visual?.height, previous?.height);
  const offset = (value, layout, length) => Math.min(positive(layout) ? Math.max(0, layout - length) : Infinity, Number.isFinite(value) ? Math.max(0, value) : 0);
  return { left: offset(visual?.offsetLeft, layoutWidth, width), top: offset(visual?.offsetTop, layoutHeight, height), width, height };
}

// The same usable rectangle constrains anchored menus on either side of a cutout.
export function overlayBounds(win, edge) {
  const { left, top, width, height } = overlayFrame({ layoutWidth: win.innerWidth, layoutHeight: win.innerHeight, visual: win.visualViewport });
  const style = win.getComputedStyle(win.document.documentElement);
  const inset = side => Math.max(0, parseFloat(style.getPropertyValue(`--settings-safe-${side}`)) || 0);
  const x = Math.min((width - 1) / 2, edge + Math.max(inset('left'), inset('right')));
  const y = Math.min((height - 1) / 2, edge + inset('top'));
  const bottom = Math.min((height - 1) / 2, edge + inset('bottom'));
  return { left: left + x, top: top + y, width: width - 2 * x, height: height - y - bottom };
}

export class ViewportLayout {
  constructor({ window: win = window, document: doc = win.document, onLayout = () => {} } = {}) {
    this.win = win; this.doc = doc; this.onLayout = onLayout; this.pending = null; this.last = null;
    this.controller = new win.AbortController(); const signal = this.controller.signal;
    const schedule = () => this.schedule();
    for (const event of ['resize', 'scroll', 'orientationchange', 'pageshow']) win.addEventListener(event, schedule, { passive: true, signal });
    for (const event of ['resize', 'scroll']) win.visualViewport?.addEventListener(event, schedule, { passive: true, signal });
    for (const event of ['focusin', 'focusout']) doc.addEventListener(event, schedule, { signal });
    this.sync();
  }
  schedule() {
    if (this.pending !== null) return;
    this.pending = this.win.requestAnimationFrame(() => { this.pending = null; this.sync(); });
  }
  sync() {
    // Safari can scroll the document itself to a focused editor even though
    // Nexus owns fixed geometry and all content scrolls in inner panels.
    // Repair only that root displacement; pinch zoom and panel scrolling remain native.
    const scale = this.win.visualViewport?.scale || 1, root = this.doc.scrollingElement;
    if (Math.abs(scale - 1) <= VIEWPORT_CONFIG.scaleTolerance && [this.win.scrollX,this.win.scrollY,root?.scrollTop,root?.scrollLeft].some(value => Math.abs(value || 0) > VIEWPORT_CONFIG.rootScrollTolerance)) {
      this.win.scrollTo?.(0,0);
      if (root) { root.scrollTop = 0; root.scrollLeft = 0; }
    }
    const frame = viewportFrame({ layoutHeight: this.win.innerHeight, visual: this.win.visualViewport, previous: this.last });
    const overlay = overlayFrame({ layoutWidth: this.win.innerWidth, layoutHeight: this.win.innerHeight, visual: this.win.visualViewport, previous: this.overlay });
    this.overlay = overlay;
    let changed = false;
    for (const [name, value] of [
      ['--visual-height', frame.visualHeight], ['--visual-top', frame.top], ['--viewport-height', frame.height],
      ['--overlay-left', pixels(overlay.left)], ['--overlay-top', pixels(overlay.top)],
      ['--overlay-width', positive(overlay.width) ? pixels(overlay.width) : '100vw'],
      ['--overlay-height', positive(overlay.height) ? pixels(overlay.height) : '100dvh']
    ]) {
      if (this.doc.documentElement.style.getPropertyValue(name) === value) continue;
      this.doc.documentElement.style.setProperty(name, value); changed = true;
    }
    this.doc.documentElement.toggleAttribute?.('data-compact-overlay', overlay.height <= VIEWPORT_CONFIG.compactOverlayHeight);
    this.last = frame;
    if (changed) this.onLayout(frame);
  }
  destroy() { this.controller.abort(); if (this.pending !== null) this.win.cancelAnimationFrame(this.pending); this.pending = null; }
}
