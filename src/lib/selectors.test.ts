import { describe, expect, it } from 'vitest';
import * as a from './actions';
import * as sel from './selectors';
import { goal, store, task } from './testUtils';

const TODAY = '2026-12-29'; // a Tuesday; its week starts 2026-12-27
const draft = { title: 'x', areaId: 'work' };
const ids = (list: { id: string }[]) => list.map(x => x.id);

describe('rollover', () => {
  it('keeps open tasks 1 to 7 days, then fades them', () => {
    expect(sel.taskStage(task('t', { date: '2026-12-28' }), TODAY)).toBe('around');
    expect(sel.taskStage(task('t', { date: '2026-12-22' }), TODAY)).toBe('around');
    expect(sel.taskStage(task('t', { date: '2026-12-21' }), TODAY)).toBe('faded');
  });
  it('counts 7 days across a daylight-saving change', () => {
    expect(sel.taskStage(task('t', { date: '2027-11-02' }), '2027-11-09')).toBe('around');
    expect(sel.taskStage(task('t', { date: '2027-11-01' }), '2027-11-09')).toBe('faded');
    expect(sel.taskStage(task('t', { date: '2027-03-09' }), '2027-03-16')).toBe('around');
    expect(sel.taskStage(task('t', { date: '2027-03-08' }), '2027-03-16')).toBe('faded');
  });
  it('sorts parking-lot items by week', () => {
    expect(sel.taskStage(task('t', { parkedWeek: '2026-12-27' }), TODAY)).toBe('parked');
    expect(sel.taskStage(task('t', { parkedWeek: '2026-12-20' }), TODAY)).toBe('waiting');
    expect(sel.taskStage(task('t', { parkedWeek: '2026-12-13' }), TODAY)).toBe('faded');
  });
  it('leaves out anything let go', () => {
    const s = store({ tasks: [task('t', { date: '2026-12-28' })] });
    a.letGo(s, 't');
    expect(sel.taskStage(s.tasks[0], TODAY)).toBe('dismissed');
  });
});

describe('daily actions', () => {
  it('plans a task from only a title', () => {
    const s = store();
    a.planTask(s, draft, TODAY);
    expect(s.tasks[0]).toMatchObject({ title: 'x', date: TODAY, firstDate: TODAY });
    expect(s.tasks[0].doneDate).toBeUndefined();
  });
  it('logs unplanned work as done, counted like a planned completion', () => {
    const s = store();
    a.logTask(s, draft, TODAY);
    a.planTask(s, draft, TODAY, 'p');
    a.editTask(s, 'p', { doneDate: TODAY });
    expect(s.tasks[0]).toMatchObject({ date: TODAY, firstDate: TODAY, doneDate: TODAY, unplanned: true });
    expect(sel.dayBands(s, TODAY)).toMatchObject([{ area: { id: 'work' }, count: 2 }]);
    expect(sel.areaBalance(s, TODAY, TODAY).completions).toBe(2);
  });
  it('moves a completion to yesterday', () => {
    const s = store();
    a.logTask(s, draft, TODAY, 'l');
    a.setDoneDay(s, 'l', '2026-12-28');
    expect(sel.doneOn(s, TODAY)).toEqual([]);
    expect(ids(sel.doneOn(s, '2026-12-28'))).toEqual(['l']);
    expect(s.tasks[0]).toMatchObject({ date: '2026-12-28', firstDate: '2026-12-28' });
  });
  it('keeps the planned dates when a planned task was done yesterday', () => {
    const s = store({ tasks: [task('t', { date: TODAY, firstDate: '2026-12-26', doneDate: TODAY })] });
    a.setDoneDay(s, 't', '2026-12-28');
    expect(s.tasks[0]).toMatchObject({ date: TODAY, firstDate: '2026-12-26', doneDate: '2026-12-28' });
  });
  it('reopens an unchecked task under the normal rollover rules', () => {
    const s = store({ tasks: [task('new', { date: TODAY, doneDate: TODAY }), task('rolled', { date: '2026-12-26', doneDate: TODAY })] });
    a.editTask(s, 'new', { doneDate: undefined });
    a.editTask(s, 'rolled', { doneDate: undefined });
    expect(s.tasks.map(t => sel.taskStage(t, TODAY))).toEqual(['today', 'around']);
    expect(sel.dayBands(s, TODAY)).toEqual([]);
  });
  it('sets firstDate once', () => {
    const s = store({ tasks: [task('faded', { date: '2026-12-01', firstDate: '2026-12-01' }), task('parked', { parkedWeek: '2026-12-06' })] });
    a.moveToDay(s, 'faded', TODAY);
    a.moveToDay(s, 'parked', TODAY);
    expect(s.tasks[0]).toMatchObject({ date: TODAY, firstDate: '2026-12-01' });
    expect(s.tasks[1]).toMatchObject({ date: TODAY, firstDate: TODAY, parkedWeek: '2026-12-06' });
    expect(ids(sel.todayTasks(s, TODAY))).toEqual(['faded', 'parked']);
    expect(sel.tasksInStage(s, 'faded', TODAY)).toEqual([]);
  });
  it('keeps the order tasks and goals are dragged into, leaving other lists alone', () => {
    const s = store({
      goals: [goal('g1'), goal('other', { period: '2026-12-20' }), goal('g2')],
      tasks: [task('a', { date: TODAY }), task('p', { parkedWeek: '2026-12-27' }), task('b', { date: TODAY }), task('c', { date: TODAY })],
    });
    a.reorderTasks(s, ['c', 'a', 'gone', 'b']);
    expect(ids(s.tasks)).toEqual(['c', 'p', 'a', 'b']);
    expect(ids(sel.todayTasks(s, TODAY))).toEqual(['c', 'a', 'b']);
    a.reorderGoals(s, ['g2', 'g1']);
    expect(s.goals.map(g => g.id)).toEqual(['g2', 'other', 'g1']);
  });
  it('starts a new priority at the top, then lets it be moved', () => {
    const s = store({ tasks: [task('a', { date: TODAY }), task('b', { date: TODAY })] });
    a.planTask(s, { title: 'new', areaId: 'work', priority: true }, TODAY, 'new');
    a.editTask(s, 'b', { priority: true });
    expect(ids(sel.todayTasks(s, TODAY))).toEqual(['b', 'new', 'a']);
    a.reorderTasks(s, ['a', 'b', 'new']);
    a.editTask(s, 'b', { title: 'renamed', priority: true });
    expect(ids(sel.todayTasks(s, TODAY))).toEqual(['a', 'b', 'new']);
  });
  it('takes a pulled item out of the parking lot', () => {
    const s = store({ tasks: [task('p', { parkedWeek: '2026-12-27' })] });
    a.moveToDay(s, 'p', TODAY);
    expect(sel.parkedTasks(s, '2026-12-27', TODAY)).toEqual([]);
    expect(ids(sel.todayTasks(s, TODAY))).toEqual(['p']);
  });
});

