import { useState } from 'react';
import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { reorderGoals } from '../../lib/actions';
import { formatDoBy } from '../../lib/doBy';
import { areaOf } from '../../lib/selectors';
import { AddCountButton } from '../shared/Counting';
import { Dot } from '../shared/Controls';
import { GoalEditor } from '../shared/GoalEditor';
import { ProgressBar } from '../shared/ProgressBar';
import { Sortable } from '../shared/Sortable';

/** Goals for one period, set-aside ones last. Tapping one opens its editor. */
export function GoalList({ goals }: { goals: Goal[] }) {
  const { store, update } = useMosaic();
  const [editing, setEditing] = useState<string | null>(null);
  const goal = store.goals.find(g => g.id === editing);
  if (goals.length === 0) return null;

  const row = (g: Goal, handle: React.ReactNode) => (
    <div className={`flex items-center bg-stone-800 hover:bg-stone-700/80 rounded-xl transition-colors ${g.status === 'retired' ? 'opacity-60' : ''}`}>
      <button
        type="button"
        onClick={() => setEditing(g.id)}
        className="flex-1 min-w-0 flex items-start gap-2.5 text-left px-3 py-2.5 cursor-pointer"
      >
        <Dot color={areaOf(store, g).color} className="w-2.5 h-2.5 mt-1.5" />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-stone-200 break-words">{g.title}</span>
          {g.status === 'active' && g.doBy && <span className="block text-xs text-stone-400">{formatDoBy(g)}</span>}
          {g.status !== 'retired' && <ProgressBar goal={g} />}
        </span>
        {g.status !== 'active' && <span className="text-xs text-stone-400 mt-0.5">{g.status === 'done' ? 'Done' : 'Retired'}</span>}
      </button>
      <AddCountButton goal={g} />
      {handle}
    </div>
  );
  const retired = goals.filter(g => g.status === 'retired');

  return (
    <>
      <Sortable items={goals.filter(g => g.status !== 'retired')} onReorder={ids => update(s => reorderGoals(s, ids))} className="space-y-1.5">
        {row}
      </Sortable>
      {retired.length > 0 && <ul className="space-y-1.5">{retired.map(g => <li key={g.id}>{row(g, null)}</li>)}</ul>}
      {goal && <GoalEditor key={goal.id} goal={goal} onClose={() => setEditing(null)} />}
    </>
  );
}
