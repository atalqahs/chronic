import { err, ok, type Result } from '@/shared/result';

/** Calendar date without time or timezone, ISO `YYYY-MM-DD`. */
export type CalendarDate = string & { readonly __brand: 'CalendarDate' };
/** Whole days since 1970-01-01 in the proleptic Gregorian calendar. Pure arithmetic, no timezone. */
export type DayNumber = number & { readonly __brand: 'DayNumber' };
export type DatePrecision = 'day' | 'month' | 'year';

const MS_PER_DAY = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
export const MIN_YEAR = 1000;
export const MAX_YEAR = 9999;

const pad = (n: number, w: number): string => String(n).padStart(w, '0');

export function parseCalendarDate(input: string): Result<CalendarDate, 'invalid-date'> {
  const m = ISO.exec(input);
  if (!m) return err('invalid-date');
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < MIN_YEAR || y > MAX_YEAR || mo < 1 || mo > 12 || d < 1) return err('invalid-date');
  if (d > daysInMonth(y, mo)) return err('invalid-date');
  return ok(input as CalendarDate);
}

/** Asserting constructor for trusted literals (tests, seeds). Throws on invalid input. */
export function calendarDate(input: string): CalendarDate {
  const r = parseCalendarDate(input);
  if (!r.ok) throw new Error(`Invalid calendar date: ${input}`);
  return r.value;
}

export function isCalendarDate(v: unknown): v is CalendarDate {
  return typeof v === 'string' && parseCalendarDate(v).ok;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function toDayNumber(date: CalendarDate): DayNumber {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  // Date.UTC is used purely as a calendar arithmetic helper; no local timezone is involved.
  const utc = new Date(0);
  utc.setUTCFullYear(y, m - 1, d);
  utc.setUTCHours(0, 0, 0, 0);
  return Math.round(utc.getTime() / MS_PER_DAY) as DayNumber;
}

export function fromDayNumber(day: number): CalendarDate {
  const dt = new Date(Math.round(day) * MS_PER_DAY);
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1, 2)}-${pad(dt.getUTCDate(), 2)}` as CalendarDate;
}

export const addDays = (date: CalendarDate, days: number): CalendarDate => fromDayNumber(toDayNumber(date) + days);

export const daysBetween = (from: CalendarDate, to: CalendarDate): number => toDayNumber(to) - toDayNumber(from);

export const compareDates = (a: CalendarDate, b: CalendarDate): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The only place a JS Date's *local* components are read. Used by the clock adapter to obtain
 * "today" in the user's own timezone.
 */
export function fromLocalDate(d: Date): CalendarDate {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}` as CalendarDate;
}

export interface DateParts { readonly year: number; readonly month: number; readonly day: number }
export function dateParts(date: CalendarDate): DateParts {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) };
}
