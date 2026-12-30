import { useState } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { deleteTask, editTask, letGo, type TaskFields } from '../../lib/actions';
import { countableGoals, quickAmounts, unitOf } from '../../lib/counts';
import { goalAreaId, resolveAreaId, taskParentOptions } from '../../lib/selectors';
import { formatDisplayDate, weekStart } from '../../lib/dateUtils';
import { Modal } from './Modal';
import { amountDetail, areaDetail, countTowardDetail, goalDetail, minutesDetail } from '../../lib/choices';
import { ConfirmButton } from './Controls';
import { ChoiceField, Dots, Menu, MenuPage, MenuRow } from './Menu';

export function TaskEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const { store, today, update } = useMosaic();
  const startArea = resolveAreaId(store, task);
  const [title, setTitle] = useState(task.title);
  const [areaId, setAreaId] = useState(startArea);
  const [parentId, setParentId] = useState(task.parentId);
  const [priority, setPriority] = useState(!!task.priority);
  const [estimateMin, setEstimate] = useState(task.estimateMin);
  const [actualMin, setActual] = useState(task.actualMin);
  const [counts, setCounts] = useState(task.counts);
  const [done, setDone] = useState(!!task.doneDate);

  const week = weekStart(task.date ?? task.parkedWeek ?? today);
  const goals = taskParentOptions(store, week, task.parentId);
  const linkedTo = store.goals.find(g => g.id === task.parentId);

  const countable = countableGoals(store, task.doneDate ?? task.date ?? task.parkedWeek ?? today, task.counts?.goalId);
  const counted = countable.find(g => g.id === counts?.goalId);

  function pickCounted(id: string | undefined, amount = 1) {
    const goal = countable.find(g => g.id === id);
    setCounts(goal && { goalId: goal.id, amount });
    if (goal && !areaId) setAreaId(resolveAreaId(store, goal));
  }

  function pickGoal(id: string | undefined) {
    setParentId(id);
    setAreaId(goalAreaId(store, id) || areaId);
  }

  function pickArea(id: string) {
    // A goal with no tag has nothing to disagree with, so the link stays.
    if (id !== areaId && goalAreaId(store, parentId)) setParentId(undefined);
    setAreaId(id);
  }

  function save() {
    // Only what changed, so an edit from another tab isn't undone and an untouched sample stays one.
    const fields: TaskFields = {};
    if (title.trim() !== task.title) fields.title = title.trim();
    if (parentId !== task.parentId) fields.parentId = parentId;
    if (areaId !== startArea) fields.areaId = areaId;
    if (priority !== !!task.priority) fields.priority = priority || undefined;
    if (estimateMin !== task.estimateMin) fields.estimateMin = estimateMin;
    if (actualMin !== task.actualMin) fields.actualMin = actualMin;
    if (done !== !!task.doneDate) fields.doneDate = done ? today : undefined;
    if (counts?.goalId !== task.counts?.goalId || counts?.amount !== task.counts?.amount) fields.counts = counts;
    if (Object.keys(fields).length) update(s => editTask(s, task.id, fields));
    onClose();
  }

  return (
    <Modal onClose={onClose} title="Edit">
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (title.trim()) save(); }}>
        <input className="field" value={title} onChange={e => setTitle(e.target.value)} aria-label="Title" />
        <label className="flex items-center gap-2.5 text-sm text-stone-300 cursor-pointer">
          <input type="checkbox" checked={done} onChange={e => setDone(e.target.checked)} className="w-5 h-5 accent-amber-400" />
          Done{done && ` · ${formatDisplayDate(task.doneDate ?? today)}`}
        </label>
        <div className="divide-y divide-stone-800">
          <ChoiceField detail={areaDetail(store, areaId, pickArea)} />
          {goals.length > 0 && <ChoiceField detail={goalDetail(store, linkedTo && linkedTo.level !== 'week' ? 'Part of' : 'Weekly goal', goals, parentId, pickGoal)} />}
          <ChoiceField detail={minutesDetail('Time it took', actualMin, setActual)} />
          <ChoiceField detail={minutesDetail('Estimate', estimateMin, setEstimate)} />
          {countable.length > 0 && <ChoiceField detail={countTowardDetail(store, countable, counts?.goalId, pickCounted)} />}
          {counts && counted && <ChoiceField detail={amountDetail('How many', unitOf(store, counted)!, counts.amount, quickAmounts(store, counted), n => setCounts({ ...counts, amount: n }))} />}
        </div>
        {linkedTo && (parentId !== linkedTo.id || goalAreaId(store, linkedTo.id)) && (
          <p className="text-xs text-stone-400">
            {parentId === linkedTo.id
              ? `The color comes from “${linkedTo.title}”. Picking another tag unlinks it.`
              : `No longer linked to “${linkedTo.title}” once saved.`}
          </p>
        )}
        <label className="flex items-center gap-2.5 text-sm text-stone-300 cursor-pointer">
          <input type="checkbox" checked={priority} onChange={e => setPriority(e.target.checked)} className="w-5 h-5 accent-amber-400" />
          Priority
        </label>
        <div className="flex items-center justify-between pt-1">
          <button type="submit" disabled={!title.trim()} className="btn btn-main">Save</button>
          <Menu label="More options" className="pill !px-2.5" button={<Dots />}>
            {() => (
              <MenuPage label="Options">
                {!task.doneDate && <MenuRow label="Let go" sub="Take it off your lists" onClick={() => { update(s => letGo(s, task.id)); onClose(); }} />}
                <ConfirmButton role="menuitem" className="pop-row" label="Delete" confirm="Tap again to delete" onConfirm={() => { update(s => deleteTask(s, task.id)); onClose(); }} />
              </MenuPage>
            )}
          </Menu>
        </div>
      </form>
    </Modal>
  );
}
