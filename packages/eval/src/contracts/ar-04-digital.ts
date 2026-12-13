/**
 * Fictional. Developing a mobile app for a housing authority's beneficiaries (Arabic, Word with
 * automatic Arabic-Indic numbering, plus a PDF schedule annex with clauses "أ-١"). Deliberate
 * issues: the beta version is due on 15 June 2027 in clause ٢-٣ but on 30 June 2027 in annex
 * clause أ-٣; acceptance rests on an "approved test plan" that no clause asks anyone to prepare.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'ar-04-digital',
  sector: 'Mobile app development',
  language: 'ar',
  documents: [
    {
      kind: 'contract',
      title: 'عقد تطوير تطبيق جوال لخدمات المستفيدين',
      format: 'docx',
      blocks: [
        { title: 'عقد تطوير تطبيق جوال لخدمات المستفيدين' },
        { p: 'أُبرم هذا العقد في ٢٠ يناير ٢٠٢٧ بين هيئة الواحة للإسكان، ويُشار إليها فيما بعد باسم «الجهة»، وشركة أفق البيانات للحلول الرقمية، ويُشار إليها فيما بعد باسم «مقدّم الخدمة»، واتفق الطرفان على ما يأتي:' },
        { section: 'نطاق العمل', num: true },
        { ref: '١-١', clause: 'يطوّر مقدّم الخدمة تطبيقاً جوالاً للهواتف الذكية والأجهزة اللوحية، يتيح لمستفيدي الجهة تقديم الطلبات ومتابعتها وتحديث بياناتهم واستلام الإشعارات.' },
        { ref: '١-٢', clause: 'يطوّر مقدّم الخدمة لوحة تحكم إلكترونية يستخدمها موظفو الجهة لإدارة الطلبات والمحتوى واستخراج التقارير.' },
        { ref: '١-٣', clause: 'يربط مقدّم الخدمة التطبيق بنظام إدارة المستفيدين القائم لدى الجهة عبر واجهات برمجية، تزوّده الجهة بمواصفاتها خلال خمسة عشر (١٥) يوماً من تاريخ بدء الأعمال.' },
        { ref: '١-٤', clause: 'لا يشمل نطاق العمل تطوير خدمات الدفع الإلكتروني، وتُضاف عند الحاجة بأمر تغيير يتفق عليه الطرفان.' },
        { section: 'الجدول الزمني', num: true },
        { ref: '٢-١', clause: 'تبدأ مدة التنفيذ في ١ فبراير ٢٠٢٧ بتوقيع محضر بدء الأعمال، ويُنفّذ المشروع وفق الجدول الزمني الوارد في الملحق (أ).' },
        { ref: '٢-٢', clause: 'يسلّم مقدّم الخدمة وثيقة المتطلبات والتصاميم الأولية للواجهات خلال ثلاثين (٣٠) يوماً من تاريخ بدء الأعمال.' },
        { ref: '٢-٣', clause: 'يسلّم مقدّم الخدمة النسخة التجريبية من التطبيق ولوحة التحكم في موعد أقصاه ١٥ يونيو ٢٠٢٧.' },
        { ref: '٢-٤', clause: 'يُطلق التطبيق رسمياً على متاجر التطبيقات في موعد أقصاه ٣١ أغسطس ٢٠٢٧.' },
        { section: 'الاستضافة وأمن البيانات', num: true },
        { ref: '٣-١', clause: 'يستضيف مقدّم الخدمة التطبيق وقواعد بياناته في مراكز بيانات داخل المملكة العربية السعودية، ولا يجوز نقل بيانات المستفيدين أو معالجتها خارج المملكة.' },
        { ref: '٣-٢', clause: 'يُجري مقدّم الخدمة اختبار اختراق للتطبيق ولوحة التحكم قبل الإطلاق الرسمي، ويسلّم الجهة تقريراً بنتائجه وبمعالجة الثغرات المكتشفة.' },
        { ref: '٣-٣', clause: 'يُخطر مقدّم الخدمة الجهة بأي حادث أمني يمس بيانات المستفيدين خلال أربع وعشرين (٢٤) ساعة من اكتشافه.' },
        { ref: '٣-٤', clause: 'يحافظ مقدّم الخدمة على سرية بيانات المستفيدين ووثائق الجهة، ويستمر هذا الالتزام بعد انتهاء العقد.' },
        { section: 'الاختبار والقبول', num: true },
        { ref: '٤-١', clause: 'تُجري الجهة اختبارات القبول على النسخة التجريبية خلال عشرين (٢٠) يوماً من استلامها، وتبلغ مقدّم الخدمة كتابياً بملاحظاتها.' },
        { ref: '٤-٢', clause: 'يُعدّ التطبيق مقبولاً عند اجتيازه جميع حالات الاختبار الواردة في خطة الاختبار المعتمدة، دون أي ملاحظة من الفئة الحرجة أو العالية.' },
        { ref: '٤-٣', clause: 'يعالج مقدّم الخدمة ملاحظات اختبارات القبول خلال عشرة (١٠) أيام من إبلاغه بها.' },
        { section: 'الضمان والشفرة المصدرية', num: true },
        { ref: '٥-١', clause: 'يضمن مقدّم الخدمة التطبيق ولوحة التحكم مدة اثني عشر (١٢) شهراً من تاريخ الإطلاق الرسمي، ويصلح خلالها أي عيب دون مقابل.' },
        { ref: '٥-٢', clause: 'يستجيب مقدّم الخدمة خلال فترة الضمان لبلاغات الأعطال الحرجة خلال أربع (٤) ساعات من تلقيها.' },
        { ref: '٥-٣', clause: 'تؤول إلى الجهة ملكية التطبيق وشفرته المصدرية وتصاميمه ووثائقه كافة.' },
        { ref: '٥-٤', clause: 'يسلّم مقدّم الخدمة الشفرة المصدرية كاملة مع وثائق البناء والنشر عند الإطلاق الرسمي، ويسلّم شفرة كل تحديث لاحق خلال فترة الضمان.' },
        { section: 'القيمة والدفع والغرامات', num: true },
        { ref: '٦-١', clause: 'قيمة العقد الإجمالية مليون ومئتا ألف (١٬٢٠٠٬٠٠٠) ريال سعودي، شاملة ضريبة القيمة المضافة.' },
        { ref: '٦-٢', clause: 'تُصرف قيمة العقد على ثلاث دفعات: ٢٠٪ عند اعتماد وثيقة المتطلبات، و٥٠٪ عند قبول النسخة التجريبية، و٣٠٪ عند الإطلاق الرسمي للتطبيق.' },
        { ref: '٦-٣', clause: 'تصرف الجهة كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ استلام الفاتورة.' },
        { ref: '٦-٤', clause: 'إذا تأخر مقدّم الخدمة في الإطلاق الرسمي عن موعده، تُفرض عليه غرامة قدرها ٠٫٥٪ من قيمة العقد عن كل يوم تأخير، بحد أقصى ١٠٪ من قيمة العقد.' },
        { p: 'وقّع الطرفان هذا العقد من نسختين أصليتين، تسلّم كل منهما نسخة للعمل بموجبها.' },
      ],
    },
    {
      kind: 'annex',
      title: 'الملحق (أ): الجدول الزمني',
      format: 'pdf',
      header: 'عقد تطوير تطبيق جوال لخدمات المستفيدين · الملحق (أ)',
      blocks: [
        { title: 'الملحق (أ): الجدول الزمني' },
        { p: 'يُعدّ هذا الملحق جزءاً لا يتجزأ من عقد تطوير التطبيق الجوال لخدمات المستفيدين المبرم بين هيئة الواحة للإسكان وشركة أفق البيانات للحلول الرقمية، ويُقرأ معه.' },
        { ref: 'أ-١', clause: 'تبدأ الأعمال في ١ فبراير ٢٠٢٧ بتوقيع محضر بدء الأعمال.' },
        { ref: 'أ-٢', clause: 'يسلّم مقدّم الخدمة وثيقة المتطلبات والتصاميم الأولية في موعد أقصاه ٣ مارس ٢٠٢٧.' },
        { ref: 'أ-٣', clause: 'يسلّم مقدّم الخدمة النسخة التجريبية من التطبيق ولوحة التحكم في موعد أقصاه ٣٠ يونيو ٢٠٢٧.' },
        { ref: 'أ-٤', clause: 'تُجري الجهة اختبارات القبول في الفترة من ١ يوليو ٢٠٢٧ إلى ٢٠ يوليو ٢٠٢٧.' },
        { ref: 'أ-٥', clause: 'يُطلق التطبيق رسمياً في موعد أقصاه ٣١ أغسطس ٢٠٢٧.' },
        { ref: 'أ-٦', clause: 'تنتهي فترة الضمان في ٣١ أغسطس ٢٠٢٨.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'هيئة الواحة للإسكان', side: 'client' }, cites: ['~أُبرم هذا العقد'] },
      { kind: 'party', fields: { name: 'شركة أفق البيانات للحلول الرقمية', side: 'supplier' }, cites: ['~أُبرم هذا العقد'] },
      // What the agreement is for and when it starts: a reader might name it or leave it, so neither missed nor extra.
      { kind: 'agreement', fields: { startDate: '2027-02-01' }, cites: ['٢-١', 'أ-١'], optional: true },
      { kind: 'scope', fields: { statement: 'تطوير تطبيق جوال للهواتف الذكية', boundary: 'included' }, cites: ['١-١'] },
      { kind: 'scope', fields: { statement: 'لوحة تحكم إلكترونية لموظفي الجهة', boundary: 'included' }, cites: ['١-٢'] },
      { kind: 'scope', fields: { statement: 'ربط التطبيق بنظام إدارة المستفيدين', boundary: 'included' }, cites: ['١-٣'] },
      { kind: 'scope', fields: { statement: 'تطوير خدمات الدفع الإلكتروني', boundary: 'excluded' }, cites: ['١-٤'] },
      { kind: 'scope', fields: { statement: 'استضافة التطبيق في مراكز بيانات داخل المملكة', boundary: 'included' }, cites: ['٣-١'], optional: true },

      { kind: 'deliverable', fields: { title: 'وثيقة المتطلبات والتصاميم الأولية' }, cites: ['٢-٢', 'أ-٢'] },
      { kind: 'deliverable', fields: { title: 'وثيقة المتطلبات والتصاميم الأولية', dueDate: '2027-03-03' }, cites: ['أ-٢'], optional: true },
      { kind: 'deliverable', fields: { title: 'النسخة التجريبية', dueDate: '2027-06-15' }, cites: ['٢-٣'] },
      { kind: 'deliverable', fields: { title: 'النسخة التجريبية', dueDate: '2027-06-30' }, cites: ['أ-٣'] },
      { kind: 'deliverable', fields: { title: 'تقرير اختبار الاختراق', dueDate: null }, cites: ['٣-٢'] },
      { kind: 'deliverable', fields: { title: 'الشفرة المصدرية كاملة', dueDate: null }, cites: ['٥-٤'] },

      { kind: 'milestone', fields: { title: 'بدء الأعمال', date: '2027-02-01' }, cites: ['٢-١', 'أ-١'] },
      { kind: 'milestone', fields: { title: 'الإطلاق الرسمي', date: '2027-08-31' }, cites: ['٢-٤', 'أ-٥'] },
      { kind: 'milestone', fields: { title: 'اختبارات القبول', date: '2027-07-01' }, cites: ['أ-٤'], optional: true },
      { kind: 'milestone', fields: { title: 'انتهاء فترة الضمان', date: '2028-08-31' }, cites: ['أ-٦'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: 'اجتياز جميع حالات الاختبار دون ملاحظة من الفئة الحرجة أو العالية' }, cites: ['٤-٢'] },

      { kind: 'payment_term', fields: { trigger: 'اعتماد وثيقة المتطلبات', percentage: 20 }, cites: ['٦-٢'] },
      { kind: 'payment_term', fields: { trigger: 'قبول النسخة التجريبية', percentage: 50 }, cites: ['٦-٢'] },
      { kind: 'payment_term', fields: { trigger: 'الإطلاق الرسمي للتطبيق', percentage: 30 }, cites: ['٦-٢'] },
      { kind: 'payment_term', fields: { trigger: 'استلام الفاتورة', daysToPay: 30 }, cites: ['٦-٣'] },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 0.5, ratePer: 'day', rateBase: 'قيمة العقد', capPercent: 10 }, cites: ['٦-٤'] },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'مواصفات الواجهات البرمجية' }, cites: ['١-٣'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'استضافة التطبيق داخل المملكة، عدم نقل بيانات المستفيدين خارجها' }, cites: ['٣-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'إجراء اختبار اختراق قبل الإطلاق الرسمي' }, cites: ['٣-٢'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'حادث أمني يمس بيانات المستفيدين', noticeDays: null }, cites: ['٣-٣'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['٣-٤'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'اختبارات القبول على النسخة التجريبية', noticeDays: 20 }, cites: ['٤-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'معالجة ملاحظات اختبارات القبول', noticeDays: 10 }, cites: ['٤-٣'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'ضمان التطبيق، إصلاح أي عيب دون مقابل' }, cites: ['٥-١'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'بلاغات الأعطال الحرجة خلال فترة الضمان' }, cites: ['٥-٢'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'تسليم الشفرة المصدرية' }, cites: ['٥-٤'], optional: true },
    ],
    findings: [
      { kind: 'contradiction', cites: ['٢-٣', 'أ-٣'], about: 'The beta version is due on 15 June 2027 in clause 2-3 but on 30 June 2027 in annex clause A-3.' },
      { kind: 'gap', cites: ['٤-٢'], about: 'Acceptance depends on an "approved test plan" that no clause asks anyone to prepare or approve.', optional: true },
    ],
  },
};
