import type { Goal, MosaicStore, Task } from '../types';
import { defaultAreas } from '../constants';
import { doByOptions } from './doBy';
import { LONG_TERM, addDays, addMonths, dayOfWeek, monthOf, monthsOfPeriod, quarterOf, weekStart } from './dateUtils';

const WEEKS_BACK = 6;

type AreaKey = 'work' | 'family' | 'personal' | 'community' | 'learning';
const AREAS: AreaKey[] = ['work', 'family', 'personal', 'community', 'learning'];

const YEAR_GOALS: Record<AreaKey, string> = {
  work: 'Launch the new reporting tool',
  family: 'Make time for monthly adventures',
  personal: 'Run a half marathon',
  community: 'Get the neighborhood garden going',
  learning: 'Read 20 good books',
};

const MONTH_GOALS: Record<AreaKey, string[]> = {
  work: ['Ship the first draft of the dashboard', 'Get three people testing it'],
  family: ['Plan a weekend away', 'Start a Friday game night'],
  personal: ['Run three times a week', 'Build up to a 10K'],
  community: ['Sign up ten garden volunteers', 'Host a block dinner'],
  learning: ['Finish two books', 'Work through the photography course'],
};

const QUARTER_GOALS: Record<AreaKey, string> = {
  work: 'Get the first version into real hands',
  family: 'Two small trips together',
  personal: 'Build a steady running base',
  community: 'Pick the plot and gather a crew',
  learning: 'Make reading a nightly habit',
};

const WEEK_GOALS: Record<AreaKey, string[]> = {
  work: ['Finish the summary page', 'Clear the review queue', 'Sketch the next release'],
  family: ['One unhurried evening out', 'Print the summer photos', 'Pick dates for the trip'],
  personal: ['Two easy runs and a long one', 'Lights out by 10:30', 'Morning study before the phone'],
  community: ['Call the volunteers', 'Bring dinner to a neighbor', 'Draw up the planting plan'],
  learning: ['Read 100 pages', 'Two photography lessons', 'Write up book notes'],
};

/** Title, estimate, actual (minutes). */
const TASKS: Record<AreaKey, [string, number, number][]> = {
  work: [
    ['Draft the summary section', 60, 75], ['Review pull requests', 30, 30], ['Prep for the team meeting', 30, 20],
    ['Fix the export bug', 60, 90], ['Write the weekly update', 15, 20], ['Deep work on the dashboard', 120, 120],
  ],
  family: [
    ['Park after school', 60, 90], ['Cook dinner together', 45, 60], ['Call Mom', 15, 35],
    ['Board games', 60, 90], ['Sort the photo box', 30, 50], ['Date night', 120, 180],
  ],
  personal: [
    ['Easy run', 30, 30], ['Long run', 60, 70], ['Morning study', 30, 30],
    ['Journal', 15, 10], ['Stretch and unwind', 15, 15], ['Meal prep', 60, 60],
  ],
  community: [
    ['Set up chairs for the potluck', 30, 45], ['Check in on a neighbor', 30, 40], ['Prepare the lesson', 45, 60],
    ['Email the volunteers', 15, 15], ['Help with a move', 120, 150],
  ],
  learning: [
    ['Read a chapter', 30, 30], ['Photography lesson', 45, 40], ['Practice Spanish', 15, 15], ['Write up book notes', 30, 25],
  ],
};

const WEEKDAY_MIX: AreaKey[] = ['work', 'work', 'work', 'family', 'personal', 'personal', 'learning', 'community'];
const SATURDAY_MIX: AreaKey[] = ['family', 'family', 'family', 'personal', 'community', 'learning'];
const SUNDAY_MIX: AreaKey[] = ['personal', 'personal', 'community', 'community', 'family'];

