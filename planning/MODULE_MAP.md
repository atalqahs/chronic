# MODULE MAP

## 1. شجرة الملفات المعتمدة

```
chronic/                      (اسم المستودع؛ اسم المنتج CHRONOS)
├── CLAUDE.md                 الدستور الهندسي
├── README.md
├── planning/                 وثائق التخطيط (هذا المجلد)
├── docs/                     توثيق تشغيلي: TEST_RESULTS.md, KNOWN_ISSUES.md, DEPLOYMENT.md
├── index.html
├── public/                   manifest, icons
├── src/
│   ├── app/                  Composition Root
│   │   ├── main.tsx              نقطة الدخول
│   │   ├── compositionRoot.ts    تجميع: repo → service → engine → UI
│   │   └── App.tsx               الهيكل العلوي (Engine host + HUD + Sheets)
│   ├── shared/               أدوات نقية بلا أي معرفة بالمجال
│   │   ├── observable.ts         Store صغير (subscribe/get/set)
│   │   ├── result.ts             Result<T,E>
│   │   └── math.ts               clamp, lerp, damp
│   ├── domain/               ★ النواة — بلا React/three/gsap/DOM/IDB
│   │   ├── time/calendarDate.ts  CalendarDate, DayNumber, add/diff/parse
│   │   ├── model/                Category, Timeline, TimelineItem, Status, Document
│   │   ├── changes/changeSet.ts  apply / invert / StaleChange
│   │   ├── rules/validation.ts   تحقق الكيانات والثوابت
│   │   ├── rules/dependencies.ts الرسم البياني، كشف الدوائر، الترتيب الطوبولوجي
│   │   ├── simulation/impact.ts  انتشار الإزاحة + التعارضات (نقي)
│   │   ├── scenarios/fork.ts     تفرع sandbox (نسخ مع originId)
│   │   ├── scenarios/diff.ts     مقارنة سيناريو بأساسه / بسيناريو آخر
│   │   ├── scenarios/apply.ts    خطة الاعتماد الكلي/الجزئي + إغلاق التبعيات
│   │   └── query/search.ts       البحث والفلترة (نقي)
│   ├── application/          حالات الاستخدام
│   │   ├── ports.ts              DocumentRepository, Clock, IdGenerator
│   │   ├── documentStore.ts      Observable<ChronosDocument> + history cursor
│   │   ├── chronosService.ts     واجهة موحدة تجمع حالات الاستخدام
│   │   ├── useCases/items.ts     create/update/delete/setDependencies
│   │   ├── useCases/timelines.ts sub/sandbox/rename/notes/delete
│   │   ├── useCases/categories.ts
│   │   ├── useCases/scenarios.ts fork / compare / applyAll / applyPartial
│   │   ├── useCases/simulation.ts simulate / commitSimulation
│   │   ├── useCases/history.ts   undo / redo
│   │   └── seed.ts               أول تشغيل + بيانات العرض الوهمية
│   ├── infrastructure/
│   │   ├── indexeddb/database.ts   فتح + migrations
│   │   ├── indexeddb/idbRepository.ts
│   │   ├── memory/memoryRepository.ts  (للاختبارات والوضع الطارئ)
│   │   ├── clock/systemClock.ts
│   │   └── browser/persistence.ts  navigator.storage.persist + estimate
│   ├── design-system/
│   │   ├── tokens.ts             الألوان/الخطوط/المسافات/التوهج — مصدر وحيد
│   │   ├── applyCssTokens.ts     يكتب CSS custom properties من tokens
│   │   └── styles/*.css          global, components (تستهلك المتغيرات فقط)
│   ├── motion/
│   │   ├── tokens.ts             مدد وEasing ونوابض — مصدر وحيد
│   │   ├── gsap.ts               تسجيل GSAP + تكوين Reduced Motion
│   │   └── preferences.ts        reduced motion (system/user)
│   ├── localization/
│   │   ├── messages.ar.ts        كل النصوص العربية
│   │   ├── i18n.ts               t(key, params), formatDate
│   │   └── types.ts
│   ├── graphics/
│   │   ├── contract.ts           ★ TimelineEngine + SceneModel + EngineEvents (العقد العام)
│   │   ├── createEngine.ts       تنفيذ WebGL (يجمع الوحدات أدناه)
│   │   ├── core/                 renderer, frameLoop, quality, disposal
│   │   ├── layout/               ★ نقي/قابل للاختبار: timeScale, clustering, lod, labelPlacement
│   │   ├── timeline/             threadPath (دالة الشكل الوحيدة), threadMesh, rulerTicks
│   │   ├── markers/              eventMarkers (instanced), milestoneMarkers, periodRibbons
│   │   ├── today/                todayOrb, radarRings
│   │   ├── lighting/             lightField (Uniform emitters), atmosphere (floor, dust, sky)
│   │   ├── shaders/              GLSL chunks مشتركة
│   │   ├── postprocessing/       composer, gradePass
│   │   ├── camera/               cameraRig (springs + flights), gestureInput
│   │   ├── labels/               labelLayer (DOM overlay pool)
│   │   └── performance/          frameMonitor, adaptive quality
│   └── presentation/
│       ├── state/viewStore.ts    حالة العرض (المسار الحالي، التحديد، اللوحة)
│       ├── state/hooks.ts        useDocument(selector), useView(selector)
│       ├── scene/buildSceneModel.ts  domain → SceneModel (نقي، مختبر)
│       ├── scene/SceneBridge.tsx     يربط الـStores بالمحرك
│       ├── components/           Foundation: Sheet, Button, IconButton, Field, Select, Icon, Toast
│       └── features/
│           ├── hud/              TopBar, Dock, ZoomRail, ScenarioBanner
│           ├── items/            ItemDetails, ItemForm, DependencyEditor
│           ├── search/           SearchSheet (بحث + فلترة)
│           ├── timelines/        TimelinesSheet (فرعي/وهمي/سيناريوهات)
│           ├── scenarios/        CompareView, ApplyPreview
│           ├── simulation/       ImpactSheet
│           ├── categories/       CategoriesSheet
│           ├── history/          HistorySheet
│           └── settings/         SettingsSheet
└── tests/
    ├── unit/                 domain + layout + scene model (بلا DOM)
    ├── integration/          service + IndexedDB (fake-indexeddb) + migrations
    └── e2e/                  Playwright (iPhone viewport) + لقطات بصرية
```

