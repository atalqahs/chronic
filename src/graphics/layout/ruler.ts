export type TickUnit = 'day' | 'month' | 'year' | 'decade';

export interface RulerTick {
  readonly day: number;
  readonly unit: TickUnit;
  readonly major: boolean;
  readonly year: number;
  readonly month: number; // 1..12
}

const MS = 86_400_000;
const MAX_TICKS = 400;

function dayOf(y: number, m: number, d = 1): number {
  const t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  t.setUTCHours(0, 0, 0, 0);
  return Math.round(t.getTime() / MS);
}

function ymd(day: number): { y: number; m: number; d: number } {
  const t = new Date(day * MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Calendar boundaries to mark along the thread, chosen by zoom (pure, timezone-free). */
export function rulerTicks(fromDay: number, toDay: number, zoom: number): RulerTick[] {
  const out: RulerTick[] = [];
  const start = ymd(Math.floor(fromDay));
  const push = (day: number, unit: TickUnit, major: boolean) => {
    if (day < fromDay || day > toDay || out.length >= MAX_TICKS) return;
    const { y, m } = ymd(day);
    out.push({ day, unit, major, year: y, month: m });
  };
  if (zoom < 1) {
    for (let d = Math.ceil(fromDay); d <= toDay && out.length < MAX_TICKS; d++) {
      const first = ymd(d).d === 1;
      push(d, first ? 'month' : 'day', first);
    }
  } else if (zoom < 2.5) {
    for (let y = start.y, m = start.m; out.length < MAX_TICKS; m++) {
      if (m > 12) { m = 1; y++; }
      const d = dayOf(y, m);
      if (d > toDay) break;
      push(d, m === 1 ? 'year' : 'month', m === 1);
    }
  } else if (zoom < 3.5) {
    for (let y = start.y; out.length < MAX_TICKS; y++) {
      const d = dayOf(y, 1);
      if (d > toDay) break;
      push(d, y % 10 === 0 ? 'decade' : 'year', y % 10 === 0);
    }
  } else {
    for (let y = Math.floor(start.y / 5) * 5; out.length < MAX_TICKS; y += 5) {
      const d = dayOf(y, 1);
      if (d > toDay) break;
      push(d, y % 10 === 0 ? 'decade' : 'year', y % 50 === 0 || y % 10 === 0);
    }
  }
  return out;
}
