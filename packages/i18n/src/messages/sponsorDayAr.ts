import type { Plural } from '../format';
import type { sponsorDayEn } from './sponsorDayEn';

const plural = (p: Plural): Plural => p;

/** The sponsor's Today, in Arabic: exactly the shape of `sponsorDayEn.ts`. A decision goes to «إدارة المشروع», never to a Latin name inside the sentence. */
export const sponsorDayAr: typeof sponsorDayEn = {
  manager: 'إدارة المشروع',
  by: 'بحلول {date}',
  needed: 'كان مطلوبًا بحلول {date}',
  answer: 'قرارك',
  left: plural({ one: 'يوم واحد متبقٍّ لقرارك', two: 'يومان متبقيان لقرارك', few: 'أيام متبقية لقرارك', many: 'يومًا متبقيًا لقرارك', other: 'يوم متبقٍّ لقرارك' }),
  over: plural({ one: 'مضى يوم على موعد قرارك', two: 'مضى يومان على موعد قرارك', few: 'أيام مضت على موعد قرارك', many: 'يومًا مضى على موعد قرارك', other: 'يوم مضى على موعد قرارك' }),
  isToday: 'قرارك مطلوب اليوم',
  undated: 'قرار بانتظارك',
  isIn: 'وصل قرارك',
  decide: 'اتخاذ القرار',
  decided: 'ما قررته',
  options: { approve: 'اعتماد', decline: 'رفض', take_on: 'أتولّى الأمر', back_to_project: 'إعادته إلى المشروع' },
  given: { approve: 'اعتُمد', decline: 'رُفض', take_on: 'الأمر لديك', back_to_project: 'أُعيد إلى المشروع' },
  missed: 'كان موعد {name} في {date}، ولم يكتمل',
  reminded: 'تذكير في {date}',
  sent: '{answer}، وأُرسل إلى {name}',
  reason: 'سبب القرار، في سطر واحد',
  reasonToo: 'إضافة ملاحظة (اختيارية)',
  guidance: 'التوجيه، في سطر واحد',
  notYet: { reason: 'السبب مطلوب أولًا', guidance: 'التوجيه مطلوب أولًا' },
  send: 'إرساله إلى {name}',
  about: '{act}: {question}',
  ask: 'طرح سؤال أولًا',
  status: { title: 'الحالة', ended: 'كيف انتهى المشروع', how: 'كيف عرفنا ذلك', report: 'آخر تقرير' },
  know: { why: 'سبب الحالة: {status}', whyNone: 'سبب عدم وجود حالة بعد', nothing: 'لا يُحتسب عليه شيء اليوم', theirs: 'يطّلع فريق المشروع على أسباب هذه الحالة', from: 'من مواعيد المشروع وتكاليفه وسجلاته. ولا يظهر هنا ما قاله أي شخص عن عمله.' },
  dates: { title: 'مواعيد العقد الأخرى', all: 'كل المواعيد', plan: 'إذا سار باقي العمل وفق الخطة', pace: 'بالوتيرة الحالية' },
  worse: { title: 'ما قد يزيد الأمر سوءًا', nothing: 'لا خطة للتعامل معه بعد', noOwner: 'لا مسؤول عن متابعته بعد', review: 'موعد مراجعته {date}', all: 'كل المخاطر ({count})' },
  since: { title: 'منذ آخر زيارة', all: 'كل ما تغيّر' },
  others: {
    title: plural({ one: 'مشروعك الآخر', two: 'مشروعاك الآخران', few: 'مشاريعك الـ{count} الأخرى', other: 'مشاريعك الـ{count} الأخرى' }),
    waiting: plural({ one: 'أمر واحد بحاجة إليك', two: 'أمران بحاجة إليك', few: '{count} أمور بحاجة إليك', many: '{count} أمرًا بحاجة إليك', other: '{count} أمر بحاجة إليك' }),
  },
  preview: { inert: 'أزرار هذه الصفحة تخص الراعي، ولا تعمل هنا.', none: 'لا راعي للمشروع بعد', invite: 'دعوة الراعي' },
};
