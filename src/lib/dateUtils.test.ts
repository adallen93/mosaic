import { afterEach, describe, expect, it, vi } from 'vitest';
import * as d from './dateUtils';

afterEach(() => { vi.useRealTimers(); });

describe('days and weeks', () => {
  it('runs in a zone with daylight saving', () => {
    expect(new Date(2027, 0, 1).getTimezoneOffset()).not.toBe(new Date(2027, 6, 1).getTimezoneOffset());
  });
  it('uses the local date late in the evening, when UTC is already tomorrow', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 30) });
    expect(new Date().toISOString().slice(0, 10)).toBe('2027-01-01');
    expect(d.todayString()).toBe('2026-12-31');
  });
  it('starts weeks on Sunday, across a year end', () => {
    expect(d.weekStart('2027-01-01')).toBe('2026-12-27');
    expect(d.weekStart('2026-12-27')).toBe('2026-12-27');
    expect(d.weekEnd('2026-12-27')).toBe('2027-01-02');
  });
  it('counts days across both daylight-saving changes', () => {
    // US changes in 2027: March 14 and November 7.
    expect(d.daysBetween('2027-03-13', '2027-03-15')).toBe(2);
    expect(d.daysBetween('2027-11-06', '2027-11-08')).toBe(2);
    expect(d.addDays('2027-03-13', 7)).toBe('2027-03-20');
    expect(d.addDays('2027-11-06', 7)).toBe('2027-11-13');
    expect(d.weekStart('2027-03-20')).toBe('2027-03-14');
    expect(d.weekStart('2027-11-13')).toBe('2027-11-07');
    expect(d.getDaysInMonth('2027-03')).toHaveLength(31);
    expect(d.getDaysInMonth('2027-11')).toHaveLength(30);
  });
});

describe('months and quarters', () => {
  it('steps over a year end', () => {
    expect(d.addMonths('2026-12', 1)).toBe('2027-01');
    expect(d.addMonths('2027-01', -1)).toBe('2026-12');
  });
  it('finds both months of a week that spans two', () => {
    expect(d.monthsOfWeek('2026-12-27')).toEqual(['2026-12', '2027-01']);
    expect(d.monthsOfWeek('2026-12-20')).toEqual(['2026-12']);
  });
  it('treats exactly the last 7 days as the month end', () => {
    expect(d.isMonthEnd('2026-12-24')).toBe(false);
    expect(d.isMonthEnd('2026-12-25')).toBe(true);
    expect(d.isMonthEnd('2026-12-31')).toBe(true);
    expect(d.isMonthEnd('2027-02-21')).toBe(false);
    expect(d.isMonthEnd('2027-02-22')).toBe(true);
  });
  it('lists quarter and year months', () => {
    expect(d.quarterMonths('2026-12')).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(d.quarterMonths('2027-01')).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(d.yearMonths('2026-05')).toHaveLength(12);
  });
});
