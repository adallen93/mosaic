import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { MosaicStore } from '../types';
import * as storage from '../lib/storage';
import { activeAreas } from '../lib/selectors';
import { todayString } from '../lib/dateUtils';

export function download(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function useMosaicStore() {
  const [store, setStore] = useState<MosaicStore>(storage.loadStore);
  const [today, setToday] = useState(todayString);

  const refresh = useCallback(() => {
    setStore(storage.loadStore());
    setToday(todayString());
  }, []);

  // A tab left open overnight, or changed from another tab, catches up on its own.
  useEffect(() => {
    const onVisible = () => { if (!document.hidden) refresh(); };
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    document.addEventListener('visibilitychange', onVisible);
    const clock = setInterval(() => setToday(todayString()), 60_000);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(clock);
    };
  }, [refresh]);

  const update = useCallback((change: (store: MosaicStore) => void) => {
    setStore(storage.update(change));
    setToday(todayString());
  }, []);

  const exportData = useCallback(() => download(storage.exportJson(), storage.exportFilename()), []);

  const importData = useCallback((json: string) => {
    const result = storage.importJson(json);
    if (result.success) refresh();
    return result;
  }, [refresh]);

  return { store, today, update, exportData, importData };
}

export const MosaicContext = createContext<ReturnType<typeof useMosaicStore> | null>(null);

export function useMosaic() {
  const value = useContext(MosaicContext);
  if (!value) throw new Error('useMosaic needs MosaicContext');
  return value;
}

/** The last-used area, unless it has since been archived. */
export function useDefaultArea(): string {
  const { store } = useMosaic();
  const areas = activeAreas(store);
  return (areas.find(a => a.id === store.lastAreaId) ?? areas[0])?.id ?? '';
}
