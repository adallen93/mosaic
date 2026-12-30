import { describe, expect, it } from 'vitest';
import * as a from './actions';
import { asksAmount, countableGoals, countEntries, countOf, formatAmount, formatCount, quickAmounts, unitOf } from './counts';
import { goalProgress } from './selectors';
import { goal, store, task } from './testUtils';
import type { Goal, MosaicStore } from '../types';

const TODAY = '2027-01-14';
const year = (parts: Partial<Goal> = {}) => goal('y', { level: 'year', period: '2027', target: 25, unit: 'books', ...parts });
const month = (parts: Partial<Goal> = {}) => goal('m', { level: 'month', period: '2027-01', parentId: 'y', ...parts });
const week = (parts: Partial<Goal> = {}) => goal('w', { period: '2027-01-10', parentId: 'm', ...parts });
const total = (s: MosaicStore, id: string) => countOf(s, s.goals.find(g => g.id === id)!)?.total;
const get = (s: MosaicStore, id: string) => s.goals.find(g => g.id === id)!;

describe('counting up', () => {
  it('reaches every goal above, once', () => {
    const s = store({ goals: [year(), month({ target: 2 }), week()] });
    a.addCount(s, 'w', 1, TODAY);
    a.addCount(s, 'm', 1, TODAY);
    a.addCount(s, 'y', 3, TODAY);
    expect(['w', 'm', 'y'].map(id => total(s, id))).toEqual([1, 2, 5]);
    expect(goalProgress(s, get(s, 'm'), TODAY).value).toBe(1);
    expect(goalProgress(s, get(s, 'y'), TODAY).value).toBe(0.2);
  });
  it('replaces the average of linked goals, but only for the goal that tracks a number', () => {
    const s = store({ goals: [year(), month({ status: 'done' })] });
    expect(goalProgress(s, get(s, 'y'), TODAY).value).toBe(0);
    delete get(s, 'y').unit;
    expect(goalProgress(s, get(s, 'y'), TODAY).value).toBe(1);
  });
  it('stops at a goal that opts out, or counts something else', () => {
    const s = store({ goals: [year(), month({ separate: true }), goal('m2', { level: 'month', period: '2027-01', parentId: 'y', unit: 'pages' })] });
    expect(unitOf(s, get(s, 'm'))).toBeUndefined();
    a.addCount(s, 'm2', 300, TODAY);
    expect([total(s, 'y'), total(s, 'm2')]).toEqual([0, 300]);
  });
  it('joins up when the units match, whatever their case', () => {
    const s = store({ goals: [year(), month({ unit: ' Books' })] });
    a.addCount(s, 'm', 1, TODAY);
    expect(total(s, 'y')).toBe(1);
  });
  it('goes past the target without going past full, and takes decimals', () => {
    const s = store({ goals: [year({ target: 5, unit: 'miles' })] });
    a.addCount(s, 'y', 3.5, TODAY);
    a.addCount(s, 'y', 3.1, TODAY);
    expect(formatCount(countOf(s, get(s, 'y'))!)).toBe('6.6 of 5 miles');
    expect(goalProgress(s, get(s, 'y'), TODAY).value).toBe(1);
  });
  it('ignores amounts that make no sense', () => {
    const s = store({ goals: [year()] });
    for (const n of [0, -1, NaN, Infinity]) a.addCount(s, 'y', n, TODAY);
    expect(total(s, 'y')).toBe(0);
  });
  it('survives goals linked in a circle', () => {
    const s = store({ goals: [year({ parentId: 'm' }), month()] });
    a.addCount(s, 'm', 1, TODAY);
    expect(total(s, 'y')).toBe(1);
    expect(unitOf(store({ goals: [year({ parentId: 'm', unit: undefined }), month()] }), month())).toBeUndefined();
  });
});

describe('tasks that count', () => {
  it('count while done, and only when told to', () => {
    const s = store({ goals: [year(), month(), week()], tasks: [task('plain', { parentId: 'w', doneDate: TODAY }), task('t', { counts: { goalId: 'm', amount: 2 } })] });
    expect(total(s, 'y')).toBe(0);
    a.editTask(s, 't', { doneDate: TODAY });
    expect([total(s, 'w'), total(s, 'm'), total(s, 'y')]).toEqual([0, 2, 2]);
    a.editTask(s, 't', { doneDate: undefined });
    expect(total(s, 'y')).toBe(0);
  });
  it('can choose open goals from the current periods, nearest first', () => {
    const s = store({ goals: [year(), month(), week(), goal('old', { period: '2027-01-03', unit: 'books' }), goal('none', { period: '2027-01-10' }), goal('fin', { period: '2027-01-10', unit: 'x', status: 'done' })] });
    expect(countableGoals(s, TODAY).map(g => g.id)).toEqual(['w', 'm', 'y']);
    expect(countableGoals(s, TODAY, 'old').map(g => g.id)).toContain('old');
  });
});

