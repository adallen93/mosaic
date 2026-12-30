import type { MosaicStore } from '../types';
import { currentColor, defaultAreas } from '../constants';
import { createSampleStore } from './sampleData';
import { todayString } from './dateUtils';

export const STORAGE_KEY = 'mosaic_store';
export const RECOVERY_KEY = 'mosaic_store_recovery';
const CURRENT_VERSION = 1;

export function getEmptyStore(): MosaicStore {
  return { version: CURRENT_VERSION, areas: defaultAreas(), goals: [], tasks: [], reflections: {}, dismissedBanners: [] };
}

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const hasStrings = (x: unknown, keys: string[]) =>
  isObject(x) && keys.every(k => typeof x[k] === 'string');

/** Returns the store held in `raw`, or null if this version can't read it. */
function parseStore(raw: string): MosaicStore | null {
  let s: unknown;
  try {
    s = JSON.parse(raw);
  } catch {
    return null;
  }
  const ok = isObject(s)
    && s.version === CURRENT_VERSION
    && Array.isArray(s.areas) && s.areas.length > 0 && s.areas.every(a => hasStrings(a, ['id', 'name', 'color']))
    && Array.isArray(s.goals) && s.goals.every(g => hasStrings(g, ['id', 'level', 'period', 'title', 'areaId', 'status']))
    && Array.isArray(s.tasks) && s.tasks.every(t => hasStrings(t, ['id', 'title', 'areaId']))
    && isObject(s.reflections)
    && Array.isArray(s.dismissedBanners);
  if (!ok) return null;
  const store = s as unknown as MosaicStore;
  store.areas.forEach(a => { a.color = currentColor(a.color); });
  return store;
}

export function saveStore(store: MosaicStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function keepRecoveryCopy(raw: string): void {
  try {
    localStorage.setItem(RECOVERY_KEY, raw);
  } catch {
    // Not enough room for both copies, so move the data instead of copying it.
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(RECOVERY_KEY, raw);
  }
}

/**
 * Reads the store. With nothing saved, seeds sample data. Unreadable data is set aside under
 * RECOVERY_KEY and replaced by an empty store, never by sample data.
 */
export function loadStore(): MosaicStore {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== null) {
    const parsed = parseStore(raw);
    if (parsed) return parsed;
    keepRecoveryCopy(raw);
  }
  const fresh = getRecoveryCopy() === null ? createSampleStore(todayString()) : getEmptyStore();
  saveStore(fresh);
  return fresh;
}

/** The only way to change data: re-reads storage, applies `change` to that copy, then saves it. */
export function update(change: (store: MosaicStore) => void): MosaicStore {
  const store = loadStore();
  change(store);
  saveStore(store);
  return store;
}

export function getRecoveryCopy(): string | null {
  return localStorage.getItem(RECOVERY_KEY);
}

export function exportJson(): string {
  return JSON.stringify(loadStore(), null, 2);
}

export function exportFilename(): string {
  return `mosaic-backup-${todayString()}.json`;
}

export function importJson(json: string): { success: boolean; message: string } {
  const parsed = parseStore(json);
  if (!parsed) return { success: false, message: "That file isn't a Mosaic backup, so nothing changed." };
  saveStore(parsed);
  return { success: true, message: 'Data imported.' };
}
