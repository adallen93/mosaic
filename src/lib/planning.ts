import type { Goal, MosaicStore } from '../types';
import { addDays, addMonths, dayOfWeek, isMonthEnd, monthOf, weekStart } from './dateUtils';

export interface PlanOption {
  kind: 'week' | 'month';
  period: string;
  label: string;
}

export interface PlanSuggestions {
  /** The single suggestion on the main card, or null when nothing is needed. */
  main: PlanOption | null;
  /** Every other planning option. */
  list: PlanOption[];
}

export function isWeekPlanned(store: MosaicStore, week: string): boolean {
  return store.goals.some(g => g.period === week) || store.tasks.some(t => t.parkedWeek === week);
}

export function isMonthPlanned(store: MosaicStore, month: string): boolean {
  return store.goals.some(g => g.period === month);
}

const SATURDAY = 6;

export function planSuggestions(store: MosaicStore, today: string): PlanSuggestions {
  const dow = dayOfWeek(today);
  const monthEnd = isMonthEnd(today);
  const week = weekStart(today);
  const month = monthOf(today);
  const weekPlanned = isWeekPlanned(store, week);
  const monthPlanned = isMonthPlanned(store, month);
  const nextWeekPlanned = isWeekPlanned(store, addDays(week, 7));
  const nextMonthPlanned = isMonthPlanned(store, addMonths(month, 1));

  const name = (planned: boolean, start: string, revisit: string) => (planned ? revisit : start);

  const thisWeek: PlanOption = {
    kind: 'week', period: week,
    label: name(weekPlanned, dow <= 1 ? 'Plan this week' : 'Plan the rest of this week', "Adjust this week's plan"),
  };
  const thisMonth: PlanOption = {
    kind: 'month', period: month,
    label: name(monthPlanned, Number(today.slice(8)) <= 3 ? 'Plan this month' : 'Plan the rest of this month', "Adjust this month's plan"),
  };
  const nextWeek: PlanOption = {
    kind: 'week', period: addDays(week, 7),
    label: name(nextWeekPlanned, 'Plan next week', "Adjust next week's plan"),
  };
  const nextMonth: PlanOption = {
    kind: 'month', period: addMonths(month, 1),
    label: name(nextMonthPlanned, 'Plan next month', "Adjust next month's plan"),
  };

  const main =
    monthEnd && !nextMonthPlanned ? nextMonth
    : !weekPlanned && dow !== SATURDAY ? thisWeek
    : !monthPlanned && !monthEnd ? thisMonth
    : !nextWeekPlanned && (dow === SATURDAY || (weekPlanned && dow >= 4)) ? nextWeek
    : null;

  return { main, list: [thisWeek, thisMonth, nextWeek, nextMonth].filter(o => o !== main) };
}

/** The month to offer in the gray banner, or null. */
export function bannerMonth(store: MosaicStore, today: string): string | null {
  const next = addMonths(monthOf(today), 1);
  const show = isMonthEnd(today) && !isMonthPlanned(store, next) && !store.dismissedBanners.includes(next);
  return show ? next : null;
}

/** The week or month just before the one being planned. */
export function previousPeriod(period: string): string {
  return period.length === 10 ? addDays(period, -7) : addMonths(period, -1);
}

/** Goals from the period before `period` that are still open. */
export function openGoalsBefore(store: MosaicStore, period: string): Goal[] {
  const previous = previousPeriod(period);
  return store.goals.filter(g => g.period === previous && g.status === 'active');
}

/** Years whose goals can be set now: this one and, in December, the next. */
export function yearsToPlan(today: string): string[] {
  const year = today.slice(0, 4);
  return today.slice(5, 7) === '12' ? [year, String(Number(year) + 1)] : [year];
}
