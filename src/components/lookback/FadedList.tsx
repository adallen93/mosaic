import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { moveToDay } from '../../lib/actions';
import { tasksInStage } from '../../lib/selectors';
import { TaskRow } from '../shared/TaskRow';
import { TaskEditor } from '../shared/TaskEditor';

export function FadedList() {
  const { store, today, update } = useMosaic();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const faded = tasksInStage(store, 'faded', today);
  const task = store.tasks.find(t => t.id === editing);
  if (faded.length === 0) return null;
  return (
    <section className="card !p-0 overflow-hidden" aria-label="Faded">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between px-4 py-3 cursor-pointer">
        <span className="section-label">Faded</span>
        <span className="text-xs text-stone-400">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="border-t border-stone-800">
          <p className="text-xs text-stone-400 px-4 pt-3 pb-1">Older ideas that drifted off. Nothing to do here unless one still appeals.</p>
          <div className="divide-y divide-stone-800">
            {faded.map(t => (
              <TaskRow key={t.id} task={t} onOpen={() => setEditing(t.id)}>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => moveToDay(s, t.id, today))}>Bring back</button>
              </TaskRow>
            ))}
          </div>
        </div>
      )}
      {task && <TaskEditor key={task.id} task={task} onClose={() => setEditing(null)} />}
    </section>
  );
}
