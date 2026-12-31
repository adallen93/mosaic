import { useEffect, useState } from 'react';
import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import type { PlanOption } from '../../lib/planning';
import { openGoalsBefore, previousPeriod } from '../../lib/planning';
import { addGoal, bringAlong, editGoal, parkTask, putBack, reorderTasks, reparkTask, setReflection, startLongTerm } from '../../lib/actions';
import { dueInPeriod, longTermDue } from '../../lib/due';
import { areaBalance, areaOf, goalsFor, parkedTasks, resolveAreaId } from '../../lib/selectors';
import { LONG_TERM, daysOfPeriod, formatMonthYear, formatPeriod, formatWeek, monthName, monthsOfPeriod, periodOf, weekEnd } from '../../lib/dateUtils';
import { areaDetail, aroundDetail, formatAround } from '../../lib/choices';
import { Dot } from '../shared/Controls';
import { Caret, ChoiceMenu, ChoicePage, Menu } from '../shared/Menu';
import { GoalForm } from '../shared/GoalForm';
import { Sortable } from '../shared/Sortable';
import { DueList } from '../shared/DueList';
import { TaskRow } from '../shared/TaskRow';
import { TaskEditor } from '../shared/TaskEditor';
import { AreaBalance } from '../lookback/AreaBalance';
import { ColorCalendar } from '../lookback/ColorCalendar';
import { GoalList } from './GoalList';

type Step = 'glance' | 'goals' | 'parking';

const PROMPTS: Record<PlanOption['kind'], { ask: string; hint: string }> = {
  week: { ask: 'What would make it a good week?', hint: 'Two to four, or fewer. Linking to a monthly goal is optional.' },
  month: { ask: 'What matters most?', hint: 'One or two is plenty. Each can be part of a quarterly or yearly goal.' },
  quarter: { ask: 'What would you love to have done by the end of it?', hint: 'One or two is plenty. Each can be part of a yearly goal.' },
  year: { ask: 'What would make it a good year?', hint: 'A few is plenty. Each can be part of a long-term goal.' },
};

export function PlanFlow({ option, onClose }: { option: PlanOption; onClose: () => void }) {
  const { store, today } = useMosaic();
  const { kind, period } = option;
  const before = previousPeriod(period);

  // Nothing to look back on means starting straight at the goals. Fixed once the flow opens.
  const [steps] = useState<Step[]>(() => {
    const { from, to } = daysOfPeriod(before);
    const history = goalsFor(store, before).length > 0 || areaBalance(store, from, to).completions > 0;
    const rest: Step[] = kind === 'week' ? ['goals', 'parking'] : ['goals'];
    return history ? ['glance', ...rest] : rest;
  });
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  const current = before === periodOf(kind, today);

  useEffect(() => { window.scrollTo(0, 0); }, [index]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-stone-100">{option.label}</h1>
          <p className="text-sm text-stone-400">{formatPeriod(period)}</p>
        </div>
        <button type="button" className="btn-quiet" onClick={onClose}>Close</button>
      </div>

      {step === 'glance' && (
        kind === 'week' ? <WeekGlance week={before} current={current} />
        : kind === 'month' ? <MonthGlance month={before} current={current} />
        : <LongGlance period={before} current={current} />
      )}
      {step === 'goals' && <GoalStep option={option} current={current} />}
      {step === 'parking' && <ParkingStep week={period} current={current} />}

      <div className="flex items-center gap-2">
        {index > 0 && <button type="button" className="btn btn-plain" onClick={() => setIndex(i => i - 1)}>Back</button>}
        <button type="button" className="btn btn-main ml-auto" onClick={() => (last ? onClose() : setIndex(i => i + 1))}>
          {last ? 'Done' : step === 'glance' ? 'On to goals' : 'Next'}
        </button>
      </div>
    </div>
  );
}

function WeekGlance({ week, current }: { week: string; current: boolean }) {
  const { store } = useMosaic();
  return (
    <>
      <p className="text-sm text-stone-400">{current ? 'This week so far.' : 'A quick look at last week.'} Skip ahead whenever you like.</p>
      <AreaBalance from={week} to={weekEnd(week)} label={formatWeek(week)} />
      <GoalList goals={goalsFor(store, week).filter(g => g.status !== 'retired')} />
    </>
  );
}

