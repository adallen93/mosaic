import { useState } from 'react';
import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editGoal } from '../../lib/actions';
import { formatDoBy } from '../../lib/doBy';
import { areaOf, goalInMonths } from '../../lib/selectors';
import { formatPeriod, monthName } from '../../lib/dateUtils';
import { Dot } from '../shared/Controls';
import { GoalEditor } from '../shared/GoalEditor';
import { ProgressBar } from '../shared/ProgressBar';

const LEVELS = ['quarter', 'month', 'week'];
const byPeriod = (a: Goal, b: Goal) => a.period.localeCompare(b.period);

function GoalNode({ goal, depth, onEdit }: { goal: Goal; depth: number; onEdit: (id: string) => void }) {
  const { store, update } = useMosaic();
  const [open, setOpen] = useState(false);
  const children = depth < 4
    ? store.goals.filter(g => g.parentId === goal.id).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || byPeriod(a, b))
    : [];
  const period = goal.level === 'month' ? monthName(goal.period) : goal.level === 'year' ? null : formatPeriod(goal.period);
  const when = [period, goal.status === 'active' && formatDoBy(goal)].filter(Boolean).join(' · ');

  return (
    <li>
      <div className={`flex items-start gap-1 py-2 ${goal.status === 'retired' ? 'opacity-60' : ''}`}>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          disabled={children.length === 0}
          aria-expanded={open}
          aria-label={`Show what's linked to ${goal.title}`}
          className="p-1 -ml-1 text-stone-400 disabled:opacity-0 cursor-pointer"
        >
          <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <Dot color={areaOf(store, goal).color} className="w-2.5 h-2.5 mt-1.5 mr-1" />
        <div className="flex-1 min-w-0">
          <button type="button" onClick={() => onEdit(goal.id)} className="block text-left text-sm font-medium text-stone-200 break-words cursor-pointer">
            {goal.title}
          </button>
          {when && <p className="text-xs text-stone-400">{when}</p>}
          {goal.status !== 'retired' && <ProgressBar goal={goal} />}
        </div>
        {goal.status === 'retired'
          ? <span className="text-xs text-stone-400 mt-0.5">Retired</span>
          : (
            <button
              type="button"
              className="btn-quiet !text-xs !py-1 whitespace-nowrap"
              onClick={() => update(s => editGoal(s, goal.id, { status: goal.status === 'done' ? 'active' : 'done' }))}
            >
              {goal.status === 'done' ? 'Undo done' : 'Mark done'}
            </button>
          )}
      </div>
      {open && children.length > 0 && (
        <ul className="ml-3 pl-2 border-l border-stone-800">
          {children.map(c => <GoalNode key={c.id} goal={c} depth={depth + 1} onEdit={onEdit} />)}
        </ul>
      )}
    </li>
  );
}

/** Yearly goals with everything linked beneath them, then this period's unlinked goals. */
export function GoalTree({ months }: { months: string[] }) {
  const { store } = useMosaic();
  const [editing, setEditing] = useState<string | null>(null);
  const year = months[0].slice(0, 4);
  const yearly = store.goals.filter(g => g.period === year).sort((a, b) => Number(a.status === 'retired') - Number(b.status === 'retired'));
  const unlinked = store.goals
    .filter(g => g.level !== 'year' && !store.goals.some(p => p.id === g.parentId) && goalInMonths(g, months))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || byPeriod(a, b));
  const goal = store.goals.find(g => g.id === editing);

  return (
    <section className="card" aria-label="Goal progress">
      <p className="section-label mb-1">{year} goals</p>
      {yearly.length === 0
        ? <p className="text-sm text-stone-400 py-1">No yearly goals here.</p>
        : <ul className="divide-y divide-stone-800">{yearly.map(g => <GoalNode key={g.id} goal={g} depth={1} onEdit={setEditing} />)}</ul>}
      {unlinked.length > 0 && (
        <>
          <p className="section-label mt-4 mb-1">Unlinked</p>
          <ul className="divide-y divide-stone-800">{unlinked.map(g => <GoalNode key={g.id} goal={g} depth={1} onEdit={setEditing} />)}</ul>
        </>
      )}
      {goal && <GoalEditor key={goal.id} goal={goal} onClose={() => setEditing(null)} />}
    </section>
  );
}
