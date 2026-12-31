// Changes to a store. Each edits the copy it is given; run them through `update` in storage.ts.
// Any change to a sample record makes it the user's own.
import type { Goal, GoalLevel, MosaicStore, Task } from '../types';
import { MAX_AREAS, MIN_AREAS } from '../constants';
import { countEntries, countsUp, sameUnit, unitOf } from './counts';
import { activeAreas, goalAreaId, periodCovers, resolveAreaId } from './selectors';

export function newId(): string {
  // crypto.randomUUID is missing when the dev server is opened over plain http from a phone.
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Sets the given fields; a field set to undefined is removed. */
function patch<T extends { sample?: boolean }>(record: T, fields: Partial<T>): void {
  Object.assign(record, fields);
  for (const key of Object.keys(fields) as (keyof T)[]) {
    if (record[key] === undefined) delete record[key];
  }
  delete record.sample;
}

/**
 * A tagged parent decides the area: a new parent wins, and otherwise a different area
 * unlinks. A parent with no tag leaves the item's own area alone.
 */
function linkFields(
  store: MosaicStore,
  record: { areaId: string; parentId?: string },
  fields: { areaId?: string; parentId?: string },
) {
  const parentId = 'parentId' in fields ? fields.parentId : record.parentId;
  const own = fields.areaId ?? resolveAreaId(store, record);
  const given = goalAreaId(store, parentId);
  const unlinks = given !== '' && own !== given && parentId === record.parentId;
  return unlinks ? { areaId: own, parentId: undefined } : { areaId: given || own, parentId };
}

/** The order records are saved in is the order lists show. These ids trade places among themselves; the rest stay put. */
function reorder<T extends { id: string }>(records: T[], ids: string[]): T[] {
  const moving = ids.flatMap(id => records.find(r => r.id === id) ?? []);
  const slots = new Set(moving);
  let next = 0;
  return records.map(r => (slots.has(r) ? moving[next++] : r));
}

export function reorderTasks(store: MosaicStore, ids: string[]): void {
  store.tasks = reorder(store.tasks, ids);
}

export function reorderGoals(store: MosaicStore, ids: string[]): void {
  store.goals = reorder(store.goals, ids);
}

// ---- Tasks ----

/** A new priority starts at the top of its list. It can be dragged from there. */
function toTop(store: MosaicStore, task: Task): void {
  store.tasks = [task, ...store.tasks.filter(t => t !== task)];
}

export type TaskDraft = Pick<Task, 'title' | 'areaId' | 'parentId' | 'priority' | 'estimateMin' | 'counts'>;

export function addTask(store: MosaicStore, draft: TaskDraft, when: Partial<Task>, id = newId()): void {
  const task: Task = { id, title: draft.title.trim(), areaId: draft.areaId, createdAt: new Date().toISOString() };
  if (draft.parentId) task.parentId = draft.parentId;
  if (draft.priority) task.priority = true;
  if (draft.estimateMin) task.estimateMin = draft.estimateMin;
  if (draft.counts) task.counts = draft.counts;
  task.areaId = resolveAreaId(store, task);
  store.tasks.push(Object.assign(task, when));
  if (task.priority) toTop(store, task);
}

export function planTask(store: MosaicStore, draft: TaskDraft, day: string, id?: string): void {
  addTask(store, draft, { date: day, firstDate: day }, id);
}

/** "Did it": logs something already done. */
export function logTask(store: MosaicStore, draft: TaskDraft, day: string, id?: string): void {
  addTask(store, draft, { date: day, firstDate: day, doneDate: day, unplanned: true }, id);
}

export function parkTask(store: MosaicStore, draft: TaskDraft, week: string): void {
  addTask(store, draft, { parkedWeek: week });
}

export type TaskFields = Partial<Pick<Task, 'title' | 'areaId' | 'parentId' | 'priority' | 'estimateMin' | 'actualMin' | 'doneDate' | 'counts'>>;

export function editTask(store: MosaicStore, id: string, fields: TaskFields): void {
  const task = store.tasks.find(t => t.id === id);
  if (!task) return;
  if (fields.priority && !task.priority) toTop(store, task);
  const { areaId, parentId, ...rest } = fields;
  const link = 'areaId' in fields || 'parentId' in fields ? linkFields(store, task, { ...('areaId' in fields && { areaId }), ...('parentId' in fields && { parentId }) }) : {};
  patch(task, { ...rest, ...link });
  if (!task.doneDate) removeCount(store, id);
}

/** Moves a completion to another day. Something logged after the fact moves entirely. */
export function setDoneDay(store: MosaicStore, id: string, day: string): void {
  const task = store.tasks.find(t => t.id === id);
  if (!task) return;
  patch(task, task.unplanned ? { date: day, firstDate: day, doneDate: day } : { doneDate: day });
}

/** "Do today", "Bring back" and pulling from the parking lot. Never changes an existing firstDate. */
export function moveToDay(store: MosaicStore, id: string, day: string): void {
  const task = store.tasks.find(t => t.id === id);
  if (task) patch(task, { date: day, firstDate: task.firstDate ?? day });
}

export function letGo(store: MosaicStore, id: string): void {
  const task = store.tasks.find(t => t.id === id);
  if (task) patch(task, { dismissed: true });
}

export function reparkTask(store: MosaicStore, id: string, week: string): void {
  const task = store.tasks.find(t => t.id === id);
  if (task) patch(task, { parkedWeek: week });
}

export function deleteTask(store: MosaicStore, id: string): void {
  store.tasks = store.tasks.filter(t => t.id !== id);
  removeCount(store, id);
}

// ---- Counting ----

export function addCount(store: MosaicStore, goalId: string, amount: number, day: string): void {
  const goal = store.goals.find(g => g.id === goalId);
  if (!goal || !(amount > 0) || !Number.isFinite(amount)) return;
  patch(goal, { entries: [...(goal.entries ?? []), { id: newId(), date: day, amount }] });
}

/** Takes back one addition, along with any copy of it. */
export function removeCount(store: MosaicStore, entryId: string): void {
  for (const goal of store.goals) {
    if (goal.entries?.some(e => e.id === entryId)) patch(goal, { entries: goal.entries.filter(e => e.id !== entryId) });
  }
}

/** Before a goal leaves its parent for good, the parent keeps a copy of what it added. Totals skip repeats. */
function leaveCountBehind(store: MosaicStore, goal: Goal): void {
  const parent = store.goals.find(g => g.id === goal.parentId);
  if (!parent || !countsUp(store, goal)) return;
  const own = parent.entries ?? [];
  const added = countEntries(store, goal)
    .filter(e => !own.some(o => o.id === e.id))
    .map(({ id, date, amount, sample }) => ({ id, date, amount, ...(sample && { sample }) }));
  if (added.length) parent.entries = [...own, ...added];
}

/** The unit a goal needs of its own to go on counting without its parent. */
function unitAlone(store: MosaicStore, goal: Goal): { unit?: string } {
  if (goal.unit) return {};
  const unit = unitOf(store, goal);
  return unit && (goal.target !== undefined || countEntries(store, goal).length > 0) ? { unit } : {};
}

// ---- Goals ----

export type CountFields = Pick<Goal, 'unit' | 'target' | 'separate'>;

export function addGoal(
  store: MosaicStore,
  draft: { level: GoalLevel; period: string; title: string; areaId: string; parentId?: string; doBy?: string; around?: string } & CountFields,
): void {
  const goal: Goal = {
    id: newId(), level: draft.level, period: draft.period, title: draft.title.trim(),
    areaId: draft.areaId, status: 'active', createdAt: new Date().toISOString(),
  };
  if (draft.parentId) goal.parentId = draft.parentId;
  if (draft.doBy) goal.doBy = draft.doBy;
  if (draft.around) goal.around = draft.around;
  if (draft.unit) goal.unit = draft.unit;
  if (draft.target) goal.target = draft.target;
  if (draft.separate) goal.separate = true;
  goal.areaId = resolveAreaId(store, goal);
  store.goals.push(goal);
}

export function editGoal(
  store: MosaicStore,
  id: string,
  fields: Partial<Pick<Goal, 'title' | 'areaId' | 'parentId' | 'status' | 'doBy' | 'around' | keyof CountFields>>,
): void {
  const goal = store.goals.find(g => g.id === id);
  if (!goal) return;
  const { areaId, parentId, ...rest } = fields;
  const link = 'areaId' in fields || 'parentId' in fields ? linkFields(store, goal, { ...('areaId' in fields && { areaId }), ...('parentId' in fields && { parentId }) }) : {};
  const moves = 'parentId' in link && link.parentId !== goal.parentId;
  const alone = moves && !('unit' in fields) ? unitAlone(store, goal) : {};
  if (fields.unit && goal.unit) renameUnit(store, goal, goal.unit, fields.unit);
  patch(goal, { ...rest, ...link, ...alone, ...(moves && { finishes: undefined }) });
  if (fields.status) passOnFinish(store, goal);
}

/** Marks a long-term goal done along with the yearly goal that finishes it, or open again if that is undone. */
function passOnFinish(store: MosaicStore, goal: Goal): void {
  const long = goal.finishes ? store.goals.find(g => g.id === goal.parentId) : undefined;
  if (!long) return;
  if (goal.status === 'done' && long.status === 'active') patch(long, { status: 'done' });
  else if (goal.status === 'active' && long.status === 'done') patch(long, { status: 'active' });
}

/** Makes a yearly goal out of a long-term one whose time has come. The long-term one stays, with everything linked to it. */
export function startLongTerm(store: MosaicStore, id: string, year: string): void {
  const long = store.goals.find(g => g.id === id);
  if (!long) return;
  addGoal(store, { level: 'year', period: year, title: long.title, areaId: resolveAreaId(store, long), parentId: id });
  store.goals[store.goals.length - 1].finishes = true;
}

/** Goals that share a unit but have it written down themselves follow along when it is renamed. */
function renameUnit(store: MosaicStore, goal: Goal, old: string, unit: string, seen: string[] = []): void {
  for (const child of store.goals) {
    if (child.parentId !== goal.id || child.separate || seen.includes(child.id)) continue;
    if (child.unit && !sameUnit(child.unit, old)) continue;
    renameUnit(store, child, old, unit, [...seen, goal.id]);
    if (child.unit) child.unit = unit;
  }
}

/** Removes a goal. Items linked to it stay, unlinked, with the color they had. What it counted stays in the goal above. */
export function deleteGoal(store: MosaicStore, id: string): void {
  store.goals.filter(g => g.id === id).forEach(g => leaveCountBehind(store, g));
  removeGoals(store, g => g.id === id);
}

function removeGoals(store: MosaicStore, gone: (g: Goal) => boolean): void {
  const ids = new Set(store.goals.filter(gone).map(g => g.id));
  const orphans = [...store.goals, ...store.tasks].filter(x => x.parentId && ids.has(x.parentId));
  const areas = orphans.map(x => resolveAreaId(store, x));
  const units = orphans.map(x => ('level' in x ? unitAlone(store, x) : {}));
  for (const task of store.tasks) {
    if (!task.counts || !ids.has(task.counts.goalId)) continue;
    const goal = store.goals.find(g => g.id === task.counts!.goalId)!;
    if (countsUp(store, goal) && !ids.has(goal.parentId!)) task.counts = { ...task.counts, goalId: goal.parentId! };
    else delete task.counts;
  }
  orphans.forEach((x, i) => {
    Object.assign(x, units[i], { areaId: areas[i] });
    delete x.parentId;
    if ('finishes' in x) delete x.finishes;
  });
  store.goals = store.goals.filter(g => !ids.has(g.id));
}

/** Moves an open goal, with everything linked to it, to the period being planned. Its old do-by date goes. */
export function bringAlong(store: MosaicStore, id: string, period: string): void {
  const goal = store.goals.find(g => g.id === id);
  if (!goal) return;
  const parent = store.goals.find(g => g.id === goal.parentId);
  const keepsParent = parent !== undefined && periodCovers(parent.period, period);
  if (keepsParent) return patch(goal, { period, doBy: undefined });
  leaveCountBehind(store, goal);
  patch(goal, { period, doBy: undefined, areaId: resolveAreaId(store, goal), ...unitAlone(store, goal), parentId: undefined });
}

/** Undoes bringing a goal along, given how it was before. */
export function putBack(store: MosaicStore, original: Goal): void {
  const { period, areaId, parentId, doBy, unit } = original;
  const goal = store.goals.find(g => g.id === original.id);
  if (goal) patch(goal, { period, areaId, parentId, doBy, unit });
}

/** Gives a goal a new do-by date, moving it along when that date is in another period. */
export function rescheduleGoal(store: MosaicStore, id: string, period: string, doBy: string): void {
  if (store.goals.some(g => g.id === id && g.period !== period)) bringAlong(store, id, period);
  editGoal(store, id, { doBy });
}

// ---- Everything else ----

export function setReflection(store: MosaicStore, month: string, text: string): void {
  if (text.trim()) store.reflections[month] = { text };
  else delete store.reflections[month];
}

export function dismissBanner(store: MosaicStore, month: string): void {
  if (!store.dismissedBanners.includes(month)) store.dismissedBanners.push(month);
}

export function addArea(store: MosaicStore, name: string, color: string): void {
  if (activeAreas(store).length < MAX_AREAS) store.areas.push({ id: newId(), name, color });
}

export function setArchived(store: MosaicStore, id: string, archived: boolean): void {
  const area = store.areas.find(a => a.id === id);
  const active = activeAreas(store).length;
  if (!area || (archived ? active <= MIN_AREAS : active >= MAX_AREAS)) return;
  if (archived) area.archived = true;
  else delete area.archived;
}

/** Removes records still marked as sample. Areas and anything the user touched stay. */
export function clearSample(store: MosaicStore): void {
  store.tasks = store.tasks.filter(t => !t.sample);
  removeGoals(store, g => g.sample === true);
  for (const goal of store.goals) if (goal.entries) goal.entries = goal.entries.filter(e => !e.sample);
  for (const month of Object.keys(store.reflections)) {
    if (store.reflections[month].sample) delete store.reflections[month];
  }
}
