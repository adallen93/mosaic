import type { Goal, MosaicStore, Task } from '../types';
import { defaultAreas } from '../constants';

export function store(parts: Partial<MosaicStore> = {}): MosaicStore {
  return { version: 1, areas: defaultAreas(), goals: [], tasks: [], reflections: {}, dismissedBanners: [], ...parts };
}

export function goal(id: string, parts: Partial<Goal> = {}): Goal {
  return { id, level: 'week', period: '2026-12-27', title: id, areaId: 'work', status: 'active', createdAt: '2026-12-01', ...parts };
}

export function task(id: string, parts: Partial<Task> = {}): Task {
  return { id, title: id, areaId: 'work', createdAt: '2026-12-01', ...parts };
}
