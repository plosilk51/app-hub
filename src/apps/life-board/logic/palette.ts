import type { ColorId } from '../types';

/**
 * Light-mode colours for drawing the board outside the DOM (the picture sent to Google Docs).
 * Mirrors lb.css (--lb-gf / --lb-gt / --lb-gl / --lb-tl) and the core tokens; keep them in step.
 */
export const PAGE = { bg: '#FAF9F5', text: '#141413', line: '#B4B0A4', boxFill: '#262522', boxText: '#F5F3EC' };

export const SWATCH: Record<ColorId, { gf: string; gt: string; gl: string; tl: string }> = {
  none: { gf: '#141413', gt: '#FAF9F5', gl: '#FAF9F5', tl: '#141413' },
  clay: { gf: '#8F3E1F', gt: '#FBEDE6', gl: '#D97757', tl: '#B9552F' },
  ochre: { gf: '#6E5418', gt: '#F7EDD5', gl: '#D0A64D', tl: '#A97C2B' },
  sage: { gf: '#3B5530', gt: '#E9F0E2', gl: '#8FB07D', tl: '#4D6B3F' },
  sky: { gf: '#2F4D66', gt: '#E3ECF4', gl: '#7FA2C1', tl: '#4C6F8D' },
  plum: { gf: '#5E3B57', gt: '#F2E6EF', gl: '#B48AA8', tl: '#83577A' },
};
