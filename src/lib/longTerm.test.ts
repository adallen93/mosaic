import { describe, expect, it } from 'vitest';
import { addGoal, bringAlong, deleteGoal, editGoal, startLongTerm } from './actions';
import { aroundDetail, formatAround } from './choices';
import { LONG_TERM, formatPeriod, levelOf, monthsOfPeriod, periodOf, shiftPeriod } from './dateUtils';
import { dueInPeriod, longTermDue } from './due';
import { hasPlan, planFor } from './planning';
import { areaOf, goalInMonths, goalsForYear, parentOptions } from './selectors';
import { getEmptyStore, importJson, loadStore } from './storage';
import { goal, store, task } from './testUtils';

const TODAY = '2026-11-18';
const ultra = () => goal('ultra', { level: 'long', period: LONG_TERM, areaId: 'personal', around: '2029' });
const year = (id: string, parts = {}) => goal(id, { level: 'year', period: '2026', ...parts });

describe('long-term goals', () => {
  it('share one period that never moves', () => {
    expect(levelOf(LONG_TERM)).toBe('long');
    expect(periodOf('long', TODAY)).toBe(LONG_TERM);
    expect(shiftPeriod(LONG_TERM, 1)).toBe(LONG_TERM);
    expect(monthsOfPeriod(LONG_TERM)).toEqual([]);
    expect(formatPeriod(LONG_TERM)).toBe('Long-term');
  });
  it('can hold yearly goals of any year, but not shorter ones', () => {
    const s = store({ goals: [ultra(), goal('old', { level: 'long', period: LONG_TERM, status: 'retired' })] });
    expect(parentOptions(s, '2026').map(g => g.id)).toEqual(['ultra']);
    expect(parentOptions(s, '2031').map(g => g.id)).toEqual(['ultra']);
    for (const p of ['2026-Q4', '2026-11', '2026-11-15', LONG_TERM]) expect(parentOptions(s, p)).toEqual([]);
  });
  it('save a rough year, which can be cleared to someday', () => {
    const s = store();
    addGoal(s, { level: 'long', period: LONG_TERM, title: ' Run an ultramarathon ', areaId: 'personal', around: '2029' });
    expect(s.goals[0]).toMatchObject({ level: 'long', period: LONG_TERM, title: 'Run an ultramarathon', around: '2029' });
    expect(formatAround(s.goals[0])).toBe('Around 2029');
    editGoal(s, s.goals[0].id, { around: undefined });
    expect('around' in s.goals[0]).toBe(false);
    expect(formatAround(s.goals[0])).toBe('Someday');
  });
  it('give their color to yearly goals, and leave it behind when deleted', () => {
    const s = store({ goals: [ultra()] });
    addGoal(s, { level: 'year', period: '2026', title: 'Half marathon', areaId: 'work', parentId: 'ultra' });
    expect(areaOf(s, s.goals[1]).id).toBe('personal');
    deleteGoal(s, 'ultra');
    expect(s.goals).toHaveLength(1);
    expect(s.goals[0].parentId).toBeUndefined();
    expect(areaOf(s, s.goals[0]).id).toBe('personal');
  });
  it('stay linked when a yearly goal is brought along', () => {
    const s = store({ goals: [ultra(), year('half', { parentId: 'ultra' })] });
    bringAlong(s, 'half', '2027');
    expect(s.goals[1]).toMatchObject({ period: '2027', parentId: 'ultra' });
  });
  it('are never due or tied to a month', () => {
    const s = store({ goals: [ultra()] });
    for (const p of ['2026', '2026-Q4', '2026-11', '2026-11-15']) expect(dueInPeriod(s, p, TODAY)).toEqual([]);
    expect(goalInMonths(s.goals[0], ['2026-11'])).toBe(false);
  });
  it('survive a save and reload', () => {
    expect(importJson(JSON.stringify({ ...getEmptyStore(), goals: [ultra()] })).success).toBe(true);
    expect(loadStore().goals).toEqual([ultra()]);
  });
});

describe('rough years', () => {
  it('start next year and keep an older choice', () => {
    expect(aroundDetail(TODAY, undefined, () => {}).choices[0]).toMatchObject({ label: '2027', sub: 'next year' });
    const old = aroundDetail(TODAY, '2025', () => {}).choices[0];
    expect(old).toMatchObject({ label: '2025', on: true });
    expect(old.sub).toBeUndefined();
  });
  it('can be any year, typed as a year or as years from now', () => {
    const picked: (string | undefined)[] = [];
    const { other } = aroundDetail(TODAY, undefined, y => picked.push(y));
    other!.pick(2062);
    other!.pick(35);
    expect(picked).toEqual(['2062', '2061']);
    expect(aroundDetail(TODAY, '2062', () => {}).choices.at(-1)).toMatchObject({ label: '2062', sub: 'in 36 years', on: true });
  });
});

