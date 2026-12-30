import { useEffect, useRef, useState } from 'react';
import type { Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { addCount, removeCount, type CountFields } from '../../lib/actions';
import { amountDetail } from '../../lib/choices';
import { asksAmount, countEntries, countOf, formatAmount, formatCount, quickAmounts, sameUnit } from '../../lib/counts';
import { formatMonthDay } from '../../lib/dateUtils';
import { Caret, ChoicePage, Menu, MenuPage, MenuRow, NumberPage } from './Menu';

/** Menu page for what a goal counts. `above` is the goal it could count toward. */
export function CountPage({ value, above, onSet, onBack, close }: {
  value: CountFields;
  above?: { title: string; unit: string };
  onSet: (value: CountFields) => void;
  onBack?: () => void;
  close: () => void;
}) {
  const shares = above !== undefined && !value.separate && (!value.unit || sameUnit(value.unit, above.unit));
  const [target, setTarget] = useState(value.target === undefined ? '' : String(value.target));
  const [unit, setUnit] = useState(value.unit ?? '');
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);

  const number = Number(target);
  const valid = target === '' ? shares || unit.trim() !== '' : number > 0 && Number.isFinite(number) && (shares || unit.trim() !== '');
  const finish = (next: CountFields) => { onSet(next); close(); };
  const set = () => {
    if (!valid) return;
    const chosen = target === '' ? undefined : number;
    finish(shares ? { target: chosen } : { target: chosen, unit: unit.trim(), separate: value.separate });
  };
  // Not a form: this can sit inside one.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    set();
  };

  return (
    <MenuPage label="Track a number" onBack={onBack}>
      <div className="px-3 pt-1 pb-2 space-y-2.5 w-64">
        {shares && <p className="text-xs text-stone-400 break-words">Counts toward “{above.title}”. A number of its own is optional.</p>}
        <div className="flex items-center gap-2">
          <input ref={first} className="field !w-20 !px-2.5 !py-2" type="number" inputMode="decimal" min={0} step="any" value={target} onChange={e => setTarget(e.target.value)} onKeyDown={onKeyDown} placeholder={shares ? '3' : '25'} aria-label="How many" />
          {shares
            ? <span className="flex-1 min-w-0 text-sm text-stone-300 truncate">{above.unit}</span>
            : <input className="field !py-2 min-w-0 flex-1" value={unit} onChange={e => setUnit(e.target.value)} onKeyDown={onKeyDown} placeholder="books" aria-label="Of what" autoCapitalize="none" maxLength={30} />}
        </div>
        <button type="button" disabled={!valid} className="btn btn-main !py-2 w-full" onClick={set}>Set</button>
      </div>
      {(above || value.unit) && <hr className="border-stone-700 my-1 mx-2" />}
      {shares && <MenuRow label={`Don't count ${above.unit} here`} sub="It stays linked" onClick={() => finish({ separate: true })} />}
      {above && !shares && <MenuRow label={`Count ${above.unit} toward “${above.title}”`} onClick={() => finish({})} />}
      {!shares && value.unit && <MenuRow label="Stop tracking" onClick={() => finish({ separate: value.separate })} />}
    </MenuPage>
  );
}

/** Adds one with a tap, or asks how much for things like dollars that don't come one at a time. */
export function AddCountButton({ goal }: { goal: Goal }) {
  const { store, today, update } = useMosaic();
  const count = countOf(store, goal);
  if (!count || goal.status !== 'active') return null;
  if (asksAmount(store, goal)) return <AddCountMenu goal={goal} className="count-button" button="+" />;
  return (
    <button type="button" className="count-button" aria-label={`Add ${formatAmount(1, count.unit)} to ${goal.title}`} onClick={() => update(s => addCount(s, goal.id, 1, today))}>
      +1
    </button>
  );
}

function AddCountMenu({ goal, className, button }: { goal: Goal; className?: string; button: React.ReactNode }) {
  const { store, today, update } = useMosaic();
  const count = countOf(store, goal);
  if (!count) return null;
  const label = `Add ${count.unit}`;
  const amounts = quickAmounts(store, goal);
  const add = (n: number) => update(s => addCount(s, goal.id, n, today));
  return (
    <Menu label={`Add ${count.unit} to ${goal.title}`} className={className} button={button}>
      {close => (asksAmount(store, goal)
        ? <NumberPage label={label} unit={count.unit} amounts={amounts} onSet={n => { add(n); close(); }} />
        : <ChoicePage detail={amountDetail(label, count.unit, undefined, amounts, add)} close={close} />)}
    </Menu>
  );
}

/** The running count in a goal's editor, with what has been added so far. Changes here save right away. */
export function CountLog({ goal }: { goal: Goal }) {
  const { store, update } = useMosaic();
  const [open, setOpen] = useState(false);
  const count = countOf(store, goal);
  if (!count) return null;
  const entries = countEntries(store, goal);
  return (
    <section className="rounded-xl bg-stone-800/60 px-3 py-2" aria-label="Count">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-stone-200">{formatCount(count)}</span>
        <span className="flex items-center gap-1">
          {entries.length > 0 && <button type="button" className="btn-quiet !text-xs" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'History'}</button>}
          <AddCountMenu goal={goal} button={<>Add<Caret /></>} />
        </span>
      </div>
      {open && entries.length > 0 && (
        <ul className="mt-1 max-h-44 overflow-y-auto divide-y divide-stone-700/60 [scrollbar-width:thin]">
          {entries.map(e => (
            <li key={e.id} className="flex items-center gap-2 min-h-9 text-xs text-stone-400">
              <span className="w-12 flex-shrink-0">{formatMonthDay(e.date)}</span>
              <span className="text-stone-200 whitespace-nowrap">{formatAmount(e.amount, count.unit)}</span>
              <span className="flex-1 min-w-0 truncate">{e.from}</span>
              {!e.task && (
                <button type="button" className="btn-quiet !text-xs !py-1" aria-label={`Remove ${formatAmount(e.amount, count.unit)} from ${formatMonthDay(e.date)}`} onClick={() => update(s => removeCount(s, e.id))}>Remove</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
