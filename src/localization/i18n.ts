import { dateParts, type CalendarDate, type DatePrecision } from '@/domain/time/calendarDate';
import { ar, type Messages } from './messages.ar';

/** Active locale. Adding a language = adding a messages file and a formatter locale here. */
export const LOCALE = { messages: ar, intl: 'ar-u-ca-gregory-nu-latn', dir: 'rtl' as const, lang: 'ar' } as const;
export const t: Messages = LOCALE.messages;

/** Formats a calendar date without ever involving a timezone conversion. */
export function formatDate(date: CalendarDate, precision: DatePrecision = 'day'): string {
  const { year, month, day } = dateParts(date);
  const monthName = t.months[month - 1] ?? String(month);
  if (precision === 'year') return `~ ${year}`;
  if (precision === 'month') return `~ ${monthName} ${year}`;
  return `${day} ${monthName} ${year}`;
}

export const formatNumber = (n: number): string => new Intl.NumberFormat(LOCALE.intl).format(n);
