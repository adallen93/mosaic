// What the pop-out menus offer. Each builder describes one thing to choose; Menu.tsx draws it.
import type { ReactNode } from 'react';
import type { Goal, GoalLevel, MosaicStore } from '../types';
import { asksAmount, countOf, formatAmount, formatCount, quickAmounts, unitOf } from './counts';
import { areaById, areaOf, shortName } from './selectors';
import { doByOptions, openDoByOptions } from './doBy';
import { formatMinutes, formatMonthDay, formatPeriod, levelOf } from './dateUtils';

export interface Choice {
  key: string;
  label: string;
  sub?: string;
  /** Heading it is listed under. */
  group?: string;
  color?: string;
  on?: boolean;
  pick: () => void;
  /** Asks for a number before it is picked. */
  ask?: Ask;
}

export interface Ask {
  label: string;
  unit: string;
  /** Offered beside typing one. */
  amounts?: number[];
  pick: (n: number) => void;
}

export interface Detail {
  label: string;
  /** The current choice in words. */
  value?: string;
  color?: string;
  choices: Choice[];
  /** Offered once something is chosen. */
  clear?: Choice;
  /** Adds an "Other" row for typing a number. */
  other?: { unit: string; whole?: boolean; pick: (n: number) => void };
  /** Shown instead of the choices, for anything a list can't do. */
  page?: (props: { onBack?: () => void; close: () => void }) => ReactNode;
}

const GROUPS: Record<GoalLevel, string> = { year: 'Yearly', quarter: 'Quarterly', month: 'Monthly', week: 'Weekly' };

export function areaDetail(store: MosaicStore, value: string, onPick: (id: string) => void): Detail {
  const area = areaById(store, value);
  return {
    label: 'Tag',
    value: area.id ? shortName(area) : undefined,
    color: area.id ? area.color : undefined,
    // An archived area still shows on the items that use it.
    choices: store.areas.filter(a => !a.archived || a.id === value)
      .map(a => ({ key: a.id, label: a.name, color: a.color, on: a.id === value, pick: () => onPick(a.id) })),
    clear: { key: 'none', label: 'No tag', pick: () => onPick('') },
  };
}

/** An optional link to a goal. `grouped` puts goals of each kind and period under their own heading. */
export function goalDetail(store: MosaicStore, label: string, goals: Goal[], value: string | undefined, onPick: (id: string | undefined) => void, grouped = false): Detail {
  return {
    label,
    value: goals.find(g => g.id === value)?.title,
    choices: goals.map(g => ({
      key: g.id, label: g.title, group: grouped ? `${GROUPS[g.level]} · ${formatPeriod(g.period)}` : undefined,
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
    other: { unit: 'minutes', whole: true, pick: onPick },
  };
}

export function amountDetail(label: string, unit: string, value: number | undefined, amounts: number[], onPick: (n: number) => void): Detail {
  return {
    label,
    value: value === undefined ? undefined : formatAmount(value, unit),
    choices: amounts.map(n => ({ key: String(n), label: formatAmount(n, unit), on: value === undefined ? undefined : n === value, pick: () => onPick(n) })),
    other: { unit, pick: onPick },
  };
}

/** Which goal finishing a task adds to, and how much. */
export function countTowardDetail(store: MosaicStore, goals: Goal[], value: string | undefined, onPick: (id: string | undefined, amount?: number) => void): Detail {
  const detail = goalDetail(store, 'Count toward', goals, value, onPick, true);
  return {
    ...detail,
    choices: detail.choices.map((c, i) => {
      const count = countOf(store, goals[i]);
      const ask = asksAmount(store, goals[i])
        ? { label: 'How many', unit: unitOf(store, goals[i])!, amounts: quickAmounts(store, goals[i]), pick: (n: number) => onPick(c.key, n) }
        : undefined;
      return { ...c, sub: count ? formatCount(count) : undefined, ask };
    }),
    clear: { key: 'none', label: "Don't count it", pick: () => onPick(undefined) },
  };
}
