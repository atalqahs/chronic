# DATA MODEL

## 1. الأنواع الأساسية (Branded Types)

```ts
type CalendarDate = string & { __brand: 'CalendarDate' }  // 'YYYY-MM-DD' مُتحقق
type DayNumber    = number & { __brand: 'DayNumber' }     // أيام منذ 1970-01-01 (Gregorian proleptic)
type DatePrecision = 'day' | 'month' | 'year'
type ItemId = string; type TimelineId = string; type CategoryId = string   // UUID v4 (crypto.randomUUID)
type HexColor = string & { __brand: 'HexColor' }           // '#RRGGBB'
```
- التحويل `toDayNumber(date) = Date.UTC(y, m-1, d) / 86_400_000` — UTC هنا رياضي بحت ولا علاقة له بمنطقة المستخدم.
- النطاق المسموح: السنوات 1000–9999 (يمنع الأخطاء المطبعية ويضمن تنسيق ISO بأربع خانات).

## 2. الكيانات

### Category
| الحقل | النوع | ملاحظات |
|---|---|---|
| id | CategoryId | ثابت |
| name | string (1–40) | |
| color | HexColor | يغذي التوهج المحيطي |
| order | number | للترتيب في القوائم |
| createdAt / updatedAt | number (epoch ms) | بيانات وصفية فقط |

### Timeline
| الحقل | النوع | ملاحظات |
|---|---|---|
| id | TimelineId | المسار الرئيسي له id ثابت `'main'` |
| kind | `'main' \| 'sub' \| 'sandbox'` | |
| name | string | |
| notes | string | خاصية 19 للمسارات |
| parentTimelineId | TimelineId \| null | للـsub: المسار الأب |
| anchorItemId | ItemId \| null | للـsub: العنصر الذي يمثله في الأب |
| baseTimelineId | TimelineId \| null | للـsandbox: الأساس (null = من الصفر) |
| createdAt / updatedAt | number | |

ثوابت (Invariants — مُتحقق منها في domain):
- يوجد بالضبط مسار واحد `kind='main'`.
- `sub` ⇒ `parentTimelineId` و`anchorItemId` غير null، والعنصر موجود في الأب.
- `sandbox` لا يمكن أن يكون أساسًا لـsandbox آخر (يمنع سلاسل اعتماد معقدة؛ YAGNI). يمكن أن يكون أساسه `main` أو `sub`.
- حذف مسار يحذف عناصره وأبناءه الفرعيين وسيناريوهاته في ChangeSet واحد (قابل للتراجع).

### TimelineItem (حدث / محطة / فترة)
| الحقل | النوع | ملاحظات |
|---|---|---|
| id | ItemId | |
| timelineId | TimelineId | |
| kind | `'event' \| 'milestone' \| 'period'` | |
| title | string (1–120) | |
| date | CalendarDate | **التاريخ المخطط** (البداية للفترة). لا يُستبدل أبدًا بالفعلي |
| precision | DatePrecision | تاريخ تقديري |
| endDate | CalendarDate \| null | إلزامي للفترة فقط، ≥ date |
| actualDate | CalendarDate \| null | التاريخ الفعلي (خاصية 17) |
| actualEndDate | CalendarDate \| null | للفترات |
| status | `'confirmed' \| 'expected' \| 'possible' \| 'completed' \| 'postponed' \| 'cancelled'` | لا يتغير تلقائيًا |
| importance | 1–5 | يقود LOD |
| categoryId | CategoryId \| null | |
| color | HexColor \| null | تجاوز اختياري للون التصنيف |
| notes | string | |
| dependsOn | Dependency[] | |
| originId | ItemId \| null | للعناصر في sandbox: العنصر الأصلي في الأساس |
| subTimelineId | — | **غير مخزن** — يُشتق من Timeline.anchorItemId (Single Source of Truth) |
| createdAt / updatedAt | number | |

