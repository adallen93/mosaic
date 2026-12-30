import { useEffect, useRef } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editTask, setDoneDay } from '../../lib/actions';
import { addDays } from '../../lib/dateUtils';
import { MinutesChips } from '../shared/Controls';

/** Optional extras right after something is done. Ignoring it changes nothing. */
export function AfterLogRow({ task, onClose }: { task: Task; onClose: () => void }) {
  const { today, update } = useMosaic();
  const ref = useRef<HTMLDivElement>(null);
  const yesterday = task.doneDate !== today;

  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);

  return (
    <div ref={ref} className="px-4 pb-3 pt-1 scroll-mb-24 space-y-2" data-testid="after-log">
      <MinutesChips label="Time it took" value={task.actualMin} onChange={min => update(s => editTask(s, task.id, { actualMin: min }))} />
      <div className="flex items-center">
        <button
          type="button"
          aria-pressed={yesterday}
          onClick={() => update(s => setDoneDay(s, task.id, yesterday ? today : addDays(today, -1)))}
          className={`chip ${yesterday ? 'chip-on' : 'chip-off'}`}
        >
          Yesterday
        </button>
        <button type="button" onClick={onClose} className="btn-quiet !text-xs ml-auto">Close</button>
      </div>
    </div>
  );
}
