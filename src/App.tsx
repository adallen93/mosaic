import { useCallback, useEffect, useState } from 'react';
import type { ActiveTab } from './types';
import { MosaicContext, useMosaicStore } from './hooks/useMosaicStore';
import { bannerMonth, type PlanOption } from './lib/planning';
import { dismissBanner } from './lib/actions';
import { Header, TabBar } from './components/layout/Navigation';
import { Settings } from './components/shared/Settings';
import { Notice } from './components/shared/Notice';
import { TodayTab } from './components/today/TodayTab';
import { AheadTab } from './components/ahead/AheadTab';
import { LookBackTab } from './components/lookback/LookBackTab';

function tabFromHash(): ActiveTab {
  const hash = window.location.hash.replace('#', '');
  return hash === 'ahead' || hash === 'lookback' ? hash : 'today';
}

function App() {
  const mosaic = useMosaicStore();
  const { store, today, update } = mosaic;
  const [activeTab, setActiveTab] = useState<ActiveTab>(tabFromHash);
  const [flow, setFlow] = useState<PlanOption | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setActiveTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goTo = useCallback((tab: ActiveTab) => {
    setFlow(null);
    setActiveTab(tab);
    window.location.hash = tab;
    window.scrollTo(0, 0);
  }, []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // Ahead has its own line for this.
  const banner = flow || activeTab === 'ahead' ? null : bannerMonth(store, today);

  return (
    <MosaicContext value={mosaic}>
      <div className="min-h-dvh bg-stone-950 pb-24 sm:pb-8">
        <Header activeTab={activeTab} onTabChange={goTo} onSettings={() => setSettingsOpen(true)} />
        {banner && (
          <div className="max-w-2xl mx-auto px-4 pt-4 -mb-1" data-testid="banner">
            <Notice onDismiss={() => update(s => dismissBanner(s, banner))}>
              <button
                className="hover:text-stone-200 cursor-pointer"
                onClick={() => { goTo('ahead'); setFlow({ kind: 'month', period: banner, label: 'Plan next month' }); }}
              >
                Plan next month?
              </button>
            </Notice>
          </div>
        )}
        <main>
          {activeTab === 'today' && <TodayTab />}
          {activeTab === 'ahead' && <AheadTab flow={flow} onFlow={setFlow} />}
          {activeTab === 'lookback' && <LookBackTab />}
        </main>
        <TabBar activeTab={activeTab} onTabChange={goTo} />
        {settingsOpen && <Settings onClose={closeSettings} />}
      </div>
    </MosaicContext>
  );
}

export default App;
