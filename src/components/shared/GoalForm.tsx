import { useState } from 'react';
import type { GoalLevel } from '../../types';
import { useDefaultArea, useMosaic } from '../../hooks/useMosaicStore';
import { addGoal } from '../../lib/actions';
import { parentOptions, resolveAreaId } from '../../lib/selectors';
import { DoByPicker } from './DoByPicker';
import { AreaChips, GoalChips } from './Controls';

interface Props {
  level: GoalLevel;
  period: string;
  placeholder: string;
  /** Heading above the goals this one can link to. */
  compass?: string;
}

export function GoalForm({ level, period, placeholder, compass }: Props) {
  const { store, update } = useMosaic();
  const defaultArea = useDefaultArea();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<string>();
  const [parentId, setParentId] = useState<string>();
  const [doBy, setDoBy] = useState<string>();
  const parent = store.goals.find(g => g.id === parentId);
  const areaId = parent ? resolveAreaId(store, parent) : picked ?? defaultArea;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    update(s => addGoal(s, { level, period, title, areaId, parentId: parent?.id, doBy }));
    setTitle('');
    setParentId(undefined);
    setDoBy(undefined);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {compass && (
        <GoalChips label={compass} goals={parentOptions(store, period)} value={parentId} onChange={id => {
          setParentId(id);
          if (!id) setPicked(areaId);
        }} />
      )}
      <div className="flex gap-2">
        <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done" />
        <button type="submit" className="btn btn-main">Add</button>
      </div>
      <AreaChips value={areaId} onChange={id => { setPicked(id); if (id !== areaId) setParentId(undefined); }} />
      <DoByPicker period={period} value={doBy} onChange={setDoBy} />
    </form>
  );
}
