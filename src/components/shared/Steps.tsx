import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Goal, Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { countOf, formatCount } from '../../lib/counts';
import { formatDisplayDate, formatPeriod } from '../../lib/dateUtils';
import { areaOf, goalProgress, stepsOf } from '../../lib/selectors';
import { GoalEditor } from './GoalEditor';
import { Caret, Menu, MenuPage, MenuRow } from './Menu';
import { TaskEditor } from './TaskEditor';

/** A goal's progress in words. With steps linked beneath it, tapping lists them, and tapping one opens it. */
export function ProgressText({ goal }: { goal: Goal }) {
  const { store, today } = useMosaic();
  const [open, setOpen] = useState<string | null>(null);
  const steps = stepsOf(store, goal, today);
  const { value, done, total } = goalProgress(store, goal, today);
  const count = countOf(store, goal);
  const text = count ? formatCount(count)
    : total > 0 ? `${done} of ${total} step${total === 1 ? '' : 's'} done`
    : value === 1 ? 'Done' : null;
  const openGoal = store.goals.find(g => g.id === open);
  const openTask = store.tasks.find(t => t.id === open);
  const editor = openGoal ? <GoalEditor key={openGoal.id} goal={openGoal} onClose={() => setOpen(null)} />
    : openTask ? <TaskEditor key={openTask.id} task={openTask} onClose={() => setOpen(null)} /> : null;

  const words = (step: Goal) => {
    const inner = countOf(store, step);
    const progress = goalProgress(store, step, today);
    const state = inner ? formatCount(inner) : progress.value === 1 ? 'Done' : progress.total > 0 ? `${progress.done} of ${progress.total} steps done` : null;
    return [formatPeriod(step.period), state].filter(Boolean).join(' · ');
  };
  const when = (step: Task) => (step.doneDate ? `Done ${formatDisplayDate(step.doneDate)}` : step.date ? formatDisplayDate(step.date) : 'Parking lot');

  if (!text) return null;
  if (total === 0) return <span className="text-xs font-normal text-stone-400 whitespace-nowrap">{text}</span>;
  return (
    <>
      <Menu label={`${text}. Show steps for ${goal.title}`} className="steps-button" button={<>{text}<Caret /></>}>
        {close => (
          <MenuPage label={`Steps for ${goal.title}`}>
            <p className="section-label px-3 pt-2.5 pb-1.5" aria-hidden>Steps</p>
            {steps.goals.map(g => <MenuRow key={g.id} label={g.title} sub={words(g)} color={areaOf(store, g).color} onClick={() => { close(); setOpen(g.id); }} />)}
            {steps.tasks.map(t => <MenuRow key={t.id} label={t.title} sub={when(t)} color={areaOf(store, t).color} onClick={() => { close(); setOpen(t.id); }} />)}
          </MenuPage>
        )}
      </Menu>
      {editor && createPortal(editor, document.body)}
    </>
  );
}
