# SKILLS USAGE LOG

**طريقة الوصول:** استُنسخت المستودعات الخمسة عشر (`git clone --depth 1`) إلى مجلد مؤقت خارج المشروع، وقُرئت ملفات `SKILL.md` ذات الصلة كمراجع نصية. **لم يُنفَّذ أي سكربت** من أي مستودع (مثلًا `obra/superpowers/skills/brainstorming/scripts/start-server.sh` و`threejs-scenes/scripts/query-threejs-docs.js` لم تُشغَّل). لم تُثبَّت أي مكتبة لمجرد ورودها في مهارة. لم تُستخدم خدمات مدفوعة.

| # | الحزمة | الوصول | الترخيص | الدور في CHRONOS | قرارات ناتجة |
|---|---|---|---|---|---|
| 1 | cesartevisual/threejs-skills (24 مهارة) | ✅ | MIT | scene, postprocessing, performance, r3f, shaders, testing, interaction | ملكية الموارد والتخلص (ADR-002)؛ tone mapping مرة واحدة في نهاية السلسلة؛ resize لكل الأهداف؛ مقارنة r3f رُفضت |
| 2 | dgreenheck/webgpu-claude-skill | ✅ | غير مذكور في الجذر (تحقق: لا ملف LICENSE) — استُخدم كمرجع قراءة فقط | تقييم WebGPU/TSL | ADR-003: تأجيل WebGPU؛ تحديد متطلبات الانتقال (node materials، device-loss) |
| 3 | tuomashatakka/threejs-scenes-skill | ✅ | غير مذكور — قراءة فقط | vanilla three، cinematic lighting، post chain، touch controls، anti-patterns | بنية الوحدات `{update, dispose}`؛ تدرج لوني سينمائي؛ لا تخصيص في الحلقة |
| 4 | skinnye/3d-web-pack | ✅ | MIT | add-postprocessing (ميزانية التأثيرات)، scaffold | ترتيب Bloom→Grade→Output، ميزانية الأداء؛ (مكتبة postprocessing لـR3F لم تُستخدم — ADR-002) |
| 5 | greensock/gsap-skills | ✅ | MIT | gsap-core/timeline/react/performance | `useGSAP` + scope؛ `gsap.context` في المحرك؛ transform/opacity فقط؛ لا tweens لكل إطار |
| 6 | Eskapeum/animation-forge | ✅ | غير مذكور — قراءة فقط | فلسفة الحركة، مبادئ ديزني، تدقيق الحركة | Anticipation في Dive، Follow-through في التباطؤ، Staging للـBoot |
| 7 | LottieFiles/motion-design-skill | ✅ | MIT | التوقيت/Easing/الشخصية | جدول motion tokens؛ شخصية "Weighted & Precise" |
| 8 | charlie947/motion-graphics-skills | ✅ | MIT | milestone-reveal، title-sequence-3d، motion-effects | Boot sequence كلحظة واحدة منسقة؛ كشف المحطة عند الوصول — مُكيّفة للزمن الحقيقي |
| 9 | anthropics/skills — frontend-design | ✅ | انظر LICENSE.txt بالمهارة | الاتجاه البصري، تجنب القوالب | DESIGN_SYSTEM §1؛ قرار جريء واحد (المشهد)؛ لا eyebrows/لا بطاقات |
| 10 | DeveYou/electron-desktop-architecture-skill | ✅ | MIT | مبادئ الفصل فقط (بلا Electron) | Modular monolith؛ Vertical slices؛ Ports/Adapters؛ CSP صارمة |
| 11 | danielteles/awesome-agent-skills | ✅ | CC-BY-4.0 | architecture-and-design، core-typescript، i18n، test-quality، tokens | Branded types، Discriminated unions، Result، خصائص CSS منطقية، Intl |
| 12 | JoostKiens/frontend-convention-skills | ✅ | MIT | react-architecture، general | طبقة Foundation مقابل Domain للمكونات (components/ vs features/) — اعتماد باتجاه واحد |
| 13 | Nupke/react-claude-skills (22) | ✅ | غير مذكور — قراءة فقط | state-management، file-organization، testing، performance، accessibility | سلم ملكية الحالة (local → view store → document store)؛ derive-first |
| 14 | obra/superpowers | ✅ | MIT | brainstorming، writing-plans، TDD، verification-before-completion، code review | BRAINSTORM.md، IMPLEMENTATION_PLAN.md، TDD للنواة، بوابات التحقق |
| 15 | vercel-labs/agent-skills | ✅ | غير مذكور في الجذر | react-best-practices، composition-patterns، web-design-guidelines | تقسيم الحزمة (lazy sheets)، تقليل re-render (selectors ضيقة)، تجنب waterfalls في الإقلاع |

