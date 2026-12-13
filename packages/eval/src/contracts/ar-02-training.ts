/**
 * Fictional. A short contract for a classroom training programme for a government body's staff
 * (Arabic, Word with automatic Arabic-Indic numbering). Deliberate issues: the training is in
 * person but nothing says who provides the venue; the first instalment depends on approving the
 * training plan, yet no approval period or criteria are given; trainers may be replaced "when
 * necessary" by others with "similar qualifications", with no say for the client.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'ar-02-training',
  sector: 'Staff training',
  language: 'ar',
  documents: [
    {
      kind: 'contract',
      title: 'عقد تقديم برنامج تدريبي في إدارة المشاريع',
      format: 'docx',
      blocks: [
        { title: 'عقد تقديم برنامج تدريبي في إدارة المشاريع' },
        { p: 'أُبرم هذا العقد في ١٠ يناير ٢٠٢٧ بين هيئة الواحة للنقل العام، ويُشار إليها فيما بعد باسم «الطرف الأول»، ومعهد آفاق المعرفة للتدريب، ويُشار إليه فيما بعد باسم «الطرف الثاني»، واتفق الطرفان على ما يأتي:' },
        { section: 'موضوع العقد', num: true },
        { ref: '١-١', clause: 'يقدّم الطرف الثاني برنامجاً تدريبياً حضورياً في إدارة المشاريع لستين (٦٠) موظفاً من موظفي الطرف الأول في مدينة الواحة، على ثلاث مجموعات، مدة كل منها خمسة (٥) أيام تدريبية بواقع ست (٦) ساعات يومياً.' },
        { ref: '١-٢', clause: 'يشمل البرنامج اختباراً تجريبياً في نهاية كل مجموعة، ولا يشمل رسوم التسجيل في أي اختبار مهني خارجي.' },
        { section: 'المخرجات والمواعيد', num: true },
        { ref: '٢-١', clause: 'يقدّم الطرف الثاني الخطة التدريبية التفصيلية في موعد أقصاه ٣١ يناير ٢٠٢٧، متضمنةً محاور البرنامج وجدوله الزمني وأسماء المدربين وسيرهم الذاتية.' },
        { ref: '٢-٢', clause: 'تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧، وتُنفّذ المجموعتان الثانية والثالثة وفق الجدول الوارد في الخطة التدريبية، على أن تنتهي جميع المجموعات في موعد أقصاه ٣٠ مايو ٢٠٢٧.' },
        { ref: '٢-٣', clause: 'يسلّم الطرف الثاني كل متدرب نسخة مطبوعة وأخرى إلكترونية من المادة التدريبية في اليوم الأول من مجموعته.' },
        { ref: '٢-٤', clause: 'يسلّم الطرف الثاني تقرير حضور عن كل مجموعة خلال سبعة (٧) أيام من انتهائها، يبيّن نسب الحضور ونتائج الاختبار التجريبي وتقييم المتدربين للبرنامج.' },
        { ref: '٢-٥', clause: 'يُصدر الطرف الثاني شهادة إتمام لكل متدرب حضر ما لا يقل عن ٨٠٪ من ساعات البرنامج.' },
        { section: 'التزامات الطرف الأول', num: true },
        { ref: '٣-١', clause: 'يرشّح الطرف الأول المتدربين، ويرسل قوائم بأسمائهم إلى الطرف الثاني قبل بدء كل مجموعة بعشرة (١٠) أيام على الأقل.' },
        { section: 'قيمة العقد وطريقة الدفع', num: true },
        { ref: '٤-١', clause: 'قيمة العقد الإجمالية ثلاثمئة وستون ألف (٣٦٠٬٠٠٠) ريال سعودي، شاملة ضريبة القيمة المضافة.' },
        { ref: '٤-٢', clause: 'يصرف الطرف الأول ٤٠٪ من قيمة العقد بعد اعتماده الخطة التدريبية.' },
        { ref: '٤-٣', clause: 'يصرف الطرف الأول ٦٠٪ من قيمة العقد بعد انتهاء المجموعات الثلاث وتسلّمه تقارير الحضور وشهادات الإتمام.' },
        { ref: '٤-٤', clause: 'تُصرف كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ استلام الطرف الأول الفاتورة.' },
        { section: 'أحكام عامة', num: true },
        { ref: '٥-١', clause: 'يجوز للطرف الثاني عند الضرورة استبدال أي من المدربين الواردة أسماؤهم في الخطة التدريبية بمدرب آخر ذي مؤهلات مماثلة.' },
        { ref: '٥-٢', clause: 'إذا تأخر الطرف الثاني في بدء أي مجموعة عن موعدها المحدد، يُحسم من مستحقاته ١٪ من قيمة العقد عن كل يوم تأخير، بحد أقصى ١٠٪ من قيمة العقد.' },
        { ref: '٥-٣', clause: 'يحافظ الطرف الثاني على سرية بيانات المتدربين ونتائجهم، ولا يستخدمها في غير أغراض هذا العقد.' },
        { ref: '٥-٤', clause: 'يجوز لأي من الطرفين إنهاء العقد بإشعار كتابي قبل ثلاثين (٣٠) يوماً، ويستحق الطرف الثاني في هذه الحالة قيمة المجموعات المنفذة فعلاً.' },
        { p: 'وقّع الطرفان هذا العقد من نسختين أصليتين، تسلّم كل منهما نسخة للعمل بموجبها.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'هيئة الواحة للنقل العام', side: 'client' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'party', fields: { name: 'معهد آفاق المعرفة للتدريب', side: 'supplier' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'scope', fields: { statement: 'برنامج تدريبي حضوري في إدارة المشاريع', boundary: 'included' }, cites: ['١-١'] },
      { kind: 'scope', fields: { statement: 'اختبار تجريبي في نهاية كل مجموعة', boundary: 'included' }, cites: ['١-٢'] },
      { kind: 'scope', fields: { statement: 'رسوم التسجيل في أي اختبار مهني خارجي', boundary: 'excluded' }, cites: ['١-٢'] },

      { kind: 'deliverable', fields: { title: 'الخطة التدريبية التفصيلية', dueDate: '2027-01-31' }, cites: ['٢-١'] },
      { kind: 'deliverable', fields: { title: 'المادة التدريبية', dueDate: null }, cites: ['٢-٣'] },
      { kind: 'deliverable', fields: { title: 'تقرير حضور عن كل مجموعة', dueDate: null }, cites: ['٢-٤'] },
      { kind: 'deliverable', fields: { title: 'شهادة إتمام', dueDate: null }, cites: ['٢-٥'] },

      { kind: 'milestone', fields: { title: 'بدء المجموعة الأولى', date: '2027-03-07' }, cites: ['٢-٢'] },
      { kind: 'milestone', fields: { title: 'انتهاء جميع المجموعات', date: '2027-05-30' }, cites: ['٢-٢'] },

      { kind: 'acceptance_criterion', fields: { criterion: 'حضور ما لا يقل عن ٨٠٪ من ساعات البرنامج' }, cites: ['٢-٥'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'اعتماد الخطة التدريبية', percentage: 40 }, cites: ['٤-٢'] },
      { kind: 'payment_term', fields: { trigger: 'انتهاء المجموعات الثلاث، تقارير الحضور، شهادات الإتمام', percentage: 60 }, cites: ['٤-٣'] },
      { kind: 'payment_term', fields: { trigger: 'استلام الفاتورة', daysToPay: 30 }, cites: ['٤-٤'] },
      { kind: 'payment_term', fields: { trigger: 'إنهاء العقد، قيمة المجموعات المنفذة' }, cites: ['٥-٤'], optional: true },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 1, ratePer: 'day', rateBase: 'قيمة العقد', capPercent: 10 }, cites: ['٥-٢'] },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'ترشيح المتدربين، قوائم بأسمائهم', noticeDays: 10 }, cites: ['٣-١'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'اعتماد الخطة التدريبية' }, cites: ['٤-٢'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', description: 'تقرير حضور عن كل مجموعة' }, cites: ['٢-٤'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['٥-٣'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 30 }, cites: ['٥-٤'] },
    ],
    findings: [
      { kind: 'gap', cites: ['١-١'], about: 'The training is held in person in the city, but nothing says who provides the venue, halls or equipment.' },
      { kind: 'gap', cites: ['٢-١', '٤-٢'], about: 'The first instalment depends on approving the training plan, but no approval period, approver or criteria are given.' },
      { kind: 'ambiguity', cites: ['٥-١'], about: 'Trainers may be replaced "when necessary" by others with "similar qualifications", without saying who judges this or whether the client must agree.' },
    ],
  },
};