## 2. نقاط الاعتماد الحرجة
| من | إلى | عبر |
|---|---|---|
| presentation | graphics | `graphics/contract.ts` فقط (أنواع + factory يُحقن من app) |
| application | infrastructure | `ports.ts` (عكس الاعتماد) |
| graphics | design-system | `tokens.ts` (أرقام ألوان) |
| presentation/scene | domain | قراءة فقط |

## 3. تتبع الخصائص → الوحدات
| # | الخاصية | domain | application | graphics | presentation |
|---|---|---|---|---|---|
| 1 | Main Timeline | model/timeline | seed | timeline/thread | — |
| 2 | TODAY | time | ports.Clock | today/* | hud/TopBar + Dock |
| 3 | Zoom | — | — | layout/timeScale, lod, clustering; camera | hud/ZoomRail |
| 4 | Events | model/item, rules/validation | useCases/items | markers/eventMarkers | items/* |
| 5 | Periods | model/item | useCases/items | markers/periodRibbons | items/ItemForm |
| 6 | Milestones | model/item | useCases/items | markers/milestoneMarkers | items/ItemForm |
| 7 | Categories | model/category | useCases/categories | lighting/lightField | categories/* |
| 8 | Search/Filter | query/search | — | camera.flyTo | search/* |
| 9 | Sub-Timelines | model/timeline | useCases/timelines | playTransition | timelines/*, hud |
| 10 | Sandbox | scenarios/fork | useCases/scenarios | thread variant | hud/ScenarioBanner |
| 11 | Scenarios | scenarios/diff | useCases/scenarios | — | scenarios/CompareView |
| 12 | Apply | scenarios/apply, changes | useCases/scenarios | — | scenarios/ApplyPreview |
| 13 | Partial Apply | scenarios/apply | useCases/scenarios | — | scenarios/ApplyPreview |
| 14 | Dependencies | rules/dependencies | useCases/items | (خطوط ربط عند التحديد) | items/DependencyEditor |
| 15 | Impact | simulation/impact | useCases/simulation | — | simulation/ImpactSheet |
| 16 | Status | model/status | — | markers (style per status) | items/* |
| 17 | Planned/Actual | model/item | — | marker ghost للمخطط | items/ItemDetails |
| 18 | History | changes/changeSet | documentStore, useCases/history | — | history/*, Dock |
| 19 | Notes | model | useCases | — | items/*, timelines/* |
