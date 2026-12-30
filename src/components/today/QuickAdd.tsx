import { useState } from 'react';
import { useDefaultArea, useMosaic } from '../../hooks/useMosaicStore';
import { logTask, newId, planTask } from '../../lib/actions';
import { resolveAreaId, taskParentOptions } from '../../lib/selectors';
import { weekStart } from '../../lib/dateUtils';
import { areaDetail, goalDetail, minutesDetail } from '../../lib/choices';
import { ChoiceMenu, DetailsMenu, DetailsSummary, MenuRow, Plus } from '../shared/Menu';

export function QuickAdd({ onLogged }: { onLogged: (id: string) => void }) {
  const { store, today, update } = useMosaic();
  const defaultArea = useDefaultArea();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<string>();
  const [priority, setPriority] = useState(false);
  const [estimateMin, setEstimate] = useState<number>();
  const [parentId, setParentId] = useState<string>();

  const goals = taskParentOptions(store, weekStart(today));
  const parent = goals.find(g => g.id === parentId);
  const areaId = parent ? resolveAreaId(store, parent) : picked ?? defaultArea;

  const estimate = minutesDetail('Estimate', estimateMin, setEstimate);
  const weekly = goalDetail(store, 'Weekly goal', goals, parentId, id => {
    setParentId(id);
    if (!id) setPicked(areaId);
  });

  function add(done: boolean) {
    if (!title.trim()) return;
    const id = newId();
    const draft = { title, areaId, parentId: parent?.id, priority, estimateMin };
    update(s => (done ? logTask : planTask)(s, draft, today, id));
    if (done) onLogged(id);
    setTitle('');
    setPicked(undefined);
    setPriority(false);
    setEstimate(undefined);
    setParentId(undefined);
  }

  return (
    <form className="card space-y-3" onSubmit={e => { e.preventDefault(); add(false); }}>
      <input
        className="field"
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="Something to do, or done"
        aria-label="New task"
        enterKeyHint="done"
      />
      <DetailsSummary parts={[priority && '★ Priority', estimate.value && `about ${estimate.value}`, weekly.value && `Part of ${weekly.value}`]} />
      <div className="flex items-center gap-2">
        <ChoiceMenu detail={areaDetail(store, areaId, id => { setPicked(id); if (id !== areaId) setParentId(undefined); })} />
        <DetailsMenu icon={<Plus />} details={goals.length > 0 ? [estimate, weekly] : [estimate]}>
          {close => <MenuRow label="★ Priority" on={priority} onClick={() => { setPriority(p => !p); close(); }} />}
        </DetailsMenu>
        <button type="button" className="btn btn-plain !px-3 ml-auto whitespace-nowrap" onClick={() => add(true)}>Did it</button>
        <button type="submit" className="btn btn-main !px-3.5">Add</button>
      </div>
    </form>
  );
}
