import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { tint } from '../../lib/color';
import { areaOf, goalProgress } from '../../lib/selectors';

/** Progress from linked items, always with the count beside it. Nothing linked means no bar. */
export function ProgressBar({ goal }: { goal: Goal }) {
  const { store, today } = useMosaic();
  const { value, done, total } = goalProgress(store, goal, today);
  if (value === null) return null;
  const percent = Math.round(value * 100);
  const noun = goal.level === 'week' ? 'task' : 'goal';
  const count = total === 0 ? 'Done' : `${done} of ${total} linked ${noun}${total === 1 ? '' : 's'} done`;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5">
      <div
        className="h-1.5 flex-1 min-w-16 max-w-40 rounded-full bg-stone-700 overflow-hidden"
        role="progressbar"
        aria-label={goal.title}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full transition-all" style={{ width: `${percent}%`, backgroundColor: tint(areaOf(store, goal).color) }} />
      </div>
      <span className="text-xs text-stone-400 whitespace-nowrap">{count}</span>
    </div>
  );
}
