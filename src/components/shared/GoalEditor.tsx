import { useState } from 'react';
import type { Goal, GoalStatus } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { deleteGoal, editGoal } from '../../lib/actions';
import { parentOptions, resolveAreaId } from '../../lib/selectors';
import { formatPeriod } from '../../lib/dateUtils';
import { Modal } from './Modal';
import { DoByPicker } from './DoByPicker';
import { AreaChips, ConfirmButton, GoalChips } from './Controls';

export function GoalEditor({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { store, update } = useMosaic();
  const startArea = resolveAreaId(store, goal);
  const [title, setTitle] = useState(goal.title);
  const [areaId, setAreaId] = useState(startArea);
  const [parentId, setParentId] = useState(goal.parentId);

  const [doBy, setDoBy] = useState(goal.doBy);

  const linkedTo = store.goals.find(g => g.id === goal.parentId);
  const options = goal.level === 'year' ? [] : parentOptions(store, goal.period);
  const parents = linkedTo && !options.includes(linkedTo) ? [linkedTo, ...options] : options;

  function pickParent(id: string | undefined) {
    setParentId(id);
    const parent = store.goals.find(g => g.id === id);
    if (parent) setAreaId(resolveAreaId(store, parent));
  }

  function pickArea(id: string) {
    if (id !== areaId) setParentId(undefined);
    setAreaId(id);
  }

  function save(status?: GoalStatus) {
    const fields: Parameters<typeof editGoal>[2] = {};
    if (title.trim() && title.trim() !== goal.title) fields.title = title.trim();
    if (parentId !== goal.parentId) fields.parentId = parentId;
    if (areaId !== startArea) fields.areaId = areaId;
    if (doBy !== goal.doBy) fields.doBy = doBy;
    if (status) fields.status = status;
    if (Object.keys(fields).length) update(s => editGoal(s, goal.id, fields));
    onClose();
  }

  return (
    <Modal onClose={onClose} title={`Goal · ${formatPeriod(goal.period)}`}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (title.trim()) save(); }}>
        <input className="field" value={title} onChange={e => setTitle(e.target.value)} aria-label="Goal" />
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
        <GoalChips label="Part of" goals={parents} value={parentId} onChange={pickParent} />
        <DoByPicker period={goal.period} value={doBy} onChange={setDoBy} />
        <div className="flex flex-wrap gap-2">
          {goal.status === 'active' ? (
            <>
              <button type="button" className="btn btn-plain" onClick={() => save('done')}>Mark done</button>
              <button type="button" className="btn btn-plain" onClick={() => save('retired')}>Retire</button>
            </>
          ) : (
            <button type="button" className="btn btn-plain" onClick={() => save('active')}>
              {goal.status === 'done' ? 'Undo done' : 'Pick it back up'}
            </button>
          )}
        </div>
        <div className="flex items-center pt-1">
          <button type="submit" disabled={!title.trim()} className="btn btn-main mr-auto">Save</button>
          <ConfirmButton label="Delete" confirm="Tap again to delete" onConfirm={() => { update(s => deleteGoal(s, goal.id)); onClose(); }} />
        </div>
      </form>
    </Modal>
  );
}
