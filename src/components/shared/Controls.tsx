import { useState } from 'react';
import type { Area, Goal } from '../../types';
import { useMosaic } from '../../hooks/useMosaicStore';
import { areaOf, shortName } from '../../lib/selectors';
import { inkOn, tint } from '../../lib/color';
import { formatMinutes } from '../../lib/dateUtils';

export function Dot({ color, className = 'w-2.5 h-2.5' }: { color: string; className?: string }) {
  return <span className={`${className} rounded-full flex-shrink-0`} style={{ backgroundColor: tint(color) }} />;
}

export function AreaChips({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { store } = useMosaic();
  // An archived area still shows on the items that use it.
  const areas = store.areas.filter(a => !a.archived || a.id === value);
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Area">
      {areas.map((a: Area) => {
        const on = a.id === value;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={on}
            title={a.name}
            onClick={() => onChange(a.id)}
            className={`chip ${on ? 'border-transparent font-semibold' : 'chip-off'}`}
            style={on ? { backgroundColor: a.color, color: inkOn(a.color) } : undefined}
          >
            {!on && <Dot color={a.color} className="w-2 h-2" />}
            {shortName(a)}
          </button>
        );
      })}
    </div>
  );
}

/** Optional link to a goal. Tapping the chosen one again unlinks it. */
export function GoalChips({ label, goals, value, onChange }: {
  label: string;
  goals: Goal[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  const { store } = useMosaic();
  if (goals.length === 0) return null;
  return (
    <div>
      <p className="text-xs text-stone-400 mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {goals.map(g => (
          <button
            key={g.id}
            type="button"
            aria-pressed={g.id === value}
            onClick={() => onChange(g.id === value ? undefined : g.id)}
            className={`chip max-w-full ${g.id === value ? 'chip-on' : 'chip-off'}`}
          >
            <Dot color={areaOf(store, g).color} className="w-2 h-2" />
            <span className="truncate">{g.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const PRESETS = [15, 30, 60, 120];

export function MinutesChips({ value, onChange, label }: {
  value: number | undefined;
  onChange: (min: number | undefined) => void;
  label: string;
}) {
  const custom = value !== undefined && !PRESETS.includes(value);
  const [other, setOther] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {PRESETS.map(min => (
        <button
          key={min}
          type="button"
          aria-pressed={value === min}
          onClick={() => { setOther(false); onChange(value === min ? undefined : min); }}
          className={`chip ${value === min && !other ? 'chip-on' : 'chip-off'}`}
        >
          {formatMinutes(min)}
        </button>
      ))}
      <button
        type="button"
        aria-expanded={other}
        onClick={() => setOther(o => !o)}
        className={`chip ${other || custom ? 'chip-on' : 'chip-off'}`}
      >
        {custom && !other ? formatMinutes(value) : 'Other'}
      </button>
      {other && (
        <label className="inline-flex items-center gap-1.5 text-xs text-stone-400">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            autoFocus
            aria-label={`${label} in minutes`}
            defaultValue={value ?? ''}
            onChange={e => {
              const n = Math.round(Number(e.target.value));
              onChange(n > 0 ? n : undefined);
            }}
            className="field !w-20 !py-1"
          />
          min
        </label>
      )}
    </div>
  );
}

/** A quiet two-tap confirmation, for the few things that can't be undone. */
export function ConfirmButton({ label, confirm, onConfirm, className }: {
  label: string;
  confirm: string;
  onConfirm: () => void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <button
      type="button"
      className={className ?? 'btn-quiet'}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (asking) onConfirm();
        setAsking(!asking);
      }}
    >
      {asking ? confirm : label}
    </button>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  label: string;
}) {
  return (
    <div className="flex bg-stone-800 rounded-lg p-0.5 gap-0.5" role="group" aria-label={label}>
      {options.map(o => (
        <button
          key={o.key}
          type="button"
          aria-pressed={o.key === value}
          onClick={() => onChange(o.key)}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
            o.key === value ? 'bg-stone-700 text-stone-100 shadow-sm' : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ label, onPrev, onNext, nextDisabled }: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  nextDisabled: boolean;
}) {
  const button = 'p-2 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-stone-200 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default';
  return (
    <div className="flex items-center">
      <button type="button" onClick={onPrev} className={button} aria-label={`Before ${label}`}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <span className="text-sm font-medium text-stone-200 min-w-[72px] text-center">{label}</span>
      <button type="button" onClick={onNext} disabled={nextDisabled} className={button} aria-label={`After ${label}`}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}
