import { useState } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editTask, letGo, moveToDay } from '../../lib/actions';
import { areaOf, goalProgress, goalsFor, parkedTasks, tasksInStage, todayTasks } from '../../lib/selectors';
import { formatLongDate, weekStart } from '../../lib/dateUtils';
import { Dot } from '../shared/Controls';
import { TaskRow } from '../shared/TaskRow';
import { TaskEditor } from '../shared/TaskEditor';
import { GoalEditor } from '../shared/GoalEditor';
import { formatDoBy } from '../../lib/doBy';
import { OverdueCard } from './OverdueCard';
import { QuickAdd } from './QuickAdd';
import { AfterLogRow } from './AfterLogRow';
import { Notices } from './Notices';

export function TodayTab() {
  const { store, today, update } = useMosaic();
  const [loggedId, setLoggedId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState<string | null>(null);
  const [parkingOpen, setParkingOpen] = useState(false);

  const week = weekStart(today);
  const logged = store.tasks.find(t => t.id === loggedId && t.doneDate);
  const listed = todayTasks(store, today);
  // Something just moved to yesterday stays in view until its row is closed.
  const tasks = logged && !listed.includes(logged) ? [...listed, logged] : listed;
  const around = tasksInStage(store, 'around', today);
  const parked = parkedTasks(store, week, today);
  const goals = goalsFor(store, week).filter(g => g.status !== 'retired');
  const taskToEdit = store.tasks.find(t => t.id === editingTask);
  const goalToEdit = store.goals.find(g => g.id === editingGoal);

  function toggle(task: Task) {
    update(s => editTask(s, task.id, { doneDate: task.doneDate ? undefined : today }));
    setLoggedId(task.doneDate ? null : task.id);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
      <Notices />
      <h1 className="text-lg font-semibold text-stone-100">{formatLongDate(today)}</h1>

      <QuickAdd onLogged={setLoggedId} />

      <section className="card !p-0 overflow-hidden" aria-label="Today's tasks">
        {tasks.length === 0 ? (
          <p className="text-sm text-stone-400 p-4">A clear day. Add something, or just log what you do.</p>
        ) : (
          <div className="divide-y divide-stone-800">
            {tasks.map(t => (
              <div key={t.id}>
                <TaskRow task={t} onToggle={() => toggle(t)} onOpen={() => setEditingTask(t.id)} />
                {t === logged && <AfterLogRow task={t} onClose={() => setLoggedId(null)} />}
              </div>
            ))}
          </div>
        )}
      </section>

      {around.length > 0 && (
        <section className="card !p-0 overflow-hidden" aria-label="Still around">
          <p className="section-label px-4 pt-3 pb-1">Still around</p>
          <div className="divide-y divide-stone-800">
            {around.map(t => (
              <TaskRow key={t.id} task={t} onToggle={() => toggle(t)} onOpen={() => setEditingTask(t.id)}>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => moveToDay(s, t.id, today))}>Do today</button>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => letGo(s, t.id))}>Let go</button>
              </TaskRow>
            ))}
          </div>
        </section>
      )}

      {parked.length > 0 && (
        <section className="card !p-0 overflow-hidden" aria-label="Parking lot">
          <button type="button" aria-expanded={parkingOpen} onClick={() => setParkingOpen(o => !o)} className="w-full flex items-center justify-between px-4 py-3 cursor-pointer">
            <span className="section-label">This week's parking lot</span>
            <span className="text-xs text-stone-400">{parkingOpen ? 'Hide' : 'Show'}</span>
          </button>
          {parkingOpen && (
            <div className="divide-y divide-stone-800 border-t border-stone-800">
              {parked.map(t => (
                <TaskRow key={t.id} task={t} onOpen={() => update(s => moveToDay(s, t.id, today))}>
                  <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => moveToDay(s, t.id, today))}>Do today</button>
                </TaskRow>
              ))}
            </div>
          )}
        </section>
      )}

      {goals.length > 0 && (
        <div aria-label="This week's goals" role="group">
          <p className="section-label px-1 mb-2">This week's goals</p>
          <div className="flex flex-wrap gap-1.5">
          {goals.map(g => {
            const p = goalProgress(store, g, today);
            return (
              <button key={g.id} type="button" onClick={() => setEditingGoal(g.id)} className="chip chip-off max-w-full">
                <Dot color={areaOf(store, g).color} className="w-2 h-2" />
                <span className="truncate">{g.title}</span>
                {g.status === 'active' && g.doBy && <span className="text-stone-500 whitespace-nowrap">{formatDoBy(g)}</span>}
                {g.status === 'done' ? <span aria-label="done">✓</span> : p.total > 0 && <span className="text-stone-500">{p.done}/{p.total}</span>}
              </button>
            );
          })}
          </div>
        </div>
      )}

      <OverdueCard onOpen={setEditingGoal} />

      {taskToEdit && <TaskEditor key={taskToEdit.id} task={taskToEdit} onClose={() => setEditingTask(null)} />}
      {goalToEdit && <GoalEditor key={goalToEdit.id} goal={goalToEdit} onClose={() => setEditingGoal(null)} />}
    </div>
  );
}
