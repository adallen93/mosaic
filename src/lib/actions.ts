// Changes to a store. Each edits the copy it is given; run them through `update` in storage.ts.
// Any change to a sample record makes it the user's own.
import type { Goal, GoalLevel, MosaicStore, Task } from '../types';
import { MAX_AREAS, MIN_AREAS } from '../constants';
import { activeAreas, periodCovers, resolveAreaId } from './selectors';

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

/** An area and a parent can't both be chosen: a new parent wins, and otherwise a different area unlinks. */
function linkFields(
  store: MosaicStore,
  record: { areaId: string; parentId?: string },
  fields: { areaId?: string; parentId?: string },
) {
  const link: { areaId?: string; parentId?: string } = {};
  if (fields.parentId && fields.parentId !== record.parentId) {
    link.parentId = fields.parentId;
    link.areaId = resolveAreaId(store, { areaId: record.areaId, parentId: fields.parentId });
  } else if (fields.areaId && fields.areaId !== resolveAreaId(store, record)) {
    link.areaId = fields.areaId;
    link.parentId = undefined;
  } else if ('parentId' in fields && !fields.parentId) {
    link.areaId = resolveAreaId(store, record);
    link.parentId = undefined;
  }
  return link;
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

export type TaskDraft = Pick<Task, 'title' | 'areaId' | 'parentId' | 'priority' | 'estimateMin'>;

export function addTask(store: MosaicStore, draft: TaskDraft, when: Partial<Task>, id = newId()): void {
  const task: Task = { id, title: draft.title.trim(), areaId: draft.areaId, createdAt: new Date().toISOString() };
  if (draft.parentId) task.parentId = draft.parentId;
  if (draft.priority) task.priority = true;
  if (draft.estimateMin) task.estimateMin = draft.estimateMin;
  task.areaId = resolveAreaId(store, task);
  store.tasks.push(Object.assign(task, when));
  if (task.priority) toTop(store, task);
  store.lastAreaId = task.areaId;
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

export type TaskFields = Partial<Pick<Task, 'title' | 'areaId' | 'parentId' | 'priority' | 'estimateMin' | 'actualMin' | 'doneDate'>>;

export function editTask(store: MosaicStore, id: string, fields: TaskFields): void {
  const task = store.tasks.find(t => t.id === id);
  if (!task) return;
  if (fields.priority && !task.priority) toTop(store, task);
  const { areaId, parentId, ...rest } = fields;
  const link = 'areaId' in fields || 'parentId' in fields ? linkFields(store, task, { ...('areaId' in fields && { areaId }), ...('parentId' in fields && { parentId }) }) : {};
  patch(task, { ...rest, ...link });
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
}

// ---- Goals ----

export function addGoal(
  store: MosaicStore,
  draft: { level: GoalLevel; period: string; title: string; areaId: string; parentId?: string; doBy?: string },
): void {
  const goal: Goal = {
    id: newId(), level: draft.level, period: draft.period, title: draft.title.trim(),
    areaId: draft.areaId, status: 'active', createdAt: new Date().toISOString(),
  };
  if (draft.parentId) goal.parentId = draft.parentId;
  if (draft.doBy) goal.doBy = draft.doBy;
  goal.areaId = resolveAreaId(store, goal);
  store.goals.push(goal);
}

export function editGoal(
  store: MosaicStore,
  id: string,
  fields: Partial<Pick<Goal, 'title' | 'areaId' | 'parentId' | 'status' | 'doBy'>>,
): void {
  const goal = store.goals.find(g => g.id === id);
  if (!goal) return;
  const { areaId, parentId, ...rest } = fields;
  const link = 'areaId' in fields || 'parentId' in fields ? linkFields(store, goal, { ...('areaId' in fields && { areaId }), ...('parentId' in fields && { parentId }) }) : {};
  patch(goal, { ...rest, ...link });
}

/** Removes a goal. Items linked to it stay, unlinked, with the color they had. */
export function deleteGoal(store: MosaicStore, id: string): void {
  removeGoals(store, g => g.id === id);
}

function removeGoals(store: MosaicStore, gone: (g: Goal) => boolean): void {
  const ids = new Set(store.goals.filter(gone).map(g => g.id));
  const orphans = [...store.goals, ...store.tasks].filter(x => x.parentId && ids.has(x.parentId));
  const areas = orphans.map(x => resolveAreaId(store, x));
  orphans.forEach((x, i) => {
    x.areaId = areas[i];
    delete x.parentId;
  });
  store.goals = store.goals.filter(g => !ids.has(g.id));
}

/** Moves an open goal, with everything linked to it, to the period being planned. Its old do-by date goes. */
export function bringAlong(store: MosaicStore, id: string, period: string): void {
  const goal = store.goals.find(g => g.id === id);
  if (!goal) return;
  const parent = store.goals.find(g => g.id === goal.parentId);
  const keepsParent = parent !== undefined && periodCovers(parent.period, period);
  patch(goal, keepsParent ? { period, doBy: undefined } : { period, doBy: undefined, areaId: resolveAreaId(store, goal), parentId: undefined });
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
  for (const month of Object.keys(store.reflections)) {
    if (store.reflections[month].sample) delete store.reflections[month];
  }
}
