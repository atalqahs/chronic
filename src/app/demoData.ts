import type { DemoBuildInput } from '@/application/chronosService';
import type { ChangeSet, EntityChange } from '@/domain/changes/changeSet';
import type { Dependency, ItemKind, TimelineItem } from '@/domain/model/item';
import { MAIN_TIMELINE_ID, type Timeline } from '@/domain/model/timeline';
import type { ItemStatus } from '@/domain/model/status';
import { addDays, type CalendarDate } from '@/domain/time/calendarDate';

/**
 * Fictional demonstration data (never real personal data). Dates are relative to today so the
 * demo always shows a past, a present and a future. Loaded as one undoable step.
 */
interface Spec {
  key: string; title: string; kind: ItemKind; offset: number; span?: number; status: ItemStatus;
  importance: 1 | 2 | 3 | 4 | 5; category: number; notes?: string; deps?: string[]; actualShift?: number;
}

const MAIN: Spec[] = [
  { key: 'grad', title: 'التخرج من الجامعة', kind: 'milestone', offset: -3650, status: 'completed', importance: 5, category: 0 },
  { key: 'study', title: 'المرحلة الجامعية', kind: 'period', offset: -5110, span: 1460, status: 'completed', importance: 4, category: 0 },
  { key: 'job1', title: 'الوظيفة الأولى', kind: 'event', offset: -3500, status: 'completed', importance: 4, category: 2 },
  { key: 'car', title: 'شراء السيارة', kind: 'event', offset: -2900, status: 'completed', importance: 2, category: 1 },
  { key: 'wed', title: 'الزواج', kind: 'milestone', offset: -2400, status: 'completed', importance: 5, category: 3 },
  { key: 'promo', title: 'ترقية إلى مدير', kind: 'event', offset: -1500, status: 'completed', importance: 3, category: 2, actualShift: 40 },
  { key: 'saving', title: 'خطة الادخار', kind: 'period', offset: -900, span: 1400, status: 'confirmed', importance: 3, category: 1 },
  { key: 'land', title: 'شراء أرض', kind: 'event', offset: -420, status: 'completed', importance: 4, category: 4 },
  { key: 'q1', title: 'مراجعة الأهداف السنوية', kind: 'event', offset: -12, status: 'completed', importance: 2, category: 0 },
  { key: 'course', title: 'دورة إدارة المشاريع', kind: 'event', offset: 9, status: 'confirmed', importance: 2, category: 2 },
  { key: 'trip', title: 'رحلة عائلية', kind: 'event', offset: 23, status: 'expected', importance: 2, category: 3 },
  { key: 'design', title: 'تصميم المنزل', kind: 'period', offset: 40, span: 150, status: 'expected', importance: 4, category: 4, deps: ['land'] },
  { key: 'permit', title: 'رخصة البناء', kind: 'event', offset: 200, status: 'expected', importance: 3, category: 4, deps: ['design'] },
  { key: 'build', title: 'مشروع بناء المنزل', kind: 'milestone', offset: 230, status: 'expected', importance: 5, category: 5, deps: ['permit'], notes: 'المسار الفرعي يحتوي تفاصيل المراحل.' },
  { key: 'buildp', title: 'أعمال البناء', kind: 'period', offset: 240, span: 540, status: 'expected', importance: 4, category: 5, deps: ['permit'] },
  { key: 'move', title: 'الانتقال للمنزل الجديد', kind: 'milestone', offset: 820, status: 'possible', importance: 5, category: 3, deps: ['buildp'] },
  { key: 'mba', title: 'ماجستير إدارة الأعمال', kind: 'period', offset: 400, span: 730, status: 'possible', importance: 3, category: 0 },
  { key: 'invest', title: 'محفظة استثمارية', kind: 'event', offset: 520, status: 'possible', importance: 3, category: 1 },
  { key: 'company', title: 'تأسيس شركة خاصة', kind: 'milestone', offset: 1600, status: 'possible', importance: 5, category: 5, deps: ['mba'] },
  { key: 'conf', title: 'مؤتمر دولي', kind: 'event', offset: 300, status: 'postponed', importance: 2, category: 2 },
  { key: 'old', title: 'مشروع جانبي ملغى', kind: 'event', offset: 120, status: 'cancelled', importance: 1, category: 5 },
  { key: 'retire', title: 'التقاعد المبكر', kind: 'milestone', offset: 7300, status: 'possible', importance: 5, category: 1 },
];

const SUB: Spec[] = [
  { key: 's1', title: 'اختيار المقاول', kind: 'event', offset: 205, status: 'expected', importance: 3, category: 5 },
  { key: 's2', title: 'الأساسات', kind: 'period', offset: 240, span: 90, status: 'expected', importance: 3, category: 5, deps: ['s1'] },
  { key: 's3', title: 'الهيكل الخرساني', kind: 'period', offset: 335, span: 150, status: 'expected', importance: 3, category: 5, deps: ['s2'] },
  { key: 's4', title: 'التشطيبات', kind: 'period', offset: 490, span: 200, status: 'possible', importance: 3, category: 4, deps: ['s3'] },
  { key: 's5', title: 'الاستلام النهائي', kind: 'milestone', offset: 700, status: 'possible', importance: 5, category: 5, deps: ['s4'] },
];

export function buildDemoChangeSet({ doc, today, now, newId }: DemoBuildInput): ChangeSet {
  const categories = Object.values(doc.categories).sort((a, b) => a.order - b.order).map((c) => c.id);
  const changes: EntityChange[] = [];
  const ids = new Map<string, string>();
  const make = (specs: Spec[], timelineId: string) => {
    for (const s of specs) ids.set(s.key, newId());
    for (const s of specs) {
      const date: CalendarDate = addDays(today, s.offset);
      const dependsOn: Dependency[] = (s.deps ?? []).flatMap((k) => { const id = ids.get(k); return id ? [{ itemId: id, kind: 'finish-start' as const, lagDays: 0 }] : []; });
      const item: TimelineItem = {
        id: ids.get(s.key) ?? newId(), timelineId, kind: s.kind, title: s.title, date, precision: Math.abs(s.offset) > 3000 ? 'month' : 'day',
        endDate: s.kind === 'period' ? addDays(date, s.span ?? 30) : null,
        actualDate: s.actualShift ? addDays(date, s.actualShift) : null, actualEndDate: null,
        status: s.status, importance: s.importance, categoryId: categories[s.category] ?? null, color: null,
        notes: s.notes ?? '', dependsOn, originId: null, createdAt: now, updatedAt: now,
      };
      changes.push({ type: 'item', before: null, after: item });
    }
  };
  make(MAIN, MAIN_TIMELINE_ID);
  const subId = newId();
  const sub: Timeline = {
    id: subId, kind: 'sub', name: 'تفاصيل: مشروع بناء المنزل', notes: '', parentTimelineId: MAIN_TIMELINE_ID,
    anchorItemId: ids.get('build') ?? null, baseTimelineId: null, createdAt: now, updatedAt: now,
  };
  changes.push({ type: 'timeline', before: null, after: sub });
  make(SUB, subId);
  return { label: { action: 'seed.demo', count: changes.length }, changes };
}
