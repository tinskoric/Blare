// theme driver: syncs tokens on preset change
import zune from './themes/zune.json';
import heartbreak from './themes/heartbreak.json';
import supermassive from './themes/supermassive.json';

export const THEMES = { zune, heartbreak, supermassive };
export const THEME_OPTIONS = Object.keys(THEMES).map((name) => ({ label: name, value: name }));

export const themeState = $state({
  name: 'zune',
  custom: { ...zune.colors }
});

const TOKENS = ['base', 'reserved', 'hover', 'muted', 'text', 'accent', 'alt-accent', 'disabled', 'error', 'warn', 'ok', 'info'];

// yiq luminance of a hex color, null when it is not a full hex
function yiqOf(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec((hex ?? '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
}

export const currentPalette = () =>
  (themeState.name === 'custom' ? themeState.custom : THEMES[themeState.name].colors);

export function applyTheme() {
  const c = currentPalette();
  const s = document.documentElement.style;
  for (const t of TOKENS) s.setProperty(`--ui-${t}`, c[t] ?? '');
  s.setProperty('--ui-selection', `color-mix(in srgb, ${c.accent ?? '#e50082'} 22%, transparent)`);

  const font = themeState.name === 'custom' ? null : THEMES[themeState.name]?.font;
  if (font) s.setProperty('--ui-font', font);

  // color-scheme wants light or dark, not the theme name
  const y = yiqOf(c.base);
  s.setProperty('color-scheme', y !== null && y > 135 ? 'light' : 'dark');
}
