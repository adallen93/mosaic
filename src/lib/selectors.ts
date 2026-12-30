import type { Area, Goal, GoalLevel, MosaicStore, Task } from '../types';
import { daysBetween, addDays, levelOf, monthsOfPeriod, weekStart } from './dateUtils';

export const ROLL_DAYS = 7;

const UNKNOWN_AREA: Area = { id: '', name: 'Other', color: '#78716c' };

type Linked = Pick<Goal | Task, 'areaId' | 'parentId'>;

/** A linked item takes its area from its parent, recursively. */
export function resolveAreaId(store: MosaicStore, item: Linked): string {
  const seen = new Set<string>();
  let current = item;
  while (current.parentId && !seen.has(current.parentId)) {
    seen.add(current.parentId);
    const parent = store.goals.find(g => g.id === current.parentId);
    if (!parent) break;
    current = parent;
  }
  return current.areaId;
}

export function areaById(store: MosaicStore, id: string): Area {
  return store.areas.find(a => a.id === id) ?? UNKNOWN_AREA;
}

export function areaOf(store: MosaicStore, item: Linked): Area {
  return areaById(store, resolveAreaId(store, item));
}

export function activeAreas(store: MosaicStore): Area[] {
  return store.areas.filter(a => !a.archived);
}

/** 'Spiritual/Personal/Health' -> 'Spiritual', for tight spaces. */
export function shortName(area: Area): string {
  return area.name.split('/')[0].trim();
}

// ---- Task stages ----

/**
 * done; dismissed ("let go"); today; around (1-7 days old); parked (this week's parking lot or a
 * later one's); waiting (last week's unpulled items, offered while planning); faded.
 */
export type TaskStage = 'done' | 'dismissed' | 'today' | 'around' | 'parked' | 'waiting' | 'faded';

export function taskStage(task: Task, today: string): TaskStage {
  if (task.doneDate) return 'done';
  if (task.dismissed) return 'dismissed';
  if (task.date) {
    const age = daysBetween(task.date, today);
    if (age <= 0) return 'today';
    return age <= ROLL_DAYS ? 'around' : 'faded';
  }
  const week = weekStart(today);
  if (!task.parkedWeek) return 'faded';
  if (task.parkedWeek >= week) return 'parked';
  return task.parkedWeek === addDays(week, -7) ? 'waiting' : 'faded';
}

export function tasksInStage(store: MosaicStore, stage: TaskStage, today: string): Task[] {
  return store.tasks.filter(t => taskStage(t, today) === stage);
}

/** Today's list: open tasks for today plus everything done today. Checking off doesn't reorder it. */
export function todayTasks(store: MosaicStore, today: string): Task[] {
  return store.tasks
    .filter(t => taskStage(t, today) === 'today' || t.doneDate === today)
    .sort((a, b) => Number(b.priority ?? false) - Number(a.priority ?? false) || a.createdAt.localeCompare(b.createdAt));
}

export function parkedTasks(store: MosaicStore, week: string, today: string): Task[] {
  return store.tasks.filter(t => t.parkedWeek === week && !t.date && !t.doneDate && !t.dismissed && taskStage(t, today) !== 'faded');
}

// ---- Goals ----

export function goalsFor(store: MosaicStore, period: string): Goal[] {
  return store.goals.filter(g => g.period === period);
}

/** The levels a goal can link up to, nearest first. */
const PARENT_LEVELS: Record<GoalLevel, GoalLevel[]> = { week: ['month'], month: ['quarter', 'year'], quarter: ['year'], year: [] };

/** Whether a goal for `parentPeriod` can hold one for `childPeriod`. */
export function periodCovers(parentPeriod: string, childPeriod: string): boolean {
  return PARENT_LEVELS[levelOf(childPeriod)].includes(levelOf(parentPeriod))
    && monthsOfPeriod(childPeriod).some(m => monthsOfPeriod(parentPeriod).includes(m));
}

