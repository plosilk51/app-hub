/**
 * Design tokens. Mirrored as CSS variables in tokens.css — keep both in sync.
 * Prefer the CSS variables in styles; use these constants only where JS needs a value
 * (e.g. canvas/SVG drawing, manifest accentColor defaults).
 */
export const colors = {
  bg: '#FAF9F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F0EEE6',
  border: '#E8E6DC',
  text: '#141413',
  textSecondary: '#5E5D59',
  accent: '#B9552F',
  success: '#4D6B3F',
} as const;

export const radii = { sm: 14, md: 16, lg: 20 } as const;

export const fonts = {
  serif: "'Source Serif 4', Georgia, 'Times New Roman', serif",
  sans: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as const;

/** Maximum duration for feedback animations, in ms. */
export const FEEDBACK_MS = 150;

/** Minimum touch target size, in px. */
export const TOUCH_TARGET = 48;