describe('areas and links', () => {
  const chain = () => store({
    goals: [
      goal('y', { level: 'year', period: '2026', areaId: 'family' }),
      goal('m', { level: 'month', period: '2026-12', parentId: 'y' }),
      goal('w', { parentId: 'm' }),
    ],
    tasks: [task('t', { parentId: 'w', doneDate: TODAY })],
  });
  it('passes a changed area down every level', () => {
    const s = chain();
    a.editGoal(s, 'y', { areaId: 'learning' });
    expect([...s.goals, ...s.tasks].map(x => sel.areaOf(s, x).id)).toEqual(['learning', 'learning', 'learning', 'learning']);
    expect(sel.dayBands(s, TODAY)[0].area.id).toBe('learning');
  });
  it('unlinks when a different area is picked, but not the same one', () => {
    const s = chain();
    a.editTask(s, 't', { areaId: 'family' });
    expect(s.tasks[0].parentId).toBe('w');
    a.editTask(s, 't', { areaId: 'work' });
    expect(s.tasks[0].parentId).toBeUndefined();
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('work');
  });
  it('keeps the color when unlinked or when the parent is deleted', () => {
    const s = chain();
    a.editTask(s, 't', { parentId: undefined });
    a.deleteGoal(s, 'y');
    expect(s.tasks[0].parentId).toBeUndefined();
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('family');
    expect(sel.areaOf(s, s.goals.find(g => g.id === 'w')!).id).toBe('family');
  });
  it('survives a loop in imported links', () => {
    const s = store({ goals: [goal('a', { parentId: 'b' }), goal('b', { parentId: 'a' })] });
    expect(sel.areaOf(s, s.goals[0]).id).toBe('work');
    expect(sel.goalProgress(s, s.goals[0], TODAY).total).toBe(1);
  });
  it('leaves untagged items untagged, and counts them', () => {
    const s = store();
    a.logTask(s, { title: 'x', areaId: '' }, TODAY, 't');
    expect(sel.areaOf(s, s.tasks[0]).name).toBe('Untagged');
    expect(sel.dayBands(s, TODAY)).toMatchObject([{ area: { id: '' }, count: 1 }]);
    a.editTask(s, 't', { areaId: 'work' });
    expect(s.tasks[0].areaId).toBe('work');
    a.editTask(s, 't', { areaId: '' });
    expect(s.tasks[0].areaId).toBe('');
  });
  it('keeps an item’s own tag under an untagged goal, until that goal gets one', () => {
    const s = store({ goals: [goal('g', { areaId: '' })], tasks: [task('t', { areaId: 'work' })] });
    a.editTask(s, 't', { parentId: 'g' });
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('work');
    a.editTask(s, 't', { areaId: 'learning' });
    expect(s.tasks[0]).toMatchObject({ parentId: 'g', areaId: 'learning' });
    a.editGoal(s, 'g', { areaId: 'family' });
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('family');
    a.editTask(s, 't', { areaId: '' });
    expect(s.tasks[0].parentId).toBeUndefined();
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('');
  });
  it('keeps between 3 and 5 active areas', () => {
    const s = store();
    a.addArea(s, 'Sixth', '#14b8a6');
    expect(s.areas).toHaveLength(5);
    ['work', 'family', 'personal'].forEach(id => a.setArchived(s, id, true));
    expect(sel.activeAreas(s)).toHaveLength(3);
  });
});

