import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { tint } from '../../lib/color';
import { areaOf, goalProgress } from '../../lib/selectors';
import { ProgressText } from './Steps';

/** Progress toward a goal's number, or from its steps, always in words too. Nothing to go by means no bar. */
export function ProgressBar({ goal }: { goal: Goal }) {
  const { store, today } = useMosaic();
  const { value } = goalProgress(store, goal, today);
  if (value === null) return <ProgressText goal={goal} />;
  const percent = Math.round(value * 100);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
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
      <ProgressText goal={goal} />
    </div>
  );
}
