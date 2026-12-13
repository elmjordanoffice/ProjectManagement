/**
 * Fictional. Organising an annual investment conference (Arabic, PDF, Western digits throughout,
 * clauses numbered "1-1"). Deliberate issues: the conference starts on 18 November 2027 in clause
 * 1-1 but is held on 25 November 2027 in clause 6-3; hospitality must be "befitting the conference's
 * standing", which leaves the catering level open.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'ar-03-events',
  sector: 'Conference and events',
  language: 'ar',
  documents: [
    {
      kind: 'contract',
      title: 'عقد تنظيم مؤتمر الواحة السنوي للاستثمار',
      format: 'pdf',
      header: 'مجلس الواحة للتنمية الاقتصادية · عقد تنظيم المؤتمر السنوي',
      blocks: [
        { title: 'عقد تنظيم مؤتمر الواحة السنوي للاستثمار 2027' },
        { p: 'أُبرم هذا العقد في 14 فبراير 2027 بين مجلس الواحة للتنمية الاقتصادية، ويُشار إليه فيما بعد باسم «الجهة»، وشركة منصة الحدث لتنظيم المؤتمرات والمعارض، ويُشار إليها فيما بعد باسم «المتعهد»، واتفق الطرفان على ما يأتي:' },
        { section: 'المادة 1: موضوع العقد' },
        { ref: '1-1', clause: 'يتولى المتعهد تنظيم مؤتمر الواحة السنوي للاستثمار وإدارته، ويُعقد المؤتمر في مدينة الواحة على مدى يومين ابتداءً من 18 نوفمبر 2027، بمشاركة لا تقل عن ثمانمئة (800) مشارك.' },
        { ref: '1-2', clause: 'يسري هذا العقد من تاريخ توقيعه حتى اعتماد الجهة للتقرير الختامي للمؤتمر.' },
        { section: 'المادة 2: مكان الانعقاد وتجهيزه' },
        { ref: '2-1', clause: 'يحجز المتعهد في أحد فنادق مدينة الواحة قاعة رئيسية تتسع لألف (1,000) شخص على الأقل، وثلاث قاعات للجلسات المصاحبة، بعد أن يعرض على الجهة خيارين على الأقل لتختار أحدهما.' },
        { ref: '2-2', clause: 'يقدّم المتعهد إلى الجهة تأكيداً كتابياً من الفندق بحجز القاعات في موعد أقصاه 15 أبريل 2027.' },
        { ref: '2-3', clause: 'يجهّز المتعهد القاعات بأنظمة الصوت والإضاءة والشاشات، ويوفّر الترجمة الفورية بين العربية والإنجليزية في جميع الجلسات.' },
        { section: 'المادة 3: التسجيل والضيافة' },
        { ref: '3-1', clause: 'يطوّر المتعهد منصة إلكترونية لتسجيل المشاركين باللغتين العربية والإنجليزية، ويطلقها في موعد أقصاه 1 يوليو 2027، على أن تتيح إصدار بطاقات الدخول إلكترونياً.' },
        { ref: '3-2', clause: 'يرفع المتعهد إلى الجهة تقريراً أسبوعياً بأعداد المسجلين، من تاريخ إطلاق المنصة حتى انعقاد المؤتمر.' },
        { ref: '3-3', clause: 'يقدّم المتعهد خدمات الضيافة طوال يومي المؤتمر بمستوى يليق بمكانته، وتشمل استراحتين وغداءً لجميع المشاركين في كل يوم.' },
        { ref: '3-4', clause: 'تتحمّل الجهة تكاليف سفر المتحدثين وإقامتهم، ولا تدخل هذه التكاليف ضمن نطاق عمل المتعهد.' },
        { section: 'المادة 4: التزامات الجهة' },
        { ref: '4-1', clause: 'تزوّد الجهة المتعهد بقائمة المتحدثين وبرنامج الجلسات المعتمد في موعد أقصاه 31 مايو 2027.' },
        { ref: '4-2', clause: 'تعتمد الجهة التصاميم والمواد المطبوعة أو تبدي ملاحظاتها عليها خلال خمسة (5) أيام عمل من استلامها.' },
        { ref: '4-3', clause: 'تعيّن الجهة ممثلاً عنها يتولى التنسيق مع المتعهد واتخاذ القرارات التشغيلية أثناء المؤتمر.' },
        { section: 'المادة 5: التقرير الختامي' },
        { ref: '5-1', clause: 'يسلّم المتعهد إلى الجهة تقريراً ختامياً خلال ثلاثين (30) يوماً من انتهاء المؤتمر، يتضمن أعداد الحضور الفعلية ونتائج استبانات الرضا وصور المؤتمر وتسجيلات الجلسات.' },
        { ref: '5-2', clause: 'تعتمد الجهة التقرير الختامي متى استوفى جميع العناصر الواردة في البند 5-1.' },
        { ref: '5-3', clause: 'تؤول إلى الجهة ملكية بيانات المسجلين وتسجيلات الجلسات، ويسلّمها المتعهد كاملة مع التقرير الختامي.' },
        { section: 'المادة 6: قيمة العقد والدفعات' },
        { ref: '6-1', clause: 'قيمة العقد الإجمالية مليون وثمانمئة ألف (1,800,000) ريال سعودي، شاملة ضريبة القيمة المضافة.' },
        { ref: '6-2', clause: 'تُصرف الدفعة الأولى، وقدرها 20% من قيمة العقد، عند تقديم تأكيد حجز القاعات.' },
        { ref: '6-3', clause: 'تُصرف الدفعة الثانية، وقدرها 50% من قيمة العقد، بعد إطلاق منصة التسجيل، وذلك قبل موعد انعقاد المؤتمر في 25 نوفمبر 2027 بثلاثين (30) يوماً على الأقل.' },
        { ref: '6-4', clause: 'تُصرف الدفعة الثالثة، وقدرها 30% من قيمة العقد، بعد اعتماد الجهة للتقرير الختامي.' },
        { ref: '6-5', clause: 'تصرف الجهة كل دفعة خلال خمسة وأربعين (45) يوماً من تاريخ استلام الفاتورة.' },
        { section: 'المادة 7: التأخير والإلغاء' },
        { ref: '7-1', clause: 'إذا تأخر المتعهد في تسليم أي من المخرجات المنصوص عليها في هذا العقد عن موعده، تُفرض عليه غرامة قدرها 0.5% من قيمة العقد عن كل يوم تأخير، بحد أقصى 10% من قيمة العقد.' },
        { ref: '7-2', clause: 'إذا ألغى المتعهد المؤتمر أو تعذّر انعقاده لسبب يعود إليه، يردّ إلى الجهة جميع ما تسلّمه من دفعات، وتُفرض عليه غرامة قدرها 15% من قيمة العقد.' },
        { ref: '7-3', clause: 'إذا ألغت الجهة المؤتمر قبل موعده بأقل من ستين (60) يوماً، تعوّض المتعهد عن التكاليف الفعلية التي تكبّدها ولا يمكن استردادها، بعد تقديم ما يثبتها.' },
        { section: 'المادة 8: السرية' },
        { ref: '8-1', clause: 'يحافظ المتعهد على سرية بيانات المشاركين المسجلين في المنصة، ولا يستخدمها في أي غرض تسويقي، ولا يفصح عنها لغير الجهة.' },
        { p: 'حُرّر هذا العقد من نسختين أصليتين، تسلّم كل طرف نسخة منه للعمل بموجبها.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'مجلس الواحة للتنمية الاقتصادية', side: 'client' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'party', fields: { name: 'شركة منصة الحدث لتنظيم المؤتمرات والمعارض', side: 'supplier' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'scope', fields: { statement: 'تنظيم مؤتمر الواحة السنوي للاستثمار وإدارته', boundary: 'included' }, cites: ['1-1'] },
      { kind: 'scope', fields: { statement: 'حجز قاعة رئيسية، ثلاث قاعات للجلسات المصاحبة', boundary: 'included' }, cites: ['2-1'] },
      { kind: 'scope', fields: { statement: 'تجهيز القاعات بأنظمة الصوت', boundary: 'included' }, cites: ['2-3'] },
      { kind: 'scope', fields: { statement: 'الترجمة الفورية بين العربية والإنجليزية', boundary: 'included' }, cites: ['2-3'], optional: true },
      { kind: 'scope', fields: { statement: 'خدمات الضيافة طوال يومي المؤتمر', boundary: 'included' }, cites: ['3-3'] },
      { kind: 'scope', fields: { statement: 'تكاليف سفر المتحدثين وإقامتهم', boundary: 'excluded' }, cites: ['3-4'] },

      { kind: 'deliverable', fields: { title: 'تأكيد كتابي بحجز القاعات', dueDate: '2027-04-15' }, cites: ['2-2'] },
      { kind: 'deliverable', fields: { title: 'منصة إلكترونية لتسجيل المشاركين', dueDate: '2027-07-01' }, cites: ['3-1'] },
      { kind: 'deliverable', fields: { title: 'التقرير الختامي', dueDate: null }, cites: ['5-1'] },
      { kind: 'deliverable', fields: { title: 'بيانات المسجلين، تسجيلات الجلسات' }, cites: ['5-3'], optional: true },

      { kind: 'acceptance_criterion', fields: { deliverable: 'التقرير الختامي', criterion: 'استوفى جميع العناصر الواردة' }, cites: ['5-2'] },

      { kind: 'milestone', fields: { title: 'انعقاد المؤتمر', date: '2027-11-18' }, cites: ['1-1'] },
      { kind: 'milestone', fields: { title: 'انعقاد المؤتمر', date: '2027-11-25' }, cites: ['6-3'] },
      { kind: 'milestone', fields: { title: 'إطلاق منصة التسجيل', date: '2027-07-01' }, cites: ['3-1'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'تقديم تأكيد حجز القاعات', percentage: 20 }, cites: ['6-2'] },
      { kind: 'payment_term', fields: { trigger: 'إطلاق منصة التسجيل', percentage: 50 }, cites: ['6-3'] },
      { kind: 'payment_term', fields: { trigger: 'اعتماد الجهة للتقرير الختامي', percentage: 30 }, cites: ['6-4'] },
      { kind: 'payment_term', fields: { trigger: 'استلام الفاتورة', daysToPay: 45 }, cites: ['6-5'] },
      { kind: 'payment_term', fields: { trigger: 'إلغاء الجهة المؤتمر، التكاليف الفعلية' }, cites: ['7-3'], optional: true },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 0.5, ratePer: 'day', rateBase: 'قيمة العقد', capPercent: 10 }, cites: ['7-1'] },
      { kind: 'penalty', fields: { ratePercent: 15, rateBase: 'قيمة العقد' }, cites: ['7-2'] },

      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', description: 'تقرير أسبوعي بأعداد المسجلين' }, cites: ['3-2'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'قائمة المتحدثين، برنامج الجلسات المعتمد' }, cites: ['4-1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'اعتماد التصاميم، المواد المطبوعة' }, cites: ['4-2'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'اختيار أحد الخيارين' }, cites: ['2-1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'تعيين ممثل للتنسيق مع المتعهد' }, cites: ['4-3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'تسليم بيانات المسجلين، تسجيلات الجلسات' }, cites: ['5-3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'ردّ جميع ما تسلّمه من دفعات' }, cites: ['7-2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['8-1'] },
    ],
    findings: [
      { kind: 'contradiction', cites: ['1-1', '6-3'], about: 'The conference starts on 18 November 2027 in clause 1-1 but is dated 25 November 2027 in clause 6-3, which also times the second payment.' },
      { kind: 'ambiguity', cites: ['3-3'], about: 'Hospitality must be "befitting the conference\'s standing", which leaves the catering level, and so its cost, open.', optional: true },
    ],
  },
};
