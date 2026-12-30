import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { planSuggestions, yearsToPlan, type PlanOption } from '../../lib/planning';
import { goalsFor } from '../../lib/selectors';
import { formatPeriod } from '../../lib/dateUtils';
import { GoalForm } from '../shared/GoalForm';
import { GoalList } from './GoalList';
import { PlanFlow } from './PlanFlow';

interface Props {
  flow: PlanOption | null;
  onFlow: (option: PlanOption | null) => void;
}

function YearGoals({ year }: { year: string }) {
  const { store } = useMosaic();
  const [adding, setAdding] = useState(false);
  const goals = goalsFor(store, year);
  return (
    <section className="card space-y-3" aria-label={`${year} goals`}>
      <div className="flex items-center justify-between">
        <p className="section-label">{year} goals</p>
        <button type="button" className="btn-quiet -my-2" aria-expanded={adding} onClick={() => setAdding(a => !a)}>{adding ? 'Close' : 'Add'}</button>
      </div>
      {goals.length === 0 && !adding && <p className="text-sm text-stone-400">A few concrete things for the year, whenever you feel like it.</p>}
      <GoalList goals={[...goals].sort((a, b) => Number(a.status === 'retired') - Number(b.status === 'retired'))} />
      {adding && <GoalForm level="year" period={year} placeholder={`A goal for ${year}`} />}
    </section>
  );
}

export function AheadTab({ flow, onFlow }: Props) {
  const { store, today } = useMosaic();
  if (flow) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-5">
        <PlanFlow key={flow.period} option={flow} onClose={() => onFlow(null)} />
      </div>
    );
  }

  const { main, list } = planSuggestions(store, today);
  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
      <section className="card !p-5" data-testid="main-card" aria-label="Suggested">
        {main ? (
          <>
            <h1 className="text-lg font-semibold text-stone-100">{main.label}</h1>
            <p className="text-sm text-stone-400 mt-0.5 mb-4">{formatPeriod(main.period)} · about {main.kind === 'week' ? 5 : 10} minutes</p>
            <button type="button" className="btn btn-main" onClick={() => onFlow(main)}>Start</button>
          </>
        ) : (
          <h1 className="text-lg font-semibold text-stone-100">You're set. Look further ahead?</h1>
        )}
      </section>

      <ul className="px-1" data-testid="quiet-list" aria-label="Other plans">
        {list.map(o => (
          <li key={o.kind + o.period}>
            <button type="button" onClick={() => onFlow(o)} className="w-full flex items-center justify-between gap-3 py-2.5 px-3 text-left text-sm text-stone-300 hover:bg-stone-900 rounded-xl transition-colors cursor-pointer">
              <span>{o.label}</span>
              <span className="text-xs text-stone-500 whitespace-nowrap">{formatPeriod(o.period)}</span>
            </button>
          </li>
        ))}
      </ul>

      {yearsToPlan(today).map(year => <YearGoals key={year} year={year} />)}
    </div>
  );
}
