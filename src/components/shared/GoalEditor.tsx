import { useState } from 'react';
import type { Goal, GoalStatus } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { deleteGoal, editGoal, type CountFields } from '../../lib/actions';
import { goalAreaId, parentOptions, resolveAreaId } from '../../lib/selectors';
import { countLabel, unitOf } from '../../lib/counts';
import { formatPeriod } from '../../lib/dateUtils';
import { Modal } from './Modal';
import { areaDetail, aroundDetail, doByDetail, goalDetail, type Detail } from '../../lib/choices';
import { CountLog, CountPage } from './Counting';
import { ConfirmButton } from './Controls';
import { ChoiceField, Dots, Menu, MenuPage, MenuRow } from './Menu';

export function GoalEditor({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { store, today, update } = useMosaic();
  const startArea = resolveAreaId(store, goal);
  const [title, setTitle] = useState(goal.title);
  const [areaId, setAreaId] = useState(startArea);
  const [parentId, setParentId] = useState(goal.parentId);

  const [doBy, setDoBy] = useState(goal.doBy);
  const [around, setAround] = useState(goal.around);
  const [count, setCount] = useState<CountFields>({ unit: goal.unit, target: goal.target, separate: goal.separate });

  const long = goal.level === 'long';
  const linkedTo = store.goals.find(g => g.id === goal.parentId);
  const options = parentOptions(store, goal.period);
  // Longest period last, so an older or retired link still sits with its own kind.
  const parents = linkedTo && !options.includes(linkedTo)
    ? [linkedTo, ...options].sort((a, b) => b.period.length - a.period.length)
    : options;

  const parent = store.goals.find(g => g.id === parentId);
  const aboveUnit = unitOf(store, parent);
  const track: Detail = {
    label: 'Track a number', value: countLabel(count, aboveUnit), choices: [],
    page: props => <CountPage {...props} value={count} above={parent && aboveUnit ? { title: parent.title, unit: aboveUnit } : undefined} onSet={setCount} />,
  };

  /** Leaving a goal it counted toward, it goes on counting the same thing by itself. */
  function changeParent(id: string | undefined) {
    const next = unitOf(store, store.goals.find(g => g.id === id));
    if (count.target !== undefined && !count.unit && !count.separate && next === undefined) setCount({ ...count, unit: aboveUnit });
    setParentId(id);
  }

  function pickParent(id: string | undefined) {
    changeParent(id);
    setAreaId(goalAreaId(store, id) || areaId);
  }

  function pickArea(id: string) {
    // A goal with no tag has nothing to disagree with, so the link stays.
    if (id !== areaId && goalAreaId(store, parentId)) changeParent(undefined);
    setAreaId(id);
  }

  function save(status?: GoalStatus) {
    const fields: Parameters<typeof editGoal>[2] = {};
    if (title.trim() && title.trim() !== goal.title) fields.title = title.trim();
    if (parentId !== goal.parentId) fields.parentId = parentId;
    if (areaId !== startArea) fields.areaId = areaId;
    if (doBy !== goal.doBy) fields.doBy = doBy;
    if (around !== goal.around) fields.around = around;
    if (count.unit !== goal.unit) fields.unit = count.unit;
    if (count.target !== goal.target) fields.target = count.target;
    if (count.separate !== goal.separate) fields.separate = count.separate;
    if (status) fields.status = status;
    if (Object.keys(fields).length) update(s => editGoal(s, goal.id, fields));
    onClose();
  }

  return (
    <Modal onClose={onClose} title={`Goal · ${formatPeriod(goal.period)}`}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (title.trim()) save(); }}>
        <input className="field" value={title} onChange={e => setTitle(e.target.value)} aria-label="Goal" />
        <div className="divide-y divide-stone-800">
          <ChoiceField detail={areaDetail(store, areaId, pickArea)} />
          {parents.length > 0 && <ChoiceField detail={goalDetail(store, 'Part of', parents, parentId, pickParent, true)} />}
          {long ? <ChoiceField detail={aroundDetail(today, around, setAround)} placeholder="Someday" /> : (
            <>
              <ChoiceField detail={doByDetail(goal.period, today, doBy, setDoBy)} />
              <ChoiceField detail={track} />
            </>
          )}
        </div>
        <CountLog goal={goal} />
        {linkedTo && (parentId !== linkedTo.id || goalAreaId(store, linkedTo.id)) && (
          <p className="text-xs text-stone-400">
            {parentId === linkedTo.id
              ? `The color comes from “${linkedTo.title}”. Picking another tag unlinks it.`
              : `No longer linked to “${linkedTo.title}” once saved.`}
          </p>
        )}
        <div className="flex items-center gap-2 pt-1">
          <button type="submit" disabled={!title.trim()} className="btn btn-main">Save</button>
          <button type="button" className="btn btn-plain" onClick={() => save(goal.status === 'active' ? 'done' : 'active')}>
            {goal.status === 'active' ? 'Mark done' : goal.status === 'done' ? 'Undo done' : 'Pick it back up'}
          </button>
          <span className="ml-auto">
            <Menu label="More options" className="pill !px-2.5" button={<Dots />}>
              {() => (
                <MenuPage label="Options">
                  {goal.status === 'active' && <MenuRow label="Retire" sub="Set it aside without finishing" onClick={() => save('retired')} />}
                  <ConfirmButton role="menuitem" className="pop-row" label="Delete" confirm="Tap again to delete" onConfirm={() => { update(s => deleteGoal(s, goal.id)); onClose(); }} />
                </MenuPage>
              )}
            </Menu>
          </span>
        </div>
      </form>
    </Modal>
  );
}
