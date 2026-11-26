# IMPLEMENTATION PLAN

> Superpowers `writing-plans`: كل مهمة تنتهي بمُخرَج قابل للاختبار مستقلًا. Superpowers `test-driven-development` للنواة: الاختبار أولًا للدوال النقية في domain و`graphics/layout`. `verification-before-completion`: لا ادعاء نجاح دون تشغيل الأمر وقراءة مخرجاته.

**Goal:** CHRONOS V1 — تطبيق ويب iPhone-first، محلي البيانات، بمشهد Three.js سينمائي و19 خاصية.
**Architecture:** Clean layers (domain → application → infrastructure/presentation/graphics) مع Composition Root؛ ChangeSet موحّد للحفظ/السجل/التراجع؛ محرك Three.js مستقل خلف عقد.
**Tech:** React 19, TypeScript 5.9 strict, Vite, three r18x, GSAP 3, IndexedDB (native), Vitest + fake-indexeddb, Playwright, ESLint + dependency-cruiser, Prettier, GitHub Actions → Pages.

## Global Constraints
- لا `any` (ESLint error). لا استيراد عبر الطبقات خلاف SYSTEM_ARCHITECTURE §1 (dependency-cruiser يفشل البناء).
- لا نصوص واجهة خارج `localization/`. لا ألوان/مدد خارج tokens.
- كل مرحلة: `npm run check` (typecheck + lint + depcheck + unit) أخضر قبل الانتقال.

## المراحل (مطابقة للمواصفات §18)

### P1 — التخطيط ✅
الوثائق الثلاث عشرة + Quality Gate.

### P2 — التأسيس
- [ ] package.json, tsconfig (strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes)، Vite (base `/chronic/`)، ESLint flat config، Prettier، dependency-cruiser، Vitest.
- [ ] CLAUDE.md (الدستور)، README.
- [ ] `shared/` (observable, result, math) + اختبارات.
- **تحقق:** `npm run check` أخضر.

### P3 — المحرك الرسومي (أولوية عالية)
- [ ] `graphics/contract.ts`.
- [ ] `layout/timeScale` (TDD)، `threadPath`.
- [ ] core: renderer + loop + quality + disposal.
- [ ] Sky + Floor/LightField + Thread + Glow + Dust.
- [ ] Today Orb + Radar.
- [ ] Post chain (Bloom + Grade + Output).
- [ ] cameraRig + gestureInput (لمس/فأرة/لوحة مفاتيح).
- **تحقق:** تشغيل في Chromium (Playwright) بمقاس iPhone، لقطة شاشة، صفر أخطاء console، قياس زمن الإطار.

### P4 — النظام البصري والموشن
- [ ] design-system tokens + CSS variables + خطوط محلية.
- [ ] motion tokens + GSAP setup + reduced motion.
- [ ] markers (event/milestone/period/cluster) + labels + LOD + clustering (TDD للـlayout).
- [ ] HUD: TopBar, Dock, ZoomRail. Sheet foundation. Boot sequence.

### P5 — النواة الوظيفية (TDD)
- [ ] domain: calendarDate, model, validation, changeSet, dependencies, impact, search.
- [ ] application: documentStore, service, use cases items/categories/history.
- [ ] presentation: ItemForm, ItemDetails, DependencyEditor, Categories, Search/Filter, History.

### P6 — المسارات والسيناريوهات (TDD)
- [ ] domain: fork, diff, apply (كلي/جزئي + إغلاق التبعيات).
- [ ] use cases: sub/sandbox/scenarios/simulation.
- [ ] UI: TimelinesSheet, CompareView, ApplyPreview, ImpactSheet, ScenarioBanner + انتقالات Dive.

### P7 — الحفظ المحلي
- [ ] IndexedDB database + migrations + idbRepository (معاملات ذرية) + persistence request.
- [ ] اختبارات تكامل بـfake-indexeddb: commit ذري، abort عند الخطأ، ترقية مخطط، إعادة تحميل.

### P8 — الاختبارات والمراجعة
- [ ] E2E Playwright (iPhone 15 Pro viewport، WebKit إن توفر وإلا Chromium): CRUD، إعادة التحميل، سياق متصفح جديد بنفس التخزين، RTL، لا طلبات شبكة خارجية، لا أخطاء console.
- [ ] أداء: 2000 عنصر، قياس زمن الإطار.
- [ ] مراجعة كود (code-review) + أمن (CSP، لا innerHTML لنصوص المستخدم).
- [ ] docs/TEST_RESULTS.md + docs/KNOWN_ISSUES.md.

### P9 — النشر
- [ ] `.github/workflows/deploy.yml`: install → check → build → upload-pages-artifact → deploy-pages.
- [ ] يتطلب: موافقة المستخدم على كون الموقع عامًا، وتفعيل Pages (Source: GitHub Actions) في إعدادات المستودع، والدمج إلى الفرع الافتراضي.
- [ ] التحقق الفعلي من الرابط قبل تسليمه.
