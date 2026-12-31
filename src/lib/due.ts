// Goals with a do-by date inside the time being planned, offered as something to plan.
import type { Goal, GoalLevel, MosaicStore } from '../types';
import { daysOfPeriod, levelOf, periodOf, shiftPeriod } from './dateUtils';
import { goalProgress, periodCovers } from './selectors';

export interface DueGoal {
  goal: Goal;
  /** What the new goal or task should link to: the goal, or the one step already planned beneath it. */
  linkTo: Goal;
}

const RANK: Record<GoalLevel, number> = { week: 1, month: 2, quarter: 3, year: 4, long: 5 };

function isUnder(store: MosaicStore, item: { parentId?: string }, goalId: string): boolean {
  const seen = new Set<string>();
  for (let id = item.parentId; id && !seen.has(id); id = store.goals.find(g => g.id === id)?.parentId) {
    if (id === goalId) return true;
    seen.add(id);
  }
  return false;
}

function findDue(
  store: MosaicStore,
  today: string,
  plan: { from: string; to: string; rank: number; planned: { parentId?: string }[]; holds: (g: Goal) => boolean },
): DueGoal[] {
  const { from, to, rank, planned, holds } = plan;
  const due = store.goals.filter(g =>
    g.status === 'active' && RANK[g.level] > rank
    // What has already passed belongs to the Overdue card.
    && g.doBy !== undefined && g.doBy >= from && g.doBy <= to && g.doBy >= today
    && !planned.some(p => isUnder(store, p, g.id))
    && goalProgress(store, g, today).value !== 1);
  return due
    // Planning the closest step covers the goals above it.
    .filter(g => !due.some(other => isUnder(store, other, g.id)))
    .sort((a, b) => a.doBy!.localeCompare(b.doBy!))
    .map(goal => {
      const steps = store.goals.filter(g => g.status === 'active' && RANK[g.level] > rank && holds(g) && isUnder(store, g, goal.id));
      const nearest = Math.min(...steps.map(g => RANK[g.level]));
      const closest = steps.filter(g => RANK[g.level] === nearest);
      return { goal, linkTo: closest.length === 1 ? closest[0] : goal };
    });
}

/** Longer-range goals due within a week, month or quarter that nothing planned for it is linked to yet. */
export function dueInPeriod(store: MosaicStore, period: string, today: string): DueGoal[] {
  return findDue(store, today, {
    ...daysOfPeriod(period),
    rank: RANK[levelOf(period)],
    planned: store.goals.filter(g => g.period === period),
    holds: g => periodCovers(g.period, period),
  });
}

/** Long-term goals whose rough year has come by `year`, unless that year or the one before already has the goal to finish it. */
export function longTermDue(store: MosaicStore, year: string): Goal[] {
  const before = shiftPeriod(year, -1);
  const taken = (id: string) => store.goals.some(g => g.finishes && g.parentId === id && (
    (g.period === year && g.status !== 'retired')
    // Still open from last year, so planning offers to bring it along instead.
    || (g.period === before && g.status === 'active')));
  return store.goals.filter(g => g.level === 'long' && g.status === 'active' && Number(g.around ?? Infinity) <= Number(year) && !taken(g.id));
}

/** Goals due today that none of today's tasks are linked to. */
export function dueToday(store: MosaicStore, today: string): DueGoal[] {
  return findDue(store, today, {
    from: today,
    to: today,
    rank: 0,
    planned: store.tasks.filter(t => t.date === today || t.doneDate === today),
    holds: g => g.period === periodOf(g.level, today),
  });
}
