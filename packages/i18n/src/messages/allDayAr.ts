import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today over several projects (docs/ui/house-style.md section 8), in Arabic, with exactly the shape of `allDayEn.ts`. A
 * project's Latin name stands on a line of its own where a sentence would need its gender, and nobody is given a verb
 * that marks one.
 */
export const allDayAr = {
  when: { late: 'فات موعده', today: 'اليوم', by: 'بحلول {date}', byDay: 'بحلول {date}', any: 'أي يوم' },
  /** The names have a line of their own. */
  lost: plural({
    one: '{names}\nتعذّر تحميله، وما يحتاج إليك فيه غير محسوب هنا.',
    two: '{names}\nتعذّر تحميلهما، وما يحتاج إليك فيهما غير محسوب هنا.',
    other: '{names}\nتعذّر تحميلها، وما يحتاج إليك فيها غير محسوب هنا.',
  }),
  notLoaded: 'تعذّر تحميل {names}',
  projects: plural({ one: 'مشروعك', two: 'مشروعاك', few: 'مشاريعك', many: 'مشاريعك', other: 'مشاريعك الـ{count}' }),
  asked: plural({ one: 'وُجّه السؤال اليوم. ويظهر الموعد هنا بعد الرد.', two: 'سُئل عنهما اليوم. ويظهر الموعدان هنا بعد الرد.', other: 'سُئل عنها اليوم. وتظهر مواعيدها هنا بعد الرد.' }),
  due: 'الاستحقاق {date}',
  more: plural({ one: 'ومهمة أخرى', two: 'ومهمتان أخريان', few: 'و{count} مهام أخرى', many: 'و{count} مهمة أخرى', other: 'و{count} مهمة أخرى' }),
  moreThings: plural({ one: 'أمر آخر', two: 'أمران آخران', few: '{count} أمور أخرى', many: '{count} أمرًا آخر', other: '{count} أمر آخر' }),
  first: 'أولها: {question}',
  askedBy: { today: 'وصلك السؤال اليوم من {name}', on: 'وصلك السؤال في {date} من {name}' },
  moves: { to: 'نقلها يجعل موعد التشغيل في {date}', stays: 'نقلها لا يغيّر موعد التشغيل: {date}' },
  look: 'كيف كانت نتيجة أحد القرارات؟',
  sprint: {
    ends: { today: 'تنتهي الدورة {number} اليوم', tomorrow: 'تنتهي الدورة {number} غدًا', on: 'تنتهي الدورة {number} {day}', past: 'انتهت الدورة {number} {day}' },
    starts: { today: 'تبدأ الدورة {number} اليوم', tomorrow: 'تبدأ الدورة {number} غدًا', on: 'تبدأ الدورة {number} {day}', past: 'كانت بداية الدورة {number} {day}' },
    toRecord: 'لم تُسجَّل مراجعتها بعد',
    over: 'انقضت مدة الدورة {number}',
    toClose: 'ما زالت مفتوحة',
    toStart: 'مخطَّط لها ولم تبدأ',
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
    title: 'من مشروع سابق',
    all: 'من مشاريع سابقة',
    more: plural({ one: 'درس آخر', two: 'درسان آخران', few: '{count} دروس أخرى', many: '{count} درسًا آخر', other: '{count} درس آخر' }),
    from: 'من {from}، ويفيد {to}',
    label: 'هل يناسب هذا الدرس المشروع؟',
    fits: 'هل يناسب المشروع؟',
    answers: { useful: 'حفظه', risk: 'تحويله إلى خطر', not_relevant: 'لا يناسب المشروع' },
    told: { useful: 'حُفظ لهذا المشروع', risk: 'أصبح خطرًا مسجّلًا', not_relevant: 'لن يظهر هنا مجددًا' },
    openRisk: 'فتح الخطر',
  },
  archived: 'مطلوب من مشروع مؤرشف',
  review: 'مراجعتك الخاصة جاهزة',
  nothingPrivate: 'لا شيء هنا اليوم',
  changes: 'تغييرات منذ زيارتك الأخيرة',
};