## قرارات تعارض بين المهارات
| التعارض | القرار |
|---|---|
| 3d-web-pack و threejs-r3f يفترضان R3F؛ threejs-scenes يفضّل vanilla | vanilla (شرط الاستقلال) |
| animation-forge يقترح Motion/Framer أيضًا؛ gsap-skills يقترح GSAP | GSAP وحده (مكتبة واحدة للحركة) |
| electron skill يقترح Tailwind + shadcn | لا Tailwind: CSS Variables من tokens تكفي ونتجنب مكتبتين للتنسيق |
| superpowers/brainstorming يطلب موافقة المستخدم على التصميم قبل التنفيذ | المواصفات تفوّض بالتنفيذ بعد اجتياز Quality Gate الداخلي → نفذنا مع توثيق القرارات هنا ليراجعها المستخدم |

## تحديث أثناء التنفيذ
يُحدَّث هذا الملف عند استخدام مهارة في مرحلة لاحقة (انظر قسم "سجل المراحل" أدناه).

### سجل المراحل
- P1 التخطيط: superpowers (brainstorming, writing-plans)، architecture-and-design، electron-architecture (مبادئ)، frontend-design.
- P2 التأسيس: core-typescript (strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes، Branded types)، react 11-eslint/12-prettier، frontend-conventions (حدود الطبقات آليًا).
- P5/P6/P7 النواة والسيناريوهات والحفظ: superpowers test-driven-development (رأينا الاختبارات تفشل أولًا لكل وحدة domain/layout)، test-quality، architecture-and-design (Ports/Adapters, Result).
- P3 المحرك الرسومي: threejs-scenes (vanilla، ملكية الموارد، cinematic grade، لا تخصيص في الحلقة)، threejs-postprocessing (tonemapping مرة واحدة في OutputPass، resize لكل الأهداف)، threejs-performance (instancing، قياس draw calls، autoReset=false)، threejs-shaders، 3d-web-pack add-postprocessing (ميزانية التأثيرات)، webgpu-claude-skill (مرجع لقرار التأجيل).
- P4 النظام البصري والحركة: frontend-design (المراجعة الذاتية بعد كل لقطة)، motion-design (tokens والشخصية)، animation-forge (squash/stretch للأزرار، anticipation في الـDive)، gsap-react (useGSAP + scope في Sheet)، gsap-performance (transform/opacity فقط)، motion-graphics milestone-reveal/title-sequence (تسلسل الإقلاع).
- P8 الاختبار والمراجعة: superpowers verification-before-completion (كل ادعاء في docs/TEST_RESULTS.md مدعوم بتشغيل فعلي)، threejs-testing (لقطات Playwright)، react 13-testing، vercel react-best-practices (selectors ضيقة، chunk منفصل لـthree).
- اكتشافات أثناء المراجعة الذاتية البصرية: غمر الكرة بالتوهج، كسر اتجاه التواريخ العربية، aliasing للخيط، وسم TODAY محجوب بعائق الكرة، طبقة الحالة الفارغة تحجب أزرار التكبير — كلها أُصلحت وأُضيف لها اختبار حيث أمكن.

### جولة الهوية البصرية V2 (فرع design/visual-concepts) — ما قُرئ فعلًا
قُرئت كاملة (أو بأقسامها المعنية) قبل اقتراح التصورات:
- threejs-scenes: `references/core-principles.md`, `lighting.md`, `materials.md`, `cinematic-and-streaming.md`, `post-processing.md`, `camera-handling.md`, `anti-patterns.md`, `production-lessons.md`.
- cesartevisual threejs-skills: `threejs-materials`, `threejs-lighting`, `threejs-shaders`, `threejs-scene`, `threejs-geometry`, `threejs-animation`, `threejs-html` (SKILL.md كاملة).
- webgpu-claude-skill: فهرس `docs/post-processing.md` و`docs/materials.md` (لتقدير مسار مستقبلي فقط).
- 3d-web-pack: `add-postprocessing` (ميزانية التأثيرات وضبط Bloom).
- gsap-skills: `gsap-timeline`.
- LottieFiles motion-design: `director/motion-personality.md`, `director/choreography.md`, `patterns/ambient-continuous.md`, `reference/quality-checklist.md`.
- animation-forge: `references/physics-and-3d.md` (أقسام النوابض والعطالة والمنظور).
- motion-graphics-skills: `title-sequence-3d`, `milestone-reveal`.
قرارات مبنية عليها: IBL (RoomEnvironment+PMREM) + ضوء مفتاحي واحد بظل محكم؛ Tone mapping مرة واحدة في OutputPass والتدريج في HDR؛ Bloom انتقائي بالعتبة؛ شخصية حركة Premium (بلا ارتداد)؛ نبض الكرة ±2.5% (ambient ≤ 5%)؛ تسلسل افتتاحي واحد (Setup → Action → Resolution)؛ انتشار الحلقات Center-out؛ تتابع 90ms (< 500ms إجمالي).

### تصحيح سجل سابق
ذُكرت سابقًا مهارات فرعية لم تُفتح ملفاتها في الجولة الأولى (threejs-shaders, threejs-testing, milestone-reveal, title-sequence-3d, react 11/12/13, test-quality, styling-and-design-tokens). القرارات المنسوبة إليها آنذاك اتُّخذت من المعرفة العامة لا من قراءتها. في هذه الجولة قُرئ منها: threejs-shaders, milestone-reveal, title-sequence-3d. البقية لم تُقرأ بعد.
