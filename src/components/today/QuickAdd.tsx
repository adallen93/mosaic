import { useState } from 'react';
import type { Task } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { logTask, newId, planTask } from '../../lib/actions';
import { countableGoals, quickAmounts, unitOf } from '../../lib/counts';
import { goalAreaId, resolveAreaId, taskParentOptions } from '../../lib/selectors';
import { weekStart } from '../../lib/dateUtils';
import { amountDetail, areaDetail, countTowardDetail, goalDetail, minutesDetail } from '../../lib/choices';
import { ChoiceMenu, DetailsMenu, DetailsSummary, MenuRow, Plus } from '../shared/Menu';

export function QuickAdd({ onLogged }: { onLogged: (id: string) => void }) {
  const { store, today, update } = useMosaic();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState('');
  const [priority, setPriority] = useState(false);
  const [estimateMin, setEstimate] = useState<number>();
  const [parentId, setParentId] = useState<string>();
  const [counts, setCounts] = useState<Task['counts']>();

  const goals = taskParentOptions(store, weekStart(today));
  const parent = goals.find(g => g.id === parentId);
  const areaId = goalAreaId(store, parent?.id) || picked;

  const estimate = minutesDetail('Estimate', estimateMin, setEstimate);
  const weekly = goalDetail(store, 'Weekly goal', goals, parentId, setParentId);

  const countable = countableGoals(store, today);
  const counted = countable.find(g => g.id === counts?.goalId);
  const toward = countTowardDetail(store, countable, counts?.goalId, (id, n = 1) => {
    const goal = countable.find(g => g.id === id);
    setCounts(goal && { goalId: goal.id, amount: n });
    if (goal && !areaId) setPicked(resolveAreaId(store, goal));
  });
  const amount = counts && counted && amountDetail('How many', unitOf(store, counted)!, counts.amount, quickAmounts(store, counted), n => setCounts({ ...counts, amount: n }));

  function add(done: boolean) {
    if (!title.trim()) return;
    const id = newId();
    const draft = { title, areaId, parentId: parent?.id, priority, estimateMin, counts: counted && counts };
    update(s => (done ? logTask : planTask)(s, draft, today, id));
    if (done) onLogged(id);
    setTitle('');
    setPicked('');
    setPriority(false);
    setEstimate(undefined);
    setParentId(undefined);
    setCounts(undefined);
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
      <DetailsSummary parts={[priority && '★ Priority', estimate.value && `about ${estimate.value}`, weekly.value && `Part of ${weekly.value}`, amount && `Counts as ${amount.value} toward ${toward.value}`]} />
      <div className="flex items-center gap-2">
        <ChoiceMenu detail={areaDetail(store, areaId, id => { setPicked(id); if (goalAreaId(store, parent?.id)) setParentId(undefined); })} />
        <DetailsMenu icon={<Plus />} details={[estimate, weekly, toward, ...(amount ? [amount] : [])].filter(d => d.choices.length > 0)}>
          {close => <MenuRow label="★ Priority" on={priority} onClick={() => { setPriority(p => !p); close(); }} />}
        </DetailsMenu>
        <button type="button" className="btn btn-plain !px-3 ml-auto whitespace-nowrap" onClick={() => add(true)}>Did it</button>
        <button type="submit" className="btn btn-main !px-3.5">Add</button>
      </div>
    </form>
  );
}
