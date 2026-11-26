import { err, ok, type Result } from '@/shared/result';
import { isHexColor, type Category } from '../model/category';
import { DEPENDENCY_KINDS, ITEM_KINDS, type TimelineItem } from '../model/item';
import { isItemStatus } from '../model/status';
import type { Timeline } from '../model/timeline';
import { isCalendarDate } from '../time/calendarDate';

export type ValidationCode = 'required' | 'too-long' | 'invalid' | 'end-before-start' | 'not-allowed';
export interface ValidationIssue { readonly field: string; readonly code: ValidationCode }

export const LIMITS = { title: 120, name: 40, timelineName: 60, notes: 20_000, lagDays: 36_500 } as const;

function text(issues: ValidationIssue[], field: string, v: unknown, max: number): void {
  if (typeof v !== 'string') issues.push({ field, code: 'invalid' });
  else if (v.trim().length === 0) issues.push({ field, code: 'required' });
  else if (v.length > max) issues.push({ field, code: 'too-long' });
}

/** Validates a candidate item. Defensive: inputs may come from storage and be malformed. */
export function validateItem(item: TimelineItem): Result<TimelineItem, ValidationIssue[]> {
  const issues: ValidationIssue[] = [];
  if (typeof item !== 'object' || item === null || typeof item.id !== 'string' || typeof item.timelineId !== 'string'
    || !Array.isArray(item.dependsOn) || typeof item.notes !== 'string') {
    return err([{ field: 'item', code: 'invalid' }]);
  }
  text(issues, 'title', item.title, LIMITS.title);
  if (!ITEM_KINDS.includes(item.kind)) issues.push({ field: 'kind', code: 'invalid' });
  if (!isCalendarDate(item.date)) issues.push({ field: 'date', code: 'invalid' });
  if (!['day', 'month', 'year'].includes(item.precision)) issues.push({ field: 'precision', code: 'invalid' });
  if (item.kind === 'period') {
    if (item.endDate === null) issues.push({ field: 'endDate', code: 'required' });
    else if (!isCalendarDate(item.endDate)) issues.push({ field: 'endDate', code: 'invalid' });
    else if (item.endDate < item.date) issues.push({ field: 'endDate', code: 'end-before-start' });
    if (item.actualDate && item.actualEndDate && item.actualEndDate < item.actualDate)
      issues.push({ field: 'actualEndDate', code: 'end-before-start' });
  } else {
    if (item.endDate !== null) issues.push({ field: 'endDate', code: 'not-allowed' });
    if (item.actualEndDate !== null) issues.push({ field: 'actualEndDate', code: 'not-allowed' });
  }
  if (item.actualDate !== null && !isCalendarDate(item.actualDate)) issues.push({ field: 'actualDate', code: 'invalid' });
  if (!isItemStatus(item.status)) issues.push({ field: 'status', code: 'invalid' });
  if (!Number.isInteger(item.importance) || item.importance < 1 || item.importance > 5)
    issues.push({ field: 'importance', code: 'invalid' });
  if (item.color !== null && !isHexColor(item.color)) issues.push({ field: 'color', code: 'invalid' });
  if (item.notes.length > LIMITS.notes) issues.push({ field: 'notes', code: 'too-long' });
  const seen = new Set<string>();
  for (const d of item.dependsOn) {
    if (d.itemId === item.id || seen.has(d.itemId)) issues.push({ field: 'dependsOn', code: 'invalid' });
    if (!DEPENDENCY_KINDS.includes(d.kind) || !Number.isInteger(d.lagDays) || Math.abs(d.lagDays) > LIMITS.lagDays)
      issues.push({ field: 'dependsOn', code: 'invalid' });
    seen.add(d.itemId);
  }
  return issues.length ? err(issues) : ok(item);
}

export function validateCategory(c: Category): Result<Category, ValidationIssue[]> {
  const issues: ValidationIssue[] = [];
  text(issues, 'name', c.name, LIMITS.name);
  if (!isHexColor(c.color)) issues.push({ field: 'color', code: 'invalid' });
  return issues.length ? err(issues) : ok(c);
}

export function validateTimeline(t: Timeline): Result<Timeline, ValidationIssue[]> {
  const issues: ValidationIssue[] = [];
  text(issues, 'name', t.name, LIMITS.timelineName);
  if (t.notes.length > LIMITS.notes) issues.push({ field: 'notes', code: 'too-long' });
  if (t.kind === 'sub' && (!t.parentTimelineId || !t.anchorItemId)) issues.push({ field: 'anchorItemId', code: 'required' });
  if (t.kind !== 'sandbox' && t.baseTimelineId !== null) issues.push({ field: 'baseTimelineId', code: 'not-allowed' });
  return issues.length ? err(issues) : ok(t);
}
