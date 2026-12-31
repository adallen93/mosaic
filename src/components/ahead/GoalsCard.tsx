import { useState } from 'react';
import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { formatAround } from '../../lib/choices';
import { hasPlan, planFor, type PlanOption } from '../../lib/planning';
import { areaOf, goalsFor, goalsForYear } from '../../lib/selectors';
import { formatPeriod, formatShortMonth, levelOf, periodOf, shiftPeriod } from '../../lib/dateUtils';
import { Dot, Stepper } from '../shared/Controls';
import { GoalEditor } from '../shared/GoalEditor';
import { Caret, Menu, MenuPage, MenuRow } from '../shared/Menu';
import { GoalList } from './GoalList';

const RANGES = { year: 'Year', quarter: 'Quarter', month: 'Month', week: 'Week' } as const;
export type Range = keyof typeof RANGES;

const shortPeriod = (period: string) => (levelOf(period) === 'month' ? formatShortMonth(period) : formatPeriod(period));

/** 'This month', 'Next month', 'Last month', or how far off it is. */
function relative(period: string, now: string): string {
  const level = levelOf(period);
  if (period === now) return `This ${level}`;
  if (period === shiftPeriod(now, 1)) return `Next ${level}`;
  if (period === shiftPeriod(now, -1)) return `Last ${level}`;
  return period < now ? 'Past' : 'Later';
}

interface Props {
  range: Range;
  period: string;
  onRange: (range: Range) => void;
  onPeriod: (period: string) => void;
  onPlan: (option: PlanOption) => void;
}

/** One period's goals: which range, which one of them, and a way into planning it. */
export function GoalsCard({ range, period, onRange, onPeriod, onPlan }: Props) {
  const { store, today } = useMosaic();
  const now = periodOf(range, today);
  const plan = period < now ? null : planFor(store, period, today);
  const goals = goalsFor(store, period);
  const nearby = [...new Set([period, ...Array.from({ length: 9 }, (_, i) => shiftPeriod(now, i - 3))])].sort();
  const count = (n: number) => (n > 0 ? `${n} goal${n === 1 ? '' : 's'}` : null);

  return (
    <section className="card space-y-3" aria-label="Goals">
      <div className="flex flex-wrap items-center gap-x-1">
        <Menu label={`Range: ${RANGES[range]}`} className="pill flex-shrink-0" button={<>{RANGES[range]}<Caret /></>}>
          {close => (
            <MenuPage label="Range">
              {(Object.keys(RANGES) as Range[]).map(r => (
                <MenuRow key={r} label={RANGES[r]} on={r === range} onClick={() => { onRange(r); close(); }} />
              ))}
            </MenuPage>
          )}
        </Menu>
        <div className="-mr-1.5"><Stepper label={shortPeriod(period)} onPrev={() => onPeriod(shiftPeriod(period, -1))} onNext={() => onPeriod(shiftPeriod(period, 1))}>
          <Menu label={`Showing ${shortPeriod(period)}. Go to another ${range}`} className="min-w-[92px] text-center whitespace-nowrap cursor-pointer" button={
            <>
              <span className="block text-sm font-medium text-stone-200">{shortPeriod(period)}</span>
              <span className="block text-[11px] text-stone-400">{relative(period, now)}</span>
            </>
          }>
            {close => (
              <MenuPage label={`Go to a ${range}`}>
                {nearby.map(p => (
                  <MenuRow
                    key={p}
                    label={shortPeriod(p)}
                    sub={[p === now && relative(p, now), count(goalsFor(store, p).length)].filter(Boolean).join(' · ') || undefined}
                    on={p === period}
                    onClick={() => { onPeriod(p); close(); }}
                  />
                ))}
              </MenuPage>
            )}
          </Menu>
        </Stepper></div>
        {period !== now && <button type="button" className="btn-quiet !text-xs !px-1 ml-auto" aria-label={`Back to this ${range}`} onClick={() => onPeriod(now)}>Now</button>}
      </div>

      {range === 'year' ? <YearGoals year={period} /> : goals.length > 0 ? <GoalList goals={goals} /> : <Nothing />}

      {plan && (
        <button type="button" className="btn btn-plain w-full" onClick={() => onPlan(plan)}>
          {hasPlan(store, period) ? 'Adjust plan' : 'Plan'}
        </button>
      )}
    </section>
  );
}

function Nothing() {
  return <p className="text-sm text-stone-400">Nothing here.</p>;
}

/** The year's own goals, then the ones that are part of something longer. */
function YearGoals({ year }: { year: string }) {
  const { store, today } = useMosaic();
  const [editing, setEditing] = useState<string | null>(null);
  const { own, long } = goalsForYear(store, year, today);
  const goal = store.goals.find(g => g.id === editing);
  if (own.length + long.length === 0) return <Nothing />;

  return (
    <>
      <GoalList goals={own} />
      {long.length > 0 && (
        <div role="group" aria-label="Toward long-term goals" className={`space-y-3 ${own.length > 0 ? 'pt-4 mt-4 border-t border-stone-800' : ''}`}>
          <p className="section-label">Toward long-term goals</p>
          {long.map(l => (
            <div key={l.goal.id}>
              <button type="button" onClick={() => setEditing(l.goal.id)} className="w-full flex items-start gap-2 text-left cursor-pointer">
                <Dot color={areaOf(store, l.goal).color} className="w-2.5 h-2.5 mt-[5px]" />
                <span className="flex-1 min-w-0 text-sm font-semibold text-stone-100 break-words">{l.goal.title}</span>
                <span className="text-xs text-stone-400 mt-0.5 whitespace-nowrap">{stateOf(l.goal)}</span>
              </button>
              {l.goals.length > 0 && (
                <div className="mt-1.5 ml-1 pl-3 border-l border-stone-700 space-y-1.5"><GoalList goals={l.goals} /></div>
              )}
            </div>
          ))}
        </div>
      )}
      {goal && <GoalEditor key={goal.id} goal={goal} onClose={() => setEditing(null)} />}
    </>
  );
}

function stateOf(goal: Goal): string {
  return goal.status === 'done' ? 'Done' : goal.status === 'retired' ? 'Retired' : formatAround(goal);
}
