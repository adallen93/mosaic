// What the pop-out menus offer. Each builder describes one thing to choose; Menu.tsx draws it.
import type { Goal, MosaicStore } from '../types';
import { areaById, areaOf, shortName } from './selectors';
import { doByOptions, openDoByOptions } from './doBy';
import { formatMinutes, formatMonthDay, formatPeriod, levelOf } from './dateUtils';

export interface Choice {
  key: string;
  label: string;
  sub?: string;
  color?: string;
  on?: boolean;
  pick: () => void;
}

export interface Detail {
  label: string;
  /** The current choice in words. */
  value?: string;
  color?: string;
  choices: Choice[];
  /** Offered once something is chosen. */
  clear?: Choice;
  /** Adds an "Other" row for typing minutes. */
  setMinutes?: (min: number) => void;
}

export function areaDetail(store: MosaicStore, value: string, onPick: (id: string) => void): Detail {
  const area = areaById(store, value);
  return {
    label: 'Area',
    value: shortName(area),
    color: area.color,
    // An archived area still shows on the items that use it.
    choices: store.areas.filter(a => !a.archived || a.id === value)
      .map(a => ({ key: a.id, label: a.name, color: a.color, on: a.id === value, pick: () => onPick(a.id) })),
  };
}

/** An optional link to a goal. `withPeriod` says what each goal is for, when they differ. */
export function goalDetail(store: MosaicStore, label: string, goals: Goal[], value: string | undefined, onPick: (id: string | undefined) => void, withPeriod = false): Detail {
  return {
    label,
    value: goals.find(g => g.id === value)?.title,
    choices: goals.map(g => ({
      key: g.id, label: g.title, sub: withPeriod ? formatPeriod(g.period) : undefined,
      color: areaOf(store, g).color, on: g.id === value, pick: () => onPick(g.id),
    })),
    clear: { key: 'none', label: 'No link', pick: () => onPick(undefined) },
  };
}

export function doByDetail(period: string, today: string, value: string | undefined, onPick: (end: string | undefined) => void): Detail {
  const long = levelOf(period) === 'year' || levelOf(period) === 'quarter';
  return {
    label: 'Do by',
    value: doByOptions(period).find(o => o.end === value)?.label,
    choices: openDoByOptions(period, today, value).map(o => ({
      key: o.end, label: o.label, sub: long ? `through ${formatMonthDay(o.end)}` : undefined,
      on: o.end === value, pick: () => onPick(o.end),
    })),
    clear: { key: 'none', label: 'No date', pick: () => onPick(undefined) },
  };
}

export function minutesDetail(label: string, value: number | undefined, onPick: (min: number | undefined) => void): Detail {
  return {
    label,
    value: value === undefined ? undefined : formatMinutes(value),
    choices: [15, 30, 60, 120].map(min => ({ key: String(min), label: formatMinutes(min), on: min === value, pick: () => onPick(min) })),
    clear: { key: 'none', label: 'No time', pick: () => onPick(undefined) },
    setMinutes: onPick,
  };
}
