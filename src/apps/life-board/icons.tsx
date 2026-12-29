import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number };
const svg = (size: number, strokeWidth: number, p: SVGProps<SVGSVGElement>): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  ...p,
});

export const MoonIcon = ({ size = 20, strokeWidth = 2, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
);
export const ChevronDownIcon = ({ size = 16, strokeWidth = 2.4, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M6 9l6 6 6-6" /></svg>
);
export const ChevronUpIcon = ({ size = 16, strokeWidth = 2.4, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M6 15l6-6 6 6" /></svg>
);
export const FitIcon = ({ size = 22, strokeWidth = 2, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
);
export const PlusIcon = ({ size = 24, strokeWidth = 2.4, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M12 5v14M5 12h14" /></svg>
);
/** Small "lines" mark shown after the title of an item that has notes. */
export const NotesIcon = ({ size = 13, strokeWidth = 2.4, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M5 6h14M5 12h14M5 18h9" /></svg>
);
/** Fork mark for either/or items. */
export const OrIcon = ({ size = 13, strokeWidth = 2.4, ...p }: P) => (
  <svg {...svg(size, strokeWidth, p)}><path d="M12 3v6M12 9c0 4-6 4-6 10M12 9c0 4 6 4 6 10" /></svg>
);
