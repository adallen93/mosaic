import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { areaBalance } from '../../lib/selectors';
import { addDays, formatMinutes, formatWeek, weekEnd, weekStart } from '../../lib/dateUtils';
import { Segmented, Stepper } from '../shared/Controls';

interface Props {
  from: string;
  to: string;
  label: string;
  /** Offers a week of its own beside the period it's given. */
  weekChoice?: boolean;
}

export function AreaBalance({ from, to, label, weekChoice }: Props) {
  const { store, today } = useMosaic();
  const thisWeek = weekStart(today);
  const [metric, setMetric] = useState<'completions' | 'minutes'>('completions');
  const [scope, setScope] = useState<'page' | 'week'>('page');
  const [week, setWeek] = useState(thisWeek);
  const byWeek = weekChoice && scope === 'week';

  const balance = byWeek ? areaBalance(store, week, weekEnd(week)) : areaBalance(store, from, to);
  const total = balance[metric];
  const rows = balance.rows.filter(r => r[metric] > 0).sort((a, b) => b[metric] - a[metric]);
  const max = Math.max(...rows.map(r => r[metric]), 1);
  const show = (n: number) => (metric === 'minutes' ? formatMinutes(n) : String(n));

  return (
    <section className="card" aria-label="Area balance">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <p className="section-label">Where attention went</p>
        <Segmented
          label="Measure"
          value={metric}
          onChange={setMetric}
          options={[{ key: 'completions', label: 'Completions' }, { key: 'minutes', label: 'Time' }]}
        />
      </div>
      {weekChoice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <Segmented label="Period" value={scope} onChange={setScope} options={[{ key: 'page', label }, { key: 'week', label: 'Week' }]} />
          {byWeek && <Stepper label={formatWeek(week)} onPrev={() => setWeek(w => addDays(w, -7))} onNext={() => setWeek(w => addDays(w, 7))} nextDisabled={week >= thisWeek} />}
        </div>
      ) : <p className="text-xs text-stone-400 mb-3">{label}</p>}

      {rows.length === 0 ? (
        <p className="text-sm text-stone-400 py-2">{metric === 'minutes' ? 'No time recorded here.' : 'Nothing logged here.'}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map(r => {
            const share = Math.round((r[metric] / total) * 100);
            return (
              <li key={r.area.id} className="group relative rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400" tabIndex={0} data-area={r.area.id}>
                <p className="text-xs text-stone-300 mb-1">{r.area.name}</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <div className="h-4 rounded-r min-w-1 transition-all" style={{ width: `${(r[metric] / max) * 100}%`, backgroundColor: r.area.color }} />
                  </div>
                  <span className="text-sm font-medium text-stone-200 tabular-nums w-16 text-right">{show(r[metric])}</span>
                </div>
                <div className="hidden group-hover:block group-focus:block absolute right-0 bottom-full mb-1 z-10 bg-stone-800 border border-stone-600 rounded-xl shadow-xl p-3 text-xs text-stone-300 pointer-events-none">
                  <p className="font-semibold text-stone-200 mb-1">{r.area.name}</p>
                  <p>{r.completions} completed</p>
                  <p>{r.minutes ? formatMinutes(r.minutes) : 'No time'} recorded</p>
                  <p>{share}% of {metric === 'minutes' ? 'recorded time' : 'completions'}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-stone-400 mt-3" data-testid="balance-total">
        {metric === 'minutes'
          ? `${formatMinutes(balance.minutes)} in all · time recorded on ${balance.timed} of ${balance.completions}`
          : `${balance.completions} in all`}
      </p>
    </section>
  );
}
