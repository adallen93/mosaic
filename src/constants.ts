import type { Area } from './types';

/** Jewel tones, each with the brighter color it replaced. */
const JEWELS = [
  ['#1E4E8C', '#3b82f6'], // sapphire
  ['#B87314', '#f59e0b'], // topaz
  ['#146B52', '#10b981'], // emerald
  ['#9E2A47', '#ec4899'], // garnet
  ['#5E3A8C', '#8b5cf6'], // amethyst
  ['#0F6E78', '#14b8a6'], // peacock
  ['#A8891A', '#eab308'], // citrine
  ['#3F3F9E', '#6366f1'], // tanzanite
  ['#B4531F', '#f97316'], // fire opal
  ['#3A8FA3', '#06b6d4'], // aquamarine
  ['#8A2F78', '#a855f7'], // rhodolite
];

export const AREA_COLORS = JEWELS.map(([color]) => color);

/** Data saved before the jewel tones keeps its areas but takes the matching new color. */
export function currentColor(saved: string): string {
  return JEWELS.find(([, old]) => old === saved)?.[0] ?? saved;
}

/** Tasks and goals with no tag. */
export const UNTAGGED: Area = { id: '', name: 'Untagged', color: '#78716c' };

export const MIN_AREAS = 3;
export const MAX_AREAS = 5;

export function defaultAreas(): Area[] {
  return [
    { id: 'work', name: 'Work', color: '#1E4E8C' },
    { id: 'family', name: 'Family', color: '#B87314' },
    { id: 'personal', name: 'Spiritual/Personal/Health', color: '#146B52' },
    { id: 'community', name: 'Community/Church/Service', color: '#9E2A47' },
    { id: 'learning', name: 'Learning', color: '#5E3A8C' },
  ];
}
