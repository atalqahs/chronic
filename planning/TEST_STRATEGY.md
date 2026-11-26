# TEST STRATEGY

> Superpowers `test-driven-development` + danielteles `test-quality` + cesartevisual `threejs-testing` + Nupke `13-react-testing`.

## 1. الهرم
| الطبقة | الأداة | البيئة | ما يُختبر |
|---|---|---|---|
| Unit — domain | Vitest | node (بلا DOM) | التواريخ، التحقق، ChangeSet، التبعيات والدوائر، المحاكاة، fork/diff/apply، البحث |
| Unit — graphics/layout | Vitest | node | timeScale، LOD، clustering (لا يغير الترتيب)، labelPlacement (لا تداخل) |
| Unit — presentation/scene | Vitest | node | buildSceneModel (الفلترة لا تحذف، الألوان من التصنيف، اليوم) |
| Integration — application+infra | Vitest + fake-indexeddb | node | commit ذري، abort، undo/redo دائم عبر إعادة فتح، migrations v0→v1، أخطاء التخزين |
| E2E | Playwright | Chromium (iPhone 15 Pro viewport + touch) | تدفقات المستخدم، الحفظ بعد reload، سياق جديد، RTL، الشبكة، console |
| Visual | Playwright screenshot | Chromium + SwiftShader/GPU | لقطة مشهد اليوم (مراجعة بشرية + مقارنة) |
| Performance | Playwright + `window.__chronos.perf` | Chromium | زمن الإطار مع 2000 عنصر |

## 2. اختبار الخصائص الإلزامية (§19 من المواصفات) → موضع الاختبار
| الحالة | الملف |
|---|---|
| CRUD الأحداث | `tests/integration/service.items.test.ts`, e2e `crud.spec.ts` |
| أحداث ماضية/مستقبلية/نفس اليوم | `tests/unit/domain/search.test.ts`, `layout/clustering.test.ts` |
| الفترات | `tests/unit/domain/validation.test.ts` |
| المحطات | `presentation/sceneModel.test.ts` |
| البحث والفلترة | `domain/search.test.ts` + e2e |
| التكبير | `layout/timeScale.test.ts`, `layout/lod.test.ts` + e2e zoom |
| حركة الكاميرا/TODAY | e2e `navigation.spec.ts` (عبر `window.__chronos` debug API في وضع الاختبار فقط) |
| تحديث تاريخ اليوم | `domain/calendarDate.test.ts` (Clock مزيف عبر منتصف الليل) |
| المسارات الفرعية | `integration/service.timelines.test.ts` + e2e |
| Sandbox لا يؤثر على الأصل | `integration/service.scenarios.test.ts` |
| اعتماد كلي/جزئي | `unit/domain/apply.test.ts` + integration |
| المحاكاة | `unit/domain/impact.test.ts` |
| دوائر/سلاسل/تعارضات | `unit/domain/dependencies.test.ts`, `impact.test.ts` |
| السجل والتراجع | `unit/domain/changeSet.test.ts` + `integration/history.test.ts` |
| الحفظ بعد reload/إغلاق | e2e `persistence.spec.ts` (reload + `browser.newContext({storageState})`… ملاحظة: IndexedDB لا تنتقل عبر storageState في كل الإصدارات → نستخدم persistent context dir) |
| سلامة البيانات بعد التحديث | `integration/migrations.test.ts` |
| أخطاء التخزين | `integration/storageErrors.test.ts` (repository يفشل → الحالة لا تتغير + رسالة) |
| الأداء | e2e `performance.spec.ts` |
| RTL | e2e: `dir=rtl`، لقطة |
| لا أخطاء Console | fixture e2e عام يفشل عند أي `console.error`/`pageerror` |
| لا إرسال بيانات | fixture e2e: أي طلب لمصدر غير `localhost` ⇒ فشل |

## 3. مبادئ
- بيانات افتراضية فقط (Seeds وهمية).
- الاختبار يصف السلوك لا التنفيذ؛ لا mocks للنواة.
- لا يُعتبر الاختبار صالحًا ما لم يُرَ فاشلًا أولًا للمنطق الجديد (TDD).
- حدود صريحة: WebKit الحقيقي على iPhone لا يتوفر في الحاوية — يُختبر بـChromium بمحاكاة iPhone، ويُسجَّل ذلك كقيد في `docs/KNOWN_ISSUES.md`.