function MonthGlance({ month, current }: { month: string; current: boolean }) {
  const { store, update } = useMosaic();
  return (
    <>
      <p className="text-sm text-stone-400">{current ? `${monthName(month)} so far` : monthName(month)}, in color. Skip ahead whenever you like.</p>
      <ColorCalendar months={[month]} />
      <AreaBalance from={`${month}-01`} to={`${month}-31`} label={formatMonthYear(month)} />
      <GoalList goals={goalsFor(store, month).filter(g => g.status !== 'retired')} />
      <div className="card">
        <label htmlFor="reflection" className="text-sm font-medium text-stone-200">What do you want more of?</label>
        <textarea
          id="reflection"
          rows={3}
          className="field mt-2 resize-none"
          placeholder="Optional"
          value={store.reflections[month]?.text ?? ''}
          onChange={e => update(s => setReflection(s, month, e.target.value))}
        />
      </div>
    </>
  );
}

/** A quarter or a year. */
function LongGlance({ period, current }: { period: string; current: boolean }) {
  const { store } = useMosaic();
  return (
    <>
      <p className="text-sm text-stone-400">{formatPeriod(period)}{current ? ' so far' : ''}, in color. Skip ahead whenever you like.</p>
      <ColorCalendar months={monthsOfPeriod(period)} />
      <AreaBalance {...daysOfPeriod(period)} label={formatPeriod(period)} />
      <GoalList goals={goalsFor(store, period).filter(g => g.status !== 'retired')} />
    </>
  );
}

function GoalStep({ option, current }: { option: PlanOption; current: boolean }) {
  const { store } = useMosaic();
  const { kind, period } = option;
  const goals = goalsFor(store, period).filter(g => g.status !== 'retired');
  return (
    <>
      {kind === 'year' && <LongTermDue year={period} />}
      <div className="card space-y-4">
        <div>
          <p className="text-sm font-medium text-stone-200">{PROMPTS[kind].ask}</p>
          <p className="text-xs text-stone-400 mt-0.5">{PROMPTS[kind].hint}</p>
        </div>
        <GoalList goals={goals} />
        {(kind === 'month' || kind === 'quarter') && goals.length >= 3 && (
          <p className="text-xs text-stone-400">That's {goals.length} for the {kind}. Fewer often feels lighter, but it's up to you.</p>
        )}
        <GoalForm period={period} placeholder={`A goal for the ${kind}`} />
      </div>
      {kind === 'year' && <LongTermGoals />}
      <DueGoals option={option} />
      <OpenGoals option={option} heading={`Still open from ${current ? 'this' : 'last'} ${kind}`} />
    </>
  );
}

