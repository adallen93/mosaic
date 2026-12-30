import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editGoal, rescheduleGoal } from '../../lib/actions';
import { formatDoBy, overdueGoals, rescheduleOptions } from '../../lib/doBy';
import { areaOf } from '../../lib/selectors';
import { Dot } from '../shared/Controls';

/** Goals past the date chosen for them. Plain gray on purpose: a place to pick a new date, not an alarm. */
export function OverdueCard({ onOpen }: { onOpen: (id: string) => void }) {
  const { store, today, update } = useMosaic();
  const [changing, setChanging] = useState<string | null>(null);
  const goals = overdueGoals(store, today);
  if (goals.length === 0) return null;

  return (
    <section className="card !py-3" aria-label="Overdue">
      <p className="section-label mb-1">Overdue</p>
      <ul className="divide-y divide-stone-800">
        {goals.map(g => (
          <li key={g.id} className="py-2">
            <div className="flex items-center gap-2.5">
              <Dot color={areaOf(store, g).color} />
              <button type="button" onClick={() => onOpen(g.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                <span className="block text-sm font-medium text-stone-200 break-words">{g.title}</span>
                <span className="block text-xs text-stone-400">{formatDoBy(g, true)}</span>
              </button>
              <button type="button" className="btn-quiet !text-xs whitespace-nowrap" aria-expanded={changing === g.id} onClick={() => setChanging(c => (c === g.id ? null : g.id))}>
                Change date
              </button>
              <button type="button" className="btn-quiet !text-xs" onClick={() => update(s => editGoal(s, g.id, { status: 'done' }))}>Done</button>
            </div>
            {changing === g.id && (
              <div className="flex flex-wrap gap-1.5 pt-2" role="group" aria-label={`New date for ${g.title}`}>
                {rescheduleOptions(g, today).map(o => (
                  <button key={o.end} type="button" className="chip chip-off" onClick={() => { setChanging(null); update(s => rescheduleGoal(s, g.id, o.period, o.end)); }}>
                    {o.label}
                  </button>
                ))}
                <button type="button" className="chip chip-off" onClick={() => { setChanging(null); update(s => editGoal(s, g.id, { doBy: undefined })); }}>
                  No date
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
