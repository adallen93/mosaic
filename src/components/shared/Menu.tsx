import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Ask, Choice, Detail } from '../../lib/choices';
import { formatAmount } from '../../lib/counts';
import { Dot } from './Controls';

const GAP = 6;
const EDGE = 12;

interface MenuProps {
  /** Names the button for screen readers. */
  label: string;
  className?: string;
  button: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}

/** A button that pops out a card of options. A tap outside or Escape closes it. */
export function Menu({ label, className = 'pill', button, children }: MenuProps) {
  /** The button itself while the menu is open. */
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={e => setAnchor(e.currentTarget)}
      >
        {button}
      </button>
      {/* Inside a dialog, the menu has to be part of it. */}
      {anchor && createPortal(
        <Pop anchor={anchor} onClose={close}>{children(close)}</Pop>,
        anchor.closest('[role=dialog]') ?? document.body,
      )}
    </>
  );
}

function Pop({ anchor, onClose, children }: { anchor: HTMLElement; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Below the button when it fits, otherwise on whichever side has more room.
  useLayoutEffect(() => {
    const pop = ref.current!;
    const place = () => {
      const at = anchor.getBoundingClientRect();
      // The part of the screen not covered by a phone's keyboard.
      const top = window.visualViewport?.offsetTop ?? 0;
      const bottom = top + (window.visualViewport?.height ?? window.innerHeight);
      const below = bottom - at.bottom - GAP - EDGE;
      const above = at.top - top - GAP - EDGE;
      // Its full height, read without lifting the limit, which would lose the place in a scrolled list.
      const full = pop.scrollHeight + pop.offsetHeight - pop.clientHeight;
      const down = full <= below || below >= above;
      const height = Math.min(full, Math.max(down ? below : above, 120));
      pop.style.maxHeight = `${height}px`;
      pop.style.top = `${down ? at.bottom + GAP : at.top - GAP - height}px`;
      pop.style.left = `${Math.max(EDGE, Math.min(at.left, document.documentElement.clientWidth - pop.offsetWidth - EDGE))}px`;
      pop.style.transformOrigin = down ? 'top left' : 'bottom left';
    };
    place();
    // Its size changes when a row opens a second page.
    const observer = new ResizeObserver(place);
    observer.observe(pop.firstElementChild!);
    // The menu's own scrolling doesn't move the button.
    const onScroll = (e: Event) => { if (!pop.contains(e.target as Node)) place(); };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [anchor]);

  // Focus goes back to the button once the menu closes.
  useEffect(() => () => anchor.focus({ preventScroll: true }), [anchor]);

  useEffect(() => {
    // Caught early so Escape closes the menu and not the dialog behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-[60]" data-testid="menu-backdrop" onClick={onClose} />
      <div ref={ref} className="pop"><div>{children}</div></div>
    </>
  );
}

/** One page of a menu. */
export function MenuPage({ label, onBack, children }: { label: string; onBack?: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    const rows = [...ref.current!.querySelectorAll('button')];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? at + 1 : at <= 0 ? rows.length - 1 : at - 1;
    rows[next % rows.length]?.focus();
  }

  return (
    <div ref={ref} role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown} className="outline-none">
      {onBack && (
        <button type="button" role="menuitem" aria-label="Back to options" onClick={onBack} className="flex items-center gap-1.5 px-2 pt-1.5 pb-2 text-xs font-semibold text-stone-400 hover:text-stone-200 cursor-pointer">
          <Chevron className="w-3.5 h-3.5 rotate-180" />
          {label}
        </button>
      )}
      {children}
    </div>
  );
}

function Chevron({ className }: { className: string }) {
  return (
    <svg className={`${className} flex-shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  );
}

/** Marks a button that opens a menu. */
export function Caret() {
  return <Chevron className="w-3 h-3 rotate-90 opacity-70" />;
}

export function MenuRow({ label, sub, color, on, more, onClick }: {
  label: string;
  sub?: string;
  color?: string;
  /** Given for a choice, left out for an action. */
  on?: boolean;
  /** Opens a second page. */
  more?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" role={on === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={on} className={`pop-row ${on ? 'bg-stone-700/70' : ''}`} onClick={onClick}>
      {color && <Dot color={color} />}
      <span className="flex-1 min-w-0">
        <span className="block break-words">{label}</span>
        {sub && <span className="block text-xs font-normal text-stone-400 break-words">{sub}</span>}
      </span>
      {on && <span className="text-stone-300" aria-hidden>✓</span>}
      {more && <Chevron className="w-4 h-4 text-stone-500" />}
    </button>
  );
}

/** The choices for one detail, with a second page for typing a number. */
export function ChoicePage({ detail, onBack, close }: { detail: Detail; onBack?: () => void; close: () => void }) {
  const [typing, setTyping] = useState(false);
  const [asking, setAsking] = useState<Ask | null>(null);
  const pick = (choice: Choice) => {
    if (choice.ask) return setAsking(choice.ask);
    choice.pick();
    close();
  };
  if (detail.page) return detail.page({ onBack, close });
  if (asking) return <NumberPage key="ask" {...asking} onBack={() => setAsking(null)} onSet={n => { asking.pick(n); close(); }} />;
  if (typing && detail.other) {
    const { pick: pickOther, ...other } = detail.other;
    return <NumberPage label={detail.label} {...other} onBack={() => setTyping(false)} onSet={n => { pickOther(n); close(); }} />;
  }
  const groups = [...new Set(detail.choices.map(c => c.group))];
  return (
    <MenuPage key="choices" label={detail.label} onBack={onBack}>
      {groups.map((group, i) => (
        <div key={group ?? ''} role="group" aria-label={group} className={i > 0 ? 'border-t border-stone-600 mt-2 pt-1' : ''}>
          {group && <p className="section-label sticky -top-1.5 bg-stone-800 px-3 pt-2.5 pb-1.5" aria-hidden>{group}</p>}
          {detail.choices.filter(c => c.group === group).map(c => (
            <MenuRow key={c.key} label={c.label} sub={c.sub} color={c.color} on={c.on} onClick={() => pick(c)} />
          ))}
        </div>
      ))}
      {detail.other && <MenuRow label="Other" more onClick={() => setTyping(true)} />}
      {detail.clear && detail.value && (
        <>
          <hr className="border-stone-700 my-1 mx-2" />
          <MenuRow label={detail.clear.label} onClick={() => pick(detail.clear!)} />
        </>
      )}
    </MenuPage>
  );
}

/** Types a number, with a few ready ones below when given. */
export function NumberPage({ label, unit, whole, amounts, onBack, onSet }: {
  label: string;
  unit: string;
  whole?: boolean;
  amounts?: number[];
  onBack?: () => void;
  onSet: (n: number) => void;
}) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  // After the page itself takes focus, which happens in an effect too.
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const n = whole ? Math.round(Number(text)) : Number(text);
  const valid = n > 0 && Number.isFinite(n);
  return (
    <MenuPage key="number" label={label} onBack={onBack}>
      {/* Not a form: this can sit inside one. */}
      <div className="flex items-center gap-2 px-2 pt-1 pb-2">
        <input
          type="number"
          inputMode={whole ? 'numeric' : 'decimal'}
          min={0}
          step="any"
          ref={input}
          aria-label={`${label} in ${unit}`}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (valid) onSet(n);
          }}
          className="field !w-20 !py-2"
        />
        <span className="text-xs text-stone-400 truncate max-w-28">{unit}</span>
        <button type="button" disabled={!valid} className="btn btn-main !px-3 !py-2 ml-auto" onClick={() => onSet(n)}>Set</button>
      </div>
      {amounts?.map(a => <MenuRow key={a} label={formatAmount(a, unit)} onClick={() => onSet(a)} />)}
    </MenuPage>
  );
}

/** A pill showing the current choice, which opens the others. */
export function ChoiceMenu({ detail, className = 'pill', placeholder }: { detail: Detail; className?: string; placeholder?: string }) {
  const text = detail.value ?? placeholder ?? detail.label;
  return (
    <Menu label={`${detail.label}: ${detail.value ?? 'none'}`} className={className} button={
      <>
        {detail.color && <Dot color={detail.color} className="w-2.5 h-2.5" />}
        <span className="truncate">{text}</span>
        <Caret />
      </>
    }>
      {close => <ChoicePage detail={detail} close={close} />}
    </Menu>
  );
}

/** One line of an editor: a name, and its current choice as a menu. */
export function ChoiceField({ detail, placeholder = 'None' }: { detail: Detail; placeholder?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-stone-400 whitespace-nowrap">{detail.label}</span>
      <ChoiceMenu detail={detail} placeholder={placeholder} />
    </div>
  );
}

/** The optional extras of a form, behind one button. Each row opens its choices. */
export function DetailsMenu({ details, icon = <Dots />, children }: { details: Detail[]; icon?: React.ReactNode; children?: (close: () => void) => React.ReactNode }) {
  const chosen = details.some(d => d.value);
  return (
    <Menu label="More options" className={`pill !px-2.5 ${chosen ? '!border-stone-400 !text-stone-100' : ''}`} button={icon}>
      {close => <DetailPages details={details} close={close}>{children?.(close)}</DetailPages>}
    </Menu>
  );
}

function DetailPages({ details, close, children }: { details: Detail[]; close: () => void; children?: React.ReactNode }) {
  const [page, setPage] = useState<string | null>(null);
  const detail = details.find(d => d.label === page);
  if (detail) return <ChoicePage key={detail.label} detail={detail} onBack={() => setPage(null)} close={close} />;
  return (
    <MenuPage key="details" label="Options">
      {details.map(d => <MenuRow key={d.label} label={d.label} sub={d.value} more onClick={() => setPage(d.label)} />)}
      {children}
    </MenuPage>
  );
}

export function Plus() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeWidth={2.5} d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function Dots() {
  return (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  );
}

/** What has been picked in a DetailsMenu, so nothing chosen is hidden. */
export function DetailsSummary({ parts }: { parts: (string | undefined | false)[] }) {
  const text = parts.filter(Boolean).join(' · ');
  return text ? <p className="text-xs text-stone-400 break-words" data-testid="details">{text}</p> : null;
}
