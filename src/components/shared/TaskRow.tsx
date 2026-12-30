import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { formatAmount, unitOf } from '../../lib/counts';
import { areaOf } from '../../lib/selectors';
import { inkOn, tint } from '../../lib/color';
import { formatMinutes } from '../../lib/dateUtils';

interface Props {
  task: Task;
  onToggle?: () => void;
  onOpen: () => void;
  children?: React.ReactNode;
}

export function TaskRow({ task, onToggle, onOpen, children }: Props) {
  const { store } = useMosaic();
  const area = areaOf(store, task);
  const goal = store.goals.find(g => g.id === task.parentId);
  const done = !!task.doneDate;
  const time = task.actualMin !== undefined
    ? formatMinutes(task.actualMin)
    : !done && task.estimateMin !== undefined ? `about ${formatMinutes(task.estimateMin)}` : null;
  const unit = unitOf(store, store.goals.find(g => g.id === task.counts?.goalId));
  const adds = task.counts && unit && `+${formatAmount(task.counts.amount, unit)}`;
  const details = [time, adds, goal?.title].filter(Boolean).join(' · ');

  return (
    <div className="flex items-center gap-1 pr-2 hover:bg-stone-800/50" data-task={task.title}>
      {onToggle ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${task.title}, ${area.name}`}
          onClick={onToggle}
          className="p-3 pl-4 cursor-pointer flex-shrink-0"
        >
          <span
            className="w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all duration-150"
            style={{ borderColor: tint(area.color), color: inkOn(area.color), backgroundColor: done ? area.color : 'transparent' }}
          >
            {done && (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </span>
        </button>
      ) : (
        <span className="w-3 h-3 rounded mx-3 ml-4 flex-shrink-0" style={{ backgroundColor: tint(area.color) }} title={area.name} />
      )}
      <button type="button" onClick={onOpen} className="flex-1 min-w-0 text-left py-2.5 cursor-pointer">
        <p className={`text-sm font-medium leading-snug break-words ${done ? 'text-stone-400' : 'text-stone-200'}`}>
          {task.priority && !done && <span className="text-amber-400 mr-1" aria-label="Priority">★</span>}
          {task.title}
        </p>
        {details && <p className="text-xs text-stone-400 mt-0.5 truncate">{details}</p>}
      </button>
      {children}
    </div>
  );
}
