// Every palette keeps a dark background and changes shared interface tokens.
export const PALETTES = Object.freeze({
  coral: { name: 'Original', accent: '#ff8c84', hue: 230 },
  blue: { name: 'Ocean', accent: '#85baff', hue: 217 },
  violet: { name: 'Violet', accent: '#c0a4ff', hue: 265 },
  green: { name: 'Forest', accent: '#99d795', hue: 127 },
  slate: { name: 'Graphite', accent: '#c1cadb', hue: 221 },
});
const RETIRED_PALETTES = Object.freeze({teal:'green',gold:'coral',rose:'coral',ruby:'coral',ember:'coral',citrus:'coral',mint:'green',arctic:'blue',indigo:'violet',plum:'violet',sand:'coral'});
export const normalizePalette = key => typeof key==='string'&&Object.hasOwn(PALETTES,key)?key:typeof key==='string'&&Object.hasOwn(RETIRED_PALETTES,key)?RETIRED_PALETTES[key]:'coral';
export function paletteTokens(key) {
  const { accent, hue } = PALETTES[normalizePalette(key)];
  return { '--accent': accent, '--accent-soft': `${accent}18`, '--accent-text': accent,
    '--accent-border': `${accent}55`, '--accent-ink': '#14171e', '--accent-hover': `color-mix(in srgb, ${accent} 85%, white)`,
    '--bg': `hsl(${hue} 13% 7%)`, '--sidebar': `hsl(${hue} 13% 10%)`, '--panel': `hsl(${hue} 13% 10%)`,
    '--surface': `hsl(${hue} 14% 14%)`, '--surface-hover': `hsl(${hue} 14% 18%)`,
    '--input': `hsl(${hue} 13% 8%)`, '--composer': `hsl(${hue} 14% 12%)`, '--elevated': `hsl(${hue} 15% 17%)` };
}
export function applyPalette(key, root = document.documentElement) {
  const tokens = paletteTokens(key);
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
  root.dataset.palette = normalizePalette(key);
  const theme = root.ownerDocument?.querySelector('meta[name="theme-color"]');
  if (theme && theme.getAttribute('content') !== tokens['--bg']) theme.setAttribute('content', tokens['--bg']);
}
