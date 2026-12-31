import type { Plural } from '../format';
import type { feelEn } from './feelEn';

const plural = (p: Plural): Plural => p;

/** The same words in Arabic. */
export const feelAr: typeof feelEn = {
  signOutOwed: 'لا يوجد اتصال. أُزيلت الصفحات المحفوظة على هذا الجهاز، ويكتمل تسجيل الخروج عند عودة الاتصال.',
  saving: 'يُحفظ الآن',
  undone: 'تم التراجع: {words}',
  redone: 'أُعيد: {words}',
  lastChangeOn: 'آخر تغيير كان في «{page}».',
  lastChangeElsewhere: 'آخر تغيير كان في صفحة أخرى.',
  undoIt: 'التراجع عنه',
  planning: 'تُحسب الخطة الآن',
  phaseMoves: 'تتحرك المرحلة مع مهامها',
  sprintMoves: 'مواعيدها من دورتها',
  keysStart: 'نقل البداية يوم عمل واحدًا',
  keysEnd: 'نقل النهاية يوم عمل واحدًا',
  showAll: 'عرض الكل',
  showLess: 'عرض أقل',
  showing: 'ما يظهر',
  showingDone: 'تم',
  narrowBy: 'حسب الشخص أو المرحلة أو الموعد',
  waitsForIt: '{name} بانتظار هذا العمل.',
  startsWithMore: plural({
    one: 'يمكن أن تبدأ بعدها {name}، حين ينتهي عمل آخر أيضًا.',
    two: 'يمكن أن تبدأ بعدها {name}، حين ينتهي عملان آخران أيضًا.',
    few: 'يمكن أن تبدأ بعدها {name}، حين تنتهي {count} أعمال أخرى أيضًا.',
    many: 'يمكن أن تبدأ بعدها {name}، حين ينتهي {count} عملًا آخر أيضًا.',
    other: 'يمكن أن تبدأ بعدها {name}، حين ينتهي {count} عمل آخر أيضًا.',
  }),
  newVersion: 'صدر إصدار جديد من «المدير»',
  newVersionBody: 'يلزم تحميل التطبيق من جديد لفتح هذا الجزء.',
  stillSending: 'لا يزال هناك ما يُرسل، وتحميل التطبيق قبل اكتماله يقطع الإرسال.',
  notKept: 'ما أُدخل ولم يُحفظ يضيع عند ذلك.',
  bothLost: 'تحميل التطبيق الآن يقطع ما لم يكتمل إرساله، ويضيع معه ما أُدخل ولم يُحفظ.',
  loadAgain: 'تحميل التطبيق من جديد',
  slowPart: 'يستغرق هذا وقتًا أطول من المعتاد',
  slowPartBody: 'الاتصال بطيء. يُفتح تلقائيًا فور وصوله.',
};
