import { useEffect, useRef } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editTask, setDoneDay } from '../../lib/actions';
import { addDays } from '../../lib/dateUtils';
import { minutesDetail } from '../../lib/choices';
import { ChoiceMenu } from '../shared/Menu';

/** Optional extras right after something is done. Ignoring it changes nothing. */
export function AfterLogRow({ task, onClose }: { task: Task; onClose: () => void }) {
  const { today, update } = useMosaic();
  const ref = useRef<HTMLDivElement>(null);
  const yesterday = task.doneDate !== today;

  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);

  return (
    <div ref={ref} className="px-4 pb-3 pt-1 scroll-mb-24" data-testid="after-log">
      <div className="flex items-center gap-2">
        <ChoiceMenu detail={minutesDetail('Time it took', task.actualMin, min => update(s => editTask(s, task.id, { actualMin: min })))} />
        <button
          type="button"
          aria-pressed={yesterday}
          onClick={() => update(s => setDoneDay(s, task.id, yesterday ? today : addDays(today, -1)))}
          className={`pill ${yesterday ? '!border-stone-400 !text-stone-100 bg-stone-700' : ''}`}
        >
          Yesterday
        </button>
        <button type="button" onClick={onClose} className="btn-quiet !text-xs ml-auto">Close</button>
      </div>
    </div>
  );
}
