import { useState } from 'react';
import { UNTAGGED } from '../../constants';
import { useMosaic } from '../../hooks/useMosaicStore';
import { areaOf, dayBands, doneOn, shortName } from '../../lib/selectors';
import { dayOfWeek, formatDisplayDate, formatMonthYear, getDaysInMonth, monthName } from '../../lib/dateUtils';
import { TaskRow } from '../shared/TaskRow';
import { TaskEditor } from '../shared/TaskEditor';

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Each day painted with the areas it touched. One month is large; several are small. */
export function ColorCalendar({ months }: { months: string[] }) {
  const { store } = useMosaic();
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const large = months.length === 1;
  const day = selected && months.includes(selected.slice(0, 7)) ? selected : null;
  const entries = day ? doneOn(store, day) : [];
  const task = store.tasks.find(t => t.id === editing);
  const used = new Set(store.tasks.filter(t => t.doneDate && months.includes(t.doneDate.slice(0, 7))).map(t => areaOf(store, t).id));
  const legend = [...store.areas, UNTAGGED].filter(a => used.has(a.id));

  return (
    <section className="card" aria-label="Color calendar">
      {large ? <MonthGrid month={months[0]} large selected={day} onSelect={setSelected} /> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-5">
          {months.map(m => (
            <div key={m}>
              <p className="text-xs font-medium text-stone-400 mb-1.5">{monthName(m)}</p>
              <MonthGrid month={m} selected={day} onSelect={setSelected} />
            </div>
          ))}
        </div>
      )}

      {legend.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-4 pt-3 border-t border-stone-800">
          {legend.map(a => (
            <div key={a.id} className="flex items-center gap-1.5" title={a.name}>
              <span className="w-3 h-3 rounded" style={{ backgroundColor: a.color }} />
              <span className="text-xs text-stone-400">{shortName(a)}</span>
            </div>
          ))}
        </div>
      )}

      {day && (
        <div className="mt-3 pt-3 border-t border-stone-800" role="group" aria-label="Day details">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-200">{formatDisplayDate(day)}</p>
            <button type="button" className="btn-quiet !text-xs" onClick={() => setSelected(null)}>Close</button>
          </div>
          {entries.length === 0
            ? <p className="text-sm text-stone-400">An open day.</p>
            : <div className="-mx-4">{entries.map(t => <TaskRow key={t.id} task={t} onOpen={() => setEditing(t.id)} />)}</div>}
        </div>
      )}
      {task && <TaskEditor key={task.id} task={task} onClose={() => setEditing(null)} />}
    </section>
  );
}

function MonthGrid({ month, large, selected, onSelect }: {
  month: string;
  large?: boolean;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const { store, today } = useMosaic();
  const days = getDaysInMonth(month);
  return (
    <div role="group" aria-label={formatMonthYear(month)}>
      {large && (
        <div className="grid grid-cols-7 mb-1">
          {DAYS.map(d => <div key={d} className="text-center text-xs font-medium text-stone-500 py-1">{d}</div>)}
        </div>
      )}
      <div className={`grid grid-cols-7 ${large ? 'gap-1' : 'gap-0.5'}`}>
        {Array.from({ length: dayOfWeek(days[0]) }, (_, i) => <div key={`empty-${i}`} />)}
        {days.map(date => {
          const bands = dayBands(store, date);
          const future = date > today;
          const summary = `${formatDisplayDate(date)}${bands.map(b => `, ${b.count} ${b.area.name}`).join('')}`;
          const ring = date === selected
            ? 'ring-2 ring-stone-100 ring-offset-1 ring-offset-stone-900'
            : date === today ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-stone-900' : '';
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              onClick={() => onSelect(date)}
              title={summary}
              aria-label={summary}
              data-date={date}
              className={`relative aspect-square overflow-hidden ${large ? 'rounded-lg' : 'rounded'} bg-stone-800 ${future ? 'opacity-40' : 'cursor-pointer hover:brightness-110'} ${ring}`}
            >
              <span className={`absolute inset-0 flex flex-col ${large ? 'gap-0.5' : 'gap-px'} bg-stone-900`}>
                {bands.length === 0
                  ? <span className="flex-1 bg-stone-800" />
                  : bands.map(b => <span key={b.area.id} data-band={b.area.id} style={{ flexGrow: b.count, flexBasis: 0, backgroundColor: b.area.color }} />)}
              </span>
              {large && (
                <span className={`absolute top-1 left-1 px-1 rounded text-[10px] leading-4 font-semibold ${bands.length ? 'bg-stone-950/75 text-stone-100' : 'text-stone-500'}`}>
                  {Number(date.slice(8))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
