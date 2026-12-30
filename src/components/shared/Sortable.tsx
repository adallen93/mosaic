import { useEffect, useRef, useState } from 'react';

interface Props<T> {
  items: T[];
  /** Called with every id in its new order. */
  onReorder: (ids: string[]) => void;
  label?: string;
  className?: string;
  /** Draws one row. It has to place the handle it is given, which is null when there is nothing to reorder. */
  children: (item: T, handle: React.ReactNode) => React.ReactNode;
}

interface Drag {
  id: string;
  from: number;
  to: number;
  offset: number;
  /** How far the other rows move to make room. */
  room: number;
}

const EDGE = 90;
const SCROLL_STEP = 8;

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** A vertical list whose rows can be dragged by a handle, or moved with the arrow keys while it is focused. */
export function Sortable<T extends { id: string; title: string }>({ items, onReorder, label, className, children }: Props<T>) {
  const list = useRef<HTMLUListElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  useEffect(() => () => stop.current?.(), []);

  function start(e: React.PointerEvent<HTMLButtonElement>, from: number) {
    if (e.button !== 0 || !e.isPrimary || stop.current) return;
    const handle = e.currentTarget;
    const pointer = e.pointerId;
    handle.setPointerCapture(pointer);
    const boxes = [...list.current!.children].map(row => row.getBoundingClientRect());
    const own = boxes[from];
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    const startY = e.clientY;
    const startScroll = window.scrollY;
    const ids = items.map(i => i.id);
    let y = startY;
    let to = from;
    let frame = 0;

    const place = () => {
      // Kept inside the list, so a row can't be dragged over the rest of the page.
      const raw = y - startY + window.scrollY - startScroll;
      const offset = Math.max(boxes[0].top - own.top, Math.min(raw, boxes[boxes.length - 1].bottom - own.bottom));
      // A row gives way once the dragged one's leading edge passes its middle.
      to = from;
      boxes.forEach((box, i) => {
        const middle = box.top + box.height / 2;
        if (i > from && own.bottom + offset > middle) to = Math.max(to, i);
        if (i < from && own.top + offset < middle) to = Math.min(to, i);
      });
      setDrag({ id: ids[from], from, to, offset, room: own.height + gap });
    };
    // Long lists scroll while the row is held near the top or bottom of the screen.
    const scroll = () => {
      const by = y < EDGE ? -SCROLL_STEP : y > window.innerHeight - EDGE ? SCROLL_STEP : 0;
      const box = list.current?.getBoundingClientRect();
      const more = box && (by < 0 ? box.top < EDGE : box.bottom > window.innerHeight - EDGE);
      if (by && more) {
        window.scrollBy(0, by);
        place();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      y = ev.clientY;
      place();
    };
    const finish = (keep: boolean) => {
      stop.current?.();
      setDrag(null);
      if (keep && to !== from) onReorder(move(ids, from, to));
    };
    const onUp = (ev: PointerEvent) => { if (ev.pointerId === pointer) finish(true); };
    const onCancel = (ev: PointerEvent) => { if (ev.pointerId === pointer) finish(false); };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') finish(false); };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    frame = requestAnimationFrame(scroll);
    stop.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      stop.current = null;
    };
    place();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, at: number) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const to = at + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= items.length || drag) return;
    const handle = e.currentTarget;
    onReorder(move(items.map(i => i.id), at, to));
    // Moving the row in the page can drop its focus.
    requestAnimationFrame(() => handle.focus());
  }

  function styleFor(i: number): React.CSSProperties | undefined {
    if (!drag) return undefined;
    if (items[i].id === drag.id) return { transform: `translateY(${drag.offset}px)`, position: 'relative', zIndex: 1 };
    const shift = i > drag.from && i <= drag.to ? -drag.room : i < drag.from && i >= drag.to ? drag.room : 0;
    return { transform: `translateY(${shift}px)`, transition: 'transform 0.15s' };
  }

  return (
    <ul ref={list} className={className} aria-label={label}>
      {items.map((item, i) => (
        <li key={item.id} style={styleFor(i)} className={`group/row ${drag?.id === item.id ? 'bg-stone-800 rounded-xl shadow-lg shadow-black/50' : ''}`}>
          {children(item, items.length > 1 ? (
            <button
              type="button"
              className="drag-handle"
              aria-label={`Move ${item.title}, ${i + 1} of ${items.length}`}
              title="Drag to reorder"
              onPointerDown={e => start(e, i)}
              onKeyDown={e => onKeyDown(e, i)}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          ) : null)}
        </li>
      ))}
    </ul>
  );
}
