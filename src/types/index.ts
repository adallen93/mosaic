export interface Area {
  id: string;
  name: string;
  color: string;
  archived?: boolean;
}

export type GoalLevel = 'year' | 'quarter' | 'month' | 'week';
export type GoalStatus = 'active' | 'done' | 'retired';

export interface Goal {
  id: string;
  level: GoalLevel;
  /** '2026' | '2026-Q4' | '2026-12' | the week's Sunday, '2026-12-27' */
  period: string;
  title: string;
  /** '' when untagged. A tagged parent's area is used instead. */
  areaId: string;
  /** week -> month goal, month -> quarter or year goal, quarter -> year goal */
  parentId?: string;
  status: GoalStatus;
  /** Optional last day to do it by: the end of a quarter, month, week or day inside `period`. */
  doBy?: string;
  createdAt: string;
  sample?: boolean;
}

/** A plan and a log entry are the same object at different stages. */
export interface Task {
  id: string;
  title: string;
  /** '' when untagged. A tagged parent's area is used instead. */
  areaId: string;
  /** A weekly goal. */
  parentId?: string;
  /** Day it is planned for, or logged on. */
  date?: string;
  /** Set when `date` is first set; never changed after. */
  firstDate?: string;
  /** That week's parking lot (its Sunday). Kept after pulling; no `date` means unpulled. */
  parkedWeek?: string;
  /** Set = done. */
  doneDate?: string;
  priority?: boolean;
  estimateMin?: number;
  actualMin?: number;
  /** Logged after the fact. */
  unplanned?: boolean;
  dismissed?: boolean;
  createdAt: string;
  sample?: boolean;
}

export interface MosaicStore {
  version: 1;
  areas: Area[];
  goals: Goal[];
  tasks: Task[];
  /** By month, 'YYYY-MM'. */
  reflections: Record<string, { text: string; sample?: boolean }>;
  /** Months whose planning banner was closed. */
  dismissedBanners: string[];
  hideInstallHint?: boolean;
  hideRecoveryNotice?: boolean;
}

export type ActiveTab = 'today' | 'ahead' | 'lookback';
export type RangeUnit = 'month' | 'quarter' | 'year';
