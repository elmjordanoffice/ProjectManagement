import type { Plural } from '../format';
import type { foresightEn } from './foresightEn';

const plural = (p: Plural): Plural => p;

/**
 * Phase 4a's finish forecast chances, the outside view and the progress history, in Arabic, the same
 * shape as `foresightEn.ts` (docs/foresight.md section 16): «فترة أربعة أسابيع» for a stretch, «الفرص»
 * for the chances, «الفعلي» for the actual dates and «نظرة من الخارج» for the outside view.
 */
export const foresightAr: typeof foresightEn = {
  phrases: {
    stretches: plural({
      one: 'فترة واحدة من أربعة أسابيع',
      two: 'فترتان من أربعة أسابيع',
      few: '{count} فترات من أربعة أسابيع',
      many: '{count} فترةً من أربعة أسابيع',
      other: '{count} فترة من أربعة أسابيع',
    }),
    stretchesShort: plural({ one: 'فترة واحدة', two: 'فترتان', few: '{count} فترات', many: '{count} فترةً', other: '{count} فترة' }),
    sprintsClosed: plural({ one: 'أُغلقت دورة واحدة', two: 'أُغلقت دورتان', few: 'أُغلقت {count} دورات', many: 'أُغلقت {count} دورةً', other: 'أُغلقت {count} دورة' }),
    lastSprints: plural({ one: 'آخر دورة', two: 'آخر دورتين', few: 'آخر {count} دورات', many: 'آخر {count} دورةً', other: 'آخر {count} دورة' }),
    projects: plural({
      one: 'مشروعنا الآخر المنتهي الذي سار {approach}',
      two: 'مشروعَينا الآخرَين المنتهيَين اللذين سارا {approach}',
      few: '{count} مشاريع أخرى منتهية سارت {approach}',
      many: '{count} مشروعًا آخر منتهيًا سارت {approach}',
      other: '{count} مشروع آخر منتهٍ سارت {approach}',
    }),
    // After «بفارق» and «بين», so two is «يومين» and never «يومان».
    days: plural({ one: 'يوم واحد', two: 'يومين', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' }),
    // After «من أصل», with «مستحق» in the form that each count asks for.
    daysOwed: plural({ one: 'يوم عمل واحد مستحق', two: 'يومَي عمل مستحقَّين', few: '{count} أيام عمل مستحقة', many: '{count} يوم عمل مستحقًا', other: '{count} يوم عمل مستحق' }),
  },
  approach: { step_by_step: 'خطوة بخطوة', sprints: 'على دورات', mixed: 'بنهج مختلط', flow: 'بتدفق مستمر' },
  approachRun: { step_by_step: 'خطوة بخطوة', sprints: 'على دورات', mixed: 'بنهج مختلط', flow: 'بتدفق مستمر' },
  chances: {
    some: plural({ one: 'واحدة من {k} تنتهي بحلول {contract}{share}.', two: 'اثنتان من {k} تنتهيان بحلول {contract}{share}.', few: '{count} من {k} تنتهي بحلول {contract}{share}.', many: '{count} من {k} تنتهي بحلول {contract}{share}.', other: '{count} من {k} تنتهي بحلول {contract}{share}.' }),
    none: 'ولا واحدة من {k} تنتهي بحلول {contract}.',
    all: 'كلها تنتهي بحلول {contract}، وعددها {k}.',
    percent: { about: ' (نحو {p}%)', fewer_than: ' (أقل من {p}%)', more_than: ' (أكثر من {p}%)' },
    fastest: 'أسرعها: {fastest}.',
    slowest: 'أبطؤها: {slowest}.',
    slowestBeyond: 'أبطؤها: أكثر من خمسة أضعاف المدة المخطط لها.',
    each: 'كل واحدة منها هي باقي الخطة بوتيرة إحدى فترات الأسابيع الأربعة حتى الآن، وعددها {k}.',
    tooEarly: 'من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع {k}.',
    tooEarlySince: 'من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع {k} منذ بدء حفظ التقدّم في {date}.',
  },
  releases: {
    sprints: 'لو سارت كل دورة من الآن كما سارت كل واحدة من {last}، لأُنجز «{release}» بحلول موعده {due} في {m} منها، ولأُنجز في أبطئها بحلول {slowest}.',
    sprintsNoDue: 'لو سارت كل دورة من الآن كما سارت كل واحدة من {last}، لأُنجز «{release}» في أبطئها بحلول {slowest}.',
    sprintsBeyond: 'لو سارت كل دورة من الآن كما سارت كل واحدة من {last}، لأُنجز «{release}» بحلول موعده {due} في {m} منها، ولاستغرق في أبطئها أكثر من خمسة أضعاف عدد الدورات الذي يعطيه متوسطها.',
    sprintsNoDueBeyond: 'لو سارت كل دورة من الآن كما سارت كل واحدة من {last}، لاستغرق «{release}» في أبطئها أكثر من خمسة أضعاف عدد الدورات الذي يعطيه متوسطها.',
    flow: 'لو سار كل أسبوع من الآن كما سارت كل واحدة من فترات العناصر المنجزة حتى الآن، وعددها {k}، لأُنجز «{release}» بحلول موعده {due} في {m} منها، ولأُنجز في أبطئها بحلول {slowest}.',
    flowNoDue: 'لو سار كل أسبوع من الآن كما سارت كل واحدة من فترات العناصر المنجزة حتى الآن، وعددها {k}، لأُنجز «{release}» في أبطئها بحلول {slowest}.',
    nothing: plural({
      one: 'ولم يُنجَز شيء في واحدة منها، فلن يُنجَز بها أبدًا.',
      two: 'ولم يُنجَز شيء في اثنتين منها، فلن يُنجَز بهما أبدًا.',
      few: 'ولم يُنجَز شيء في {count} منها، فلن يُنجَز بها أبدًا.',
      many: 'ولم يُنجَز شيء في {count} منها، فلن يُنجَز بها أبدًا.',
      other: 'ولم يُنجَز شيء في {count} منها، فلن يُنجَز بها أبدًا.',
    }),
    tooEarlySprints: 'من السابق لأوانه حساب الفرص: يلزم إغلاق خمس دورات، وقد {closed}.',
    tooEarlySprintsNone: 'من السابق لأوانه حساب الفرص: يلزم إغلاق خمس دورات، ولم تُغلَق أي دورة بعد.',
    tooEarlyFlow: 'من السابق لأوانه حساب الفرص: يلزم ثماني فترات من أربعة أسابيع في كل منها عنصر منجز، ولدى هذا المشروع {k}.',
  },
  method: {
    title: 'كيف تُحسب الفرص',
    stretchesTitle: '{stretches}.',
    stretchesBody:
      'منذ بدء أول مهمة في خط الأساس يوم {date}، تنتهي كل أسبوع فترة من أربعة أسابيع. ووتيرتها هي ما أُنجز فيها مما كان مستحقًا: بين {lowest} و{highest} من كل 100 يوم عمل، و{last} في الأسابيع الأربعة الأخيرة.',
    replayTitle: 'الباقي على كل وتيرة.',
    replayBody: 'يُحسب باقي الجدول بوتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». وينتهي بحلول موعد العقد في {m} من أصل {k}.',
    replayBodyNone: 'يُحسب باقي الجدول بوتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». ولا ينتهي بحلول موعد العقد في أيٍّ من الفترات الـ{k}.',
    replayBodyAll: 'يُحسب باقي الجدول بوتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». وينتهي بحلول موعد العقد في الفترات الـ{k} جميعًا.',
    replayBodyTooEarly: 'حين يبلغ المشروع ثماني فترات، يُحسب باقي الجدول بوتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». ولدى المشروع منها {k} حتى الآن، فلا يُحسب منها أي موعد بعد.',
    replayBodyNoContract: 'يُحسب باقي الجدول بوتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}».',
    theFinish: 'العمل',
    checkIns: 'لا تُستخدم تقديرات المسؤولين، كي لا يؤدي قول «في خطر» إلى تغيير هذه المواعيد أبدًا.',
    limits:
      'تُستبعد كل فترة كان المستحق فيها أقل من 5 أيام عمل. وتبيّن الفرص كيف يسير باقي العمل إن سار كما سارت الأسابيع الماضية؛ ولا ترى ما لم يحدث بعد، مثل طلب تغيير، أو عطلات غير مدخلة في التقويم، أو مغادرة أحد أعضاء الفريق.',
    criticalTitle: 'وتيرة المسار الحرج نفسه',
    critical: 'منذ خط الأساس: {cp} من كل 100 يوم عمل مخطط، مقابل {pace} لكل العمل المتاح للتنفيذ.',
    criticalTooLittle: 'لم يُخطَّط للمسار الحرج بعد عمل يكفي لقياس وتيرته.',
  },
  list: {
    show: 'عرض الفترات ({k})',
    hide: 'إخفاء الفترات',
    asList: 'العرض قائمةً',
    asChart: 'العرض رسمًا',
    caption: 'كل فترة من أربعة أسابيع، الأحدث أولًا',
    columns: { dates: 'التواريخ', done: 'العمل المنجز', planned: 'العمل المستحق', pace: 'الوتيرة', date: 'الموعد الناتج' },
    dots: plural({ one: 'فترة واحدة', two: 'فترتان', few: '{count} فترات', many: '{count} فترةً', other: '{count} فترة' }),
    slowest: 'الأبطأ · {date}',
    row: 'من {from} إلى {to}: {share}؛ والموعد الناتج {date}.',
    rowTooEarly: 'من {from} إلى {to}: {share}.',
    share: 'أُنجز {done} من أصل {planned}، أي {per100} من كل\u00a0100',
    dates: 'من {from} إلى {to}',
    beyond: 'بعد {date}',
    more: 'و{n} غيرها',
    dot: 'فترة من {from} إلى {to}: {date}',
  },
  outside: {
    line: 'من {projects}، انتهى {late} بعد موعد خط الأساس الأول، بفارق بين {min} و{days}.',
    lineOne: 'من {projects}، انتهى {late} بعد موعد خط الأساس الأول، بفارق {days}.',
    noneLate: 'من {projects}، لم ينتهِ أيٌّ منها بعد موعد خط الأساس الأول.',
    title: 'نظرة من الخارج',
    tooFewTitle: 'المشاريع المنتهية أقل من أن تُقارَن',
    tooFewBody: plural({
      one: 'يلزم 3 مشاريع، ولدى المؤسسة مشروع منتهٍ آخر واحد سار {approach}.',
      two: 'يلزم 3 مشاريع، ولدى المؤسسة مشروعان منتهيان آخران سارا {approach}.',
      few: 'يلزم 3 مشاريع، ولدى المؤسسة {count} مشاريع منتهية أخرى سارت {approach}.',
      many: 'يلزم 3 مشاريع، ولدى المؤسسة {count} مشروعًا منتهيًا آخر سارت {approach}.',
      other: 'يلزم 3 مشاريع، ولدى المؤسسة {count} مشروع منتهٍ آخر سارت {approach}.',
    }),
    tooFewNone: 'يلزم 3 مشاريع، ولا مشروع منتهٍ آخر لدى المؤسسة سار {approach}.',
    basis: 'من مشاريع المؤسسة المنتهية، مقارنةً بخطوط أساسها الأولى؛ ولا يُذكر اسم أي مشروع.',
  },
  actual: {
    title: 'الفعلي',
    started: 'البدء {date}',
    finished: 'الانتهاء {date}',
    notStarted: 'لم تبدأ بعد',
    keptFrom: 'تُحفظ التواريخ الفعلية منذ {date}؛ وتظهر لهذه المهمة تواريخها في الجدول الزمني.',
  },
};
