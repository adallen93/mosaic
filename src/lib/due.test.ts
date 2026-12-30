import { describe, expect, it } from 'vitest';
import { bringAlong } from './actions';
import { dueInPeriod, dueToday } from './due';
import { parentOptions } from './selectors';
import { goal, store, task } from './testUtils';
import type { Goal } from '../types';

const TODAY = '2027-08-10';
// Due at the end of Q3: Thursday, September 30, in the week of September 26.
const year = (parts: Partial<Goal> = {}) => goal('y', { level: 'year', period: '2027', doBy: '2027-09-30', ...parts });
const quarter = (parts: Partial<Goal> = {}) => goal('q', { level: 'quarter', period: '2027-Q3', parentId: 'y', ...parts });
const month = (parts: Partial<Goal> = {}) => goal('m', { level: 'month', period: '2027-09', parentId: 'q', ...parts });
const pairs = (list: ReturnType<typeof dueToday>) => list.map(d => `${d.goal.id}>${d.linkTo.id}`);

describe('due while planning', () => {
  it('is offered for the quarter, month, week and day its date falls in', () => {
    const s = store({ goals: [year()] });
    for (const period of ['2027-Q3', '2027-09', '2027-09-26']) expect(pairs(dueInPeriod(s, period, TODAY))).toEqual(['y>y']);
    for (const period of ['2027-Q4', '2027-08', '2027-09-19', '2027-10-03']) expect(dueInPeriod(s, period, TODAY)).toEqual([]);
    expect(pairs(dueToday(s, '2027-09-30'))).toEqual(['y>y']);
    expect(dueToday(s, '2027-09-29')).toEqual([]);
  });
  it('is offered only to shorter plans, as it is already in its own', () => {
    const s = store({ goals: [month({ parentId: undefined, doBy: '2027-09-30' }), goal('w', { period: '2027-09-26', doBy: '2027-09-30' })] });
    expect(dueInPeriod(s, '2027-Q3', TODAY)).toEqual([]);
    expect(dueInPeriod(s, '2027-09', TODAY)).toEqual([]);
    expect(pairs(dueInPeriod(s, '2027-09-26', TODAY))).toEqual(['m>m']);
    expect(pairs(dueToday(s, '2027-09-30'))).toEqual(['w>w', 'm>m'].sort());
  });
  it('goes away once something planned is linked to it, even further down', () => {
    const s = store({ goals: [year(), quarter(), month()] });
    expect(dueInPeriod(s, '2027-Q3', TODAY)).toEqual([]);
    expect(dueInPeriod(s, '2027-09', TODAY)).toEqual([]);
    s.tasks.push(task('t', { parentId: 'm', date: '2027-09-30' }));
    expect(dueToday(s, '2027-09-30')).toEqual([]);
  });
  it('links to the step already planned beneath it, unless there are several', () => {
    const s = store({ goals: [year(), quarter(), month()] });
    expect(pairs(dueInPeriod(s, '2027-09-26', TODAY))).toEqual(['y>m']);
    s.goals.push(month({ id: 'm2' }));
    expect(pairs(dueInPeriod(s, '2027-09-26', TODAY))).toEqual(['y>y']);
  });
  it('offers the closest of two linked goals that are both due', () => {
    const s = store({ goals: [year(), quarter({ doBy: '2027-09-30' })] });
    expect(pairs(dueInPeriod(s, '2027-09', TODAY))).toEqual(['q>q']);
  });
  it('leaves out goals that are finished, retired, undated or already past', () => {
    const goals = [year({ status: 'done' }), year({ id: 'r', status: 'retired' }), year({ id: 'u', doBy: undefined }), year({ id: 'c', unit: 'x', target: 1, entries: [{ id: 'e', date: TODAY, amount: 1 }] })];
    expect(dueInPeriod(store({ goals }), '2027-09', TODAY)).toEqual([]);
    expect(dueInPeriod(store({ goals: [year()] }), '2027-Q3', '2027-10-01')).toEqual([]);
  });
  it('covers a week that crosses into a new year', () => {
    const s = store({ goals: [year({ period: '2026', doBy: '2026-12-31' })] });
    expect(pairs(dueInPeriod(s, '2026-12-27', '2026-12-29'))).toEqual(['y>y']);
  });
});

describe('a weekly goal linked straight to a yearly one', () => {
  it('stays linked when brought along, though the menu still offers only months', () => {
    const s = store({ goals: [year(), goal('w', { period: '2027-09-19', parentId: 'y' })] });
    bringAlong(s, 'w', '2027-09-26');
    expect(s.goals[1].parentId).toBe('y');
    expect(parentOptions(s, '2027-09-26')).toEqual([]);
  });
});
