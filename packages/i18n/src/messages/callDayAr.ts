import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The brief for a call with the client, and the brief for any other meeting (docs/ui/house-style.md sections 7 and 20), in
 * Arabic, with exactly the shape of `callDayEn.ts`. The client is «العميل» wherever a sentence would need the gender of a
 * Latin name, and what is read out to them is in the plural of courtesy.
 */
export const callDayAr = {
  toAnswer: plural({ one: 'سؤال واحد بلا إجابة', two: 'سؤالان بلا إجابة', few: '{count} أسئلة بلا إجابة', many: '{count} سؤالًا بلا إجابة', other: '{count} سؤال بلا إجابة' }),
  allAnswered: 'أُجيب عنها كلها',
  copy: { act: 'نسخ كنص', done: 'تم النسخ' },
  print: 'طباعة',
  writeBack: plural({
    one: 'الإجابة وبنودها، مكتوبة إلى العميل.',
    two: 'الإجابتان وبنودهما، مكتوبة إلى العميل.',
    // The number is a word with its own article: «الإجابات الأربع».
    few: 'الإجابات {count} وبنودها، مكتوبة إلى العميل.',
    many: 'الإجابات الـ{count} وبنودها، مكتوبة إلى العميل.',
    other: 'الإجابات الـ{count} وبنودها، مكتوبة إلى العميل.',
  }),
  weOwe: 'ما علينا تجاه {party}',
  theyOwe: 'ما على {party} تجاهنا',
  all: 'كلها، وعددها {count}، حتى {date}',
  allUndated: 'كلها، وعددها {count}',
  contract: 'في العقد',
  agreed: 'وفق الاتفاق الأول',
  schedule: 'في الجدول الزمني',
  delivered: 'سُلِّم في {date}',
  deliveredBy: 'سُلِّم في {date}، والرد بحلول {by}',
  both: 'الموعدان كلاهما في العقد',
  recorded: 'سُجّل اليوم',
  neededBy: 'مطلوب بحلول {date}',
  or: '{date} أو {other}',
  questions: 'الأسئلة',
  answer: 'الإجابة: {answer}',
  alone: {
    review: 'إذا سأل العميل عن المراجعة',
    named: 'إذا سأل العميل عن {name}',
    aloud: plural({
      one: 'مراجعتكم يوم عمل واحد، وهو {from}{when}',
      two: 'مراجعتكم يوما عمل، من {from} إلى {to}{when}',
      few: 'مراجعتكم {count} أيام عمل، من {from} إلى {to}{when}',
      many: 'مراجعتكم {count} يوم عمل، من {from} إلى {to}{when}',
      other: 'مراجعتكم {count} يوم عمل، من {from} إلى {to}{when}',
    }),
    after: plural({ one: '، إذا انتهى ما يسبقها كما هو مخطط', two: '، إذا انتهت المهمتان كما هو مخطط', other: '، إذا انتهت كما هو مخطط كل المهام التي تسبقها، وعددها {count}' }),
    delivered: 'سُلِّم وينتظر رد العميل',
    asked: 'طُلب الرد في التطبيق',
    askedBy: 'طُلب الرد في التطبيق بحلول {date}',
    notAsked: 'لم يُطلب الرد في التطبيق بعد',
    sponsor: 'ما زال لدى الراعي',
    decide: 'القرار مطلوب بحلول {date}.',
    undated: 'القرار مطلوب، ولا يوم محدد له.',
    brings: 'يُرجع الموعد إلى {date}، إن سار الباقي حسب الخطة.',
    see: 'عرض ذلك في الخطة',
    nothing: 'لا شيء في المشروع يُتوقع أن يُسأل عنه.',
    topic: 'ترك اختيار الموضوع الصعب للنائب',
    whole: 'كل ما يخص هذا الاجتماع',
  },
  meeting: {
    name: 'إحاطة الاجتماع',
    asOf: 'الوضع كما هو في {date}',
    deliver: 'ما بقي تسليمه',
    teamOwes: 'عمل الفريق حتى {date}',
    teamWaits: 'ما ينتظره الفريق',
    asksUs: 'ما يطلبه العقد منا أيضًا',
    asksThem: 'ما يطلبه العقد من {party} أيضًا',
    stands: { ours: 'أين وصل عملنا', theirs: 'أين وصل عملهم', team: 'أين وصل عمل الفريق' },
    open: 'ما زال مفتوحًا',
    delete: 'حذف هذه الإحاطة',
    sure: 'لا يُحذف معها شيء آخر.',
    keep: 'الإبقاء عليها',
  },
};
