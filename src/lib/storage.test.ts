import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as st from './storage';
import * as a from './actions';
import * as sel from './selectors';
import { planSuggestions } from './planning';
import { addDays, monthOf, weekStart } from './dateUtils';
import { createSampleStore } from './sampleData';
import { goal, store, task } from './testUtils';

const NOON = new Date(2026, 11, 29, 12);
beforeEach(() => { localStorage.clear(); vi.useFakeTimers({ now: NOON }); });
afterEach(() => { vi.useRealTimers(); });

describe('saving', () => {
  it('seeds sample data only when nothing is saved', () => {
    expect(sel.hasSample(st.loadStore())).toBe(true);
    st.saveStore(store());
    expect(st.loadStore().tasks).toEqual([]);
  });
  it("keeps both tabs' tasks", () => {
    st.saveStore(store());
    st.loadStore(); // tab 1 opens
    st.loadStore(); // tab 2 opens
    st.update(s => a.planTask(s, { title: 'one', areaId: 'work' }, '2026-12-29'));
    st.update(s => a.planTask(s, { title: 'two', areaId: 'work' }, '2026-12-29'));
    expect(st.loadStore().tasks.map(t => t.title)).toEqual(['one', 'two']);
  });
});

describe('unreadable data', () => {
  it.each([
    ['broken JSON', '{"version":1,'], ['an unknown version', '{"version":99}'], ['null', 'null'],
    ['missing lists', '{"version":1}'], ['an empty string', ''],
  ])('sets aside %s and starts empty, also after a reload', (_, raw) => {
    localStorage.setItem(st.STORAGE_KEY, raw);
    for (let i = 0; i < 2; i++) {
      const s = st.loadStore();
      expect(s.goals).toEqual([]);
      expect(s.tasks).toEqual([]);
      expect(s.areas).toHaveLength(5);
      expect(st.getRecoveryCopy()).toBe(raw);
    }
  });
});

describe('export and import', () => {
  it('restores an identical store', () => {
    const before = st.loadStore();
    const file = st.exportJson();
    localStorage.clear();
    expect(st.importJson(file).success).toBe(true);
    expect(st.loadStore()).toEqual(before);
  });
  it('refuses other files and keeps current data', () => {
    st.saveStore(store({ tasks: [task('mine')] }));
    for (const bad of ['nope', '{}', '{"version":1,"records":{}}', '{"version":1,"areas":[],"goals":[],"tasks":[],"reflections":{},"dismissedBanners":[]}']) {
      expect(st.importJson(bad).success).toBe(false);
    }
    expect(st.loadStore().tasks[0].id).toBe('mine');
  });
  it('names the file by local date', () => {
    vi.setSystemTime(new Date(2026, 11, 29, 23, 30));
    expect(st.exportFilename()).toBe('mosaic-backup-2026-12-29.json');
  });
});

describe('jewel tones', () => {
  it('recolors data saved with the old colors and leaves everything else alone', () => {
    const old = store({ tasks: [task('mine')] });
    old.areas[0].color = '#3b82f6';
    old.areas[1].color = '#123456';
    st.saveStore(old);
    const s = st.loadStore();
    expect(s.areas.map(a => a.color)).toEqual(['#1E4E8C', '#123456', '#146B52', '#9E2A47', '#5E3A8C']);
    expect(s.areas.map(a => a.name)).toEqual(old.areas.map(a => a.name));
    expect(s.tasks).toEqual(old.tasks);
  });
});

describe('sample data', () => {
  it('is repeatable, fully marked, and valid on every weekday and around new year', () => {
    for (let i = 0; i < 40; i++) {
      const today = addDays('2026-12-01', i);
      const s = createSampleStore(today);
      expect(createSampleStore(today)).toEqual(s);
      expect(sel.hasOwnData(s)).toBe(false);
      const known = new Set(s.goals.map(g => g.id));
      const linked = [...s.goals, ...s.tasks].filter(x => x.parentId);
      expect(linked.every(x => known.has(x.parentId!))).toBe(true);
      expect(s.tasks.every(t => !t.doneDate || t.doneDate <= today)).toBe(true);
      expect(new Set(s.goals.map(g => g.level)).size).toBe(4);
      for (const stage of ['today', 'around', 'parked', 'waiting', 'faded'] as const) {
        expect(sel.tasksInStage(s, stage, today).length).toBeGreaterThan(0);
      }
      expect(s.goals.some(g => g.period === weekStart(today))).toBe(true);
      expect(s.goals.some(g => g.period === monthOf(today))).toBe(true);
      expect(planSuggestions(s, today).list.length).toBeGreaterThan(0);
    }
  });
  it('has blank days and about six weeks of history', () => {
    const s = createSampleStore('2026-12-29');
    const days = Array.from({ length: 42 }, (_, i) => sel.doneOn(s, addDays('2026-12-29', -1 - i)).length);
    expect(days.filter(n => n === 0).length).toBeGreaterThan(2);
    expect(days.filter(n => n > 0).length).toBeGreaterThan(25);
  });
  it('clears without touching the user’s own items or areas', () => {
    st.update(s => {
      a.planTask(s, { title: 'mine', areaId: 'work', parentId: s.goals.find(g => g.level === 'week' && g.areaId !== 'work')!.id }, '2026-12-29');
    });
    const color = (() => { const s = st.loadStore(); return sel.areaOf(s, s.tasks.at(-1)!).color; })();
    const s = st.update(a.clearSample);
    expect(s.goals).toEqual([]);
    expect(s.reflections).toEqual({});
    expect(s.areas).toHaveLength(5);
    expect(s.tasks.map(t => t.title)).toEqual(['mine']);
    expect(s.tasks[0].parentId).toBeUndefined();
    expect(sel.areaOf(s, s.tasks[0]).color).toBe(color);
  });
  it('keeps a sample task that was checked off, with its color', () => {
    const s = store({ goals: [goal('g', { areaId: 'family', sample: true })], tasks: [task('t', { parentId: 'g', date: '2026-12-29', sample: true }), task('u', { sample: true })] });
    a.editTask(s, 't', { doneDate: '2026-12-29' });
    a.clearSample(s);
    expect(s.tasks.map(t => t.id)).toEqual(['t']);
    expect(sel.areaOf(s, s.tasks[0]).id).toBe('family');
  });
  it.each<[string, (s: ReturnType<typeof store>) => void]>([
    ['letting go', s => a.letGo(s, 't')], ['moving', s => a.moveToDay(s, 't', '2026-12-29')],
    ['editing', s => a.editTask(s, 't', { title: 'new' })], ['re-parking', s => a.reparkTask(s, 't', '2026-12-27')],
  ])('makes a record the user’s own after %s', (_, change) => {
    const s = store({ tasks: [task('t', { sample: true })] });
    change(s);
    expect(s.tasks[0].sample).toBeUndefined();
  });
  it('does not claim children when a parent changes', () => {
    const s = store({ goals: [goal('g', { sample: true })], tasks: [task('t', { parentId: 'g', sample: true })] });
    a.editGoal(s, 'g', { areaId: 'learning' });
    expect(s.goals[0].sample).toBeUndefined();
    expect(s.tasks[0].sample).toBe(true);
  });
});
