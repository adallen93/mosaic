import { UNTAGGED } from '../constants';

/** An area color lit up but still saturated, so dots, outlines and thin bars show on the dark cards. */
export function tint(color: string): string {
  // Boosting a gray would turn it into a color.
  if (color === UNTAGGED.color) return '#a8a29e';
  return `oklch(from ${color} max(l, 0.62) max(c, 0.12) h)`;
}

/** Light or dark text, whichever reads better on `color`. */
export function inkOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  // Above this luminance, near-black has more contrast than near-white.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0c0a09' : '#f5f5f4';
}
