import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * One Today across a person's projects (docs/one-today.md sections 4.5, 4.6 and 13), in Arabic, with
 * exactly the shape of `todayAllEn.ts`. Gender-neutral: the reader is addressed with «ك» on things that
 * wait for them, never with a verb that marks who they are. A count's verb agrees with its noun: «ينتظرك
 * أمران»، «تنتظرك 3 أمور»، «ينتظرك 12 أمرًا». A project's name keeps its own direction.
 */
export const todayAllAr = {
  allProjects: 'كل مشاريعي',
  yourProjects: 'مشاريعك',
  changesSince: 'تغييرات منذ زيارتك الأخيرة',
  couldNotLoad: 'تعذّر تحميل {project}.',
  lineName: '{project}: {line}',
  peopleWait: plural({ one: 'ينتظره شخص واحد', two: 'ينتظره شخصان', few: 'ينتظره {count} أشخاص', many: 'ينتظره {count} شخصًا', other: 'ينتظره {count} شخص' }),
  yoursAndTeamWait: plural({
    one: 'ينتظره شخص واحد من جانبكم وفريق المشروع',
    two: 'ينتظره شخصان من جانبكم وفريق المشروع',
    few: 'ينتظره {count} أشخاص من جانبكم وفريق المشروع',
    many: 'ينتظره {count} شخصًا من جانبكم وفريق المشروع',
    other: 'ينتظره {count} شخص من جانبكم وفريق المشروع',
  }),
  chooseApproach: 'الاختيار',
  answerDelivery: 'الإجابة',
  fromEarlier: 'من مشاريع سابقة',
  sentence: {
    none: 'لا شيء ينتظرك اليوم في أيٍّ من مشاريعك.',
    onOne: plural({
      one: 'ينتظرك اليوم أمر واحد في {project}.',
      two: 'ينتظرك اليوم أمران في مشروع واحد هو {project}.',
      few: 'تنتظرك اليوم {count} أمور في مشروع واحد هو {project}.',
      many: 'ينتظرك اليوم {count} أمرًا في مشروع واحد هو {project}.',
      other: 'ينتظرك اليوم {count} أمر في مشروع واحد هو {project}.',
    }),
    onSome: plural({
      one: 'ينتظرك اليوم أمر واحد في {some} من أصل {total}.',
      two: 'ينتظرك اليوم أمران في {some} من أصل {total}.',
      few: 'تنتظرك اليوم {count} أمور في {some} من أصل {total}.',
      many: 'ينتظرك اليوم {count} أمرًا في {some} من أصل {total}.',
      other: 'ينتظرك اليوم {count} أمر في {some} من أصل {total}.',
    }),
    onAll: plural({
      one: 'ينتظرك اليوم أمر واحد في مشاريعك كلها.',
      two: 'ينتظرك اليوم أمران في مشاريعك كلها.',
      few: 'تنتظرك اليوم {count} أمور في مشاريعك كلها.',
      many: 'ينتظرك اليوم {count} أمرًا في مشاريعك كلها.',
      other: 'ينتظرك اليوم {count} أمر في مشاريعك كلها.',
    }),
    total: plural({ one: 'مشروع واحد', two: 'مشروعين', few: '{count} مشاريع', many: '{count} مشروعًا', other: '{count} مشروع' }),
  },
};
