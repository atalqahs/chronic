import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { createChronosService, type InitialContent } from '@/application/chronosService';
import type { Clock, DocumentRepository } from '@/application/ports';
import type { HexColor } from '@/domain/model/category';
import type { ItemDraft } from '@/domain/model/item';
import { calendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import { openDatabase } from '@/infrastructure/indexeddb/database';
import { createIdbRepository } from '@/infrastructure/indexeddb/idbRepository';

export const INITIAL: InitialContent = {
  mainTimelineName: 'Main',
  categories: [{ name: 'Work', color: '#38BDF8' as HexColor }, { name: 'Home', color: '#E19A64' as HexColor }],
};

export function fakeClock(today = '2026-11-26'): Clock & { set(d: string): void } {
  let t: CalendarDate = calendarDate(today);
  let n = 1_000;
  return { today: () => t, now: () => ++n, set: (d) => { t = calendarDate(d); } };
}

export function seqIds() {
  let n = 0;
  return { next: () => `id-${++n}` };
}

export async function openFresh(factory = new IDBFactory()) {
  const db = await openDatabase(factory);
  return { factory, db, repo: createIdbRepository(db) };
}

export async function makeService(repository: DocumentRepository, clock = fakeClock(), ids = seqIds()) {
  const service = createChronosService({ repository, clock, ids });
  const r = await service.init(INITIAL);
  if (!r.ok) throw new Error(`init failed: ${JSON.stringify(r.error)}`);
  return service;
}

export const draft = (o: Partial<Omit<ItemDraft, 'date' | 'endDate'>> & { date?: string; endDate?: string | null }): ItemDraft => ({
  kind: 'event', title: 'Event', precision: 'day', actualDate: null, actualEndDate: null, status: 'expected',
  importance: 3, categoryId: null, color: null, notes: '', dependsOn: [],
  ...o,
  date: calendarDate(o.date ?? '2027-01-01'),
  endDate: o.endDate ? calendarDate(o.endDate) : null,
});