describe('changes keep the count right', () => {
  const busy = () => {
    const s = store({ goals: [year(), month({ target: 3 }), week()], tasks: [task('t', { doneDate: TODAY, counts: { goalId: 'm', amount: 1 } })] });
    a.addCount(s, 'm', 1, TODAY);
    a.addCount(s, 'w', 1, TODAY);
    return s;
  };
  it('removing one addition takes it off every total', () => {
    const s = busy();
    a.removeCount(s, countEntries(s, get(s, 'w'))[0].id);
    expect(['w', 'm', 'y'].map(id => total(s, id))).toEqual([0, 2, 2]);
  });
  it('deleting a linked goal leaves the total above, and its tasks still count', () => {
    const s = busy();
    a.deleteGoal(s, 'm');
    expect(total(s, 'y')).toBe(3);
    expect(total(s, 'w')).toBe(1);
    expect(s.tasks[0].counts?.goalId).toBe('y');
    a.editTask(s, 't', { doneDate: undefined });
    expect(total(s, 'y')).toBe(2);
  });
  it('deleting the top goal lets the ones below keep counting', () => {
    const s = busy();
    a.deleteGoal(s, 'y');
    expect(formatCount(countOf(s, get(s, 'm'))!)).toBe('3 of 3 books');
  });
  it('bringing a goal into another year keeps both totals, and putting it back does not double them', () => {
    const s = busy();
    const before = { ...get(s, 'm') };
    a.bringAlong(s, 'm', '2028-01');
    expect([total(s, 'y'), total(s, 'm')]).toEqual([3, 3]);
    a.putBack(s, before);
    expect([total(s, 'y'), total(s, 'm')]).toEqual([3, 3]);
    a.editTask(s, 't', { doneDate: undefined });
    expect([total(s, 'y'), total(s, 'm')]).toEqual([2, 2]);
  });
  it('unlinking on purpose takes the count along', () => {
    const s = busy();
    a.editGoal(s, 'm', { parentId: undefined });
    expect(formatCount(countOf(s, get(s, 'm'))!)).toBe('3 of 3 books');
    expect(total(s, 'y')).toBe(0);
  });
  it('renaming the unit renames it for the goals that share it', () => {
    const s = store({ goals: [year(), month(), week({ unit: 'books' })] });
    a.addCount(s, 'w', 1, TODAY);
    a.editGoal(s, 'y', { unit: 'novels' });
    expect(total(s, 'y')).toBe(1);
    expect(unitOf(s, get(s, 'w'))).toBe('novels');
  });
  it('stopping and starting again brings the count back', () => {
    const s = store({ goals: [year()] });
    a.addCount(s, 'y', 4, TODAY);
    a.editGoal(s, 'y', { unit: undefined, target: undefined });
    expect(countOf(s, get(s, 'y'))).toBeNull();
    a.editGoal(s, 'y', { unit: 'books', target: 10 });
    expect(total(s, 'y')).toBe(4);
  });
  it('clearing sample data clears sample additions, even on a goal that was made your own', () => {
    const s = store({ goals: [year({ sample: true, entries: [{ id: 'e', date: TODAY, amount: 5, sample: true }] })] });
    a.addCount(s, 'y', 1, TODAY);
    a.clearSample(s);
    expect(total(s, 'y')).toBe(1);
  });
});

describe('asking how much', () => {
  const asks = (parts: Partial<Goal>) => { const s = store({ goals: [year(parts)] }); return asksAmount(s, s.goals[0]); };
  it('happens for big targets and measured things, not for a few of something', () => {
    expect(asks({})).toBe(false);
    expect(asks({ target: 100, unit: 'letters' })).toBe(false);
    expect(asks({ target: 5000, unit: 'points' })).toBe(true);
    for (const unit of ['dollars', 'Miles', 'hours', '$', 'pages']) expect(asks({ target: 10, unit })).toBe(true);
    expect(asks({ entries: [{ id: 'e', date: TODAY, amount: 2 }] })).toBe(true);
  });
  it('carries down to smaller goals that share a big target', () => {
    const s = store({ goals: [year({ target: 5000, unit: 'points' }), month()] });
    expect(asksAmount(s, get(s, 'm'))).toBe(true);
  });
  it('offers round amounts, then the ones used lately', () => {
    const s = store({ goals: [year({ target: 5000, unit: 'dollars' })] });
    expect(quickAmounts(s, get(s, 'y'))).toEqual([100, 200, 500]);
    for (const n of [250, 75, 250, 1200]) a.addCount(s, 'y', n, TODAY);
    expect(quickAmounts(s, get(s, 'y'))).toEqual([75, 250, 1200]);
    expect(quickAmounts(store({ goals: [year()] }), year())).toEqual([1, 2, 5]);
  });
});

describe('words', () => {
  it('says one of something', () => {
    expect([[1, 'books'], [2, 'books'], [1, 'movies'], [1, 'stories'], [1, 'boxes'], [1, 'miles'], [1, 'tennis'], [1, 'km'], [1500, 'dollars']].map(([n, u]) => formatAmount(n as number, u as string)))
      .toEqual(['1 book', '2 books', '1 movie', '1 story', '1 box', '1 mile', '1 tennis', '1 km', '1,500 dollars']);
  });
});
