import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today for someone on the team, in Arabic, with exactly the shape of `mineDayEn.ts`. The one who manages the project is
 * «إدارة المشروع» where the name is in Latin letters, and an Arabic name stands only after a preposition; what someone else has to do «يُسجَّل» or «يصل», and never takes a gender.
 */
export const mineDayAr = {
  lead: {
    asked: { one: 'سؤال موجّه إليك', two: 'عن إحدى مهامك' },
    mayMiss: { one: 'إحدى مهامك', two: 'قد تفوّت موعدها' },
    next: { one: 'مهمتك التالية', two: 'موعدها {date}' },
  },
  manager: 'إدارة المشروع',
  asked: { today: 'سؤال من {name} اليوم', on: 'سؤال من {name} في {date}' },
  said: {
    percent: 'اكتمل {percent}',
    level: 'آخر تقدير منك في {date}: {level}',
    levelToday: 'تقديرك اليوم: {level}',
    day: 'الموعد الذي ذكرته في {date}: {day}',
    dayToday: '{day}، سُجّل اليوم',
    done: 'أُنجزت، حسب ما سُجّل اليوم',
  },
  ask: {
    when: 'متى تنتهي المهمة؟',
    holds: 'هل تنتهي بحلول {date}؟',
    dayOf: 'يوم الإنجاز',
    later: 'يوم لاحق',
    another: 'يوم آخر',
    itsDone: 'أُنجزت',
    noDay: 'لا حاجة إلى موعد.',
    far: 'كم اكتمل منها؟',
    done: 'أُنجزت',
    change: 'تغيير',
    help: 'ما الذي قد يساعد؟',
    helps: 'ما الذي قد يساعد؟',
    send: 'إرسال الإجابة إلى {name}',
    sendManager: 'إرسال الإجابة إلى إدارة المشروع',
    sayDone: 'تأكيد الإنجاز',
    needDay: 'يلزم اختيار اليوم أولًا',
    needLevel: 'يلزم اختيار مدى الثقة أولًا',
    sees: 'تظهر الإجابة لدى {name} وفي الفريق، ولا تظهر للراعي ولا للعميل.',
    seesManager: 'تظهر الإجابة لإدارة المشروع والفريق، ولا تظهر للراعي ولا للعميل.',
  },
  told: {
    has: 'وصلت إجابتك إلى {name}',
    hasManager: 'وصلت إجابتك إلى إدارة المشروع',
    knows: 'وصل خبر الإنجاز إلى {name}',
    knowsManager: 'وصل خبر الإنجاز إلى إدارة المشروع',
    again: 'تغيير الإجابة',
    yourDay: 'اليوم الذي ذكرته',
    then: 'يمكن أن تبدأ بعدها',
    thenOnce: 'يمكن أن تبدأ بعدها، حين تنتهي أيضًا {names}',
    thenOnceAll: 'يمكن أن تبدأ بعدها، حين تنتهي أيضًا {names}',
    once: 'بعد انتهاء {names} أيضًا',
    onceAll: 'بعد انتهاء {names} أيضًا',
    next: 'يمكن أن تبدأ بعدها {name}.',
    nextOnce: 'يمكن أن تبدأ بعدها {name}، حين تنتهي أيضًا {names}.',
    nextOnceAll: 'يمكن أن تبدأ بعدها {name}، حين تنتهي أيضًا {names}.',
  },
  behind: {
    count: plural({ zero: 'لا التزامات تنتظر هذه المهمة', one: 'التزام واحد ينتظر هذه المهمة', two: 'التزامان ينتظران هذه المهمة', few: '{count} التزامات تنتظر هذه المهمة', many: '{count} التزامًا ينتظر هذه المهمة', other: '{count} التزام ينتظر هذه المهمة' }),
    more: plural({ one: 'التزام آخر', two: 'التزامان آخران', few: '{count} التزامات أخرى', many: '{count} التزامًا آخر', other: '{count} التزام آخر' }),
    follows: plural({ one: 'يبدأ بعدها', two: 'يبدآن بعدها', other: 'تبدأ بعدها' }),
    alone: plural({ one: 'و{count} ينتظر هذه المهمة وحدها', two: 'واثنان ينتظران هذه المهمة وحدها', other: 'و{count} تنتظر هذه المهمة وحدها' }),
  },
  parts: { next: 'التالي لك', waits: 'ما ينتظره عملك' },
  all: plural({ one: 'مهمتك', two: 'مهمتاك', few: 'مهامك الـ{count}', many: 'مهامك الـ{count}', other: 'مهامك الـ{count}' }),
  allWaits: 'كل ما ينتظره',
  row: {
    owed: 'التزام تجاه {party}',
    owedClient: 'التزام تجاه العميل',
    both: 'يذكر العقد الموعدين.',
    ends: 'موعد الانتهاء في الخطة {date}',
    with: 'مع {names}',
    forYours: 'بانتظاره {name}',
    sayWhen: 'تحديد موعد إنجازها',
    asIs: 'تسجيل ما وصلت إليه',
    itsDate: 'موعدها',
  },
  otherProjects: plural({ one: 'مشروعك الآخر', two: 'مشروعاك الآخران', few: 'مشاريعك الـ{count} الأخرى', many: 'مشاريعك الـ{count} الأخرى', other: 'مشاريعك الـ{count} الأخرى' }),
};
