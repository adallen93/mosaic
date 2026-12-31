import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { planSuggestions, type PlanOption } from '../../lib/planning';
import { daysOfPeriod, periodOf } from '../../lib/dateUtils';
import { Notice } from '../shared/Notice';
import { GoalsCard, type Range } from './GoalsCard';
import { PlanFlow } from './PlanFlow';

interface Props {
  flow: PlanOption | null;
  onFlow: (option: PlanOption | null) => void;
}

export function AheadTab({ flow, onFlow }: Props) {
  const { store, today } = useMosaic();
  // Kept here so the card is where it was after planning.
  const [range, setRange] = useState<Range>('year');
  /** A day in the period shown, so changing the range stays near it. Null follows today. */
  const [day, setDay] = useState<string | null>(null);

  if (flow) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-5">
        <PlanFlow key={flow.period} option={flow} onClose={() => { onFlow(null); window.scrollTo(0, 0); }} />
      </div>
    );
  }

  const { main } = planSuggestions(store, today);
  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
      {main && (
        <Notice>
          <button type="button" className="block w-full text-left hover:text-stone-200 cursor-pointer" data-testid="suggestion" onClick={() => onFlow(main)}>
            <span className="font-medium text-stone-200">{main.label}?</span> About {main.kind === 'week' ? 5 : 10} minutes
          </button>
        </Notice>
      )}
      <GoalsCard
        range={range}
        period={periodOf(range, day ?? today)}
        onRange={setRange}
        onPeriod={p => setDay(p === periodOf(range, today) ? null : daysOfPeriod(p).from)}
        onPlan={onFlow}
      />
    </div>
  );
}
