import type { HistoryAction } from '@/domain/changes/changeSet';
import type { ItemKind } from '@/domain/model/item';
import type { ItemStatus } from '@/domain/model/status';

/** Arabic UI messages (primary locale). All user-facing text lives here. */
export const ar = {
  appName: 'CHRONOS',
  today: 'اليوم',
  todayMarker: 'TODAY',
  mainTimeline: 'المسار الرئيسي',
  loading: 'تهيئة العالم الزمني…',
  months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  zoom: { day: 'يوم', week: 'أسبوع', month: 'شهر', year: 'سنة', decade: 'عقد', in: 'تكبير', out: 'تصغير' },
  kinds: { event: 'حدث', milestone: 'محطة مفصلية', period: 'فترة زمنية' } satisfies Record<ItemKind, string>,
  kindsCreate: { event: 'حدث جديد', milestone: 'محطة جديدة', period: 'فترة جديدة' } satisfies Record<ItemKind, string>,
  statuses: {
    confirmed: 'مؤكد', expected: 'متوقع', possible: 'محتمل', completed: 'مكتمل', postponed: 'مؤجل', cancelled: 'ملغى',
  } satisfies Record<ItemStatus, string>,
  precision: { day: 'يوم محدد', month: 'شهر تقريبي', year: 'سنة تقريبية' },
  defaultCategories: ['شخصي', 'مالي', 'وظيفي', 'عائلي', 'عقاري', 'مشاريع'],
  actions: {
    create: 'إنشاء', save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', edit: 'تعديل', close: 'إغلاق', back: 'رجوع',
    undo: 'تراجع', redo: 'إعادة', search: 'بحث', filter: 'فلترة', settings: 'الإعدادات', more: 'المزيد',
    goToday: 'العودة إلى اليوم', backToMain: 'العودة إلى المسار الرئيسي', confirm: 'تأكيد', apply: 'اعتماد',
    open: 'فتح', clear: 'مسح', add: 'إضافة', simulate: 'محاكاة الأثر', compare: 'مقارنة', fly: 'انتقال',
  },
  dock: { create: 'إنشاء', search: 'بحث', timelines: 'المسارات', more: 'المزيد' },
  create: { title: 'ماذا تضيف؟', subTimeline: 'مسار فرعي', sandbox: 'مسار افتراضي (سيناريو)' },
  form: {
    title: 'العنوان', date: 'التاريخ', startDate: 'تاريخ البداية', endDate: 'تاريخ النهاية', precision: 'دقة التاريخ',
    actualDate: 'التاريخ الفعلي', actualEndDate: 'النهاية الفعلية', status: 'الحالة', importance: 'الأهمية',
    category: 'التصنيف', noCategory: 'بلا تصنيف', color: 'لون خاص', useCategoryColor: 'لون التصنيف', notes: 'ملاحظات',
    notesPlaceholder: 'اكتب ملاحظاتك هنا…', kind: 'النوع', dependencies: 'التبعيات', addDependency: 'إضافة تبعية',
    depFinishStart: 'يبدأ بعد انتهاء', depStartStart: 'يبدأ مع بداية', lag: 'مهلة (أيام)', planned: 'المخطط',
    actual: 'الفعلي', variance: (d: number) => (d === 0 ? 'في موعده' : d > 0 ? `متأخر ${d} يوم` : `مبكر ${-d} يوم`),
  },
  errors: {
    required: 'هذا الحقل مطلوب', invalid: 'قيمة غير صالحة', 'too-long': 'النص أطول من المسموح',
    'end-before-start': 'النهاية قبل البداية', 'not-allowed': 'غير مسموح لهذا النوع',
    cycle: 'هذه التبعية تُنشئ حلقة دائرية', stale: 'تغيّرت البيانات منذ آخر قراءة — أعد المحاولة',
    storage: 'تعذّر الحفظ في ذاكرة المتصفح. لم يُطبّق التعديل.', notFound: 'العنصر غير موجود',
    forbidden: 'العملية غير مسموحة هنا', nothingToUndo: 'لا شيء للتراجع عنه',
    webgl: 'تعذّر تشغيل المشهد ثلاثي الأبعاد على هذا الجهاز. يمكنك متابعة إدارة البيانات من القوائم.',
    contextLost: 'توقف المشهد مؤقتًا — جارٍ الاستعادة…', storageUnavailable: 'التخزين المحلي غير متاح؛ لن تُحفظ التعديلات بعد إغلاق الصفحة.',
    newVersion: 'نسخة أحدث من CHRONOS مفتوحة في نافذة أخرى. أعد تحميل الصفحة.',
  },
  details: {
    subTimeline: 'المسار الفرعي', openSub: 'دخول المسار الفرعي', createSub: 'إنشاء مسار فرعي', noNotes: 'لا ملاحظات',
    dependsOn: 'يعتمد على', dependents: 'تعتمد عليه', conflicts: 'تعارضات', deleteConfirm: 'حذف هذا العنصر نهائيًا؟ يمكنك التراجع لاحقًا.',
    subName: (title: string) => `تفاصيل: ${title}`,
  },
  search: {
    placeholder: 'ابحث بالعنوان أو الملاحظات', results: (n: number) => (n === 0 ? 'لا نتائج' : `${n} نتيجة`),
    allTimelines: 'كل المسارات', thisTimeline: 'هذا المسار', from: 'من', to: 'إلى', kinds: 'الأنواع', statuses: 'الحالات',
    categories: 'التصنيفات', activeFilter: 'فلتر نشط', reset: 'إزالة الفلاتر',
  },
  timelines: {
    title: 'المسارات', main: 'المسار الرئيسي', subs: 'المسارات الفرعية', scenarios: 'السيناريوهات',
    newScenario: 'سيناريو جديد', scenarioName: 'اسم السيناريو', fromCurrent: 'انطلاقًا من المسار الحالي', fromScratch: 'من الصفر',
    defaultScenarioName: (n: number) => `السيناريو ${String.fromCharCode(64 + Math.min(26, n))}`,
    noScenarios: 'لا توجد سيناريوهات لهذا المسار بعد.', noSubs: 'لا مسارات فرعية. افتح محطة أو فترة وأنشئ مسارها الفرعي.',
    notes: 'ملاحظات المسار', rename: 'إعادة التسمية', deleteTimeline: 'حذف المسار',
    deleteConfirm: 'سيُحذف المسار وكل عناصره. يمكنك التراجع.', sandboxBadge: 'سيناريو افتراضي', items: (n: number) => `${n} عنصر`,
  },
  scenario: {
    banner: 'سيناريو افتراضي — لا يؤثر على المسار الفعلي', review: 'مراجعة واعتماد', compareTitle: 'مقارنة السيناريوهات',
    base: 'الأساس', added: 'مضاف', modified: 'معدّل', removed: 'محذوف', same: 'دون تغيير', absent: '—',
    previewTitle: 'معاينة الاعتماد', noChanges: 'لا اختلافات بين السيناريو والأساس.',
    selectAll: 'تحديد الكل', selectNone: 'إلغاء التحديد', applyAll: 'اعتماد الكل', applySelected: (n: number) => `اعتماد المحدد (${n})`,
    confirmApply: 'سيُعدَّل المسار الفعلي بهذه التغييرات في خطوة واحدة قابلة للتراجع. متابعة؟',
    includeRequired: 'إضافة التغييرات المطلوبة تلقائيًا', affectedDeps: 'تبعيات متأثرة', dateShift: (d: number) => (d > 0 ? `+${d} يوم` : `${d} يوم`),
    blockers: {
      'missing-dependency': 'يعتمد على تغيير غير محدد', 'dependents-remain': 'عناصر في المسار الفعلي تعتمد على المحذوف',
      'anchors-subtimeline': 'العنصر مرتبط بمسار فرعي — احذف المسار الفرعي أولًا', cycle: 'ستنشأ تبعية دائرية',
      invalid: 'بيانات غير صالحة', 'no-base': 'هذا السيناريو بلا مسار أساس', 'nothing-selected': 'لم يُحدَّد أي تغيير',
    },
    pinnedWarning: 'يغيّر تاريخ عنصر منجز أو مؤكد في الماضي',
    applied: 'اعتُمد السيناريو على المسار الفعلي',
  },
  impact: {
    title: 'محاكاة أثر التغيير', shiftBy: 'الإزاحة (أيام)', advance: 'تقديم', delay: 'تأخير', modePush: 'دفع التابعين عند التعارض فقط',
    modePreserve: 'الحفاظ على الفواصل', affected: 'العناصر المتأثرة', current: 'الحالي', proposed: 'المقترح', delta: 'الفرق',
    conflicts: 'تعارضات', none: 'لا أثر على عناصر أخرى', pinned: 'مثبت (منجز/فعلي) — لن يُزاح', violation: 'يسبق ما يعتمد عليه',
    missing: 'تبعية مفقودة', commit: 'اعتماد النتيجة', note: 'المحاكاة لا تغيّر بياناتك حتى تعتمدها.', committed: 'اعتُمدت نتيجة المحاكاة',
  },
  categories: { title: 'التصنيفات', add: 'تصنيف جديد', name: 'الاسم', deleteConfirm: 'حذف التصنيف؟ ستبقى العناصر بلا تصنيف.' },
  history: {
    title: 'سجل التعديلات', empty: 'لا تعديلات بعد.', undone: 'متراجَع عنه', current: 'الحالة الحالية',
    actions: {
      'seed.initial': 'التهيئة الأولى', 'seed.demo': 'تحميل بيانات العرض', 'item.create': 'إنشاء', 'item.update': 'تعديل',
      'item.delete': 'حذف', 'timeline.createSub': 'إنشاء مسار فرعي', 'timeline.createSandbox': 'إنشاء سيناريو',
      'timeline.update': 'تعديل مسار', 'timeline.delete': 'حذف مسار', 'category.create': 'إنشاء تصنيف',
      'category.update': 'تعديل تصنيف', 'category.delete': 'حذف تصنيف', 'scenario.apply': 'اعتماد سيناريو كامل',
      'scenario.applyPartial': 'اعتماد جزئي لسيناريو', 'simulation.commit': 'اعتماد محاكاة',
    } satisfies Record<HistoryAction, string>,
  },
  settings: {
    title: 'الإعدادات', quality: 'جودة الرسوميات', qualityOptions: { auto: 'تلقائي', low: 'منخفضة', medium: 'متوسطة', high: 'عالية', ultra: 'فائقة' },
    reducedMotion: 'تقليل الحركة', reducedOptions: { system: 'حسب النظام', on: 'مفعّل', off: 'معطّل' },
    ambientMotion: 'الحركة المحيطية للكاميرا', on: 'تشغيل', off: 'إيقاف', storage: 'التخزين',
    persisted: 'التخزين الدائم ممنوح من المتصفح.', bestEffort: 'المتصفح لم يمنح التخزين الدائم؛ قد يُحذف عند ضغط المساحة.',
    unsupported: 'المتصفح لا يدعم طلب التخزين الدائم.',
    iosNote: 'على iPhone: أضِف CHRONOS إلى الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية) لحماية بياناتك من الحذف التلقائي.',
    privacy: 'كل بياناتك محفوظة في هذا المتصفح فقط. لا خوادم، لا تتبع، لا إرسال.',
    demo: 'تحميل بيانات عرض وهمية', demoHint: 'يضيف أحداثًا وهمية لتجربة المشهد (قابل للتراجع).',
    categories: 'إدارة التصنيفات', history: 'سجل التعديلات', performance: 'الأداء',
    fps: (fps: number, q: string) => `${fps.toFixed(0)} إطار/ث — ${q}`,
  },
  toast: { saved: 'حُفظ', deleted: 'حُذف', undone: 'تم التراجع', redone: 'تمت الإعادة', created: 'أُنشئ' },
  empty: {
    title: 'المستقبل ما زال فارغًا', body: 'أضف أول حدث أو محطة لتبدأ برسم خطّك الزمني.', demo: 'جرّب ببيانات وهمية',
  },
};

export type Messages = typeof ar;
