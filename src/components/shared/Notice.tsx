interface Props {
  children: React.ReactNode;
  onDismiss?: () => void;
}

/** One quiet gray line. */
export function Notice({ children, onDismiss }: Props) {
  return (
    <div className="flex items-start gap-2 text-xs leading-relaxed text-stone-400 bg-stone-900/60 border border-stone-800 rounded-xl px-3 py-2.5">
      <div className="flex-1 min-w-0">{children}</div>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="text-stone-500 hover:text-stone-300 px-2 -my-1 py-1 text-base leading-none cursor-pointer">
          ×
        </button>
      )}
    </div>
  );
}
