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
    leftAsked: plural({ one: 'يوم واحد متبقٍّ لمهمة بانتظار إجابتك', two: 'يومان متبقيان لمهمة بانتظار إجابتك', few: 'أيام متبقية لمهمة بانتظار إجابتك', many: 'يومًا متبقيًا لمهمة بانتظار إجابتك', other: 'يوم متبقٍّ لمهمة بانتظار إجابتك' }),
    askedToday: 'مهمة بانتظار إجابتك موعدها اليوم',
    leftUnsure: plural({ one: 'يوم واحد متبقٍّ لمهمة قد تفوّت موعدها', two: 'يومان متبقيان لمهمة قد تفوّت موعدها', few: 'أيام متبقية لمهمة قد تفوّت موعدها', many: 'يومًا متبقيًا لمهمة قد تفوّت موعدها', other: 'يوم متبقٍّ لمهمة قد تفوّت موعدها' }),
    unsureToday: 'مهمة موعدها اليوم وقد تفوّته',
    past: plural({ one: 'إحدى مهامك فات موعدها', two: 'اثنتان من مهامك فات موعدهما', other: 'من مهامك فات موعدها' }),
    allDone: plural({ one: 'أُنجزت مهمتك التي فات موعدها', two: 'أُنجزت مهمتاك اللتان فات موعدهما', few: 'أُنجزت {count} من مهامك فات موعدها', other: 'أُنجزت {count} من مهامك فات موعدها' }),
    next: { one: 'مهمتك التالية', two: 'موعدها {date}' },
  },
  manager: 'إدارة المشروع',
  asked: { today: 'سؤال من {name} اليوم', on: 'سؤال من {name} في {date}' },
  said: {
    percent: 'اكتمل {percent}',
    level: 'آخر تقدير منك في {date}: {level}',
    levelToday: 'تقديرك اليوم: {level}',
    levels: { sure: 'الموعد مؤكّد', likely: 'الموعد مرجّح', at_risk: 'الموعد معرّض للخطر', will_miss: 'لن تنتهي في موعدها' },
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
    far: 'كم اكتمل منها؟',
    done: 'أُنجزت',
    sayFar: 'نسبة الإنجاز',
    help: 'طلب مساعدة',
    helps: 'ما الذي قد يساعد؟',
    send: 'إرسال الإجابة إلى {name}',
    sendManager: 'إرسال الإجابة إلى إدارة المشروع',
    sayDone: 'تأكيد الإنجاز',
    needDay: 'يلزم اختيار التاريخ أولًا',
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
    next: 'يمكن أن تبدأ بعدها {name}.',
    nextOnce: 'يمكن أن تبدأ بعدها {name}، حين تنتهي أيضًا {names}.',
    nextOnceAll: 'يمكن أن تبدأ بعدها {name}، حين تنتهي أيضًا {names}.',
  },
  parts: { next: 'التالي لك', waits: 'ما ينتظره عملك', stands: 'وضع عملك', commitments: 'التزاماتك' },
  held: {
    count: plural({ one: 'التزام واحد {on}', two: 'التزامان {on}', few: 'التزامات {on}', many: 'التزامًا {on}', other: 'التزام {on}' }),
    on: plural({ one: 'بانتظار مهمتك التي فات موعدها', two: 'بانتظار مهمتيك اللتين فات موعدهما', few: 'بانتظار {count} من مهامك فات موعدها', other: 'بانتظار {count} من مهامك فات موعدها' }),
  },
  all: plural({ one: 'مهمتك', two: 'مهمتاك', few: 'مهامك الـ{count}', many: 'مهامك الـ{count}', other: 'مهامك الـ{count}' }),
  allWaits: 'كل ما ينتظره',
  row: {
    owed: 'التزام تجاه {party}',
    owedClient: 'التزام تجاه العميل',
    ends: 'موعد الانتهاء في الخطة {date}',
    with: 'مع {names}',
    yoursWaits: '{name} بانتظار',
    sayWhen: 'تحديد موعد إنجازها',
    asIs: 'تسجيل ما وصلت إليه',
    about: '{act}: {name}',
  },
  otherProjects: plural({ one: 'مشروعك الآخر', two: 'مشروعاك الآخران', few: 'مشاريعك الـ{count} الأخرى', many: 'مشاريعك الـ{count} الأخرى', other: 'مشاريعك الـ{count} الأخرى' }),
};
