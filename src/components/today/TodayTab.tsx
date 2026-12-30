import { useState } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { editTask, letGo, moveToDay, planTask, reorderGoals, reorderTasks } from '../../lib/actions';
import { areaOf, goalProgress, goalsFor, parkedTasks, resolveAreaId, tasksInStage, todayTasks } from '../../lib/selectors';
import { formatLongDate, weekStart } from '../../lib/dateUtils';
import { AddCountButton } from '../shared/Counting';
import { Dot } from '../shared/Controls';
import { DueList } from '../shared/DueList';
import { Sortable } from '../shared/Sortable';
import { TaskRow } from '../shared/TaskRow';
import { TaskEditor } from '../shared/TaskEditor';
import { GoalEditor } from '../shared/GoalEditor';
import { countOf, formatCount } from '../../lib/counts';
import { dueToday } from '../../lib/due';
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

  const saveOrder = (ids: string[]) => update(s => reorderTasks(s, ids));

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
          <Sortable items={tasks} onReorder={saveOrder} className="divide-y divide-stone-800">
            {(t, handle) => (
              <>
                <TaskRow task={t} onToggle={() => toggle(t)} onOpen={() => setEditingTask(t.id)}>{handle}</TaskRow>
                {t === logged && <AfterLogRow task={t} onClose={() => setLoggedId(null)} />}
              </>
            )}
          </Sortable>
        )}
      </section>

      <DueList
        heading="Due today"
        items={dueToday(store, today)}
        onAdd={({ goal, linkTo }) => update(s => planTask(s, { title: goal.title, areaId: resolveAreaId(s, goal), parentId: linkTo.id }, today))}
      />

      {around.length > 0 && (
        <section className="card !p-0 overflow-hidden" aria-label="Still around">
          <p className="section-label px-4 pt-3 pb-1">Still around</p>
          <Sortable items={around} onReorder={saveOrder} className="divide-y divide-stone-800">
            {(t, handle) => (
              <TaskRow task={t} onToggle={() => toggle(t)} onOpen={() => setEditingTask(t.id)}>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => moveToDay(s, t.id, today))}>Do today</button>
                <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => letGo(s, t.id))}>Let go</button>
                {handle}
              </TaskRow>
            )}
          </Sortable>
        </section>
      )}

      {parked.length > 0 && (
        <section className="card !p-0 overflow-hidden" aria-label="Parking lot">
          <button type="button" aria-expanded={parkingOpen} onClick={() => setParkingOpen(o => !o)} className="w-full flex items-center justify-between px-4 py-3 cursor-pointer">
            <span className="section-label">This week's parking lot</span>
            <span className="text-xs text-stone-400">{parkingOpen ? 'Hide' : 'Show'}</span>
          </button>
          {parkingOpen && (
            <Sortable items={parked} onReorder={saveOrder} className="divide-y divide-stone-800 border-t border-stone-800">
              {(t, handle) => (
                <TaskRow task={t} onOpen={() => update(s => moveToDay(s, t.id, today))}>
                  <button type="button" className="btn-quiet !text-xs whitespace-nowrap" onClick={() => update(s => moveToDay(s, t.id, today))}>Do today</button>
                  {handle}
                </TaskRow>
              )}
            </Sortable>
          )}
        </section>
      )}

      {goals.length > 0 && (
        <section className="card !p-0 overflow-hidden" aria-label="This week's goals">
          <p className="section-label px-4 pt-3 pb-1">This week's goals</p>
          <Sortable items={goals} onReorder={ids => update(s => reorderGoals(s, ids))} className="divide-y divide-stone-800">
            {(g, handle) => {
              const p = goalProgress(store, g, today);
              const count = countOf(store, g);
              return (
                <div className="flex items-center gap-1 pr-2 hover:bg-stone-800/50">
                  <button type="button" onClick={() => setEditingGoal(g.id)} className="flex-1 min-w-0 flex items-center gap-2.5 pl-4 pr-2 py-2.5 text-left text-sm font-medium text-stone-200 cursor-pointer">
                    <Dot color={areaOf(store, g).color} />
                    <span className="flex-1 min-w-0 break-words">
                      {g.title}
                      {count && <span className="block text-xs font-normal text-stone-400">{formatCount(count)}</span>}
                    </span>
                    <span className="text-xs font-normal text-stone-400 whitespace-nowrap">
                      {g.status === 'done'
                        ? <span aria-label="done">✓</span>
                        : [formatDoBy(g), !count && p.total > 0 && `${p.done}/${p.total}`].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                  <AddCountButton goal={g} />
                  {handle}
                </div>
              );
            }}
          </Sortable>
        </section>
      )}

      <OverdueCard onOpen={setEditingGoal} />

      {taskToEdit && <TaskEditor key={taskToEdit.id} task={taskToEdit} onClose={() => setEditingTask(null)} />}
      {goalToEdit && <GoalEditor key={goalToEdit.id} goal={goalToEdit} onClose={() => setEditingGoal(null)} />}
    </div>
  );
}