/** A small repeatable random source, so the same day always gives the same data. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** About six weeks of history ending on `today`, every record marked as sample. */
export function createSampleStore(today: string): MosaicStore {
  const random = seeded(20);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const thisWeek = weekStart(today);
  const firstWeek = addDays(thisWeek, -7 * WEEKS_BACK);
  const goals: Goal[] = [];
  const tasks: Task[] = [];

  const goal = (fields: Pick<Goal, 'level' | 'period' | 'title' | 'areaId' | 'status'> & { parentId?: string; around?: string }, created: string) => {
    const g: Goal = { id: `sample-g${goals.length + 1}`, ...fields, createdAt: `${created}T08:00:00.000Z`, sample: true };
    if (!g.parentId) delete g.parentId;
    // The reading goal counts books. What's linked beneath it is about other things, except "Finish two books".
    if (g.title === YEAR_GOALS.learning) {
      Object.assign(g, { target: 20, unit: 'books' });
      g.entries = [];
      for (let date = addDays(`${g.period}-01-01`, 18); date <= today && date.startsWith(g.period); date = addDays(date, 21)) {
        g.entries.push({ id: `${g.id}-${date}`, date, amount: 1, sample: true });
      }
    } else if (g.title === MONTH_GOALS.learning[0]) Object.assign(g, { target: 2, unit: 'books' });
    else if (g.areaId === 'learning') g.separate = true;
    goals.push(g);
    return g;
  };
  const task = (title: string, areaId: AreaKey, fields: Partial<Task>, created: string) => {
    const minute = String(tasks.length % 60).padStart(2, '0');
    tasks.push({ id: `sample-t${tasks.length + 1}`, title, areaId, ...fields, createdAt: `${created}T09:${minute}:00.000Z`, sample: true });
  };

  // Two for the years ahead. The running goals are part of the first; nothing is planned for the second yet.
  const ultra = goal({ level: 'long', period: LONG_TERM, title: 'Run an ultramarathon', areaId: 'personal', status: 'active', around: String(Number(today.slice(0, 4)) + 3) }, firstWeek);
  goal({ level: 'long', period: LONG_TERM, title: 'Speak Spanish comfortably', areaId: 'learning', status: 'active' }, firstWeek);

  // Yearly goals for every year the history touches, one of them retired.
  const months: string[] = [];
  for (let m = monthOf(firstWeek); m <= monthOf(today); m = addMonths(m, 1)) months.push(m);
  for (const year of new Set(months.map(m => m.slice(0, 4)))) {
    for (const area of AREAS) {
      goal({ level: 'year', period: year, title: YEAR_GOALS[area], areaId: area, status: 'active', parentId: area === 'personal' ? ultra.id : undefined }, `${year}-01-01`);
    }
    goal({ level: 'year', period: year, title: 'Learn woodworking', areaId: 'learning', status: 'retired' }, `${year}-01-01`);
  }

  // One quarterly goal for each quarter, under that area's yearly goal.
  const areaFor = (monthIndex: number, offset: number) => AREAS[(monthIndex + offset) % AREAS.length];
  const yearGoal = (year: string, area: AreaKey) => goals.find(g => g.level === 'year' && g.period === year && g.areaId === area);
  for (const quarter of new Set(months.map(quarterOf))) {
    const area = areaFor(months.findLastIndex(m => quarterOf(m) === quarter), 0);
    goal({
      level: 'quarter', period: quarter, title: QUARTER_GOALS[area], areaId: area, status: 'active',
      parentId: yearGoal(quarter.slice(0, 4), area)?.id,
    }, monthsOfPeriod(quarter)[0] + '-01');
  }

  // Two monthly goals each, under a quarterly goal where one fits. The second one from last month is still open.
  months.forEach((month, i) => {
    [0, 2].forEach((offset, slot) => {
      const area = areaFor(i, offset);
      const past = month < monthOf(today);
      const stillOpen = slot === 1 && month === addMonths(monthOf(today), -1);
      const parent = goals.find(g => g.period === quarterOf(month) && g.areaId === area) ?? yearGoal(month.slice(0, 4), area);
      goal({
        level: 'month', period: month, title: MONTH_GOALS[area][i % 2], areaId: area,
        status: past && !stillOpen ? 'done' : 'active', parentId: parent?.id,
      }, `${month}-01`);
    });
  });

  // Three weekly goals each: two linked to the month, one on its own.
  for (let w = 0; w <= WEEKS_BACK; w++) {
    const week = addDays(firstWeek, 7 * w);
    const month = week === thisWeek ? monthOf(today) : monthOf(addDays(week, 3));
    const parents = goals.filter(g => g.level === 'month' && g.period === month);
    const loose = AREAS.filter(a => !parents.some(p => p.areaId === a))[w % 3];
    const wanted = [...parents.map(p => ({ area: p.areaId as AreaKey, parentId: p.id })), { area: loose, parentId: undefined }];
    wanted.forEach(({ area, parentId }, slot) => {
      const stillOpen = w === WEEKS_BACK || (slot === 1 && w >= WEEKS_BACK - 2);
      goal({
        level: 'week', period: week, title: WEEK_GOALS[area][w % 3], areaId: area,
        status: stillOpen ? 'active' : 'done', parentId,
      }, week);
    });
  }

  // A few do-by dates: one coming up this year, one this week, and one that has passed.
  const setDoBy = (g: Goal | undefined, index: number) => { if (g) g.doBy = doByOptions(g.period)[index].end; };
  setDoBy(goals.find(g => g.period === today.slice(0, 4) && g.areaId === 'learning'), 3);
  setDoBy(goals.find(g => g.period === thisWeek), 6);
  setDoBy(goals.find(g => g.period === addMonths(monthOf(today), -1) && g.status === 'active'), 2);

  const weekGoal = (date: string, area?: AreaKey) =>
    goals.find(g => g.level === 'week' && g.period === weekStart(date) && (!area || g.areaId === area));

  // Daily history up to yesterday, with light days and blank ones.
  for (let date = firstWeek; date < today; date = addDays(date, 1)) {
    const dow = dayOfWeek(date);
    const mix = dow === 0 ? SUNDAY_MIX : dow === 6 ? SATURDAY_MIX : WEEKDAY_MIX;
    const roll = random();
    const count = roll < 0.14 ? 0 : roll < 0.4 ? 1 + Math.floor(random() * 2) : 3 + Math.floor(random() * 3);
    const used = new Set<string>();
    for (let i = 0; i < count; i++) {
      const area = pick(mix);
      const [title, estimate, actual] = pick(TASKS[area]);
      const [linked, estimated, timed, unplanned] = [random() < 0.6, random() < 0.6, random() < 0.7, random() < 0.25];
      if (used.has(title)) continue;
      used.add(title);
      const parent = linked ? weekGoal(date, area) : undefined;
      task(title, area, {
        date, firstDate: date, doneDate: date,
        ...(parent && { parentId: parent.id }),
        ...(unplanned ? { unplanned: true } : estimated && { estimateMin: estimate }),
        ...(timed && { actualMin: actual }),
      }, date);
    }
  }

  // Today, partly done.
  const open = (title: string, area: AreaKey, date: string, extra: Partial<Task> = {}) => {
    const parent = weekGoal(date, area);
    task(title, area, { date, firstDate: date, ...(parent && { parentId: parent.id }), ...extra }, date);
  };
  open('Morning study', 'personal', today, { doneDate: today, estimateMin: 30, actualMin: 30 });
  open('Deep work on the dashboard', 'work', today, { priority: true, estimateMin: 120 });
  open('Cook dinner together', 'family', today);

  // Still around, faded, and parked.
  open('Email the volunteers', 'community', addDays(today, -2), { estimateMin: 15 });
  open('Pick up library holds', 'learning', addDays(today, -4));
  open('Clean out the garage shelf', 'family', addDays(today, -12));
  const park = (title: string, area: AreaKey, week: string) => task(title, area, { parkedWeek: week }, week);
  park('Book the dentist', 'personal', thisWeek);
  park('Write a thank-you note', 'community', thisWeek);
  park('Research a new lens', 'learning', thisWeek);
  park('Fix the squeaky door', 'family', addDays(thisWeek, -7));
  park('Try the new trail', 'personal', addDays(thisWeek, -21));

  return {
    version: 1,
    areas: defaultAreas(),
    goals,
    tasks,
    reflections: {
      [addMonths(monthOf(today), -1)]: { text: 'More slow evenings. The long runs felt great.', sample: true },
    },
    dismissedBanners: [],
  };
}
