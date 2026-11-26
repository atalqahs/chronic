import type { Clock, IdGenerator } from '@/application/ports';
import { fromLocalDate } from '@/domain/time/calendarDate';

/** "Today" is read from the device's local calendar date (its own timezone). */
export const systemClock: Clock = {
  today: () => fromLocalDate(new Date()),
  now: () => Date.now(),
};

export const cryptoIds: IdGenerator = { next: () => crypto.randomUUID() };
