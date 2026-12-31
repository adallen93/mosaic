import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { addGoal, type CountFields } from '../../lib/actions';
import { areaDetail, aroundDetail, doByDetail, goalDetail, type Detail } from '../../lib/choices';
import { goalAreaId, parentOptions } from '../../lib/selectors';
import { countLabel, unitOf } from '../../lib/counts';
import { levelOf } from '../../lib/dateUtils';
import { CountPage } from './Counting';
import { ChoiceMenu, DetailsMenu, DetailsSummary } from './Menu';

export function GoalForm({ period, placeholder }: { period: string; placeholder: string }) {
  const { store, today, update } = useMosaic();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState('');
  const [parentId, setParentId] = useState<string>();
  const [doBy, setDoBy] = useState<string>();
  const [around, setAround] = useState<string>();
  const [count, setCount] = useState<CountFields>({});
  const long = levelOf(period) === 'long';
  const parent = store.goals.find(g => g.id === parentId);
  const areaId = goalAreaId(store, parent?.id) || picked;

  const partOf = goalDetail(store, 'Part of', parentOptions(store, period), parentId, id => {
    setParentId(id);
    // The number was for the goal it was linked to.
    if (!count.unit) setCount({});
  }, true);
  const date = doByDetail(period, today, doBy, setDoBy);

  const aboveUnit = unitOf(store, parent);
  const above = parent && aboveUnit ? { title: parent.title, unit: aboveUnit } : undefined;
  const track: Detail = {
    label: 'Track a number', value: countLabel(count, aboveUnit), choices: [],
    page: props => <CountPage {...props} value={count} above={above} onSet={setCount} />,
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    update(s => addGoal(s, { level: levelOf(period), period, title, areaId, parentId: parent?.id, doBy, around, ...count }));
    setTitle('');
    setPicked('');
    setParentId(undefined);
    setDoBy(undefined);
    setAround(undefined);
    setCount({});
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done" />
      <DetailsSummary parts={[partOf.value && `Part of ${partOf.value}`, date.value && `Do by ${date.value}`, track.value && `Counts ${track.value}`]} />
      <div className="flex items-center gap-2">
        <ChoiceMenu detail={areaDetail(store, areaId, id => { setPicked(id); if (goalAreaId(store, parent?.id)) setParentId(undefined); })} />
        {long
          ? <ChoiceMenu detail={aroundDetail(today, around, setAround)} placeholder="Someday" />
          : <DetailsMenu details={[...[partOf, date].filter(d => d.choices.length > 0), track]} />}
        <button type="submit" className="btn btn-main ml-auto">Add</button>
      </div>
    </form>
  );
}
