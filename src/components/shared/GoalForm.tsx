import { useState } from 'react';
import { useDefaultArea, useMosaic } from '../../hooks/useMosaicStore';
import { addGoal } from '../../lib/actions';
import { areaDetail, doByDetail, goalDetail } from '../../lib/choices';
import { parentOptions, resolveAreaId } from '../../lib/selectors';
import { levelOf } from '../../lib/dateUtils';
import { ChoiceMenu, DetailsMenu, DetailsSummary } from './Menu';

export function GoalForm({ period, placeholder }: { period: string; placeholder: string }) {
  const { store, today, update } = useMosaic();
  const defaultArea = useDefaultArea();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<string>();
  const [parentId, setParentId] = useState<string>();
  const [doBy, setDoBy] = useState<string>();
  const parent = store.goals.find(g => g.id === parentId);
  const areaId = parent ? resolveAreaId(store, parent) : picked ?? defaultArea;

  const partOf = goalDetail(store, 'Part of', parentOptions(store, period), parentId, id => {
    setParentId(id);
    if (!id) setPicked(areaId);
  }, true);
  const date = doByDetail(period, today, doBy, setDoBy);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    update(s => addGoal(s, { level: levelOf(period), period, title, areaId, parentId: parent?.id, doBy }));
    setTitle('');
    setParentId(undefined);
    setDoBy(undefined);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done" />
      <DetailsSummary parts={[partOf.value && `Part of ${partOf.value}`, date.value && `Do by ${date.value}`]} />
      <div className="flex items-center gap-2">
        <ChoiceMenu detail={areaDetail(store, areaId, id => { setPicked(id); if (id !== areaId) setParentId(undefined); })} />
        <DetailsMenu details={[partOf, date].filter(d => d.choices.length > 0)} />
        <button type="submit" className="btn btn-main ml-auto">Add</button>
      </div>
    </form>
  );
}
