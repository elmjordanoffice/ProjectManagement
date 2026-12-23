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
  named: '«{name}»',
  sentence: '{name} في {date} إذا سار باقي العمل وفق الخطة{distance}.',
  paceSentence: 'وبالوتيرة الحالية في {date}{distance}.',
  theFinish: 'نهاية العمل',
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
    again: {
      after: plural({ one: '، بعده بيوم واحد', two: '، بعده بيومين', few: '، بعده بـ{count} أيام', many: '، بعده بـ{count} يومًا', other: '، بعده بـ{count} يوم' }),
      before: plural({ one: '، قبله بيوم واحد', two: '، قبله بيومين', few: '، قبله بـ{count} أيام', many: '، قبله بـ{count} يومًا', other: '، قبله بـ{count} يوم' }),
      on: '، وهو موعد العقد',
    },
  },
  finished: 'انتهى في {date}{distance}',
  accepted: 'وقُبل في {date}.',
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
    held_before_today: 'يثبّته الجدول الزمني على يوم مضى، فلا يمكن إعطاء موعد.',
  },
  drawn: {
    restToPlan: 'يظهر كل مَعلَم مفتوح في اليوم المتوقَّع له إذا سار باقي العمل وفق الخطة.',
    withPace: 'يظهر كل مَعلَم مفتوح في اليوم المتوقَّع له إذا سار باقي العمل وفق الخطة، ومَعلَم الإصدار بالوتيرة الحالية.',
  },
  due: 'الاستحقاق {date}',
  dueTwo: 'الاستحقاق {first} أو {second}؛ وفي العقد موعدان',
  twoDays: '{first} أو {second}',
  withSource: '{date} ({source})',
  missed: plural({ zero: 'لم يفت أي موعد في العقد', one: 'فات موعد واحد في العقد', two: 'فات موعدان في العقد', few: 'فاتت {count} مواعيد في العقد', many: 'فات {count} موعدًا في العقد', other: 'فات {count} موعد في العقد' }),
  metLate: plural({
    zero: 'لم يُنجَز أي عمل بعد فوات موعده في العقد',
    one: 'موعد واحد في العقد أُنجز عمله بعد فواته',
    two: 'موعدان في العقد أُنجز عملهما بعد فواتهما',
    few: '{count} مواعيد في العقد أُنجز عملها بعد فواتها',
    many: '{count} موعدًا في العقد أُنجز عملها بعد فواتها',
    other: '{count} موعد في العقد أُنجز عملها بعد فواتها',
  }),
  expectedMissed: plural({
    zero: 'لا يُتوقَّع أن يفوت أي موعد في العقد',
    one: 'يُتوقَّع أن يفوت موعد واحد في العقد',
    two: 'يُتوقَّع أن يفوت موعدان في العقد',
    few: 'يُتوقَّع أن تفوت {count} مواعيد في العقد',
    many: 'يُتوقَّع أن يفوت {count} موعدًا في العقد',
    other: 'يُتوقَّع أن يفوت {count} موعد في العقد',
  }),
};