describe('when the rough year comes', () => {
  const due = (s: ReturnType<typeof store>, y: string) => longTermDue(s, y).map(g => g.id);
  const setup = () => {
    const s = store({ goals: [ultra(), goal('spanish', { level: 'long', period: LONG_TERM }), year('half', { parentId: 'ultra' })] });
    startLongTerm(s, 'ultra', '2029');
    return { s, long: s.goals[0], made: s.goals[3] };
  };
  it('asks that year and after, never before, and never about someday', () => {
    const s = store({ goals: setup().s.goals.slice(0, 3) });
    expect(due(s, '2028')).toEqual([]);
    expect(due(s, '2029')).toEqual(['ultra']);
    expect(due(s, '2031')).toEqual(['ultra']);
    editGoal(s, 'ultra', { around: '2032' });
    expect(due(s, '2031')).toEqual([]);
  });
  it('makes a linked yearly goal, keeps the rest, and stops asking', () => {
    const { s, made } = setup();
    expect(made).toMatchObject({ level: 'year', period: '2029', title: 'ultra', areaId: 'personal', parentId: 'ultra', finishes: true });
    expect(s.goals[2].parentId).toBe('ultra');
    expect(due(s, '2029')).toEqual([]);
  });
  it('finishes both together, and undoes both', () => {
    const { s, long, made } = setup();
    editGoal(s, made.id, { status: 'done' });
    expect(long.status).toBe('done');
    editGoal(s, made.id, { status: 'active' });
    expect(long.status).toBe('active');
  });
  it('is not finished by other goals linked to it, or by retiring', () => {
    const { s, long, made } = setup();
    editGoal(s, 'half', { status: 'done' });
    editGoal(s, made.id, { status: 'retired' });
    expect(long.status).toBe('active');
    expect(due(s, '2029')).toEqual(['ultra']);
  });
  it('leaves an unfinished one to be brought along, and still finishes from there', () => {
    const { s, long, made } = setup();
    expect(due(s, '2030')).toEqual([]);
    bringAlong(s, made.id, '2030');
    editGoal(s, made.id, { status: 'done' });
    expect(long.status).toBe('done');
  });
  it('asks again if it was left behind for more than a year', () => {
    expect(due(setup().s, '2031')).toEqual(['ultra']);
  });
  it('forgets when linked elsewhere or when the long-term goal is deleted', () => {
    const moved = setup();
    editGoal(moved.s, moved.made.id, { parentId: 'spanish' });
    editGoal(moved.s, moved.made.id, { status: 'done' });
    expect(moved.s.goals.slice(0, 2).map(g => g.status)).toEqual(['active', 'active']);
    const deleted = setup();
    deleteGoal(deleted.s, 'ultra');
    expect('finishes' in deleted.made).toBe(false);
  });
});

describe("a year's goals", () => {
  const goals = [ultra(), goal('japan', { level: 'long', period: LONG_TERM }), year('books'), year('half', { parentId: 'ultra' })];
  const ids = (y: string, list = goals) => {
    const { own, long } = goalsForYear(store({ goals: list }), y, TODAY);
    return { own: own.map(g => g.id), long: long.map(l => [l.goal.id, l.goals.map(g => g.id)]) };
  };
  it('are split by whether they are part of something longer', () => {
    expect(ids('2026')).toEqual({ own: ['books'], long: [['ultra', ['half']], ['japan', []]] });
  });
  it('show unsupported long-term goals now and later, not in the past', () => {
    expect(ids('2027').long).toEqual([['ultra', []], ['japan', []]]);
    expect(ids('2025').long).toEqual([]);
  });
  it('keep a finished or retired long-term goal only where it was supported', () => {
    for (const status of ['done', 'retired'] as const) {
      const list = goals.map(g => (g.level === 'long' ? { ...g, status } : g));
      expect(ids('2026', list).long).toEqual([['ultra', ['half']]]);
      expect(ids('2027', list).long).toEqual([]);
    }
  });
  it('are never lost when the link is to a missing goal', () => {
    expect(ids('2026', [year('x', { parentId: 'gone' })]).own).toEqual(['x']);
  });
});

describe('planning any period', () => {
  it('uses the suggestion wording where there is one', () => {
    expect(planFor(store(), '2026-11', TODAY)).toEqual({ kind: 'month', period: '2026-11', label: 'Plan the rest of this month' });
    expect(planFor(store({ goals: [goal('w', { period: '2026-11-22' })] }), '2026-11-22', TODAY)?.label).toBe("Adjust next week's plan");
  });
  it('names anything further off, and years', () => {
    expect(planFor(store(), '2027-03', TODAY)).toEqual({ kind: 'month', period: '2027-03', label: 'Plan March 2027' });
    expect(planFor(store(), '2027', TODAY)).toEqual({ kind: 'year', period: '2027', label: 'Plan 2027' });
    expect(planFor(store({ goals: [year('y')] }), '2026', TODAY)?.label).toBe('Adjust the plan for 2026');
    expect(planFor(store(), LONG_TERM, TODAY)).toBeNull();
  });
  it('counts a parking lot as a plan for a week', () => {
    const s = store({ tasks: [task('t', { parkedWeek: '2026-11-15' })] });
    expect(hasPlan(s, '2026-11-15')).toBe(true);
    expect(hasPlan(s, '2026-11')).toBe(false);
  });
});
