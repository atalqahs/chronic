import { useState } from 'react';
import type { Dependency, ItemDraft, ItemKind, TimelineItem } from '@/domain/model/item';
import type { ItemStatus } from '@/domain/model/status';
import type { HexColor } from '@/domain/model/category';
import { addDays, parseCalendarDate, type CalendarDate, type DatePrecision } from '@/domain/time/calendarDate';

/** Form-friendly representation (strings for inputs). Converted to an ItemDraft only on submit. */
export interface FormState {
  kind: ItemKind; title: string; date: string; endDate: string; precision: DatePrecision;
  actualDate: string; actualEndDate: string; status: ItemStatus; importance: 1 | 2 | 3 | 4 | 5;
  categoryId: string | null; color: HexColor | null; notes: string; dependsOn: Dependency[];
}

export function initialForm(item: TimelineItem | undefined, kind: ItemKind, focus: CalendarDate): FormState {
  if (item) {
    return {
      kind: item.kind, title: item.title, date: item.date, endDate: item.endDate ?? '', precision: item.precision,
      actualDate: item.actualDate ?? '', actualEndDate: item.actualEndDate ?? '', status: item.status, importance: item.importance,
      categoryId: item.categoryId, color: item.color, notes: item.notes, dependsOn: [...item.dependsOn],
    };
  }
  return {
    kind, title: '', date: focus, endDate: kind === 'period' ? addDays(focus, 90) : '', precision: 'day', actualDate: '', actualEndDate: '',
    status: 'expected', importance: kind === 'milestone' ? 5 : 3, categoryId: null, color: null, notes: '', dependsOn: [],
  };
}

const dateOrNull = (s: string): CalendarDate | null => {
  if (!s) return null;
  const r = parseCalendarDate(s);
  return r.ok ? r.value : null;
};

/** Returns the draft, or the name of the first field whose date could not be parsed. */
export function toDraft(f: FormState): { ok: true; draft: ItemDraft } | { ok: false; field: string } {
  const date = dateOrNull(f.date);
  if (!date) return { ok: false, field: 'date' };
  if (f.actualDate && !dateOrNull(f.actualDate)) return { ok: false, field: 'actualDate' };
  const isPeriod = f.kind === 'period';
  const endDate = isPeriod ? dateOrNull(f.endDate) : null;
  if (isPeriod && !endDate) return { ok: false, field: 'endDate' };
  return {
    ok: true,
    draft: {
      kind: f.kind, title: f.title.trim(), date, precision: f.precision, endDate,
      actualDate: dateOrNull(f.actualDate), actualEndDate: isPeriod ? dateOrNull(f.actualEndDate) : null,
      status: f.status, importance: f.importance, categoryId: f.categoryId, color: f.color, notes: f.notes, dependsOn: f.dependsOn,
    },
  };
}

export function useItemForm(initial: FormState | (() => FormState)) {
  const [form, setForm] = useState(initial);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  return { form, set };
}