/** Goals that a goal for `period` can link to, nearest level first. */
export function parentOptions(store: MosaicStore, period: string): Goal[] {
  return PARENT_LEVELS[levelOf(period)].flatMap(level =>
    store.goals.filter(g => g.level === level && g.status !== 'retired' && periodCovers(g.period, period)));
}

/** Weekly goals a task can link to, always including the one it already has. */
export function taskParentOptions(store: MosaicStore, week: string, currentId?: string): Goal[] {
  return store.goals.filter(g => g.id === currentId || (g.level === 'week' && g.period === week && g.status !== 'retired'));
}

export interface Progress {
  /** 0 to 1, or null when nothing counts yet. */
  value: number | null;
  done: number;
  total: number;
}

/** Mean of the linked items that count. Retired, let-go and faded items don't. */
export function goalProgress(store: MosaicStore, goal: Goal, today: string, seen: string[] = []): Progress {
  const values: number[] = [];
  for (const child of store.goals) {
    if (child.parentId !== goal.id || child.status === 'retired' || seen.includes(child.id)) continue;
    values.push(goalProgress(store, child, today, [...seen, goal.id]).value ?? 0);
  }
  for (const task of store.tasks) {
    if (task.parentId !== goal.id) continue;
    const stage = taskStage(task, today);
    if (stage === 'dismissed' || stage === 'faded') continue;
    values.push(stage === 'done' ? 1 : 0);
  }
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  return {
    value: goal.status === 'done' ? 1 : mean,
    done: values.filter(v => v === 1).length,
    total: values.length,
  };
}

// ---- History ----

export function doneOn(store: MosaicStore, date: string): Task[] {
  return store.tasks.filter(t => t.doneDate === date);
}

/** Completions per area for one day, in the order areas are listed. */
export function dayBands(store: MosaicStore, date: string): { area: Area; count: number }[] {
  return groupByArea(store, doneOn(store, date)).map(({ area, tasks }) => ({ area, count: tasks.length }));
}

function groupByArea(store: MosaicStore, tasks: Task[]): { area: Area; tasks: Task[] }[] {
  const groups = new Map<string, Task[]>();
  for (const t of tasks) {
    const id = areaOf(store, t).id;
    groups.set(id, [...(groups.get(id) ?? []), t]);
  }
  return [...store.areas, UNKNOWN_AREA].flatMap(area => {
    const own = groups.get(area.id);
    return own ? [{ area, tasks: own }] : [];
  });
}

export interface Balance {
  rows: { area: Area; completions: number; minutes: number }[];
  completions: number;
  minutes: number;
  /** How many completions have a recorded time. */
  timed: number;
}

/** Done tasks per area between two dates, inclusive. Only recorded time counts, never estimates. */
export function areaBalance(store: MosaicStore, from: string, to: string): Balance {
  const tasks = store.tasks.filter(t => t.doneDate && t.doneDate >= from && t.doneDate <= to);
  const minutes = (list: Task[]) => list.reduce((sum, t) => sum + (t.actualMin ?? 0), 0);
  return {
    rows: groupByArea(store, tasks).map(g => ({ area: g.area, completions: g.tasks.length, minutes: minutes(g.tasks) })),
    completions: tasks.length,
    minutes: minutes(tasks),
    timed: tasks.filter(t => t.actualMin !== undefined).length,
  };
}

export function hasSample(store: MosaicStore): boolean {
  return [...store.goals, ...store.tasks, ...Object.values(store.reflections)].some(x => x.sample);
}

/** True once anything in the store is the user's own. */
export function hasOwnData(store: MosaicStore): boolean {
  return [...store.goals, ...store.tasks, ...Object.values(store.reflections)].some(x => !x.sample);
}

/** Whether a goal belongs to any part of the given months. */
export function goalInMonths(goal: Goal, months: string[]): boolean {
  return monthsOfPeriod(goal.period).some(m => months.includes(m));
}
