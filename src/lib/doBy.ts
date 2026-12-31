import type { Goal, MosaicStore } from '../types';
import { addDays, formatDisplayDate, formatMonthDay, getDaysInMonth, levelOf, monthsOfPeriod, parseDate, periodOf, shiftPeriod, weekEnd, weekStart } from './dateUtils';
import { goalProgress } from './selectors';

export interface DoByOption {
  /** The last day of the quarter, month, week or day. */
  end: string;
  label: string;
  /** The goal period this belongs to. */
  period: string;
}

const weekday = (date: string) => parseDate(date).toLocaleDateString('en-US', { weekday: 'short' });
const shortMonth = (date: string) => parseDate(date).toLocaleDateString('en-US', { month: 'short' });

/** Quarters of a year, months of a quarter, weeks of a month (cut to fit it), or days of a week. */
export function doByOptions(period: string): DoByOption[] {
  const level = levelOf(period);
  // A rough year is all a long-term goal has.
  if (level === 'long') return [];
  if (level === 'year') {
    return ['03-31', '06-30', '09-30', '12-31'].map((end, i) => ({ end: `${period}-${end}`, label: `Q${i + 1}`, period }));
  }
  if (level === 'quarter') {
    return monthsOfPeriod(period).map(m => ({ end: getDaysInMonth(m).at(-1)!, label: shortMonth(m), period }));
  }
  if (level === 'week') {
    return Array.from({ length: 7 }, (_, i) => addDays(period, i)).map(end => ({ end, label: weekday(end), period }));
  }
  const days = getDaysInMonth(period);
  const last = days[days.length - 1];
  const options: DoByOption[] = [];
  for (let start = days[0]; start <= last; start = addDays(options[options.length - 1].end, 1)) {
    const end = weekEnd(weekStart(start)) < last ? weekEnd(weekStart(start)) : last;
    options.push({ end, label: start === end ? formatMonthDay(start) : `${formatMonthDay(start)} – ${Number(end.slice(8))}`, period });
  }
  return options;
}

/** Options that haven't ended, plus the one already chosen. */
export function openDoByOptions(period: string, today: string, chosen?: string): DoByOption[] {
  return doByOptions(period).filter(o => o.end >= today || o.end === chosen);
}

/** 'by Q3', 'by Nov', 'by Dec 12' or 'by Thu'. In full, 'by Q3 2026' or 'by Thu, Dec 31', for use outside its period. */
export function formatDoBy(goal: Goal, full = false): string | null {
  if (!goal.doBy) return null;
  if (goal.level === 'year') return `by Q${Math.ceil(Number(goal.doBy.slice(5, 7)) / 3)}${full ? ` ${goal.period}` : ''}`;
  if (goal.level === 'quarter') return `by ${shortMonth(goal.doBy)}${full ? ` ${goal.doBy.slice(0, 4)}` : ''}`;
  if (goal.level === 'month') return `by ${formatMonthDay(goal.doBy)}`;
  return `by ${full ? formatDisplayDate(goal.doBy) : weekday(goal.doBy)}`;
}

/** Open goals whose chosen quarter, month, week or day has ended. Goals without one are never here. */
export function overdueGoals(store: MosaicStore, today: string): Goal[] {
  return store.goals
    .filter(g => g.status === 'active' && g.doBy !== undefined && g.doBy < today && goalProgress(store, g, today).value !== 1)
    .sort((a, b) => a.doBy!.localeCompare(b.doBy!));
}

/** New dates for an overdue goal: what's left of its period (or the current one), then the next period. */
export function rescheduleOptions(goal: Goal, today: string): DoByOption[] {
  const current = periodOf(goal.level, today);
  const base = goal.period > current ? goal.period : current;
  const next = shiftPeriod(base, 1);
  const later = doByOptions(next).map(o => ({
    ...o,
    label: goal.level === 'year' ? `${o.label} ${next}` : goal.level === 'week' ? formatDisplayDate(o.end) : o.label,
  }));
  return [...openDoByOptions(base, today), ...later];
}
