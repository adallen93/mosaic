import { useState } from 'react';
import type { RangeUnit } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { clearSample } from '../../lib/actions';
import { hasSample } from '../../lib/selectors';
import { addMonths, formatMonthYear, formatShortMonth, monthOf, quarterMonths, yearMonths } from '../../lib/dateUtils';
import { ConfirmButton, Segmented, Stepper } from '../shared/Controls';
import { Notice } from '../shared/Notice';
import { AreaBalance } from './AreaBalance';
import { ColorCalendar } from './ColorCalendar';
import { FadedList } from './FadedList';
import { GoalTree } from './GoalTree';

const STEP: Record<RangeUnit, number> = { month: 1, quarter: 3, year: 12 };

export function LookBackTab() {
  const { store, today, update } = useMosaic();
  const [unit, setUnit] = useState<RangeUnit>('month');
  const [anchor, setAnchor] = useState(monthOf(today));

  const months = unit === 'month' ? [anchor] : unit === 'quarter' ? quarterMonths(anchor) : yearMonths(anchor);
  const year = anchor.slice(0, 4);
  const label = unit === 'month' ? formatShortMonth(anchor)
    : unit === 'quarter' ? `Q${Math.ceil(Number(anchor.slice(5)) / 3)} ${year}` : year;
  const reflections = months.filter(m => store.reflections[m]);

  function step(direction: number) {
    const next = addMonths(anchor, direction * STEP[unit]);
    setAnchor(next > monthOf(today) ? monthOf(today) : next);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
      {hasSample(store) && (
        <Notice>
          This is sample data, to show how it looks.{' '}
          <ConfirmButton label="Clear it" confirm="Tap again to clear" className="underline hover:text-stone-200 cursor-pointer" onConfirm={() => update(clearSample)} />
        </Notice>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Range"
          value={unit}
          onChange={setUnit}
          options={[{ key: 'month', label: 'Month' }, { key: 'quarter', label: 'Quarter' }, { key: 'year', label: 'Year' }]}
        />
        <Stepper label={label} onPrev={() => step(-1)} onNext={() => step(1)} nextDisabled={months.includes(monthOf(today))} />
      </div>
      <ColorCalendar months={months} />
      <AreaBalance from={`${months[0]}-01`} to={`${months[months.length - 1]}-31`} label={label} weekChoice />
      {reflections.length > 0 && (
        <section className="card space-y-3" aria-label="Reflections">
          <p className="section-label">More of this</p>
          {reflections.map(m => (
            <div key={m}>
              {months.length > 1 && <p className="text-xs text-stone-400">{formatMonthYear(m)}</p>}
              <p className="text-sm text-stone-200 whitespace-pre-wrap break-words">{store.reflections[m].text}</p>
            </div>
          ))}
        </section>
      )}
      <GoalTree key={year} months={months} />
      <FadedList />
    </div>
  );
}
