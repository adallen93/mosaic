// Dates are local 'YYYY-MM-DD' strings, months are 'YYYY-MM', quarters are 'YYYY-Q4', and a week is
// named by its Sunday.
import type { GoalLevel } from '../types';

export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayString(): string {
  return formatDate(new Date());
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d ?? 1);
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return formatDate(d);
}

/** Whole calendar days from `a` to `b`. Rounding absorbs 23- and 25-hour days. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000);
}

export function dayOfWeek(s: string): number {
  return parseDate(s).getDay();
}

export function weekStart(s: string): string {
  return addDays(s, -dayOfWeek(s));
}

export function weekEnd(week: string): string {
  return addDays(week, 6);
}

export function monthOf(s: string): string {
  return s.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const d = parseDate(month);
  d.setMonth(d.getMonth() + n);
  return monthOf(formatDate(d));
}

/** The one or two months a week touches. */
export function monthsOfWeek(week: string): string[] {
  const first = monthOf(week);
  const last = monthOf(weekEnd(week));
  return first === last ? [first] : [first, last];
}

export function getDaysInMonth(month: string): string[] {
  const days: string[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  return days;
}

/** True during the last 7 days of the month. */
export function isMonthEnd(s: string): boolean {
  return monthOf(addDays(s, 7)) !== monthOf(s);
}

export function quarterMonths(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const first = Math.floor((m - 1) / 3) * 3 + 1;
  return [0, 1, 2].map(i => `${y}-${String(first + i).padStart(2, '0')}`);
}

export function quarterOf(s: string): string {
  return `${s.slice(0, 4)}-Q${Math.ceil(Number(s.slice(5, 7)) / 3)}`;
}

// ---- Periods: the year, quarter, month or week a goal is for ----

/** The one period every long-term goal shares. */
export const LONG_TERM = 'long-term';

export function levelOf(period: string): GoalLevel {
  if (period === LONG_TERM) return 'long';
  if (period.length === 4) return 'year';
  if (period.length === 10) return 'week';
  return period[5] === 'Q' ? 'quarter' : 'month';
}

/** The period of this level that a day is in. */
export function periodOf(level: GoalLevel, day: string): string {
  if (level === 'long') return LONG_TERM;
  if (level === 'year') return day.slice(0, 4);
  if (level === 'quarter') return quarterOf(day);
  return level === 'month' ? monthOf(day) : weekStart(day);
}

/** The period `n` steps later, or earlier when negative. */
export function shiftPeriod(period: string, n: number): string {
  switch (levelOf(period)) {
    case 'long': return period;
    case 'year': return String(Number(period) + n);
    case 'quarter': return quarterOf(addMonths(monthsOfPeriod(period)[0], n * 3));
    case 'month': return addMonths(period, n);
    case 'week': return addDays(period, n * 7);
  }
}

/** Every month a period touches. Long-term has none of its own. */
export function monthsOfPeriod(period: string): string[] {
  switch (levelOf(period)) {
    case 'long': return [];
    case 'year': return yearMonths(period);
    case 'quarter': return quarterMonths(`${period.slice(0, 4)}-${String(Number(period[6]) * 3).padStart(2, '0')}`);
    case 'month': return [period];
    case 'week': return monthsOfWeek(period);
  }
}

/** First and last day, for comparing dates. A month's last day is always written as the 31st. */
export function daysOfPeriod(period: string): { from: string; to: string } {
  if (levelOf(period) === 'week') return { from: period, to: weekEnd(period) };
  const months = monthsOfPeriod(period);
  return { from: `${months[0]}-01`, to: `${months[months.length - 1]}-31` };
}

export function yearMonths(month: string): string[] {
  const year = month.slice(0, 4);
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

export function formatDisplayDate(s: string): string {
  return parseDate(s).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatMonthDay(s: string): string {
  return parseDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatLongDate(s: string): string {
  return parseDate(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

export function formatMonthYear(month: string): string {
  return parseDate(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortMonth(month: string): string {
  return parseDate(month).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function monthName(month: string): string {
  return parseDate(month).toLocaleDateString('en-US', { month: 'long' });
}

export function formatWeek(week: string): string {
  const opts = { month: 'short', day: 'numeric' } as const;
  const end = weekEnd(week);
  const from = parseDate(week).toLocaleDateString('en-US', opts);
  const to = monthOf(week) === monthOf(end)
    ? String(parseDate(end).getDate())
    : parseDate(end).toLocaleDateString('en-US', opts);
  return `${from} – ${to}`;
}

export function formatPeriod(period: string): string {
  switch (levelOf(period)) {
    case 'long': return 'Long-term';
    case 'year': return period;
    case 'quarter': return `${period.slice(5)} ${period.slice(0, 4)}`;
    case 'month': return formatMonthYear(period);
    case 'week': return formatWeek(period);
  }
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h}h ${min % 60}m` : `${h}h`;
}