describe('goal progress', () => {
  const done = { date: TODAY, doneDate: TODAY, parentId: 'w' };
  const w = () => goal('w');
  it('averages linked items', () => {
    const s = store({ goals: [w()], tasks: [task('1', done), task('2', { date: TODAY, parentId: 'w' })] });
    expect(sel.goalProgress(s, s.goals[0], TODAY)).toEqual({ value: 0.5, done: 1, total: 2 });
  });
  it('has no bar when nothing counts', () => {
    expect(sel.goalProgress(store(), w(), TODAY)).toEqual({ value: null, done: 0, total: 0 });
  });
  it('ignores let-go tasks', () => {
    const s = store({ goals: [w()], tasks: [task('1', done), task('2', { date: TODAY, parentId: 'w', dismissed: true })] });
    expect(sel.goalProgress(s, s.goals[0], TODAY)).toEqual({ value: 1, done: 1, total: 1 });
  });
  it('ignores faded tasks', () => {
    const s = store({ goals: [w()], tasks: [task('1', done), task('2', { date: '2026-12-10', parentId: 'w' })] });
    expect(sel.goalProgress(s, s.goals[0], TODAY)).toEqual({ value: 1, done: 1, total: 1 });
  });
  it('ignores retired children and rolls up through levels', () => {
    const s = store({
      goals: [
        goal('m', { level: 'month', period: '2026-12' }), goal('w', { parentId: 'm' }),
        goal('w2', { parentId: 'm', status: 'done' }), goal('w3', { parentId: 'm', status: 'retired' }),
      ],
      tasks: [task('1', done), task('2', { date: TODAY, parentId: 'w' })],
    });
    expect(sel.goalProgress(s, s.goals[0], TODAY)).toEqual({ value: 0.75, done: 1, total: 2 });
  });
  it('is 100% once marked done, and goes back when undone', () => {
    const s = store({ goals: [w()], tasks: [task('1', { date: TODAY, parentId: 'w' })] });
    a.editGoal(s, 'w', { status: 'done' });
    expect(sel.goalProgress(s, s.goals[0], TODAY).value).toBe(1);
    a.editGoal(s, 'w', { status: 'active' });
    expect(sel.goalProgress(s, s.goals[0], TODAY).value).toBe(0);
  });
});

describe('history', () => {
  it('sizes a day 2 to 1', () => {
    const s = store({ tasks: [task('1', { doneDate: TODAY }), task('2', { doneDate: TODAY }), task('3', { doneDate: TODAY, areaId: 'family' })] });
    expect(sel.dayBands(s, TODAY).map(b => [b.area.id, b.count])).toEqual([['work', 2], ['family', 1]]);
  });
  it('totals only done tasks in range and only recorded time', () => {
    const s = store({ tasks: [
      task('1', { doneDate: '2026-12-01', actualMin: 30, estimateMin: 90 }), task('2', { doneDate: '2026-12-31', estimateMin: 60 }),
      task('3', { doneDate: '2026-11-30', actualMin: 500 }), task('4', { date: '2026-12-10', actualMin: 500 }),
    ] });
    expect(sel.areaBalance(s, '2026-12-01', '2026-12-31')).toMatchObject({ completions: 2, minutes: 30, timed: 1 });
  });
});
