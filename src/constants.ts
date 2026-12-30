import type { Area } from './types';

/** Habitat's palette, without red. */
export const AREA_COLORS = [
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#10b981', // emerald
  '#ec4899', // pink
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#eab308', // yellow
  '#6366f1', // indigo
  '#f97316', // orange
  '#06b6d4', // cyan
  '#a855f7', // purple
];

export const MIN_AREAS = 3;
export const MAX_AREAS = 5;

export function defaultAreas(): Area[] {
  return [
    { id: 'work', name: 'Work', color: '#3b82f6' },
    { id: 'family', name: 'Family', color: '#f59e0b' },
    { id: 'personal', name: 'Spiritual/Personal/Health', color: '#10b981' },
    { id: 'community', name: 'Community/Church/Service', color: '#ec4899' },
    { id: 'learning', name: 'Learning', color: '#8b5cf6' },
  ];
}
