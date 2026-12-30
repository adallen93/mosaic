import { Fragment, useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { planSuggestions, yearsToPlan, type PlanOption } from '../../lib/planning';
import { goalsFor } from '../../lib/selectors';
import { formatPeriod, levelOf, periodOf } from '../../lib/dateUtils';
import { GoalForm } from '../shared/GoalForm';
import { Caret, Menu, MenuPage, MenuRow } from '../shared/Menu';
import { GoalList } from './GoalList';
import { PlanFlow } from './PlanFlow';

interface Props {
  flow: PlanOption | null;
  onFlow: (option: PlanOption | null) => void;
}

/** One period's goals. The heading is a menu of the others. */
function Goals() {
  const { store, today } = useMosaic();
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const periods = [
    ...yearsToPlan(today).map(year => ({ period: year, name: `${year} goals` })),
    ...(['quarter', 'month', 'week'] as const).map(level => ({ period: periodOf(level, today), name: `This ${level}'s goals` })),
  ];
  const { period, name } = periods.find(p => p.period === picked) ?? periods[0];
  const goals = goalsFor(store, period);

  return (
    <section className="card space-y-3" aria-label="Goals">
      <div className="flex items-center justify-between gap-2">
        <Menu label={`Goals shown: ${name}`} button={<><span className="truncate">{name}</span><Caret /></>}>
          {close => (
            <MenuPage label="Goals to show">
              {periods.map(p => (
                <MenuRow
                  key={p.period}
                  label={p.name}
                  sub={levelOf(p.period) === 'year' ? undefined : formatPeriod(p.period)}
                  on={p.period === period}
                  onClick={() => { setPicked(p.period); setAdding(false); close(); }}
                />
              ))}
            </MenuPage>
          )}
        </Menu>
        <button type="button" className="btn-quiet" aria-expanded={adding} onClick={() => setAdding(a => !a)}>{adding ? 'Close' : 'Add'}</button>
      </div>
      {goals.length === 0 && !adding && <p className="text-sm text-stone-400">Nothing here yet. Add a goal whenever you feel like it.</p>}
      <GoalList goals={[...goals].sort((a, b) => Number(a.status === 'retired') - Number(b.status === 'retired'))} />
      {adding && <GoalForm key={period} period={period} placeholder={levelOf(period) === 'year' ? `A goal for ${period}` : `A goal for this ${levelOf(period)}`} />}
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
            <p className="text-sm text-stone-400 mt-0.5">{formatPeriod(main.period)} · about {main.kind === 'week' ? 5 : 10} minutes</p>
          </>
        ) : (
          <h1 className="text-lg font-semibold text-stone-100">You're set. Look further ahead?</h1>
        )}
        <div className="flex items-center gap-2 mt-4">
          {main && <button type="button" className="btn btn-main" onClick={() => onFlow(main)}>Start</button>}
          <Menu label="Other plans" className="btn btn-plain inline-flex items-center gap-1.5" button={<>{main ? 'Something else' : 'Pick a plan'}<Caret /></>}>
            {() => (
              <MenuPage label="Other plans">
                {list.map((o, i) => (
                  <Fragment key={o.period}>
                    {i > 0 && list[i - 1].kind !== o.kind && <hr className="border-stone-700 my-1 mx-2" />}
                    <MenuRow label={o.label} sub={formatPeriod(o.period)} onClick={() => onFlow(o)} />
                  </Fragment>
                ))}
              </MenuPage>
            )}
          </Menu>
        </div>
      </section>

      <Goals />
    </div>
  );
}
