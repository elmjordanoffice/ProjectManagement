import type { Plural } from '../format';
import type { whatIfEn } from './whatIfEn';

const plural = (p: Plural): Plural => p;

/**
 * صفحة «ماذا لو…» (docs/foresight.md section 6), in Arabic, with exactly the shape of `whatIfEn.ts`.
 * Counts take the plural forms of section 16.1.
 * Buttons are verbal nouns («تطبيق»، «تراجع»، «حفظ»). No line guesses anyone's gender: a line about a
 * person puts the name after a noun or uses the passive, and lines addressed to the reader use a noun.
 */
export const whatIfAr: typeof whatIfEn = {
  phrases: {
    /** What a task takes, or how long it is delayed: always an object. */
    workingDays: plural({ zero: '0 يوم عمل', one: 'يوم عمل واحدًا', two: 'يومَي عمل', few: '{count} أيام عمل', many: '{count} يوم عمل', other: '{count} يوم عمل' }),
    commitmentsLate: plural({
      zero: 'لا التزام يقع بعد موعد استحقاقه',
      one: 'التزام واحد يقع بعد موعد استحقاقه',
      two: 'التزامان يقعان بعد موعد استحقاقهما',
      few: '{count} التزامات تقع بعد مواعيد استحقاقها',
      many: '{count} التزامًا تقع بعد مواعيد استحقاقها',
      other: '{count} التزام تقع بعد مواعيد استحقاقها',
    }),
  },

  title: 'ماذا لو…',
  line: 'تغيير أمر واحد ورؤية حركة المواعيد والأموال والالتزامات، قبل أن تتغير الخطة.',

  list: {
    removed: 'حُذف.',
  },

  sentence: {
    later: '«{key}» في {when}، أي بعد الخطة كما هي بـ{days}؛ و{late}.',
    earlier: '«{key}» في {when}، أي قبل الخطة كما هي بـ{days}؛ و{late}.',
    same: '«{key}» في {when}، في اليوم نفسه كالخطة كما هي؛ و{late}.',
    noneLate: 'كل التزام يقع في موعده',
    noKey: 'تنتهي الخطة في {when}.',
    noPace: 'لا يعطي «بالوتيرة الحالية» موعدًا بعد: بيانات توقع الإنجاز قليلة. ويُقرأ على أساس «إذا سار باقي العمل وفق الخطة».',
  },

  kinds: {
    duration: 'مهمة تستغرق مدة أطول أو أقصر',
    start: 'مهمة تبدأ لاحقًا أو مبكرًا',
    dependency: 'اعتمادية تصل في يوم آخر',
    assumption: 'افتراض يتبيّن خطؤه',
    duty: 'التزام على العميل يتأخر',
    overlap: 'تنفيذ مهمتين معًا',
    daysOff: 'أيام عطلة',
    weekdays: 'يوم عمل زائد أو ناقص في الأسبوع',
    defer: 'نقل عمل إلى ما بعد التشغيل',
    cost: 'تكلفة إضافية',
  },

  says: {
    duration: '«{task}» تستغرق {days}',
    start: '«{task}» لا تبدأ قبل {date}',
    dependency: '«{entry}» تصل في {date}',
    assumption: 'يتبيّن خطأ «{entry}»: تتأخر «{task}» {days}',
    duty: '«{duty}» يصل في {date}؛ وتنتظره «{task}»',
    overlap: '«{task}» تبدأ عند إنجاز {percent}% من «{from}»',
    daysOff: 'أيام عطلة من {from} إلى {to}',
    weekdays: 'أيام العمل في الأسبوع: {days}',
    defer: 'نقل «{task}» إلى ما بعد التشغيل',
    cost: '{amount} إضافية على «{line}»',
    unknown: 'تغيير على سجل لم يعد في الخطة',
  },

  results: {
    chancesAsIs: plural({ one: 'والخطة كما هي: واحدة من {k}.', two: 'والخطة كما هي: اثنتان من {k}.', few: 'والخطة كما هي: {count} من {k}.', many: 'والخطة كما هي: {count} من {k}.', other: 'والخطة كما هي: {count} من {k}.' }),
    chancesAsIsNone: 'والخطة كما هي: ولا واحدة من {k}.',
    chancesAsIsAll: 'والخطة كما هي: كلها، وعددها {k}.',
    chancesAsIsLine: 'والخطة كما هي: {line}',
    payments: 'دفعات تتحرك',
    noPayment: 'لا دفعة تتحرك.',
    noPaymentCompared: 'لا تتحرك أي دفعة مما أمكنت مقارنته.',
    notCompared: plural({
      zero: 'تعذّرت مقارنة {count} دفعة، إذ لا مَعلَم لها في الخطة، أو لا عمل يوصل إلى مَعلَمها، أو لا يذكر العقد حصتها من الأتعاب: {names}.',
      one: 'تعذّرت مقارنة دفعة واحدة، إذ لا مَعلَم لها في الخطة، أو لا عمل يوصل إلى مَعلَمها، أو لا يذكر العقد حصتها من الأتعاب: {names}.',
      two: 'تعذّرت مقارنة دفعتين، إذ لا مَعلَم لهما في الخطة، أو لا عمل يوصل إلى مَعلَميهما، أو لا يذكر العقد حصتهما من الأتعاب: {names}.',
      few: 'تعذّرت مقارنة {count} دفعات، إذ لا مَعلَم لها في الخطة، أو لا عمل يوصل إلى مَعلَمها، أو لا يذكر العقد حصتها من الأتعاب: {names}.',
      many: 'تعذّرت مقارنة {count} دفعة، إذ لا مَعلَم لها في الخطة، أو لا عمل يوصل إلى مَعلَمها، أو لا يذكر العقد حصتها من الأتعاب: {names}.',
      other: 'تعذّرت مقارنة {count} دفعة، إذ لا مَعلَم لها في الخطة، أو لا عمل يوصل إلى مَعلَمها، أو لا يذكر العقد حصتها من الأتعاب: {names}.',
    }),
    paymentsUnread: {
      fee: 'لم تُؤكَّد أتعاب العقد بعد، فلا يمكن حساب الدفعات.',
      terms: 'لم يُؤكَّد أي شرط دفع، فلا دفعة تُقارَن.',
    },
    payment: '{label} ({clause}): {amount}',
    paymentNoClause: '{label}: {amount}',
    invoiced: 'تصدر الفاتورة عند إنجاز «{milestone}»: {date} · تُستحق بحلول {due}',
    invoicedNoTerms: 'تصدر الفاتورة عند إنجاز «{milestone}»: {date}',
    invoicedAsIs: 'كما هي: الفاتورة في {date} · الاستحقاق بحلول {due}',
    invoicedAsIsNoTerms: 'كما هي: الفاتورة في {date}',
    payTerms: 'تُستحق بعد {days} من وصول الفاتورة ({clause}).',
    payTermsNoClause: 'تُستحق بعد {days} من وصول الفاتورة.',
    noPayPeriod: 'يلزم لمعرفة موعد استحقاقها تأكيد مدة السداد في «عن العقد».',
    costs: 'تكاليف إضافية',
    costLine: '«{line}»: {amount} إضافية',
    forecast: 'التوقع عند الإنجاز: {before}؛ ومع هذه التكاليف {after}',
    penalty: 'غرامة التأخير',
    penaltyAdds: 'إن كان التأخير من جهتنا، يضيف هذا التغيير {amount}.',
    penaltyTakes: 'إن كان التأخير من جهتنا، يخفضها هذا التغيير بمقدار {amount}.',
    penaltySame: 'لا يضيف هذا التغيير إليها شيئًا.',
    penaltyNow: { plan: '{now} إذا سار باقي العمل وفق الخطة', pace: '{now} بالوتيرة الحالية' },
    penaltyWas: '{now}، بدلًا من {was}.',
    penaltyAsBefore: '{now}، كما هي الآن.',
    penaltyNone: 'لا غرامة',
    penaltyWasNone: '{now}، ولم تكن هناك غرامة.',
    penaltyWeeks: 'بالأسابيع الكاملة وحدها.',
    penaltyHow: 'كيف تُحسب',
    penaltyTerms: 'إن كان التأخير من جهتنا: {rate} عن كل أسبوع كامل ({clause})، بحدّ أقصى {cap} ({capClause})، تُحسب من «{milestone}»، الاستحقاق {deadline}. أمّا هل التأخير من جهتنا فتحسمه بنود العقد والطرفان.',
    penaltyTermsNoCap: 'إن كان التأخير من جهتنا: {rate} عن كل أسبوع كامل ({clause})، تُحسب من «{milestone}»، الاستحقاق {deadline}. أمّا هل التأخير من جهتنا فتحسمه بنود العقد والطرفان.',
    penaltyTable: 'غرامة التأخير في كل موعد',
    penaltyAt: 'الموعد',
    penaltyFull: 'بالأسابيع الكاملة',
    penaltyPart: 'باحتساب أجزاء الأسابيع',
    penaltyPlan: 'إذا سار باقي العمل وفق الخطة: {date}',
    penaltyPace: 'بالوتيرة الحالية: {date}',
    penaltyAsIs: 'كما هي: {date}',
    penaltyNoPace: 'بالوتيرة الحالية: من السابق لأوانه القول',
    penaltyOnTime: 'بحلول {deadline}',
    penaltyAfter: plural({ one: 'بعد {deadline} بيوم واحد', two: 'بعد {deadline} بيومين', few: 'بعد {deadline} بـ{count} أيام', many: 'بعد {deadline} بـ{count} يومًا', other: 'بعد {deadline} بـ{count} يوم' }),
    penaltyEarlier: 'تُحسب من أسبق الموعدين إلى أن يُحسم أحدهما.',
    noDelay: 'لا تأخير',
    calendarDays: plural({ zero: '0 يوم', one: 'يوم واحد', two: 'يومين', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' }),
  },

  question: {
    title: 'من أي موعد تُحسب غرامة التأخير؟',
    body: 'الغرامة المؤكدة في {clause}: {rate} عن كل أسبوع تأخير. يُسأل هذا السؤال مرة واحدة ويُحفظ الجواب، ويمكن تغييره لاحقًا.',
    choose: 'الاحتساب من هذا الموعد',
    change: 'تغيير الموعد الذي تُحسب منه',
    kept: 'حُفظ: تُحسب الغرامة من «{milestone}»، {date}.',
    due: 'الاستحقاق {date}',
  },

  apply: {
    refused: 'منذ حساب هذا التغيير، عُدّلت «{task}» بيد {name}. يلزم إعادة الحساب أولًا.',
    refusedNoName: 'منذ حساب هذا التغيير، تغيّرت «{task}»، ولا يذكر سجل المشروع من غيّرها. يلزم إعادة الحساب أولًا.',
    refusedGone: 'منذ حساب هذا التغيير، حُذفت مهمة يغيّرها. يلزم إعادة الحساب أولًا.',
    refusedSummary: 'منذ حساب هذا التغيير، صارت تحت «{task}» مهام تُستمد منها مواعيدها. يلزم إعادة الحساب أولًا.',
    refusedKind: 'منذ حساب هذا التغيير، تحوّلت «{task}» بين مَعلَم ومهمة. يلزم إعادة الحساب أولًا.',
    refusedLink: 'منذ حساب هذا التغيير، حُذف الرابط إلى «{task}» الذي ينفّذه بالتوازي، أو لم يعد من نوع نهاية إلى بداية. يلزم إعادة الحساب أولًا.',
    refusedLinkGone: 'منذ حساب هذا التغيير، حُذف الرابط الذي ينفّذه بالتوازي. يلزم إعادة الحساب أولًا.',
    refusedEntry: 'منذ حساب هذا التغيير، صار «{entry}» مرتبطًا بمهمة أخرى أو بلا مهمة، أو لم يعد مفتوحًا. يلزم إعادة الحساب أولًا.',
    refusedCalendar: 'منذ حساب هذا التغيير، تغيّر تقويم المشروع. يلزم إعادة الحساب أولًا.',
    undoRefused: 'منذ نقل المهام، عُدّلت «{task}» بيد {name}. لم يُعَد شيء.',
    undoRefusedNoName: 'منذ نقل المهام، تغيّرت «{task}»، ولا يذكر سجل المشروع من غيّرها. لم يُعَد شيء.',
    undoRefusedCalendar: 'منذ نقل المهام، تغيّر تقويم المشروع. لم يُعَد شيء.',
  },

  own: {
    changeText: '{name}: {changes}. حُسب في «ماذا لو…» بتاريخ {date}: {result}',
  },

  compare: {
    noneCompared: 'لا شيء مما أمكنت مقارنته',
    paymentsUnread: { fee: 'لا تُحسب قبل تأكيد الأتعاب', terms: 'لم يُؤكَّد أي شرط دفع' },
    penaltyNotAsked: 'لا تُحتسب قبل تحديد موعدها',
    penaltyUnread: { fee: 'لا تُحتسب قبل تأكيد الأتعاب', none: 'لا غرامة تأخير مؤكَّدة', unlinked: 'لا تُحتسب ما لم يوصل عمل إلى مَعلَمها' },
  },

  errors: {
    notAllowed: 'صفحة «ماذا لو…» لإدارة المشروع فقط.',
    tooMany: 'في القائمة عشرة تغييرات، وهي أكثر ما يُحفظ. ويلزم حذف واحد أولًا.',
    compareThree: 'تجوز مقارنة ثلاثة في المرة الواحدة على الأكثر.',
    changedElsewhere: 'تغيّر هذا منذ فتحه، فأُعيد تحميله.',
    nothingToApply: 'لا شيء هنا يغيّر الجدول الزمني.',
    invalid: 'تعذّر حساب هذا التغيير. يلزم التحقق من مواعيده وأرقامه.',
    generic: 'حدث خطأ. تُرجى المحاولة مرة أخرى.',
  },

  short: {
    longer: 'مهمة أطول',
    shorter: 'مهمة أقصر',
    start: 'بدء في يوم آخر',
    arrivesLate: 'وصول بعد الموعد',
    arrivesEarly: 'وصول قبل الموعد',
    assumption: 'افتراض خاطئ',
    duty: 'تأخر العميل',
    overlap: 'بدء أبكر',
    daysOff: 'عطلة في {month}',
    weekdays: plural({ zero: 'أسبوع بلا عمل', one: 'أسبوع من يوم واحد', two: 'أسبوع من يومين', few: 'أسبوع من {count} أيام', many: 'أسبوع من {count} يومًا', other: 'أسبوع من {count} يوم' }),
    defer: 'بعد التشغيل',
    cost: 'تكلفة إضافية',
  },
};
