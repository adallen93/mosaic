import { describe, expect, it } from 'vitest';
import { bannerMonth, openGoalsBefore, planSuggestions, yearsToPlan } from './planning';
import { bringAlong, dismissBanner } from './actions';
import { areaOf, goalProgress, parentOptions, parkedTasks } from './selectors';
import { levelOf, monthsOfPeriod, periodOf, shiftPeriod } from './dateUtils';
import { goal, store, task } from './testUtils';

const labels = (s: ReturnType<typeof store>, today: string) => {
  const { main, list } = planSuggestions(s, today);
  return { main: main?.label, list: list.map(o => o.label) };
};
const week = (period: string) => goal(`w${period}`, { level: 'week', period });
const month = (period: string) => goal(`m${period}`, { level: 'month', period });

describe('main card and quiet list', () => {
  it('Thursday, nothing planned: rest of this week leads', () => {
    const r = labels(store(), '2027-01-14');
    expect(r.main).toBe('Plan the rest of this week');
    expect(r.list).toContain('Plan the rest of this month');
  });
  it('Thursday, week planned: rest of this month leads', () => {
    const r = labels(store({ goals: [week('2027-01-10')] }), '2027-01-14');
    expect(r.main).toBe('Plan the rest of this month');
    expect(r.list).toContain('Plan next week');
  });
  it('last 7 days: next month leads', () => {
    const r = labels(store(), '2026-12-29');
    expect(r.main).toBe('Plan next month');
    expect(r.list).toContain('Plan the rest of this week');
  });
  it('last 7 days with next month planned: rest of this week leads', () => {
    expect(labels(store({ goals: [month('2027-01')] }), '2026-12-29').main).toBe('Plan the rest of this week');
  });
  it('words this week by day', () => {
    const planned = store({ goals: [month('2027-01')] });
    expect(labels(planned, '2027-01-10').main).toBe('Plan this week'); // Sunday
    expect(labels(planned, '2027-01-11').main).toBe('Plan this week'); // Monday
    expect(labels(planned, '2027-01-12').main).toBe('Plan the rest of this week'); // Tuesday
    expect(labels(planned, '2027-01-15').main).toBe('Plan the rest of this week'); // Friday
    expect(labels(planned, '2027-01-16').main).toBe('Plan next week'); // Saturday
  });
  it('words this month by day', () => {
    const planned = store({ goals: [week('2027-01-31')] });
    expect(labels(planned, '2027-02-03').main).toBe('Plan this month');
    expect(labels(planned, '2027-02-04').main).toBe('Plan the rest of this month');
  });
  it('offers next week from Thursday once this week is planned', () => {
    const planned = store({ goals: [week('2027-01-10'), month('2027-01')] });
    expect(labels(planned, '2027-01-13').main).toBeUndefined();
    expect(labels(planned, '2027-01-14').main).toBe('Plan next week');
  });
  it('counts a parking lot as a plan, pulled or not', () => {
    const s = store({ goals: [month('2027-01')], tasks: [task('t', { parkedWeek: '2027-01-10', date: '2027-01-12' })] });
    expect(labels(s, '2027-01-12').main).toBeUndefined();
  });
  it('never offers a period that has ended, on any day of a year', () => {
    for (let i = 0; i < 366; i++) {
      const date = new Date(2026, 11, 1 + i);
      const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const { main, list } = planSuggestions(store(), today);
      expect(main).not.toBeNull();
      const offered = [...list, main!];
      expect(offered).toHaveLength(6);
      for (const o of offered) {
        const end = o.kind !== 'week' ? `${monthsOfPeriod(o.period).at(-1)}-31` : (() => {
          const [y, m, d] = o.period.split('-').map(Number);
          const e = new Date(y, m - 1, d + 6);
          return `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}`;
        })();
        expect(end >= today).toBe(true);
      }
    }
  });
});

describe('banner', () => {
  it('shows only in the last 7 days, while next month has no goals', () => {
    expect(bannerMonth(store(), '2026-12-29')).toBe('2027-01');
    expect(bannerMonth(store(), '2026-12-24')).toBeNull();
    expect(bannerMonth(store({ goals: [month('2027-01')] }), '2026-12-29')).toBeNull();
  });
  it('stays closed for that month only', () => {
    const s = store();
    dismissBanner(s, '2027-01');
    expect(bannerMonth(s, '2026-12-30')).toBeNull();
    expect(bannerMonth(s, '2027-01-30')).toBe('2027-02');
  });
});

describe('parents and years', () => {
  it("offers 2027's yearly goals for January 2027, even in December 2026", () => {
    const s = store({ goals: [goal('y26', { level: 'year', period: '2026' }), goal('y27', { level: 'year', period: '2027' })] });
    expect(parentOptions(s, '2027-01').map(g => g.id)).toEqual(['y27']);
  });
  it("offers both months' goals for a week that spans two", () => {
    const s = store({ goals: [month('2026-11'), month('2026-12'), month('2027-01')] });
    expect(parentOptions(s, '2026-12-27').map(g => g.period)).toEqual(['2026-12', '2027-01']);
  });
  it('adds next year in December only', () => {
    expect(yearsToPlan('2026-12-01')).toEqual(['2026', '2027']);
    expect(yearsToPlan('2026-11-30')).toEqual(['2026']);
  });
});

