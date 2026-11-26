# RISK REGISTER

| # | الخطر | الاحتمال | الأثر | المعالجة | المالك |
|---|---|---|---|---|---|
| R1 | Safari iOS يمسح IndexedDB بعد 7 أيام بلا زيارة (ITP) | متوسط | عالٍ جدًا | `storage.persist()`؛ manifest لإضافة التطبيق للشاشة الرئيسية (التطبيقات المضافة مستثناة)؛ تنبيه واضح في الإعدادات. النسخ الاحتياطي مستبعد بالمواصفات → خطر متبقٍ موثق | infrastructure |
| R2 | أداء Bloom + DPR 3 على iPhone | عالٍ | عالٍ | DPR max 2، bloom نصف دقة، جودة تكيفية، shaders بسيطة، قياس فعلي | graphics |
| R3 | انزياح التاريخ يومًا بسبب المنطقة الزمنية | متوسط | عالٍ | `CalendarDate` بلا ساعات؛ تحويل وحيد معزول؛ اختبارات عبر TZ مختلفة (`TZ=Pacific/Kiritimati`, `TZ=America/Los_Angeles`) | domain |
| R4 | اعتماد جزئي يترك تبعيات مفقودة | متوسط | عالٍ | `planApply` يحسب إغلاق التبعيات ويرفض/يقترح؛ اختبارات | domain |
| R5 | Undo بعد إعادة الفتح على حالة تغيرت | منخفض | متوسط | فحص `before` (StaleChange) ورفض آمن | domain |
| R6 | تسرب ذاكرة GPU عند تبديل المسارات | متوسط | متوسط | ملكية واضحة + dispose + اختبار تبديل متكرر ومراقبة `renderer.info.memory` | graphics |
| R7 | تداخل التسميات/وميضها | عالٍ | متوسط | Greedy placement + hysteresis + حد أقصى | graphics |
| R8 | الإيماءات تتعارض مع تمرير Safari / تكبير الصفحة | عالٍ | عالٍ | `touch-action:none`، منع `gesturestart`، `user-scalable=no`، `overscroll-behavior:none` | graphics/app |
| R9 | WebGL غير متاح/فقد السياق | منخفض | عالٍ | كشف وإظهار رسالة + `webglcontextlost/restored`؛ بقية الواجهة تعمل (البحث، اللوحات) | graphics |
| R10 | تعقيد مفرط في الطبقات | متوسط | متوسط | Quality Gate؛ بلا DI/EventBus/Router | architecture |
| R11 | GitHub Pages يتطلب مستودعًا عامًا (أو خطة مدفوعة) | عالٍ | متوسط | طلب موافقة صريحة قبل النشر؛ لا بيانات مستخدم في المستودع | deployment |
| R12 | تغيير المصدر (origin) يفقد البيانات المحلية | منخفض | عالٍ | تثبيت عنوان النشر؛ توثيق | deployment |
| R13 | عدم توفر WebKit حقيقي للاختبار في الحاوية | مؤكد | متوسط | Chromium بمحاكاة iPhone + قائمة تحقق يدوية للمستخدم على جهازه | QA |
| R14 | الصور المرجعية غير مرفقة | مؤكد | متوسط | الاعتماد على الوصف؛ ضبط سريع لاحقًا عبر tokens فقط | design |
