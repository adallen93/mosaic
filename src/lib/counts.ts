// Goals that track a number, like 25 books. What's added is saved on the goal it was added to; totals are
// worked out by gathering everything linked beneath, so one addition reaches every goal above it once.
import type { CountEntry, Goal, MosaicStore } from '../types';
import { periodOf } from './dateUtils';

const find = (store: MosaicStore, id: string | undefined) => (id ? store.goals.find(g => g.id === id) : undefined);
export const sameUnit = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What a goal counts: its own unit, or the one of the goal it is linked to unless that is turned off. */
export function unitOf(store: MosaicStore, goal: Goal | undefined, seen: string[] = []): string | undefined {
  if (!goal || seen.includes(goal.id)) return undefined;
  if (goal.unit) return goal.unit;
  return goal.separate ? undefined : unitOf(store, find(store, goal.parentId), [...seen, goal.id]);
}

/** Whether what a goal counts also counts for the goal it is linked to. */
export function countsUp(store: MosaicStore, goal: Goal): boolean {
  const unit = unitOf(store, goal);
  const above = unitOf(store, find(store, goal.parentId));
  return !goal.separate && unit !== undefined && above !== undefined && sameUnit(unit, above);
}

export interface Counted extends CountEntry {
  /** The task or linked goal it came from. Left out when added to this goal directly. */
  from?: string;
  /** Comes from a finished task, so it can only be changed there. */
  task?: boolean;
}

/** Everything counted by a goal and the goals that count toward it, newest first. */
export function countEntries(store: MosaicStore, goal: Goal): Counted[] {
  // By id, because a goal keeps a copy of what a linked goal added when that one moves away.
  const found = new Map<string, Counted>();
  const seen = new Set<string>();
  const visit = (g: Goal) => {
    if (seen.has(g.id)) return;
    seen.add(g.id);
    for (const e of g.entries ?? []) if (!found.has(e.id)) found.set(e.id, g === goal ? e : { ...e, from: g.title });
    for (const t of store.tasks) {
      if (t.doneDate && t.counts?.goalId === g.id) found.set(t.id, { id: t.id, date: t.doneDate, amount: t.counts.amount, from: t.title, task: true });
    }
    store.goals.filter(c => c.parentId === g.id && countsUp(store, c)).forEach(visit);
  };
  visit(goal);
  return [...found.values()].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

export interface Count {
  unit: string;
  target?: number;
  total: number;
}

/** A goal's running count, or null when it doesn't track one. */
export function countOf(store: MosaicStore, goal: Goal): Count | null {
  const unit = unitOf(store, goal);
  if (!unit) return null;
  return { unit, target: goal.target, total: countEntries(store, goal).reduce((sum, e) => sum + e.amount, 0) };
}

/** Open goals from the periods `day` is in that a task can count toward. */
export function countableGoals(store: MosaicStore, day: string, currentId?: string): Goal[] {
  const order = ['week', 'month', 'quarter', 'year'];
  return store.goals
    .filter(g => unitOf(store, g) && (g.id === currentId || (g.status === 'active' && g.period === periodOf(g.level, day))))
    .sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}

// ---- Words ----

export function formatNumber(n: number): string {
  return Number(n.toFixed(2)).toLocaleString('en-US');
}

/** 'books' -> 'book' for one of them. Anything it doesn't recognize is left alone. */
function singular(unit: string): string {
  if (/^movies$/i.test(unit)) return unit.slice(0, -1);
  if (/ies$/i.test(unit)) return `${unit.slice(0, -3)}y`;
  if (/(x|ch|sh|ss)es$/i.test(unit)) return unit.slice(0, -2);
  return /[^sui]s$/i.test(unit) ? unit.slice(0, -1) : unit;
}

/** What a goal is set to count, or undefined. `above` is the unit of the goal it is linked to. */
export function countLabel(fields: Pick<Goal, 'unit' | 'target' | 'separate'>, above: string | undefined): string | undefined {
  const unit = fields.unit ?? (fields.separate ? undefined : above);
  if (!unit) return undefined;
  return fields.target === undefined ? unit : formatAmount(fields.target, unit);
}

export function formatAmount(n: number, unit: string): string {
  return `${formatNumber(n)} ${n === 1 ? singular(unit) : unit}`;
}

/** '7 of 25 books', or '7 books' without a target. */
export function formatCount({ total, target, unit }: Count): string {
  return target === undefined ? formatAmount(total, unit) : `${formatNumber(total)} of ${formatAmount(target, unit)}`;
}
