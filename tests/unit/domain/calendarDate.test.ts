import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  fromDayNumber,
  fromLocalDate,
  parseCalendarDate,
  toDayNumber,
  calendarDate,
} from '@/domain/time/calendarDate';

describe('CalendarDate', () => {
  it('parses valid ISO dates and rejects invalid ones', () => {
    expect(parseCalendarDate('2026-11-26').ok).toBe(true);
    expect(parseCalendarDate('2026-02-30').ok).toBe(false);
    expect(parseCalendarDate('2026-2-3').ok).toBe(false);
    expect(parseCalendarDate('0999-01-01').ok).toBe(false);
    expect(parseCalendarDate('2024-02-29').ok).toBe(true);
    expect(parseCalendarDate('2023-02-29').ok).toBe(false);
  });

  it('round-trips through day numbers', () => {
    for (const s of ['1970-01-01', '1999-12-31', '2000-02-29', '2026-11-26', '2099-01-01', '1900-03-01']) {
      const d = calendarDate(s);
      expect(fromDayNumber(toDayNumber(d))).toBe(s);
    }
    expect(toDayNumber(calendarDate('1970-01-02'))).toBe(1);
    expect(toDayNumber(calendarDate('1969-12-31'))).toBe(-1);
  });

  it('adds days across month/year/leap boundaries', () => {
    expect(addDays(calendarDate('2024-02-28'), 1)).toBe('2024-02-29');
    expect(addDays(calendarDate('2024-12-31'), 1)).toBe('2025-01-01');
    expect(addDays(calendarDate('2025-03-01'), -1)).toBe('2025-02-28');
    expect(daysBetween(calendarDate('2026-01-01'), calendarDate('2027-01-01'))).toBe(365);
  });

  it('builds today from local calendar components, never shifting by timezone', () => {
    // 23:59 local on Nov 26 must stay Nov 26 regardless of UTC offset.
    const lateNight = new Date(2026, 10, 26, 23, 59, 59);
    expect(fromLocalDate(lateNight)).toBe('2026-11-26');
    const earlyMorning = new Date(2026, 10, 26, 0, 0, 1);
    expect(fromLocalDate(earlyMorning)).toBe('2026-11-26');
  });
});
