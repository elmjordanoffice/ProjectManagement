import type { Plural } from '../format';
import type { finishEn } from './finishEn';

const plural = (p: Plural): Plural => p;

/** The same words in Arabic. A name stands before its date, so no verb has to agree with it. */
export const finishAr: typeof finishEn = {
  basis: { contract: 'موعد العقد', restToPlan: 'إذا سار باقي العمل وفق الخطة', atPace: 'بالوتيرة الحالية', finished: 'انتهى' },
  labelled: '{label}: {date}',
  restToPlan: '{date} إذا سار باقي العمل وفق الخطة',
  atPace: '{date} بالوتيرة الحالية',
  both: '{first}، أو {second}',
  distance: {
    after: plural({
      one: '، بعد موعد العقد{contract} بيوم واحد',
      two: '، بعد موعد العقد{contract} بيومين',
      few: '، بعد موعد العقد{contract} بـ{count} أيام',
      many: '، بعد موعد العقد{contract} بـ{count} يومًا',
      other: '، بعد موعد العقد{contract} بـ{count} يوم',
    }),
    before: plural({
      one: '، قبل موعد العقد{contract} بيوم واحد',
      two: '، قبل موعد العقد{contract} بيومين',
      few: '، قبل موعد العقد{contract} بـ{count} أيام',
      many: '، قبل موعد العقد{contract} بـ{count} يومًا',
      other: '، قبل موعد العقد{contract} بـ{count} يوم',
    }),
    on: '، وهو موعد العقد',
    contract: ' {date}',
  },
  finished: 'انتهى في {date}{distance}',
  accepted: 'وقُبل في {date}.',
  clientAccepted: 'قبله العميل في {date}.',
  delivered: {
    on: 'سُلِّم في {date}{after}',
    after: plural({ one: '، بعد موعده بيوم واحد', two: '، بعد موعده بيومين', few: '، بعد موعده بـ{count} أيام', many: '، بعد موعده بـ{count} يومًا', other: '، بعد موعده بـ{count} يوم' }),
    client: '{delivered}، وهو بانتظار العميل',
    party: '{delivered}، وهو بانتظار {party}',
    acceptance: '{delivered}، وهو بانتظار القبول',
    nobody: '{delivered}، ولم يُسجَّل منجزًا بعد',
    yours: '{delivered}. وهو بانتظار ردّك.',
    yoursBy: '{delivered}. وموعد ردّك أقصاه {day}.',
    yoursWasBy: '{delivered}. وكان موعد ردّك أقصاه {day}.',
  },
  done: 'أُنجز في {date}',
  doneNoDate: 'أُنجز',
  noDate: {
    no_baseline: 'لم يُحفظ خط الأساس بعد، فلا يمكن قياس الوتيرة.',
    too_early: 'من المبكر تحديد موعد بالوتيرة الحالية.',
    too_slow: 'بالوتيرة الحالية يستغرق العمل أكثر من خمسة أضعاف المدة المخطط لها، فلا يُعطى لها موعد.',
    no_schedule: 'لا توجد مهام في الجدول الزمني بعد، فلا يمكن إعطاء موعد.',
    unlinked: 'لا عمل يوصل إلى التشغيل بعد، فلا موعد له في الخطة.',
    held_before_today: 'يثبّته الجدول الزمني على يوم مضى، فلا يمكن إعطاء موعد.',
  },
  unlinked: {
    title: 'لا عمل يوصل إلى التشغيل بعد',
    contract: 'موعده في العقد {date}.',
    ends: 'ينتهي العمل في {date} إذا سار باقيه وفق الخطة.',
    act: 'اختيار ما ينتظره التشغيل',
    add: 'إضافة مهمة',
    wait: 'جعل التشغيل ينتظر: {name}',
    until: 'ما لم يسبقه شيء من العمل، لا يمكن للخطة أن تحدد متى يبدأ التشغيل.',
    it: 'لا عمل يوصل إليه بعد',
    actIt: 'اختيار ما ينتظره',
    waitIt: 'جعله ينتظر: {name}',
    named: 'لا عمل يوصل إلى {name} بعد',
    several: plural({ one: 'مَعلَم واحد في العقد لا عمل قبله بعد', two: 'مَعلَمان في العقد لا عمل قبلهما بعد', few: '{count} معالم في العقد لا عمل قبلها بعد', many: '{count} مَعلَمًا في العقد لا عمل قبلها بعد', other: '{count} مَعلَم في العقد لا عمل قبلها بعد' }),
    actSeveral: 'اختيار ما تنتظره',
    untilSeveral: 'ما لم يسبق المَعلَم شيء من العمل، لا يمكن للخطة أن تحدد متى يتحقق.',
  },
  due: 'الاستحقاق {date}',
  dueTwo: 'الاستحقاق {dates}؛ وفي العقد موعدان',
  withSource: '{date} ({source})',
};
