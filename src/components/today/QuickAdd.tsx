import { useState } from 'react';
import { useDefaultArea, useMosaic } from '../../hooks/useMosaicStore';
import { logTask, newId, planTask } from '../../lib/actions';
import { resolveAreaId, taskParentOptions } from '../../lib/selectors';
import { weekStart } from '../../lib/dateUtils';
import { AreaChips, GoalChips, MinutesChips } from '../shared/Controls';

export function QuickAdd({ onLogged }: { onLogged: (id: string) => void }) {
  const { store, today, update } = useMosaic();
  const defaultArea = useDefaultArea();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<string>();
  const [more, setMore] = useState(false);
  const [priority, setPriority] = useState(false);
  const [estimateMin, setEstimate] = useState<number>();
  const [parentId, setParentId] = useState<string>();

  const goals = taskParentOptions(store, weekStart(today));
  const parent = goals.find(g => g.id === parentId);
  const areaId = parent ? resolveAreaId(store, parent) : picked ?? defaultArea;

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
    setMore(false);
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
      <AreaChips value={areaId} onChange={id => { setPicked(id); if (id !== areaId) setParentId(undefined); }} />
      {more && (
        <div className="space-y-3 pt-1">
          <div>
            <p className="text-xs text-stone-400 mb-1.5">Estimate</p>
            <MinutesChips label="Estimate" value={estimateMin} onChange={setEstimate} />
          </div>
          <GoalChips label="Weekly goal" goals={goals} value={parentId} onChange={id => {
            setParentId(id);
            if (!id) setPicked(areaId);
          }} />
          <button type="button" aria-pressed={priority} onClick={() => setPriority(p => !p)} className={`chip ${priority ? 'chip-on' : 'chip-off'}`}>
            <span className={priority ? 'text-amber-400' : ''}>★</span> Priority
          </button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <button type="submit" className="btn btn-main">Add</button>
        <button type="button" className="btn btn-plain" onClick={() => add(true)}>Did it</button>
        <button type="button" className="btn-quiet ml-auto" aria-expanded={more} onClick={() => setMore(m => !m)}>{more ? 'Less' : 'More'}</button>
      </div>
    </form>
  );
}
