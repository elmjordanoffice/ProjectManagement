/**
 * Fictional. Operation and maintenance of the air-conditioning and cooling systems of a government
 * building complex (Arabic, PDF, Arabic-Indic digits). Deliberate issues: the emergency response
 * time is four hours in clause ١-٥ and two hours in clause ٤-١; repairs needing imported parts are
 * due only "as soon as possible"; monthly payment waits on an approval with no deadline.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'ar-01-maintenance',
  sector: 'HVAC operation and maintenance',
  language: 'ar',
  documents: [
    {
      kind: 'contract',
      title: 'عقد صيانة وتشغيل أنظمة التكييف والتبريد',
      format: 'pdf',
      header: 'هيئة تطوير الواحة · عقد صيانة وتشغيل أنظمة التكييف والتبريد',
      blocks: [
        { title: 'عقد صيانة وتشغيل أنظمة التكييف والتبريد' },
        { p: 'أُبرم هذا العقد في ١٥ فبراير ٢٠٢٧ بين هيئة تطوير الواحة، ويُشار إليها فيما بعد باسم «الجهة»، وشركة المدار المتقدمة للمقاولات الكهروميكانيكية، ويُشار إليها فيما بعد باسم «المقاول»، لتشغيل أنظمة التكييف والتبريد في مجمع المباني الحكومية بمدينة الواحة وصيانتها، وفق الشروط الآتية.' },
        { section: 'المادة ١: نطاق العمل' },
        { ref: '١-١', clause: 'يتولى المقاول تشغيل أنظمة التكييف والتبريد المركزية في مجمع المباني الحكومية بمدينة الواحة، المكوّن من ستة مبانٍ إدارية ومبنى للخدمات، وصيانتها صيانة وقائية وتصحيحية.' },
        { ref: '١-٢', clause: 'يشمل العمل المبردات المركزية ووحدات مناولة الهواء ووحدات الملف والمروحة وأبراج التبريد ومضخات المياه المبردة ولوحات التحكم التابعة لها.' },
        { ref: '١-٣', clause: 'يورّد المقاول قطع الغيار والمواد الاستهلاكية اللازمة للصيانة الوقائية، كالمرشحات والسيور ومواد التشحيم وغاز التبريد، وتُعدّ تكلفتها مشمولة في قيمة العقد.' },
        { ref: '١-٤', clause: 'لا يشمل نطاق العمل استبدال المبردات المركزية أو ضواغطها الرئيسية، ويُنفّذ ذلك عند الحاجة بأمر تغيير مستقل يتفق عليه الطرفان كتابةً.' },
        { ref: '١-٥', clause: 'يوفّر المقاول في الموقع طاقماً فنياً مقيماً لا يقل عن ثمانية (٨) فنيين ومهندس مشرف واحد طوال ساعات الدوام الرسمي من الأحد إلى الخميس، ويستجيب الطاقم لبلاغات الأعطال الطارئة خلال أربع (٤) ساعات من تلقيها.' },
        { section: 'المادة ٢: مدة العقد واستلام الموقع' },
        { ref: '٢-١', clause: 'تبدأ مدة هذا العقد في ١ مارس ٢٠٢٧، وهو تاريخ استلام الموقع، وتستمر سنتين ميلاديتين.' },
        { ref: '٢-٢', clause: 'تسلّم الجهة الموقع إلى المقاول بموجب محضر يوقّعه الطرفان، وتمكّن فنييه من دخول غرف المعدات وأسطح المباني على مدار الساعة.' },
        { ref: '٢-٣', clause: 'يقدّم المقاول إلى الجهة خلال خمسة عشر (١٥) يوماً من تاريخ استلام الموقع تقريراً بحصر المعدات وحالتها الفنية والأعطال القائمة فيها.' },
        { section: 'المادة ٣: الصيانة الوقائية' },
        { ref: '٣-١', clause: 'يقدّم المقاول جدول الصيانة الوقائية السنوي خلال ثلاثين (٣٠) يوماً من تاريخ استلام الموقع، ويحدّد فيه مواعيد الصيانة لكل معدة.' },
        { ref: '٣-٢', clause: 'تعتمد الجهة الجدول أو تبدي ملاحظاتها عليه خلال عشرة (١٠) أيام من استلامه، ولا يُعمل به قبل اعتماده.' },
        { ref: '٣-٣', clause: 'يُجري المقاول الصيانة الوقائية للمبردات وأبراج التبريد شهرياً، ولوحدات مناولة الهواء ووحدات الملف والمروحة كل ثلاثة أشهر، وفق الجدول المعتمد.' },
        { section: 'المادة ٤: الاستجابة للبلاغات' },
        { ref: '٤-١', clause: 'يستجيب المقاول لبلاغات الأعطال الطارئة خلال ساعتين من تلقيها، على مدار الساعة وطوال أيام الأسبوع. ويُقصد بالعطل الطارئ كل عطل يوقف التبريد عن مبنى كامل أو عن غرفة الخوادم.' },
        { ref: '٤-٢', clause: 'يستجيب المقاول للبلاغات غير الطارئة خلال أربع وعشرين (٢٤) ساعة، ويُنهي إصلاحها خلال ثلاثة (٣) أيام من تلقيها. أما الأعطال التي تتطلب قطع غيار غير متوفرة محلياً فيُنهي إصلاحها في أقرب وقت ممكن.' },
        { section: 'المادة ٥: التقارير' },
        { ref: '٥-١', clause: 'يرفع المقاول إلى الجهة تقريراً شهرياً خلال الأيام الخمسة الأولى من كل شهر ميلادي، يبيّن أعمال الصيانة المنفذة والبلاغات الواردة وأزمنة الاستجابة لها وقطع الغيار المستخدمة.' },
        { ref: '٥-٢', clause: 'يقدّم المقاول تقريراً فنياً عن كل عطل طارئ خلال ثمانٍ وأربعين (٤٨) ساعة من إصلاحه، يبيّن سببه والإجراءات المتخذة لمنع تكراره.' },
        { section: 'المادة ٦: قيمة العقد وطريقة الدفع' },
        { ref: '٦-١', clause: 'القيمة الإجمالية للعقد مليونان وأربعمئة ألف (٢٬٤٠٠٬٠٠٠) ريال سعودي، شاملة ضريبة القيمة المضافة.' },
        { ref: '٦-٢', clause: 'تُدفع قيمة العقد على أربع وعشرين (٢٤) دفعة شهرية متساوية، قيمة كل منها مئة ألف (١٠٠٬٠٠٠) ريال سعودي، بعد اعتماد الجهة للتقرير الشهري عن الشهر المعني.' },
        { ref: '٦-٣', clause: 'تصرف الجهة كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ تقديم المستخلص مستوفياً.' },
        { ref: '٦-٤', clause: 'تحتجز الجهة خمسة في المئة (٥٪) من قيمة كل دفعة ضماناً لحسن التنفيذ، وتصرفها للمقاول بعد انتهاء مدة العقد وتسليم الموقع بحالة تشغيلية سليمة.' },
        { section: 'المادة ٧: الغرامات' },
        { ref: '٧-١', clause: 'إذا تأخر المقاول في تنفيذ أي من أعمال الصيانة الوقائية عن موعدها في الجدول المعتمد، تُفرض عليه غرامة قدرها واحد في المئة (١٪) من قيمة الدفعة الشهرية عن كل يوم تأخير.' },
        { ref: '٧-٢', clause: 'إذا تأخر المقاول في الاستجابة لعطل طارئ عن المدة المحددة في هذا العقد، تُفرض عليه غرامة قدرها اثنان في المئة (٢٪) من قيمة الدفعة الشهرية عن كل حالة.' },
        { ref: '٧-٣', clause: 'لا يتجاوز مجموع الغرامات المفروضة على المقاول عشرة في المئة (١٠٪) من القيمة الإجمالية للعقد.' },
        { section: 'المادة ٨: التزامات الجهة' },
        { ref: '٨-١', clause: 'توفّر الجهة للمقاول في الموقع غرفة لتخزين قطع الغيار والأدوات، ومكتباً للمهندس المشرف.' },
        { ref: '٨-٢', clause: 'تتحمّل الجهة تكاليف الكهرباء والمياه اللازمة لتشغيل الأنظمة.' },
        { ref: '٨-٣', clause: 'تُخطر الجهة المقاول كتابياً بأي تغيير في ساعات الدوام أو في استخدام المباني يؤثر في تشغيل الأنظمة، قبل سبعة (٧) أيام على الأقل.' },
        { ref: '٨-٤', clause: 'تعيّن الجهة مشرفاً من منسوبيها لمتابعة تنفيذ العقد واعتماد التقارير الشهرية، وتُبلغ المقاول باسمه كتابياً.' },
        { section: 'المادة ٩: السلامة والسرية' },
        { ref: '٩-١', clause: 'يلتزم المقاول بتعليمات السلامة المعتمدة لدى الجهة، ويبلغها بأي حادث يقع في الموقع خلال أربع وعشرين (٢٤) ساعة من وقوعه.' },
        { ref: '٩-٢', clause: 'يحافظ المقاول وعاملوه على سرية المخططات والمعلومات التي يطّلعون عليها بحكم تنفيذ العقد، ولا يفصحون عنها لأي طرف آخر.' },
        { section: 'المادة ١٠: إنهاء العقد' },
        { ref: '١٠-١', clause: 'يحق للجهة إنهاء العقد إذا بلغ مجموع الغرامات الحد الأقصى المنصوص عليه في البند ٧-٣، بعد إشعار المقاول كتابياً قبل ثلاثين (٣٠) يوماً.' },
        { ref: '١٠-٢', clause: 'يسلّم المقاول إلى الجهة عند انتهاء العقد سجلات الصيانة وكتيبات التشغيل وكلمات مرور نظام إدارة المباني.' },
        { p: 'حُرّر هذا العقد من نسختين أصليتين، بيد كل طرف نسخة منه للعمل بموجبها.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'هيئة تطوير الواحة', side: 'client' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'party', fields: { name: 'شركة المدار المتقدمة للمقاولات الكهروميكانيكية', side: 'supplier' }, cites: ['~أُبرم هذا العقد'] },
      // What the agreement is for and when it starts: a reader might name it or leave it, so neither missed nor extra.
      { kind: 'agreement', fields: { startDate: '2027-03-01' }, cites: ['٢-١'], optional: true },
      { kind: 'scope', fields: { statement: 'تشغيل أنظمة التكييف المركزية في مجمع المباني الحكومية', boundary: 'included' }, cites: ['١-١', '١-٢'] },
      { kind: 'scope', fields: { statement: 'توريد قطع الغيار، المواد الاستهلاكية', boundary: 'included' }, cites: ['١-٣'] },
      { kind: 'scope', fields: { statement: 'استبدال المبردات المركزية أو ضواغطها الرئيسية', boundary: 'excluded' }, cites: ['١-٤'] },
      { kind: 'scope', fields: { statement: 'الصيانة الوقائية للمبردات وأبراج التبريد شهرياً', boundary: 'included' }, cites: ['٣-٣'], optional: true },

      { kind: 'deliverable', fields: { title: 'تقرير حصر المعدات', dueDate: null }, cites: ['٢-٣'] },
      { kind: 'deliverable', fields: { title: 'جدول الصيانة الوقائية السنوي', dueDate: null }, cites: ['٣-١'] },
      { kind: 'deliverable', fields: { title: 'تقرير شهري' }, cites: ['٥-١'], optional: true },
      { kind: 'deliverable', fields: { title: 'تقرير فني عن كل عطل طارئ' }, cites: ['٥-٢'], optional: true },
      { kind: 'deliverable', fields: { title: 'سجلات الصيانة، كتيبات التشغيل' }, cites: ['١٠-٢'], optional: true },

      { kind: 'milestone', fields: { title: 'بدء العقد، استلام الموقع', date: '2027-03-01' }, cites: ['٢-١'] },

      { kind: 'payment_term', fields: { trigger: 'اعتماد الجهة للتقرير الشهري', amount: 100000, currency: 'SAR' }, cites: ['٦-٢'] },
      { kind: 'payment_term', fields: { trigger: 'تقديم المستخلص مستوفياً', daysToPay: 30 }, cites: ['٦-٣'] },
      { kind: 'payment_term', fields: { trigger: 'انتهاء مدة العقد، تسليم الموقع', percentage: 5 }, cites: ['٦-٤'], optional: true },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 1, ratePer: 'day', rateBase: 'الدفعة الشهرية', capPercent: 10 }, cites: ['٧-١', '٧-٣'] },
      { kind: 'penalty', fields: { ratePercent: 2, ratePer: 'occurrence', rateBase: 'الدفعة الشهرية', capPercent: 10 }, cites: ['٧-٢', '٧-٣'] },

      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'طاقم فني مقيم' }, cites: ['١-٥'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'استجابة الأعطال الطارئة أربع ساعات' }, cites: ['١-٥'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'استجابة الأعطال الطارئة ساعتين' }, cites: ['٤-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'البلاغات غير الطارئة' }, cites: ['٤-٢'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'الصيانة الوقائية للمبردات وأبراج التبريد' }, cites: ['٣-٣'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'دخول غرف المعدات' }, cites: ['٢-٢'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'اعتماد الجدول، إبداء الملاحظات', noticeDays: 10 }, cites: ['٣-٢'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', description: 'تقرير شهري' }, cites: ['٥-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', description: 'تقرير فني عن كل عطل طارئ' }, cites: ['٥-٢'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'غرفة تخزين قطع الغيار' }, cites: ['٨-١'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'تكاليف الكهرباء والمياه' }, cites: ['٨-٢'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'notice', noticeDays: 7 }, cites: ['٨-٣'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'مشرف لمتابعة تنفيذ العقد' }, cites: ['٨-٤'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'حادث يقع في الموقع', noticeDays: null }, cites: ['٩-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['٩-٢'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'notice', noticeDays: 30 }, cites: ['١٠-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'سجلات الصيانة، كتيبات التشغيل، كلمات مرور' }, cites: ['١٠-٢'] },
    ],
    findings: [
      { kind: 'contradiction', cites: ['١-٥', '٤-١'], about: 'The emergency response time is four hours in clause 1-5 and two hours in clause 4-1, and the penalty in 7-2 depends on it.' },
      { kind: 'ambiguity', cites: ['٤-٢'], about: 'Repairs that need parts not available locally are due only "as soon as possible".' },
      { kind: 'gap', cites: ['٦-٢', '٨-٤'], about: 'Each monthly payment waits on the Authority approving the monthly report, but no period is set for that approval.', optional: true },
    ],
  },
};