```ts
interface Dependency { itemId: ItemId; kind: 'finish-start' | 'start-start'; lagDays: number }
```
- التبعية داخل نفس المسار فقط (ممنوع عبر المسارات — يمنع تعقيدات الاعتماد الجزئي عبر السيناريوهات).
- "التاريخ الفعال" لحساب التأثير: `actualDate ?? date` (و`actualEndDate ?? endDate ?? date` للنهاية).
- عنصر **مثبّت** (Pinned) لا تُزيحه المحاكاة: `status ∈ {completed}` أو له `actualDate`، أو `status=confirmed` وتاريخه ≤ اليوم. (تنفيذ "لا تُغيّر التواريخ الفعلية المؤكدة تلقائيًا").

### ChronosDocument (الحالة في الذاكرة)
```ts
interface ChronosDocument {
  timelines: Readonly<Record<TimelineId, Timeline>>;
  items: Readonly<Record<ItemId, TimelineItem>>;
  categories: Readonly<Record<CategoryId, Category>>;
}
```
غير قابل للتعديل (Immutable) — كل تغيير ينتج كائنًا جديدًا (مشاركة هيكلية).

## 3. ChangeSet والسجل

```ts
type EntityRef =
  | { type: 'item'; before: TimelineItem | null; after: TimelineItem | null }
  | { type: 'timeline'; before: Timeline | null; after: Timeline | null }
  | { type: 'category'; before: Category | null; after: Category | null };
interface ChangeSet { label: MessageRef; changes: EntityRef[] }   // MessageRef = {key, params} للترجمة
interface HistoryEntry { seq: number; at: number; changeSet: ChangeSet }
```
- `before=null` إنشاء، `after=null` حذف.
- `invert(cs)` يبدّل before/after ويعكس الترتيب.
- `applyChangeSet(doc, cs)` دالة نقية؛ تتحقق من أن الحالة الحالية = `before` لكل كيان (Optimistic concurrency) وإلا تُرجع خطأ `StaleChange`.

## 4. مخطط IndexedDB — قاعدة `chronos` الإصدار 1

| Store | keyPath | Indexes | المحتوى |
|---|---|---|---|
| `items` | `id` | `timelineId` | TimelineItem |
| `timelines` | `id` | — | Timeline |
| `categories` | `id` | — | Category |
| `history` | `seq` | — | HistoryEntry |
| `meta` | (out-of-line key) | — | `'historyCursor' → number`، `'settings' → Settings`، `'schema' → {version, migratedAt}` |

- **كل commit = معاملة `readwrite` واحدة على** `items, timelines, categories, history, meta`. فشل أي طلب ⇒ `abort` ⇒ لا شيء يُكتب.
- **Migrations:** مصفوفة مرتبة `migrations[v]: (db, tx) => void` تُنفَّذ داخل `onupgradeneeded` من `oldVersion+1` إلى الحالي. القاعدة: الترقيات **إضافية فقط** (لا حذف stores تحتوي بيانات المستخدم بدون نقلها). اختبار ترقية مخصص لكل إصدار.
- `onversionchange` ⇒ إغلاق الاتصال وإظهار رسالة "حدّث الصفحة" (تبويب آخر بنسخة أحدث).
- البيانات المحملة تمر عبر `validateDocument()` (تتجاهل/تبلغ عن الكيانات التالفة بدل الانهيار).

### Settings (غير قابلة للتراجع)
```ts
interface Settings { quality: 'auto'|'low'|'medium'|'high'|'ultra'; reducedMotion: 'system'|'on'|'off'; ambientMotion: boolean; locale: 'ar' }
```

## 5. البيانات الافتراضية (أول تشغيل)
- المسار الرئيسي `main` باسم "المسار الرئيسي".
- 6 تصنيفات مقترحة قابلة للحذف (شخصي، مالي، وظيفي، عائلي، عقاري، مشاريع) بألوان من الـtokens.
- **لا أحداث تجريبية** في بيانات المستخدم. وضع "عرض توضيحي" اختياري من الإعدادات يحمّل بيانات افتراضية وهمية (Seed) — كي يقيّم المستخدم المشهد فورًا؛ يُنفذ كـChangeSet قابل للتراجع.
