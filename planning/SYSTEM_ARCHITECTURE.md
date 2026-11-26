# SYSTEM ARCHITECTURE

## 1. الطبقات واتجاه الاعتماد

```
                    ┌──────────────────────────┐
                    │  app/ (Composition Root) │  يربط كل شيء — الوحيد الذي يعرف الجميع
                    └─────────────┬────────────┘
        ┌──────────────┬──────────┼───────────────┬───────────────┐
        ▼              ▼          ▼               ▼               ▼
  presentation/   graphics/   infrastructure/   motion/      localization/
   (React UI)    (Three.js)    (IndexedDB…)     (tokens+GSAP)  (رسائل)
        │   \         │            │               ▲
        │    \        │            │               │
        │     └──────►│(عبر عقد    │               │
        │             │ TimelineEngine فقط)        │
        ▼             ▼            ▼               │
   application/ ◄─────────── (يطبق المنافذ)        │
        │                                          │
        ▼                                          │
     domain/   ◄── لا يعتمد على أي شيء خارجي        │
        │                                          │
        ▼                                          │
     shared/  (أدوات نقية)     design-system/ (tokens) ◄── graphics, presentation
```

القواعد (مفروضة آليًا عبر dependency-cruiser — `.dependency-cruiser.cjs`):
| الطبقة | مسموح أن تستورد | ممنوع |
|---|---|---|
| `shared` | لا شيء | كل شيء |
| `domain` | `shared` | react, three, gsap, DOM, idb, أي طبقة أخرى |
| `application` | `domain`, `shared` | react, three, gsap, infrastructure, presentation, graphics |
| `infrastructure` | `application` (المنافذ), `domain`, `shared` | react, three, presentation, graphics |
| `design-system` | `shared` | كل الطبقات الأخرى |
| `motion` | `design-system`?, `shared`, gsap | domain, application, presentation |
| `localization` | `domain` (أنواع فقط), `shared` | react, three |
| `graphics` | `design-system`, `motion`, `shared`, three, gsap | domain, application, infrastructure, presentation, react |
| `presentation` | `application`, `domain`, `graphics` (العقد `graphics/contract` فقط), `design-system`, `motion`, `localization`, `shared` | infrastructure, three |
| `app` | الكل | — |

ملاحظة مهمة: `graphics` **لا يعرف** `domain`. يستقبل `SceneModel` (أنواع خاصة به: أرقام أيام، ألوان، أنواع رسومية). المترجم `domain → SceneModel` موجود في `presentation/scene` لأنه يعرف الفلاتر وحالة العرض. هذا يسمح باستبدال المحرك أو إعادة استخدامه.

## 2. تدفق البيانات

```
 IndexedDB ──load()──► Repository ──► DocumentStore (Observable<ChronosDocument>)
                                          │                   ▲
                       subscribe          │                   │ commit(changeSet)
            ┌─────────────────────────────┤                   │
            ▼                             ▼                   │
   React UI (useStore selectors)   buildSceneModel()    ChronosService (use cases)
            │                             │                   ▲
            │ user intent                 ▼                   │
            └──────────► use case ──► TimelineEngine.setScene(model)
                                          │
                     engine events ◄──────┘ (select, viewChange, cluster)
                           │
                           ▼
                      ViewStore (selected id, open sheet, focus label)
```

1. **الإقلاع:** `app/compositionRoot` يفتح IndexedDB (مع migrations) → يحمل المستند → يُنشئ المسار الرئيسي إن لم يوجد (كـChangeSet أول) → يُنشئ الخدمات → يركّب React.
2. **التعديل:** UI يستدعي use case (مثلاً `items.update(id, patch)`) → الخدمة تتحقق عبر قواعد domain → تنتج `ChangeSet` → `repository.commit(cs)` (معاملة واحدة: الكيانات + سجل التعديلات) → عند النجاح فقط يُحدَّث `DocumentStore` → المستمعون يتفاعلون.
   - **Pessimistic commit**: لا نحدث الذاكرة قبل نجاح الكتابة → لا انحراف بين الذاكرة والقرص. زمن IndexedDB < 10ms عادة فلا أثر محسوس.
3. **العرض:** `SceneBridge` (في presentation) يشترك في DocumentStore + ViewStore، يبني `SceneModel` (memoized) ويمرره للمحرك. المحرك يحدّث الـGPU buffers فقط للفروقات.
4. **الإطار الرسومي:** المحرك يملك حلقة `requestAnimationFrame` الخاصة به؛ لا يكتب في أي Store لكل إطار. يرسل `viewChange` مخففًا (throttled ~8Hz) يحمل `{focusDay, zoomLevel}` فقط لعرض التاريخ ومؤشر المقياس.

## 3. العقود (Ports)

```ts
// application/ports.ts
interface DocumentRepository {
  load(): Promise<ChronosDocument>;
  commit(cs: ChangeSet, history: HistoryOp): Promise<void>; // ذرية
  loadHistory(): Promise<HistoryState>;
}
interface Clock { today(): CalendarDate }
interface IdGenerator { next(): string }

// graphics/contract.ts
interface TimelineEngine {
  mount(host: HTMLElement): void;
  setScene(model: SceneModel): void;
  setOptions(o: Partial<EngineOptions>): void;   // quality, reducedMotion
  flyTo(day: number, opts?: { zoom?: number }): void;
  goToday(): void;
  setZoom(level: number): void;  zoomBy(delta: number): void;
  travel(days: number): void;
  playTransition(kind: 'enter' | 'exit'): Promise<void>;
  on<E extends keyof EngineEvents>(e: E, fn: (p: EngineEvents[E]) => void): () => void;
  dispose(): void;
}
```

## 4. قابلية الاستبدال (دراسة مطلوبة)
| ماذا لو استبدلنا… | ما يتغير | ما لا يتغير |
|---|---|---|
| React بـ Svelte/Vue | `presentation/` كاملًا | domain, application, infrastructure, graphics, motion tokens |
| Three.js WebGL بمحرك WebGPU/TSL | تنفيذ جديد لـ `TimelineEngine` | العقد، SceneModel، كل ما سواه |
| IndexedDB بـ SQLite (Electron) أو مزامنة | تنفيذ جديد لـ `DocumentRepository` | كل ما سواه |
| ويب → Electron/Capacitor | `app/` + infrastructure | الباقي |

## 5. التوسع المستقبلي المتوقع
- مزامنة/نسخ احتياطي (مؤجل): ChangeSet هو وحدة مزامنة طبيعية (Event log).
- لغات إضافية: ملف رسائل جديد.
- أنواع تبعيات إضافية: توسيع `DependencyKind` + دالة الانتشار.
- مسارات متوازية (مستبعدة الآن): `SceneModel` يدعم قائمة خيوط مستقبلًا دون كسر.

## 6. ما رُفض لتجنب التعقيد الزائد
- حاوية حقن الاعتمادات (DI Container): الـComposition Root يدوي يكفي.
- Event Bus عام: الاشتراك المباشر في Stores + أحداث المحرك المطبّعة.
- CQRS / Event Sourcing كامل: ChangeSet + لقطة حالية يكفيان.
- Router: تطبيق صفحة واحدة؛ حالة "المسار الحالي" في ViewStore. (يتجنب أيضًا مشاكل 404 في GitHub Pages.)
- Web Worker للمنطق: البيانات صغيرة (آلاف العناصر)؛ يُعاد التقييم إن ظهرت الحاجة بالقياس.
