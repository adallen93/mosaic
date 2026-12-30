import type { ActiveTab } from '../../types';

const TABS: { key: ActiveTab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'ahead', label: 'Ahead', icon: 'M3 21V4m0 0h13l-2 4 2 4H3' },
  { key: 'lookback', label: 'Look back', icon: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z' },
];

interface Props {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function Header({ activeTab, onTabChange, onSettings }: Props & { onSettings: () => void }) {
  return (
    <header className="bg-stone-900 border-b border-stone-700 sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-bold tracking-tight text-stone-100">mosaic</span>
          <nav className="hidden sm:flex bg-stone-800 rounded-lg p-0.5 gap-0.5" aria-label="Main">
            {TABS.map(t => (
              <button
                key={t.key}
                onClick={() => onTabChange(t.key)}
                aria-current={activeTab === t.key ? 'page' : undefined}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all cursor-pointer ${
                  activeTab === t.key ? 'bg-stone-700 text-stone-100 shadow-sm' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
        <button
          onClick={onSettings}
          aria-label="Settings"
          className="text-stone-400 hover:text-stone-200 transition-colors p-2 -mr-2 rounded-lg hover:bg-stone-800 cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <circle cx="12" cy="12" r="3" strokeWidth={2} />
          </svg>
        </button>
      </div>
    </header>
  );
}

export function TabBar({ activeTab, onTabChange }: Props) {
  return (
    <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-stone-900 border-t border-stone-700 pb-[env(safe-area-inset-bottom)]" aria-label="Main">
      <div className="grid grid-cols-3">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => onTabChange(t.key)}
            aria-current={activeTab === t.key ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium cursor-pointer ${activeTab === t.key ? 'text-amber-400' : 'text-stone-400'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
