import type { reportHomeEn } from './reportHomeEn';

/** Report's home in Arabic: the same shape as `reportHomeEn.ts`. */
export const reportHomeAr: typeof reportHomeEn = {
  sees: {
    since: 'هكذا تظهر الحالة لـ{name} منذ {date}.',
    as: 'الحالة التي تظهر لـ{name} منذ {date}: «{status}».',
    worse: 'اعتبارًا من {date} تصبح الحالة «{status}» ما لم {conditions}.',
    better: 'اعتبارًا من {date} تصبح الحالة «{status}».',
    none: 'لا حالة تظهر لـ{name} بعد.',
    noneAlone: 'لا حالة للمشروع بعد.',
    joins: 'وينضم المال والعمل إلى الخط أدناه بعد إعداد الجدول الزمني والميزانية.',
  },
  undated: 'لا التزام بموعد محدد بعد',
  undatedNote: 'بعد تأكيد موعد التشغيل في العقد يُرسم هنا مع الوقت المتبقي.',
  written: 'موعد العقد {date}',
  writtenNote: 'بعد تأكيده يُرسم هنا الوقت المتبقي.',
  write: 'كتابة تقرير',
  latest: 'قراءة أحدث تقرير',
  since: 'منذ {date}',
  asks: {
    title: { zero: 'لا قرار بانتظار {name}', one: 'قرار واحد بانتظار {name}', two: 'قراران بانتظار {name}', few: '{count} قرارات بانتظار {name}', many: '{count} قرارًا بانتظار {name}', other: '{count} قرار بانتظار {name}' },
    alone: { zero: 'لا قرار بانتظار الراعي', one: 'قرار واحد بانتظار الراعي', two: 'قراران بانتظار الراعي', few: '{count} قرارات بانتظار الراعي', many: '{count} قرارًا بانتظار الراعي', other: '{count} قرار بانتظار الراعي' },
    open: 'فتح القرارات',
    name: 'القرارات التي بانتظار الراعي',
  },
  open: { reports: 'فتح التقارير', health: 'فتح صحة المشروع', stages: 'فتح المراحل' },
  key: { late: 'لم يتحقق', risk: 'للمتابعة', done: 'سليم', none: 'لا بيانات' },
  stands: 'وضع المشروع',
  given: {
    to: { zero: 'سُلِّم أحدثها إلى {party} في {date}.', one: 'سُلِّم إلى {party} في {date}.', two: 'سُلِّم أحدثهما إلى {party} في {date}.', few: 'سُلِّم أحدثها إلى {party} في {date}.', many: 'سُلِّم أحدثها إلى {party} في {date}.', other: 'سُلِّم أحدثها إلى {party} في {date}.' },
    on: { zero: 'سُلِّم أحدثها في {date}.', one: 'سُلِّم في {date}.', two: 'سُلِّم أحدثهما في {date}.', few: 'سُلِّم أحدثها في {date}.', many: 'سُلِّم أحدثها في {date}.', other: 'سُلِّم أحدثها في {date}.' },
  },
  missing: { title: 'ما لم يكتمل بعد في مرحلة {stage}', none: 'اكتمل كل ما تحتاجه مرحلة {stage}' },
  sums: {
    title: 'الحساب',
    pace: 'الميزانية مضروبة في ما أُنفق، ومقسومة على قيمة ذلك العمل فيها. التكاليف مُدخلة حتى {date}.',
    plan: 'الميزانية ومعها ما أُنفق، ناقصًا قيمة ذلك العمل فيها. التكاليف مُدخلة حتى {date}.',
    work: 'يُحسب كل عمل بما خُصص له في الميزانية، بقدر ما أُنجز منه.',
  },
  foot: { schedule: 'الجدول الزمني', budget: 'الميزانية', communication: 'خطة التواصل' },
};
