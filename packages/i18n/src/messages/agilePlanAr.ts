import type { Plural } from '../format';
import type { agilePlanEn } from './agilePlanEn';

const plural = (p: Plural): Plural => p;

/**
 * كيف يظهر العمل في دورات في الخطة (docs/delivery-and-agile.md sections 4.2, 5.3, 6.2, 7.1, 17.1,
 * 17.5 and 17.8), in Arabic, with exactly the shape of `agilePlanEn.ts`. Counts take the plural forms
 * of packages/i18n, and no line guesses anyone's gender: what someone does is said in the passive.
 */
export const agilePlanAr: typeof agilePlanEn = {
  phase: {
    help: 'مدتها هي مدة دوراتها المخطَّطة، وتُخطَّط قصصها وأعطالها في قائمة العمل.',
    planned: 'الدورات المخطَّطة',
    turnOn: 'تنفيذها في دورات',
    turnOff: 'تنفيذها خطوة بخطوة',
    on: plural({
      one: 'تُنفَّذ المرحلة «{name}» في دورة واحدة.',
      two: 'تُنفَّذ المرحلة «{name}» في دورتين.',
      few: 'تُنفَّذ المرحلة «{name}» في {count} دورات.',
      many: 'تُنفَّذ المرحلة «{name}» في {count} دورة.',
      other: 'تُنفَّذ المرحلة «{name}» في {count} دورة.',
    }),
    off: 'تُنفَّذ المرحلة «{name}» خطوة بخطوة من جديد.',
    lengthens: 'تضيف كل دورة أخرى إليها {days}، وينتقل معها العمل الذي يليها.',
    sprintsLaid: 'دوراتها: من {from} إلى {to}.',
    holdsWork: 'بدأت إحدى دوراتها أو تضم بنودًا، فتبقى تُنفَّذ في دورات.',
    notEmpty: 'تضم مهام الآن، فلا يمكن تنفيذها في دورات.',
    overlaps: 'ستتداخل دوراتها مع دورات مرحلة أخرى، فيلزم أن تبدأ بعد تلك الدورات.',
  },

  addSprints: {
    open: 'إضافة دورات',
    title: 'إضافة دورات',
    until: 'حتى',
    dayFirst: 'يلزم أولًا اختيار اليوم',
    help: 'تبدأ {sprint} في {date}. مدة كل دورة {weeks}، واحدة تلو الأخرى.',
    whole: 'كل دورة تبدأ في ذلك اليوم أو قبله تُضاف كاملةً.',
    go: plural({ one: 'إضافة دورة واحدة', two: 'إضافة دورتين', few: 'إضافة {count} دورات', many: 'إضافة {count} دورة', other: 'إضافة {count} دورة' }),
    added: plural({
      one: 'أُضيفت دورة واحدة.',
      two: 'أُضيفت دورتان.',
      few: 'أُضيفت {count} دورات.',
      many: 'أُضيفت {count} دورة.',
      other: 'أُضيفت {count} دورة.',
    }),
    preview: plural({
      one: 'تُضاف دورة واحدة: {first}، {firstDates}.',
      two: 'تُضاف دورتان: {first}، {firstDates}، و{last}، {lastDates}.',
      few: 'تُضاف {count} دورات: من {first}، {firstDates}، إلى {last}، {lastDates}.',
      many: 'تُضاف {count} دورة: من {first}، {firstDates}، إلى {last}، {lastDates}.',
      other: 'تُضاف {count} دورة: من {first}، {firstDates}، إلى {last}، {lastDates}.',
    }),
    dates: '{start} – {end}',
    noneFits: 'لا تبدأ أي دورة في {date} أو قبله، فيلزم يوم لاحق.',
  },

  export: {
    sheet: 'قائمة العمل',
    title: 'قائمة عمل {code}',
    columns: {
      kind: 'النوع',
      name: 'الاسم',
      epic: 'المحور',
      estimate: 'التقدير',
      sprint: 'الدورة',
      release: 'الإصدار',
      column: 'العمود',
      owner: 'المسؤول',
      criteria: 'معايير القبول',
      state: 'الحالة',
    },
    states: { not_started: 'لم يبدأ', in_progress: 'قيد التنفيذ', done: 'منجز' },
    accepted: 'مقبول',
    returned: 'مُعاد',
  },

  parts: {
    burndown: 'العمل المتبقي في الدورة',
    forecast: 'المواعيد المتوقَّعة للإصدارات',
  },

  plan: {
    releasePlan: 'خطة الإصدارات',
    releasePlanInSentence: 'خطة الإصدارات',
    sprintsFromTo: 'من الدورة {first} إلى الدورة {last}',
  },

  schedule: {
    lane: 'الدورات',
    closeFirst: 'أغلق {sprint} أولًا، لتنتقل بنودها غير المنجزة معها.',
    states: { planned: 'مخطَّطة', active: 'جارية', closed: 'مغلقة', cancelled: 'ملغاة' },
    epicLeft: plural({
      zero: 'كل بنودها في دورات',
      one: 'بند واحد لم يُخطَّط في دورة بعد',
      two: 'بندان لم يُخطَّطا في دورة بعد',
      few: '{count} بنود لم تُخطَّط في دورة بعد',
      many: '{count} بندًا لم يُخطَّط في دورة بعد',
      other: '{count} بند لم يُخطَّط في دورة بعد',
    }),
    block: plural({
      one: 'كتلة من دورة واحدة',
      two: 'كتلة من دورتين',
      few: 'كتلة من {count} دورات',
      many: 'كتلة من {count} دورة',
      other: 'كتلة من {count} دورة',
    }),
    exportKind: 'النوع',
    exportSprint: 'الدورة',
    exportEstimate: 'التقدير',
    exportStarts: 'تبدأ',
    exportEnds: 'تنتهي',
    exportState: 'الحالة',
    exportPhase: 'المرحلة',
  },
};
