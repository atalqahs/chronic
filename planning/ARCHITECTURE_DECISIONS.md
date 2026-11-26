# ARCHITECTURE DECISIONS (ADR Log)

كل قرار: السياق → البدائل → القرار → العواقب. القرارات الجديدة أثناء التنفيذ تُضاف هنا **قبل** تنفيذها.

### ADR-001 — Clean Architecture بطبقات مفروضة آليًا
- **البدائل:** Feature-folders فقط؛ طبقات بلا فحص.
- **القرار:** طبقات (domain/application/infrastructure/graphics/presentation/motion/design-system/localization/shared) + dependency-cruiser في CI.
- **العواقب:** + الاستقلال مضمون لا مأمول. − ملفات أكثر قليلًا.

### ADR-002 — محرك Three.js Vanilla بدل React Three Fiber
- **السياق:** شرط استقلال المحرك وقابلية استبدال الواجهة.
- **البدائل:** R3F + Drei (أسرع كتابة، يربط المشهد بـReact)؛ Babylon.js (أثقل، فلسفة مختلفة).
- **القرار:** three.js مباشر خلف `TimelineEngine`. React يمرر `SceneModel` فقط.
- **العواقب:** + لا re-render لكل إطار، + المحرك قابل لإعادة الاستخدام. − كتابة دورة الحياة والتخلص يدويًا (مقبول، موثق).
- **المهارات:** threejs-scenes (vanilla, disposal ownership)، threejs-r3f (درسنا تحذيراتها حول setState في useFrame).

### ADR-003 — WebGL2 مسارًا وحيدًا الآن؛ WebGPU مؤجل
- **السياق:** iPhone، تفاوت دعم WebGPU، اختلاف سلاسل ما بعد المعالجة.
- **القرار:** WebGLRenderer + GLSL + EffectComposer. لا كود WebGPU ميت في المستودع.
- **العواقب:** + استقرار وتوافق أوسع. − لا Compute shaders (غير مطلوبة الآن).
- **المهارات:** webgpu-claude-skill (قرأناها لتحديد ما سيتطلبه الانتقال: TSL node materials، PostProcessing node graph، device-loss).

### ADR-004 — ChangeSet موحّد للحفظ والسجل والتراجع والاعتماد
- **البدائل:** Command pattern بدوال undo مخصصة لكل أمر (تكرار ومخاطر)؛ Event sourcing كامل (أعقد).
- **القرار:** `ChangeSet {before, after}` + معاملة IndexedDB واحدة تشمل الكيانات والسجل.
- **العواقب:** + ذرية، + undo عام لكل عملية بما فيها الاعتماد. − تخزين نسخ before/after (مقبول؛ حد 500).

### ADR-005 — Observable Store داخلي بدل Zustand
- **القرار:** `shared/observable.ts` + `useSyncExternalStore`. واجهة شبيهة بـZustand vanilla.
- **العواقب:** + صفر اعتماديات في application، + المحرك يشترك دون React. − لا devtools (غير لازم).

### ADR-006 — تسميات DOM فوق WebGL
- **القرار:** Label overlay يديره المحرك، يكتب transforms مباشرة، Collision detection نقي ومختبر.
- **العواقب:** + عربية صحيحة وحادة. − حد أقصى لعدد التسميات (مقصود أصلًا لمنع الازدحام).

### ADR-007 — Light Field بـUniform emitters بدل أضواء Three.js
- **القرار:** مصفوفة N باعث مشتركة بين shaders الأرضية والخيط والغبار.
- **العواقب:** + توهج محيطي متداخل حقيقي بتكلفة ثابتة. − الإضاءة ليست فيزيائية (لا ظلال) — مقصود جماليًا.

### ADR-008 — الزمن إلى العمق (-Z)، المقياس الخطي المتغير
- **القرار:** المستقبل في عمق الشاشة؛ `unitsPerDay(zoom)`؛ شكل الخيط دالة في المسافة.
- **العواقب:** + الشاشة العمودية للـiPhone تُستغل بالكامل. − الماضي البعيد خلف الكاميرا: يُعالج بالسحب للخلف والتصغير.

### ADR-009 — Copy-on-fork للسيناريوهات مع `originId`
- **البدائل:** Overlay patches فوق الأساس.
- **القرار:** نسخ كاملة.
- **العواقب:** + diff واضح، عزل تام، كشف التعارض. − تكرار تخزين (بيانات صغيرة).

### ADR-010 — IndexedDB بلا مكتبة وسيطة
- **البدائل:** idb, Dexie.
- **القرار:** غلاف رفيع داخلي (~150 سطر) — نحتاج 5 stores ومعاملة واحدة؛ Dexie زائد عن الحاجة. للاختبارات: fake-indexeddb (dev فقط).

### ADR-011 — بلا Router
- **القرار:** صفحة واحدة؛ المسار الحالي في ViewStore. يتجنب مشكلة 404 للمسارات العميقة في GitHub Pages كليًا.

### ADR-012 — iPhone-first
- **السياق:** توضيح المستخدم أن التطبيق للـiPhone.
- **القرار:** Portrait، Bottom sheets، أهداف لمس 44pt، Safe areas، manifest standalone، الحاسوب مدعوم كثانوي (Sheet يتحول لـSide panel ≥ 900px).

### ADR-013 — التبعيات داخل المسار نفسه فقط
- **القرار:** منع التبعيات عبر المسارات. يبسط الاعتماد الجزئي والمحاكاة جذريًا. يُعاد النظر إن ظهر احتياج حقيقي.

### ADR-014 — (أثناء التنفيذ) فصل أنواع المعرفات في `domain/model/ids.ts`
- **السياق:** dependency-cruiser كشف دائرة اعتماد نوعية `item.ts ↔ timeline.ts`.
- **القرار:** نقل `ItemId/TimelineId/CategoryId` إلى وحدة ورقية مستقلة. لا تغيير سلوكي.

### ADR-015 — (أثناء التنفيذ) قواعد صارمة على `!` في الكود التنفيذي
- **القرار:** `no-non-null-assertion` خطأ في `src/` (يُسمح بها في الاختبارات فقط). الحذف من السجلات يتم عبر `Reflect.deleteProperty` في نقطتين موثقتين (تطبيق ChangeSet والمستودع الذاكري).