describe('quarters', () => {
  const y = goal('y', { level: 'year', period: '2027', areaId: 'learning' });
  const q = goal('q', { level: 'quarter', period: '2027-Q1', parentId: 'y' });

  it('are told apart from months and step across years', () => {
    expect(['2026', '2026-Q4', '2026-12', '2026-12-27'].map(levelOf)).toEqual(['year', 'quarter', 'month', 'week']);
    expect(periodOf('quarter', '2026-12-31')).toBe('2026-Q4');
    expect(periodOf('quarter', '2027-01-01')).toBe('2027-Q1');
    expect(shiftPeriod('2026-Q4', 1)).toBe('2027-Q1');
    expect(shiftPeriod('2027-Q1', -1)).toBe('2026-Q4');
    expect(monthsOfPeriod('2026-Q4')).toEqual(['2026-10', '2026-11', '2026-12']);
  });
  it('are offered but never suggested', () => {
    expect(labels(store(), '2026-12-29').list).toEqual(expect.arrayContaining(['Plan the rest of this quarter', 'Plan next quarter']));
    expect(labels(store({ goals: [q] }), '2027-01-14').list).toContain("Adjust this quarter's plan");
    expect(labels(store(), '2027-01-14').list).toContain('Plan this quarter');
  });
  it('hold monthly goals, and sit under yearly ones', () => {
    const s = store({ goals: [y, q, goal('q2', { level: 'quarter', period: '2027-Q2' })] });
    expect(parentOptions(s, '2027-03').map(g => g.id)).toEqual(['q', 'y']);
    expect(parentOptions(s, '2027-Q1').map(g => g.id)).toEqual(['y']);
    expect(parentOptions(s, '2027-01-10')).toEqual([]);
  });
  it('pass color down and progress up', () => {
    const s = store({ goals: [y, q, goal('m1', { level: 'month', period: '2027-01', parentId: 'q', status: 'done' }), goal('m2', { level: 'month', period: '2027-02', parentId: 'q' })] });
    expect(areaOf(s, s.goals[2]).id).toBe('learning');
    expect(goalProgress(s, y, '2027-02-01').value).toBe(0.5);
  });
  it('keep a monthly goal linked while it stays in the quarter', () => {
    const s = store({ goals: [y, { ...q }, goal('m', { level: 'month', period: '2027-02', parentId: 'q' })] });
    bringAlong(s, 'm', '2027-03');
    expect(s.goals[2].parentId).toBe('q');
    bringAlong(s, 'm', '2027-04');
    expect(s.goals[2].parentId).toBeUndefined();
    expect(areaOf(s, s.goals[2]).id).toBe('learning');
  });
});

describe('bring along', () => {
  it('offers only open goals from the period just before', () => {
    const s = store({ goals: [
      goal('open', { period: '2026-12-20' }), goal('done', { period: '2026-12-20', status: 'done' }),
      goal('retired', { period: '2026-12-20', status: 'retired' }), goal('older', { period: '2026-12-13' }),
      goal('m', { level: 'month', period: '2026-12' }),
    ] });
    expect(openGoalsBefore(s, '2026-12-27').map(g => g.id)).toEqual(['open']);
    expect(openGoalsBefore(s, '2027-01').map(g => g.id)).toEqual(['m']);
  });
  it('moves the goal with its linked tasks, keeping a parent that still covers it', () => {
    const s = store({
      goals: [goal('m', { level: 'month', period: '2026-12', areaId: 'family' }), goal('w', { period: '2026-12-20', parentId: 'm', sample: true })],
      tasks: [task('a', { parentId: 'w', doneDate: '2026-12-21', date: '2026-12-21' }), task('b', { parentId: 'w', date: '2026-12-26' })],
    });
    bringAlong(s, 'w', '2026-12-27');
    expect(s.goals[1]).toMatchObject({ period: '2026-12-27', parentId: 'm', status: 'active' });
    expect(s.goals[1].sample).toBeUndefined();
    expect(goalProgress(s, s.goals[1], '2026-12-29')).toEqual({ value: 0.5, done: 1, total: 2 });
  });
  it('unlinks and keeps the color when the parent does not cover the new period', () => {
    const s = store({ goals: [goal('y', { level: 'year', period: '2026', areaId: 'learning' }), goal('m', { level: 'month', period: '2026-12', parentId: 'y' })] });
    bringAlong(s, 'm', '2027-01');
    expect(s.goals[1].parentId).toBeUndefined();
    expect(areaOf(s, s.goals[1]).id).toBe('learning');
  });
});

describe('parking lot offers', () => {
  it("offers last week's unpulled items but not older ones", () => {
    const s = store({ tasks: [task('last', { parkedWeek: '2026-12-20' }), task('older', { parkedWeek: '2026-12-13' }), task('pulled', { parkedWeek: '2026-12-20', date: '2026-12-22' })] });
    expect(parkedTasks(s, '2026-12-20', '2026-12-29').map(t => t.id)).toEqual(['last']);
    expect(parkedTasks(s, '2026-12-13', '2026-12-29')).toEqual([]);
  });
});
