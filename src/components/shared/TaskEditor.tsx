import { useState } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { deleteTask, editTask, letGo, type TaskFields } from '../../lib/actions';
import { resolveAreaId, taskParentOptions } from '../../lib/selectors';
import { formatDisplayDate, weekStart } from '../../lib/dateUtils';
import { Modal } from './Modal';
import { AreaChips, ConfirmButton, GoalChips, MinutesChips } from './Controls';

export function TaskEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const { store, today, update } = useMosaic();
  const startArea = resolveAreaId(store, task);
  const [title, setTitle] = useState(task.title);
  const [areaId, setAreaId] = useState(startArea);
  const [parentId, setParentId] = useState(task.parentId);
  const [priority, setPriority] = useState(!!task.priority);
  const [estimateMin, setEstimate] = useState(task.estimateMin);
  const [actualMin, setActual] = useState(task.actualMin);
  const [done, setDone] = useState(!!task.doneDate);

  const week = weekStart(task.date ?? task.parkedWeek ?? today);
  const goals = taskParentOptions(store, week, task.parentId);
  const linkedTo = store.goals.find(g => g.id === task.parentId);

  function pickGoal(id: string | undefined) {
    setParentId(id);
    const goal = store.goals.find(g => g.id === id);
    if (goal) setAreaId(resolveAreaId(store, goal));
  }

  function pickArea(id: string) {
    if (id !== areaId) setParentId(undefined);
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
        <div>
          <p className="text-xs text-stone-400 mb-1.5">Area</p>
          <AreaChips value={areaId} onChange={pickArea} />
          {linkedTo && (
            <p className="text-xs text-stone-400 mt-2">
              {parentId === linkedTo.id
                ? `The color comes from “${linkedTo.title}”. Picking another area unlinks it.`
                : `No longer linked to “${linkedTo.title}” once saved.`}
            </p>
          )}
        </div>
        <GoalChips label="Weekly goal" goals={goals} value={parentId} onChange={pickGoal} />
        <div>
          <p className="text-xs text-stone-400 mb-1.5">Time it took</p>
          <MinutesChips label="Time it took" value={actualMin} onChange={setActual} />
        </div>
        <div>
          <p className="text-xs text-stone-400 mb-1.5">Estimate</p>
          <MinutesChips label="Estimate" value={estimateMin} onChange={setEstimate} />
        </div>
        <label className="flex items-center gap-2.5 text-sm text-stone-300 cursor-pointer">
          <input type="checkbox" checked={priority} onChange={e => setPriority(e.target.checked)} className="w-5 h-5 accent-amber-400" />
          Priority
        </label>
        <div className="flex items-center gap-1 pt-1">
          <button type="submit" disabled={!title.trim()} className="btn btn-main mr-auto">Save</button>
          {!task.doneDate && (
            <button type="button" className="btn-quiet" onClick={() => { update(s => letGo(s, task.id)); onClose(); }}>Let go</button>
          )}
          <ConfirmButton label="Delete" confirm="Tap again to delete" onConfirm={() => { update(s => deleteTask(s, task.id)); onClose(); }} />
        </div>
      </form>
    </Modal>
  );
}
