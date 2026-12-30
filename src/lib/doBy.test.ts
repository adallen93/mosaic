import { describe, expect, it } from 'vitest';
import { bringAlong, editGoal, rescheduleGoal } from './actions';
import { doByOptions, formatDoBy, openDoByOptions, overdueGoals, rescheduleOptions } from './doBy';
import { goal, store, task } from './testUtils';

const ends = (list: { end: string }[]) => list.map(o => o.end);
const year = (parts = {}) => goal('y', { level: 'year', period: '2026', ...parts });
const month = (parts = {}) => goal('m', { level: 'month', period: '2026-12', ...parts });

describe('do-by choices', () => {
  it('gives a year its quarters, each due at its end', () => {
    expect(doByOptions('2026').map(o => [o.label, o.end])).toEqual([
      ['Q1', '2026-03-31'], ['Q2', '2026-06-30'], ['Q3', '2026-09-30'], ['Q4', '2026-12-31'],
    ]);
  });
  it('gives a quarter its months', () => {
    expect(doByOptions('2027-Q1').map(o => [o.label, o.end])).toEqual([['Jan', '2027-01-31'], ['Feb', '2027-02-28'], ['Mar', '2027-03-31']]);
    const g = goal('q', { level: 'quarter', period: '2026-Q4', doBy: '2026-11-30' });
    expect([formatDoBy(g), formatDoBy(g, true)]).toEqual(['by Nov', 'by Nov 2026']);
    expect(rescheduleOptions(g, '2026-12-29').map(o => o.label)).toEqual(['Dec', 'Jan', 'Feb', 'Mar']);
  });
  it('gives a month its weeks, cut to the month', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    expect(ends(doByOptions('2026-12'))).toEqual(['2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26', '2026-12-31']);
    // August 2026 starts on a Saturday; February 2026 is exactly four weeks.
    expect(ends(doByOptions('2026-08'))[0]).toBe('2026-08-01');
    expect(doByOptions('2026-02')).toHaveLength(4);
  });
  it('gives a week its days, across a year end', () => {
    expect(doByOptions('2026-12-27').map(o => o.label)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(ends(doByOptions('2026-12-27')).at(-1)).toBe('2027-01-02');
  });
  it('leaves out what has ended, except the current choice', () => {
    expect(openDoByOptions('2026', '2026-08-01').map(o => o.label)).toEqual(['Q3', 'Q4']);
    expect(openDoByOptions('2026', '2026-08-01', '2026-03-31').map(o => o.label)).toEqual(['Q1', 'Q3', 'Q4']);
  });
  it('words the date', () => {
    expect(formatDoBy(year({ doBy: '2026-09-30' }))).toBe('by Q3');
    expect(formatDoBy(month({ doBy: '2026-12-12' }))).toBe('by Dec 12');
    expect(formatDoBy(goal('w', { doBy: '2026-12-31' }))).toBe('by Thu');
    expect(formatDoBy(year({ doBy: '2026-09-30' }), true)).toBe('by Q3 2026');
    expect(formatDoBy(goal('w', { doBy: '2026-12-31' }), true)).toBe('by Thu, Dec 31');
    expect(formatDoBy(year())).toBeNull();
  });
});

describe('overdue', () => {
  it('starts the day after the chosen time ends', () => {
    const s = store({ goals: [year({ doBy: '2026-09-30' })] });
    expect(overdueGoals(s, '2026-09-30')).toEqual([]);
    expect(overdueGoals(s, '2026-10-01')).toHaveLength(1);
  });
  it('leaves out goals that are done, retired, undated, or complete through linked tasks', () => {
    const doBy = '2026-12-05';
    const s = store({
      goals: [month(), month({ id: 'd', doBy, status: 'done' }), month({ id: 'r', doBy, status: 'retired' }), goal('w', { doBy })],
      tasks: [task('t', { parentId: 'w', doneDate: '2026-12-04' })],
    });
    expect(overdueGoals(s, '2026-12-29')).toEqual([]);
  });
});

describe('changing the date', () => {
  it('offers what is left of this period, then the next', () => {
    expect(rescheduleOptions(year({ doBy: '2026-03-31' }), '2026-08-01').map(o => o.label))
      .toEqual(['Q3', 'Q4', 'Q1 2027', 'Q2 2027', 'Q3 2027', 'Q4 2027']);
  });
  it('starts from the current period when the goal is older', () => {
    const options = rescheduleOptions(goal('w', { period: '2026-12-13', doBy: '2026-12-15' }), '2026-12-29');
    expect(options[0]).toMatchObject({ end: '2026-12-29', period: '2026-12-27' });
    expect(options.every(o => o.end >= '2026-12-29')).toBe(true);
  });
  it('stays in the same period, or moves the goal when the date is in another', () => {
    const s = store({ goals: [month({ doBy: '2026-12-05' })] });
    rescheduleGoal(s, 'm', '2026-12', '2026-12-31');
    expect(s.goals[0]).toMatchObject({ period: '2026-12', doBy: '2026-12-31' });
    rescheduleGoal(s, 'm', '2027-01', '2027-01-09');
    expect(s.goals[0]).toMatchObject({ period: '2027-01', doBy: '2027-01-09' });
    expect(overdueGoals(s, '2026-12-29')).toEqual([]);
  });
  it('can be cleared, and is dropped when the goal is brought along', () => {
    const s = store({ goals: [year({ doBy: '2026-03-31' }), month({ doBy: '2026-12-05' })] });
    editGoal(s, 'y', { doBy: undefined });
    bringAlong(s, 'm', '2027-01');
    expect(s.goals.some(g => 'doBy' in g)).toBe(false);
  });
});
