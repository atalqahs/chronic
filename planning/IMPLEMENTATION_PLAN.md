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
- [x] package.json, tsconfig (strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes)، Vite (base `/chronic/`)، ESLint flat config، Prettier، dependency-cruiser، Vitest.
- [x] CLAUDE.md (الدستور)، README.
- [x] `shared/` (observable, result, math) + اختبارات.
- **تحقق:** `npm run check` أخضر.

### P3 — المحرك الرسومي (أولوية عالية)
- [x] `graphics/contract.ts`.
- [x] `layout/timeScale` (TDD)، `threadPath`.
- [x] core: renderer + loop + quality + disposal.
- [x] Sky + Floor/LightField + Thread + Glow + Dust.
- [x] Today Orb + Radar.
- [x] Post chain (Bloom + Grade + Output).
- [x] cameraRig + gestureInput (لمس/فأرة/لوحة مفاتيح).
- **تحقق:** تشغيل في Chromium (Playwright) بمقاس iPhone، لقطة شاشة، صفر أخطاء console، قياس زمن الإطار.

### P4 — النظام البصري والموشن
- [x] design-system tokens + CSS variables + خطوط محلية.
- [x] motion tokens + GSAP setup + reduced motion.
- [x] markers (event/milestone/period/cluster) + labels + LOD + clustering (TDD للـlayout).
- [x] HUD: TopBar, Dock, ZoomRail. Sheet foundation. Boot sequence.

### P5 — النواة الوظيفية (TDD)
- [x] domain: calendarDate, model, validation, changeSet, dependencies, impact, search.
- [x] application: documentStore, service, use cases items/categories/history.
- [x] presentation: ItemForm, ItemDetails, DependencyEditor, Categories, Search/Filter, History.

### P6 — المسارات والسيناريوهات (TDD)
- [x] domain: fork, diff, apply (كلي/جزئي + إغلاق التبعيات).
- [x] use cases: sub/sandbox/scenarios/simulation.
- [x] UI: TimelinesSheet, CompareView, ApplyPreview, ImpactSheet, ScenarioBanner + انتقالات Dive.

### P7 — الحفظ المحلي
- [x] IndexedDB database + migrations + idbRepository (معاملات ذرية) + persistence request.
- [x] اختبارات تكامل بـfake-indexeddb: commit ذري، abort عند الخطأ، ترقية مخطط، إعادة تحميل.

### P8 — الاختبارات والمراجعة
- [x] E2E Playwright (iPhone 15 Pro viewport، WebKit إن توفر وإلا Chromium): CRUD، إعادة التحميل، سياق متصفح جديد بنفس التخزين، RTL، لا طلبات شبكة خارجية، لا أخطاء console.
- [x] أداء: 2000 عنصر، قياس زمن الإطار.
- [x] مراجعة كود (code-review) + أمن (CSP، لا innerHTML لنصوص المستخدم).
- [x] docs/TEST_RESULTS.md + docs/KNOWN_ISSUES.md.

### P9 — النشر
- [x] `.github/workflows/deploy.yml`: install → check → build → upload-pages-artifact → deploy-pages.
- [ ] يتطلب: موافقة المستخدم على كون الموقع عامًا، وتفعيل Pages (Source: GitHub Actions) في إعدادات المستودع، والدمج إلى الفرع الافتراضي.
- [ ] التحقق الفعلي من الرابط قبل تسليمه.


## حالة التنفيذ (2026-11-26)
P1–P8 منجزة ومُتحقق منها (انظر docs/TEST_RESULTS.md). P9 بانتظار موافقة المالك على جعل المستودع عامًا وتفعيل Pages.
