import { useState } from 'react';
import { tint } from '../../lib/color';

export function Dot({ color, className = 'w-2.5 h-2.5' }: { color: string; className?: string }) {
  return <span className={`${className} rounded-full flex-shrink-0`} style={{ backgroundColor: tint(color) }} />;
}

/** A quiet two-tap confirmation, for the few things that can't be undone. */
export function ConfirmButton({ label, confirm, onConfirm, className, role }: {
  label: string;
  confirm: string;
  onConfirm: () => void;
  className?: string;
  role?: 'menuitem';
}) {
  const [asking, setAsking] = useState(false);
  return (
    <button
      type="button"
      role={role}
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

export function Stepper({ label, onPrev, onNext, nextDisabled = false, children }: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  /** Shown between the arrows in place of the label. */
  children?: React.ReactNode;
}) {
  const button = 'p-2 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-stone-200 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default';
  return (
    <div className="flex items-center">
      <button type="button" onClick={onPrev} className={button} aria-label={`Before ${label}`}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      {children ?? <span className="text-sm font-medium text-stone-200 min-w-[72px] text-center">{label}</span>}
      <button type="button" onClick={onNext} disabled={nextDisabled} className={button} aria-label={`After ${label}`}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}
