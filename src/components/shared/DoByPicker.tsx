import { useState } from 'react';
import { useMosaic } from '../../hooks/useMosaicStore';
import { openDoByOptions } from '../../lib/doBy';

/** Optional "do by" for a goal. Tapping the chosen one again clears it. */
export function DoByPicker({ period, value, onChange }: {
  period: string;
  value: string | undefined;
  onChange: (end: string | undefined) => void;
}) {
  const { today } = useMosaic();
  const [open, setOpen] = useState(false);
  const options = openDoByOptions(period, today, value);
  const chosen = options.find(o => o.end === value);
  if (options.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Do by">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`chip ${chosen ? 'chip-on' : 'chip-off'}`}>
        {chosen ? `Do by ${chosen.label}` : 'Do by'}
      </button>
      {open && options.map(o => (
        <button
          key={o.end}
          type="button"
          aria-pressed={o.end === value}
          onClick={() => { onChange(o.end === value ? undefined : o.end); setOpen(false); }}
          className={`chip ${o.end === value ? 'chip-on' : 'chip-off'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
