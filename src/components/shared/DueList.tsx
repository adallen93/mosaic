import { useMosaic } from '../../hooks/useMosaicStore';
import { formatDoBy } from '../../lib/doBy';
import type { DueGoal } from '../../lib/due';
import { areaOf } from '../../lib/selectors';
import { Dot } from './Controls';

/** Goals coming due, as suggestions. Ignoring them changes nothing. */
export function DueList({ heading, items, onAdd }: { heading: string; items: DueGoal[]; onAdd: (item: DueGoal) => void }) {
  const { store } = useMosaic();
  if (items.length === 0) return null;
  return (
    <section className="card !py-3" aria-label={heading}>
      <p className="section-label mb-1">{heading}</p>
      <ul className="divide-y divide-stone-800">
        {items.map(item => (
          <li key={item.goal.id} className="flex items-center gap-2.5 py-2">
            <Dot color={areaOf(store, item.goal).color} />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium text-stone-200 break-words">{item.goal.title}</span>
              <span className="block text-xs text-stone-400">{formatDoBy(item.goal, true)}</span>
            </span>
            <button type="button" className="btn btn-plain !px-3 !py-1.5" aria-label={`Add ${item.goal.title}`} onClick={() => onAdd(item)}>Add</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