/** Long-term goals whose rough year has come: take one on, or give it more time. */
function LongTermDue({ year }: { year: string }) {
  const { store, today, update } = useMosaic();
  const due = longTermDue(store, year);
  if (due.length === 0) return null;
  const heading = `Around ${year}`;
  const later = (goal: Goal) => {
    const detail = aroundDetail(today, goal.around, around => update(s => editGoal(s, goal.id, { around })));
    return { ...detail, choices: detail.choices.filter(c => Number(c.key) > Number(year)) };
  };
  return (
    <section className="card" aria-label={heading}>
      <p className="text-sm font-medium text-stone-200">{heading}</p>
      <p className="text-xs text-stone-400 mt-0.5 mb-1">Is this the year?</p>
      <ul className="divide-y divide-stone-800">
        {due.map(g => (
          <li key={g.id} className="py-3 last:pb-0">
            <div className="flex items-start gap-2.5">
              <Dot color={areaOf(store, g).color} className="w-2.5 h-2.5 mt-[5px]" />
              <span className="flex-1 min-w-0 text-sm text-stone-200 break-words">{g.title}</span>
              {g.around !== year && <span className="text-xs text-stone-400 mt-0.5 whitespace-nowrap">{formatAround(g)}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <button type="button" className="pill !text-stone-100" onClick={() => update(s => startLongTerm(s, g.id, year))}>Make it a {year} goal</button>
              <Menu label={`Not yet: choose a later year for ${g.title}`} button={<>Not yet<Caret /></>}>
                {close => <ChoicePage detail={later(g)} close={close} />}
              </Menu>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Kept beside the year's goals, since those are what can be part of them. */
function LongTermGoals() {
  const { store } = useMosaic();
  return (
    <section className="card space-y-4" aria-label="Long-term goals">
      <div>
        <p className="text-sm font-medium text-stone-200">Long-term goals</p>
        <p className="text-xs text-stone-400 mt-0.5">Anything more than a year away. A rough year is enough.</p>
      </div>
      <GoalList goals={goalsFor(store, LONG_TERM)} />
      <GoalForm period={LONG_TERM} placeholder="A long-term goal" />
    </section>
  );
}

/** Longer-range goals due in the time being planned. Adding one makes a linked goal for it. */
function DueGoals({ option }: { option: PlanOption }) {
  const { store, today, update } = useMosaic();
  const { kind, period } = option;
  return (
    <DueList
      heading={`Due ${kind === 'week' ? '' : 'in '}${formatPeriod(period)}`}
      items={dueInPeriod(store, period, today)}
      onAdd={({ goal, linkTo }) => update(s => addGoal(s, { level: kind, period, title: goal.title, areaId: resolveAreaId(s, goal), parentId: linkTo.id }))}
    />
  );
}

function OpenGoals({ option, heading }: { option: PlanOption; heading: string }) {
  const { store, update } = useMosaic();
  // Remembered so a tap by accident can be put back.
  const [moved, setMoved] = useState<Goal[]>([]);
  const open = openGoalsBefore(store, option.period);
  if (open.length + moved.length === 0) return null;

  function undo(original: Goal) {
    update(s => putBack(s, original));
    setMoved(list => list.filter(g => g.id !== original.id));
  }

  return (
    <div className="card" role="group" aria-label={heading}>
      <p className="section-label mb-2">{heading}</p>
      <ul className="divide-y divide-stone-800">
        {[...open, ...moved].map(g => {
          const isMoved = moved.includes(g);
          return (
            <li key={g.id} className="flex items-center gap-2.5 py-1">
              <Dot color={areaOf(store, g).color} />
              <span className={`flex-1 min-w-0 text-sm break-words ${isMoved ? 'text-stone-400' : 'text-stone-200'}`}>{g.title}</span>
              {isMoved
                ? <button type="button" className="btn-quiet !text-xs" onClick={() => undo(g)}>Put back</button>
                : (
                  <button type="button" className="btn-quiet !text-xs" onClick={() => {
                    setMoved(list => [...list, g]);
                    update(s => bringAlong(s, g.id, option.period));
                  }}>
                    Bring along
                  </button>
                )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ParkingStep({ week, current }: { week: string; current: boolean }) {
  const { store, today, update } = useMosaic();
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const parked = parkedTasks(store, week, today);
  const earlier = parkedTasks(store, previousPeriod(week), today);
  const task = store.tasks.find(t => t.id === editing);

  return (
    <>
      <div className="card space-y-3">
        <div>
          <p className="text-sm font-medium text-stone-200">Parking lot</p>
          <p className="text-xs text-stone-400 mt-0.5">Things to get to sometime this week. No days needed.</p>
        </div>
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault();
            if (!title.trim()) return;
            update(s => parkTask(s, { title, areaId }, week));
            setTitle('');
            setAreaId('');
          }}
        >
          <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder="Sometime this week" aria-label="Parking lot item" enterKeyHint="done" />
          <div className="flex items-center justify-between gap-2">
            <ChoiceMenu detail={areaDetail(store, areaId, setAreaId)} />
            <button type="submit" className="btn btn-main">Park</button>
          </div>
        </form>
        {parked.length > 0 && (
          <Sortable items={parked} onReorder={ids => update(s => reorderTasks(s, ids))} label="Parked" className="divide-y divide-stone-800 -mx-4">
            {(t, handle) => <TaskRow task={t} onOpen={() => setEditing(t.id)}>{handle}</TaskRow>}
          </Sortable>
        )}
      </div>
      {earlier.length > 0 && (
        <div className="card !px-0" role="group" aria-label="Earlier parking lot">
          <p className="section-label px-4 mb-1">From {current ? "this" : "last"} week's parking lot</p>
          <div className="divide-y divide-stone-800">
            {earlier.map(t => (
              <TaskRow key={t.id} task={t} onOpen={() => setEditing(t.id)}>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => reparkTask(s, t.id, week))}>Bring along</button>
              </TaskRow>
            ))}
          </div>
        </div>
      )}
      {task && <TaskEditor key={task.id} task={task} onClose={() => setEditing(null)} />}
    </>
  );
}
