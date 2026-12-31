export interface Area {
  id: string;
  name: string;
  color: string;
  archived?: boolean;
}

/** 'long' is anything beyond a year. */
export type GoalLevel = 'long' | 'year' | 'quarter' | 'month' | 'week';
export type GoalStatus = 'active' | 'done' | 'retired';

/** Something added to a goal that tracks a number. */
export interface CountEntry {
  id: string;
  date: string;
  amount: number;
  sample?: boolean;
}

export interface Goal {
  id: string;
  level: GoalLevel;
  /** 'long-term' | '2026' | '2026-Q4' | '2026-12' | the week's Sunday, '2026-12-27' */
  period: string;
  title: string;
  /** '' when untagged. A tagged parent's area is used instead. */
  areaId: string;
  /** week -> month goal, month -> quarter or year goal, quarter -> year goal, year -> long-term goal. A suggestion that is due can skip levels. */
  parentId?: string;
  status: GoalStatus;
  /** Optional last day to do it by: the end of a quarter, month, week or day inside `period`. */
  doBy?: string;
  /** For a long-term goal, the rough year it might happen, '2029'. Without one, it's for someday. */
  around?: string;
  /** For a yearly goal made from a long-term one: finishing it finishes the goal it is linked to. */
  finishes?: boolean;
  /** What it counts, like 'books'. Without one, it counts what its parent does. */
  unit?: string;
  /** How many. Optional even when counting. */
  target?: number;
  /** Doesn't count toward its parent, or take its unit. */
  separate?: boolean;
  /** Added here directly. See lib/counts.ts for totals. */
  entries?: CountEntry[];
  createdAt: string;
  sample?: boolean;
}

/** A plan and a log entry are the same object at different stages. */
export interface Task {
  id: string;
  title: string;
  /** '' when untagged. A tagged parent's area is used instead. */
  areaId: string;
  /** Usually a weekly goal. A longer-range one when added from "Due today". */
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
  /** What finishing it adds to a goal that tracks a number. Separate from `parentId`. */
  counts?: { goalId: string; amount: number };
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
