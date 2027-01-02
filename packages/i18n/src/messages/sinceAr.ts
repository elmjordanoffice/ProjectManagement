import type { Plural } from '../format';
import type { sinceEn } from './sinceEn';

const plural = (p: Plural): Plural => p;

/**
 * «منذ آخر زيارة لك» (docs/reports-and-sponsor.md section 13), in Arabic, with exactly the shape of
 * `sinceEn.ts`. No sentence takes a person as its subject: who made a change sits with its time in
 * the line beneath, so no verb has to agree with anyone. Counts take the plural forms of
 * packages/i18n, and a counted phrase stands on its own after a colon.
 */
export const sinceAr: typeof sinceEn = {
  title: 'منذ آخر زيارة لك',
  markAll: 'اطّلعتُ على الكل',
  firstVisit: 'لا شيء بعد. من الآن فصاعدًا تظهر هنا التغييرات بين زياراتك.',
  nothingNew: 'لم يتغيّر شيء منذ زيارتك الأخيرة.',
  olderNotListed: 'التغييرات الأقدم لا تظهر هنا.',
  earlierNotListed: plural({
    one: 'تغيير أقدم لا يظهر هنا، ويُمحى مع الباقي.',
    two: 'تغييران أقدم لا يظهران هنا، ويُمحيان مع الباقي.',
    few: 'تغييرات أقدم لا تظهر هنا: {count}. وتُمحى مع الباقي.',
    many: 'تغييرات أقدم لا تظهر هنا: {count}. وتُمحى مع الباقي.',
    other: 'تغييرات أقدم لا تظهر هنا: {count}. وتُمحى مع الباقي.',
  }),
  showEarlier: 'عرض التغييرات الأقدم',
  overdueSince: 'فات موعده منذ {date}',
  lines: {
    taskComment: 'تعليق جديد على «{task}».',
    comment: {
      status: 'تعليق جديد على الحالة.',
      risk: 'تعليق جديد على الخطر «{name}».',
      decision: 'تعليق جديد على القرار «{name}».',
      other: 'تعليق جديد على «{name}».',
    },
    reply: {
      status: 'ردّ على تعليقك بشأن الحالة.',
      risk: 'ردّ على تعليقك بشأن الخطر «{name}».',
      decision: 'ردّ على تعليقك بشأن القرار «{name}».',
      other: 'ردّ على تعليقك بشأن «{name}».',
    },
    checkin: {
      sure: 'بحسب المسؤول، موعد «{task}» مؤكد.',
      likely: 'بحسب المسؤول، موعد «{task}» مرجّح.',
      at_risk: 'بحسب المسؤول، موعد «{task}» معرّض للخطر.',
      will_miss: 'بحسب المسؤول، لن يُلتزم بموعد «{task}».',
    },
    taskChanged: 'ما تغيّر في «{task}»: {fields}.',
    taskMoved: {
      starts: 'أصبح موعد بدء «{task}» {date}',
      ends: 'أصبح موعد إنجاز «{task}» {date}',
      is: 'أصبح موعد «{task}» {date}',
      because: '، لأن موعد «{cause}» تغيّر',
      several: plural({
        one: 'مواعيد جديدة لمهمة واحدة من مهامك',
        two: 'مواعيد جديدة لمهمتين من مهامك',
        few: 'مواعيد جديدة لـ{count} مهام من مهامك',
        many: 'مواعيد جديدة لـ{count} مهمة من مهامك',
        other: 'مواعيد جديدة لـ{count} مهمة من مهامك',
      }),
      more: plural({ one: 'ومهمة أخرى', two: 'ومهمتان أخريان', few: 'و{count} مهام أخرى', many: 'و{count} مهمة أخرى', other: 'و{count} مهمة أخرى' }),
    },
    fields: { dates: 'التواريخ', duration: 'المدة', constraint: 'قاعدة التاريخ', deadline: 'الموعد النهائي', links: 'الروابط' },
    fieldsJoin: ' و',
    fieldsLast: ' و',
    milestoneDone: 'أُنجز المَعلَم «{task}».',
    overdue: 'كان موعد «{task}» في {date}، ولم يُنجَز بعد.',
    baseline: 'حُفظ خط الأساس.',
    baselineAgain: 'حُفظ خط الأساس مجددًا.',
    status: 'حالة المشروع الآن «{status}» منذ {date}.',
    statusNone: 'لم يعد شيء يُحتسب على المشروع، ولا حالة له بعد.',
    finishMoved: 'بالوتيرة الحالية، انتقل موعد الانتهاء من {before} إلى {likely}.',
    finishNow: 'بالوتيرة الحالية، موعد الانتهاء الآن {likely}.',
    finishedNoDate: 'انتهى المشروع.',
    note: 'ملاحظة جديدة بجانب الحالة: {body}',
    risk: { added: 'أُضيف خطر: «{risk}».', closed: 'أُغلق خطر: «{risk}».', changed: 'عُدِّل خطر: «{risk}».' },
    question: { decide: 'مطلوب منك قرار: {question}', approve: 'مطلوبة موافقتك: {question}', escalate: 'مطلوب منك تولّي الأمر: {question}' },
    answer: {
      approve: 'تمت الموافقة: {question}',
      decline: 'تم الرفض: {question}',
      take_on: 'يتولّاه الراعي: {question}',
      back_to_project: 'يعود إلى المشروع مع توجيه الراعي: {question}',
      decide: 'اتُّخذ القرار باختيار «{option}»: {question}',
      why: 'السبب: {reason}',
    },
    reportPrepared: 'أُعدّ التقرير «{title}».',
    reportScheduled: 'أُعدّ التقرير «{title}» في موعده المجدول.',
    shared: 'وصلك: «{title}».',
    budget: {
      costs: plural({
        one: 'تغيّرت التكاليف المسجّلة مرة واحدة، ومجموعها الآن {amount}.',
        two: 'تغيّرت التكاليف المسجّلة مرتين، ومجموعها الآن {amount}.',
        few: 'تغيّرت التكاليف المسجّلة {count} مرات، ومجموعها الآن {amount}.',
        many: 'تغيّرت التكاليف المسجّلة {count} مرة، ومجموعها الآن {amount}.',
        other: 'تغيّرت التكاليف المسجّلة {count} مرة، ومجموعها الآن {amount}.',
      }),
      lines: plural({
        one: 'تغيّرت بنود الميزانية مرة واحدة، والميزانية الآن {amount}.',
        two: 'تغيّرت بنود الميزانية مرتين، والميزانية الآن {amount}.',
        few: 'تغيّرت بنود الميزانية {count} مرات، والميزانية الآن {amount}.',
        many: 'تغيّرت بنود الميزانية {count} مرة، والميزانية الآن {amount}.',
        other: 'تغيّرت بنود الميزانية {count} مرة، والميزانية الآن {amount}.',
      }),
    },
    delivery: 'بانتظار ردّك: «{task}»، المُسلَّم في {date}.',
    deliveryDue: 'بانتظار ردّك بحلول {due}: «{task}»، المُسلَّم في {date}.',
  },
  moved: {
    plan: plural({
      one: 'منذ زيارتك الأخيرة في {date}: تغيير واحد على المعالم.',
      two: 'منذ زيارتك الأخيرة في {date}: تغييران على المعالم.',
      few: 'منذ زيارتك الأخيرة في {date}: {count} تغييرات على المعالم.',
      many: 'منذ زيارتك الأخيرة في {date}: {count} تغييرًا على المعالم.',
      other: 'منذ زيارتك الأخيرة في {date}: {count} تغيير على المعالم.',
    }),
    run: plural({
      one: 'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في {date}: التزام واحد.',
      two: 'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في {date}: التزامان.',
      few: 'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في {date}: {count} التزامات.',
      many: 'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في {date}: {count} التزامًا.',
      other: 'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في {date}: {count} التزام.',
    }),
  },
};
