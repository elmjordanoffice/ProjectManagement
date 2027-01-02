import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today over several projects (docs/ui/house-style.md section 8), in Arabic, with exactly the shape of `allDayEn.ts`. A
 * project's Latin name stands on a line of its own where a sentence would need its gender, and nobody is given a verb
 * that marks one.
 */
export const allDayAr = {
  when: { late: 'فات موعده', today: 'اليوم', tomorrow: 'غدًا', byDay: 'بحلول {date}' },
  /** The names have a line of their own. */
  lost: plural({
    one: '{names}\nتعذّر تحميله، وما يحتاج إليك فيه غير محسوب هنا.',
    two: '{names}\nتعذّر تحميلهما، وما يحتاج إليك فيهما غير محسوب هنا.',
    other: '{names}\nتعذّر تحميلها، وما يحتاج إليك فيها غير محسوب هنا.',
  }),
  notLoaded: 'تعذّر تحميل {names}',
  projects: plural({ one: 'مشروعك', two: 'مشروعاك', few: 'مشاريعك', many: 'مشاريعك', other: 'مشاريعك الـ{count}' }),
  due: 'الاستحقاق {date}',
  more: plural({ one: 'ومهمة أخرى', two: 'ومهمتان أخريان', few: 'و{count} مهام أخرى', many: 'و{count} مهمة أخرى', other: 'و{count} مهمة أخرى' }),
  moreThings: plural({ one: 'أمر آخر', two: 'أمران آخران', few: '{count} أمور أخرى', many: '{count} أمرًا آخر', other: '{count} أمر آخر' }),
  first: 'أولها: {question}',
  firstNeeded: plural({ one: 'أولها مطلوب بعد يوم واحد', two: 'أولها مطلوب بعد يومين', few: 'أولها مطلوب بعد {count} أيام', many: 'أولها مطلوب بعد {count} يومًا', other: 'أولها مطلوب بعد {count} يوم' }),
  askedBy: { today: 'وصلك السؤال اليوم من {name}', on: 'وصلك السؤال في {date} من {name}' },
  moves: {
    act: plural({
      one: 'نقل مهمة ما زالت مخططة قبل اليوم',
      two: 'نقل مهمتين ما زالتا مخططتين قبل اليوم',
      few: 'نقل {count} مهام ما زالت مخططة قبل اليوم',
      many: 'نقل {count} مهمة ما زالت مخططة قبل اليوم',
      other: 'نقل {count} مهمة ما زالت مخططة قبل اليوم',
    }),
    to: 'التشغيل في الخطة: {date}',
    stays: 'يبقى التشغيل في الخطة {date}',
  },
  look: 'كيف كانت نتيجة أحد القرارات؟',
  sprint: {
    review: 'تسجيل مراجعة الدورة {number}',
    ends: { today: 'تنتهي اليوم', tomorrow: 'تنتهي غدًا', on: 'تنتهي {day}', past: 'انتهت {day}' },
    plan: 'تخطيط الدورة {number}',
    start: 'بدء الدورة {number}',
    starts: { today: 'تبدأ اليوم', tomorrow: 'تبدأ غدًا', on: 'تبدأ {day}', past: 'كانت بدايتها {day}' },
    close: 'إغلاق الدورة {number}',
    over: 'انقضت أيامها',
  },
  act: {
    questions: 'فتح الأسئلة',
    moves: 'عرض ما سيتغيّر',
    look: 'مراجعة القرار',
    decide: 'تسجيل قرارك',
    answer: 'تسجيل الرد',
    facts: 'التحقق من أول معلومة',
    recordReview: 'تسجيل المراجعة',
    planSprint: 'تخطيط الدورة',
    startSprint: 'بدء الدورة',
    closeSprint: 'إغلاق الدورة',
    about: '{act}: {what}',
  },
  next: 'المطلوب منك لاحقًا',
  waits: {
    title: 'آخرون ينتظرون عملك',
    one: plural({ one: '{name}: ينتظرك شخص واحد', two: '{name}: ينتظرك شخصان', few: '{name}: ينتظرك {count} أشخاص', many: '{name}: ينتظرك {count} شخصًا', other: '{name}: ينتظرك {count} شخص' }),
    several: plural({ one: 'آخرون ينتظرون منك أمرًا', two: 'آخرون ينتظرون منك أمرين', few: 'آخرون ينتظرون منك {count} أمور', many: 'آخرون ينتظرون منك {count} أمرًا', other: 'آخرون ينتظرون منك {count} أمر' }),
    people: plural({ one: 'ينتظره شخص واحد', two: 'ينتظره شخصان', few: 'ينتظره {count} أشخاص', many: 'ينتظره {count} شخصًا', other: 'ينتظره {count} شخص' }),
  },
  silence: {
    page: 'فتح الصفحة',
    checkIn: { since: 'لا تقدير منذ {date}', never: 'لا تقدير بعد' },
    word: { since: 'لا خبر منذ {date}', never: 'لا خبر بعد' },
    reply: 'أُرسل في {date} ولم يصل رد بعد',
    look: 'لم يُراجَع من جديد بعد',
  },
  lesson: {
    all: 'من مشاريع سابقة',
    offered: plural({ one: 'درس سابق', two: 'درسان سابقان', few: '{count} دروس سابقة', many: '{count} درسًا سابقًا', other: '{count} درس سابق' }),
    from: 'من {from}، ويفيد {to}',
    label: 'هل يناسب هذا الدرس المشروع؟',
    answers: { useful: 'حفظه', risk: 'تحويله إلى خطر', not_relevant: 'لا يناسب المشروع' },
    told: { useful: 'حُفظ لهذا المشروع', risk: 'أصبح خطرًا مسجّلًا', not_relevant: 'لن يظهر هنا مجددًا' },
    openRisk: 'فتح الخطر',
  },
  archived: 'مطلوب من مشروع مؤرشف',
  review: 'مراجعتك الخاصة جاهزة',
  nothingPrivate: 'لا شيء هنا اليوم',
  changed: 'ما تغيّر',
  changes: plural({ one: 'تغييرات في مشروع واحد', two: 'تغييرات في مشروعين', few: 'تغييرات في {count} مشاريع', many: 'تغييرات في {count} مشروعًا', other: 'تغييرات في {count} مشروع' }),
};
