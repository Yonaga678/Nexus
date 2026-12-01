// Both modes share the original Nexus accent. Layout is a separate preference.
export const COLOR_MODES = Object.freeze({
  dark: Object.freeze({ name: 'Dark mode', background: 'hsl(230 13% 7%)' }),
  light: Object.freeze({ name: 'Light mode', background: '#f5f6fa' }),
});

export function normalizeColorMode(value) {
  return value === 'light' ? 'light' : 'dark';
}

export function applyColorMode(value, root = document.documentElement) {
  const mode = normalizeColorMode(value);
  if (root.dataset.colorMode !== mode) root.dataset.colorMode = mode;
  const themeColor = root.ownerDocument?.querySelector('meta[name="theme-color"]');
  const colorScheme = root.ownerDocument?.querySelector('meta[name="color-scheme"]');
  if (themeColor && themeColor.getAttribute('content') !== COLOR_MODES[mode].background) {
    themeColor.setAttribute('content', COLOR_MODES[mode].background);
  }
  if (colorScheme && colorScheme.getAttribute('content') !== mode) {
    colorScheme.setAttribute('content', mode);
  }
}
