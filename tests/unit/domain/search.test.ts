import { describe, expect, it } from 'vitest';
import { filterItems, normalizeText, EMPTY_FILTER } from '@/domain/query/search';
import { calendarDate } from '@/domain/time/calendarDate';
import { makeItem } from '../../fixtures';

describe('search & filter', () => {
  const items = [
    makeItem({ id: '1', title: 'شراء الأرض', categoryId: 'land', date: '2020-05-01', status: 'completed' }),
    makeItem({ id: '2', title: 'إطلاق المشروع', categoryId: 'proj', date: '2026-11-26', kind: 'milestone' }),
    makeItem({ id: '3', title: 'Graduation', notes: 'master degree', date: '2030-01-01', status: 'possible' }),
    makeItem({ id: '4', title: 'Same day', date: '2026-11-26' }),
  ];

  it('normalizes Arabic letter variants and diacritics', () => {
    expect(normalizeText('الأَرْض')).toBe(normalizeText('الارض'));
    expect(normalizeText('مدرسة')).toBe(normalizeText('مدرسه'));
  });

  it('matches title and notes, past and future, case-insensitively', () => {
    expect(filterItems(items, { ...EMPTY_FILTER, text: 'الارض' }).map((i) => i.id)).toEqual(['1']);
    expect(filterItems(items, { ...EMPTY_FILTER, text: 'MASTER' }).map((i) => i.id)).toEqual(['3']);
  });

  it('filters by category, status, kind and date range without altering items', () => {
    expect(filterItems(items, { ...EMPTY_FILTER, categoryIds: ['proj'] }).map((i) => i.id)).toEqual(['2']);
    expect(filterItems(items, { ...EMPTY_FILTER, statuses: ['possible'] }).map((i) => i.id)).toEqual(['3']);
    expect(filterItems(items, { ...EMPTY_FILTER, kinds: ['milestone'] }).map((i) => i.id)).toEqual(['2']);
    const sameDay = filterItems(items, { ...EMPTY_FILTER, from: calendarDate('2026-11-26'), to: calendarDate('2026-11-26') });
    expect(sameDay.map((i) => i.id).sort()).toEqual(['2', '4']);
    expect(items).toHaveLength(4);
  });

  it('returns results in chronological order', () => {
    expect(filterItems(items, EMPTY_FILTER).map((i) => i.id)).toEqual(['1', '2', '4', '3']);
  });
});
