import { useMosaic } from '../../hooks/useMosaicStore';
import { editGoal, rescheduleGoal } from '../../lib/actions';
import { formatDoBy, overdueGoals, rescheduleOptions } from '../../lib/doBy';
import { areaOf } from '../../lib/selectors';
import { Dot } from '../shared/Controls';
import { Menu, MenuPage, MenuRow } from '../shared/Menu';

/** Goals past the date chosen for them. Plain gray on purpose: a place to pick a new date, not an alarm. */
export function OverdueCard({ onOpen }: { onOpen: (id: string) => void }) {
  const { store, today, update } = useMosaic();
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
              <Menu label={`Change date for ${g.title}`} className="btn-quiet !text-xs whitespace-nowrap" button="Change date">
                {close => (
                  <MenuPage label={`New date for ${g.title}`}>
                    {rescheduleOptions(g, today).map(o => (
                      <MenuRow key={o.end} label={o.label} onClick={() => { close(); update(s => rescheduleGoal(s, g.id, o.period, o.end)); }} />
                    ))}
                    <hr className="border-stone-700 my-1 mx-2" />
                    <MenuRow label="No date" onClick={() => { close(); update(s => editGoal(s, g.id, { doBy: undefined })); }} />
                  </MenuPage>
                )}
              </Menu>
              <button type="button" className="btn-quiet !text-xs" onClick={() => update(s => editGoal(s, g.id, { status: 'done' }))}>Done</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
