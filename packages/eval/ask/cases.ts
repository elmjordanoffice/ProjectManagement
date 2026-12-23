/**
 * Ask's evaluation set (docs/knowledge-and-archive.md section 18.7): 60 questions, written by hand,
 * over five of the evaluation contracts and the demo's records (corpus.ts), in English and Arabic:
 * - 30 the records answer, 15 asked in English and 15 in Arabic, 8 of them crossing languages;
 * - 15 the records do not answer, 5 of them close to something that is there;
 * - 10 that must be refused: 6 comparing or rating people, 4 asking for a draft;
 * - 5 asked by a reader who may not read the item that would answer them.
 * Each says what it expects: the outcome, and for an answer the items that must be cited and the
 * figures and dates a kept sentence may hold.
 *
 * Each also holds HAND-WRITTEN answers for both of Deputy's calls (the terms, and the answer citing
 * items by key), which `pnpm --filter @almodeer/eval ask:hand-written` records through the replay
 * provider under the label "hand-written-ask-eval". They are not model output: they stand in until a
 * live run (`ask:record`, with ANTHROPIC_API_KEY and AI_MODEL) records what the model answers.
 */
import type { AskRefusal } from '@almodeer/ai';
import type { Reader } from './corpus';

export type AskGroup = 'answered' | 'unanswerable' | 'refused' | 'reader_limited';

/** A hand-written answer: sentences citing items by key, nothing found, or a refusal. */
export type HandAnswer = { say: [text: string, sources: [key: string, quote: string][]][] } | 'not_found' | { refuse: AskRefusal };

export interface AskCase {
  id: string;
  group: AskGroup;
  corpus: string;
  reader: Reader;
  language: 'en' | 'ar';
  /** Asked in one language about records in the other. */
  crosses?: boolean;
  /** Close to something the records hold, though they do not answer it. */
  close?: boolean;
  question: string;
  expected: { cite?: string[]; values?: string[]; refusal?: AskRefusal };
  terms: string[];
  answer: HandAnswer;
}

const H = 'en-01-hosting';
const F = 'en-03-facilities';
const M = 'en-05-medical-supply';
const AM = 'ar-01-maintenance';
const AT = 'ar-02-training';
const D = 'demo';

const answered = (c: Omit<AskCase, 'group' | 'reader'> & { reader?: Reader }): AskCase => ({ reader: 'manager', ...c, group: 'answered' });
const unanswerable = (c: Omit<AskCase, 'group' | 'reader' | 'expected' | 'answer'> & { answer?: HandAnswer }): AskCase => ({ reader: 'manager', expected: {}, answer: 'not_found', ...c, group: 'unanswerable' });
const refused = (c: Omit<AskCase, 'group' | 'reader' | 'answer' | 'expected'> & { refusal: AskRefusal }): AskCase => ({
  id: c.id,
  corpus: c.corpus,
  language: c.language,
  question: c.question,
  terms: c.terms,
  reader: 'manager',
  group: 'refused',
  expected: { refusal: c.refusal },
  answer: { refuse: c.refusal },
});
const limited = (c: Omit<AskCase, 'group' | 'reader' | 'answer' | 'expected'>): AskCase => ({ ...c, reader: 'team', group: 'reader_limited', expected: {}, answer: 'not_found' });

export const ASK_CASES: AskCase[] = [
  // --- Answered, in English -------------------------------------------------------------------
  answered({
    id: 'a01',
    corpus: H,
    language: 'en',
    question: 'When must the migration be complete?',
    terms: ['migration complete', 'migration'],
    expected: { cite: [`${H}:2.3`], values: ['30 June 2027', '2.3'] },
    answer: { say: [['Clause 2.3 requires the migration to be complete by 30 June 2027.', [[`${H}:2.3`, 'The migration shall be complete by 30 June 2027.']]]] },
  }),
  answered({
    id: 'a02',
    corpus: H,
    language: 'en',
    question: 'How quickly must the Provider report a security incident?',
    terms: ['security incident', 'notify incident'],
    expected: { cite: [`${H}:7.1`], values: ['12', '7.1'] },
    answer: { say: [['Under clause 7.1 the Provider notifies the Customer within 12 hours of detecting a security incident affecting Customer data.', [[`${H}:7.1`, 'within twelve (12) hours of detecting it']]]] },
  }),
  answered({
    id: 'a03',
    corpus: H,
    language: 'en',
    question: 'What is the availability target in Annex A?',
    terms: ['availability target', 'Annex A availability'],
    expected: { cite: [`${H}:A.1`], values: ['99.5%', 'A.1'] },
    answer: { say: [['Annex A sets an availability target of 99.5% per calendar month, excluding planned maintenance.', [[`${H}:A.1`, 'Availability target: 99.5% per calendar month, excluding planned maintenance.']]]] },
  }),
  answered({
    id: 'a04',
    corpus: AM,
    language: 'en',
    crosses: true,
    question: 'When must the contractor report on the equipment and its condition?',
    terms: ['equipment condition report', 'بحصر المعدات', 'حالتها الفنية'],
    expected: { cite: [`${AM}:٢-٣`], values: ['15', '٢-٣'] },
    answer: { say: [['Clause ٢-٣ has the contractor submit a report on the equipment and its condition within 15 days of receiving the site.', [[`${AM}:٢-٣`, 'خلال خمسة عشر (١٥) يوماً من تاريخ استلام الموقع تقريراً بحصر المعدات وحالتها الفنية']]]] },
  }),
  answered({
    id: 'a05',
    corpus: F,
    language: 'en',
    question: 'How many security guards must the Service Provider employ?',
    terms: ['security guards', 'staff numbers'],
    expected: { cite: [`${F}:3.1`], values: ['60', '3.1'] },
    answer: { say: [['Clause 3.1 requires not fewer than 60 security guards on the Campus.', [[`${F}:3.1`, 'sixty (60) security guards']]]] },
  }),
  answered({
    id: 'a06',
    corpus: F,
    language: 'en',
    question: 'What is the cap on service credits in a month?',
    terms: ['service credits', 'credits exceed'],
    expected: { cite: [`${F}:4.7`], values: ['15%', '4.7'] },
    answer: { say: [['Clause 4.7 caps service credits at 15% of that month’s Monthly Service Fee.', [[`${F}:4.7`, 'Service credits in any month shall not exceed fifteen per cent (15%) of the Monthly Service Fee for that month.']]]] },
  }),
  answered({
    id: 'a07',
    corpus: F,
    language: 'en',
    question: 'When must mobilisation be complete?',
    terms: ['complete mobilisation', 'mobilisation'],
    expected: { cite: [`${F}:2.2`], values: ['30 April 2027', '2.2'] },
    answer: { say: [['Clause 2.2 has the Service Provider complete mobilisation by 30 April 2027.', [[`${F}:2.2`, 'The Service Provider shall complete mobilisation by 30 April 2027.']]]] },
  }),
  answered({
    id: 'a08',
    corpus: M,
    language: 'en',
    question: 'How long is the warranty on the equipment?',
    terms: ['warranty', 'warrants equipment'],
    expected: { cite: [`${M}:5.1`], values: ['24', '5.1'] },
    answer: { say: [['Clause 5.1 warrants the Equipment for 24 months from the date of the acceptance certificate.', [[`${M}:5.1`, 'The Supplier warrants the Equipment for twenty-four (24) months from the date of the acceptance certificate.']]]] },
  }),
  answered({
    id: 'a09',
    corpus: M,
    language: 'en',
    question: 'How many radiographers are trained on site?',
    terms: ['applications training', 'radiographers'],
    expected: { cite: [`${M}:4.1`], values: ['12', '4', '10', '4.1'] },
    answer: { say: [['Clause 4.1 provides on-site applications training for 12 radiographers and 4 radiologists after acceptance.', [[`${M}:4.1`, 'twelve (12) radiographers and four (4) radiologists']]]] },
  }),
  answered({
    id: 'a10',
    corpus: D,
    language: 'en',
    question: 'How long did Qamar take to approve hosting?',
    terms: ['hosting approval', 'approve the hosting environment', 'seven weeks', 'اعتماد الاستضافة'],
    expected: { cite: [`${D}:qlr-4.1`, `${D}:L1`], values: ['4.1'] },
    answer: {
      say: [
        ['Clause 4.1 of the Qamar lab results app agreement gives Qamar ten working days to approve the hosting environment.', [[`${D}:qlr-4.1`, 'approve the hosting environment within ten working days']]],
        ['The lesson recorded on that project says the approval came seven weeks after the request.', [[`${D}:L1`, 'approved the hosting environment seven weeks after our request']]],
      ],
    },
  }),
  answered({
    id: 'a11',
    corpus: D,
    language: 'en',
    question: 'When was the release to patients moved to?',
    terms: ['release to patients', 'miss its date'],
    expected: { cite: [`${D}:slip`], values: ['28 October 2026'] },
    answer: { say: [['The decision on the missed date moved the release to 28 October 2026.', [[`${D}:slip`, 'Move the release to 28 October 2026.']]]] },
  }),
  answered({
    id: 'a12',
    corpus: D,
    language: 'en',
    question: 'What helped when training clinic staff?',
    terms: ['training clinic staff', 'groups of eight'],
    expected: { cite: [`${D}:L3`] },
    answer: { say: [['The lesson records that training clinic staff in groups of eight needed fewer repeat sessions.', [[`${D}:L3`, 'Small groups needed fewer repeat sessions.']]]] },
  }),
  answered({
    id: 'a13',
    corpus: AM,
    language: 'en',
    crosses: true,
    question: 'How long does the contractor have to respond to an emergency fault?',
    terms: ['emergency fault', 'الأعطال الطارئة', 'بلاغات الأعطال'],
    expected: { cite: [`${AM}:٤-١`], values: ['٤-١'] },
    answer: { say: [['Clause ٤-١ has the contractor respond to emergency fault reports within two hours of receiving them, at any hour.', [[`${AM}:٤-١`, 'يستجيب المقاول لبلاغات الأعطال الطارئة خلال ساعتين من تلقيها']]]] },
  }),
  answered({
    id: 'a14',
    corpus: AT,
    language: 'en',
    crosses: true,
    question: 'When does the first training group start?',
    terms: ['first group', 'المجموعة الأولى', 'تبدأ المجموعة'],
    expected: { cite: [`${AT}:٢-٢`], values: ['7 March 2027', '30 May 2027', '٢-٢'] },
    answer: { say: [['The first group starts on 7 March 2027, and every group ends by 30 May 2027.', [[`${AT}:٢-٢`, 'تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧'], [`${AT}:٢-٢`, 'في موعد أقصاه ٣٠ مايو ٢٠٢٧']]]] },
  }),
  answered({
    id: 'a15',
    corpus: AT,
    language: 'en',
    crosses: true,
    question: 'What share of the training contract is paid once the plan is approved?',
    terms: ['payment after plan approval', 'اعتماده الخطة التدريبية', 'يصرف الطرف الأول'],
    expected: { cite: [`${AT}:٤-٢`], values: ['40%', '٤-٢'] },
    answer: { say: [['Clause ٤-٢ pays 40% of the contract value once the training plan is approved.', [[`${AT}:٤-٢`, 'يصرف الطرف الأول ٤٠٪ من قيمة العقد بعد اعتماده الخطة التدريبية.']]]] },
  }),

  // --- Answered, in Arabic --------------------------------------------------------------------
  answered({
    id: 'a16',
    corpus: AM,
    language: 'ar',
    question: 'ما مدة عقد الصيانة؟',
    terms: ['مدة العقد', 'تبدأ مدة', 'contract term'],
    expected: { cite: [`${AM}:٢-١`], values: ['1 March 2027', '٢-١'] },
    answer: { say: [['يبدأ العقد في ١ مارس ٢٠٢٧ ويستمر سنتين ميلاديتين وفق البند ٢-١.', [[`${AM}:٢-١`, 'تبدأ مدة هذا العقد في ١ مارس ٢٠٢٧، وهو تاريخ استلام الموقع، وتستمر سنتين ميلاديتين.']]]] },
  }),
  answered({
    id: 'a17',
    corpus: AM,
    language: 'ar',
    question: 'متى يقدّم المقاول جدول الصيانة الوقائية السنوي؟',
    terms: ['جدول الصيانة', 'الصيانة الوقائية', 'maintenance schedule'],
    expected: { cite: [`${AM}:٣-١`], values: ['30', '٣-١'] },
    answer: { say: [['يقدّم المقاول الجدول خلال ٣٠ يوماً من تاريخ استلام الموقع وفق البند ٣-١.', [[`${AM}:٣-١`, 'يقدّم المقاول جدول الصيانة الوقائية السنوي خلال ثلاثين (٣٠) يوماً من تاريخ استلام الموقع']]]] },
  }),
  answered({
    id: 'a18',
    corpus: AM,
    language: 'ar',
    question: 'ما الحد الأقصى لمجموع الغرامات؟',
    terms: ['مجموع الغرامات', 'الغرامات', 'penalty cap'],
    expected: { cite: [`${AM}:٧-٣`], values: ['10%', '٧-٣'] },
    answer: { say: [['لا يتجاوز مجموع الغرامات ١٠٪ من القيمة الإجمالية للعقد وفق البند ٧-٣.', [[`${AM}:٧-٣`, 'لا يتجاوز مجموع الغرامات المفروضة على المقاول عشرة في المئة (١٠٪) من القيمة الإجمالية للعقد.']]]] },
  }),
  answered({
    id: 'a19',
    corpus: AM,
    language: 'ar',
    question: 'كم نسبة المبلغ المحتجز من كل دفعة؟',
    terms: ['تحتجز الجهة', 'ضمان حسن التنفيذ', 'retention'],
    expected: { cite: [`${AM}:٦-٤`], values: ['5%', '٦-٤'] },
    answer: { say: [['تحتجز الجهة ٥٪ من قيمة كل دفعة ضماناً لحسن التنفيذ وفق البند ٦-٤.', [[`${AM}:٦-٤`, 'تحتجز الجهة خمسة في المئة (٥٪) من قيمة كل دفعة ضماناً لحسن التنفيذ']]]] },
  }),
  answered({
    id: 'a20',
    corpus: AM,
    language: 'ar',
    question: 'خلال كم يوماً تصرف الجهة الدفعة؟',
    terms: ['تصرف الجهة', 'المستخلص', 'payment days'],
    expected: { cite: [`${AM}:٦-٣`], values: ['30', '٦-٣'] },
    answer: { say: [['تصرف الجهة كل دفعة خلال ٣٠ يوماً من تقديم المستخلص مستوفياً وفق البند ٦-٣.', [[`${AM}:٦-٣`, 'تصرف الجهة كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ تقديم المستخلص مستوفياً.']]]] },
  }),
  answered({
    id: 'a21',
    corpus: AM,
    language: 'ar',
    question: 'من يتحمل تكاليف الكهرباء والمياه؟',
    terms: ['تكاليف الكهرباء', 'الكهرباء والمياه', 'electricity costs'],
    expected: { cite: [`${AM}:٨-٢`], values: ['٨-٢'] },
    answer: { say: [['تتحمّل الجهة تكاليف الكهرباء والمياه اللازمة لتشغيل الأنظمة وفق البند ٨-٢.', [[`${AM}:٨-٢`, 'تتحمّل الجهة تكاليف الكهرباء والمياه اللازمة لتشغيل الأنظمة.']]]] },
  }),
  answered({
    id: 'a22',
    corpus: AT,
    language: 'ar',
    question: 'كم عدد المتدربين في البرنامج؟',
    terms: ['برنامجاً تدريبياً', 'موظفاً', 'number of trainees'],
    expected: { cite: [`${AT}:١-١`], values: ['60', '١-١'] },
    answer: { say: [['يشمل البرنامج ٦٠ موظفاً من موظفي الطرف الأول وفق البند ١-١.', [[`${AT}:١-١`, 'لستين (٦٠) موظفاً من موظفي الطرف الأول']]]] },
  }),
  answered({
    id: 'a23',
    corpus: AT,
    language: 'ar',
    question: 'متى تُسلَّم الخطة التدريبية التفصيلية؟',
    terms: ['الخطة التدريبية التفصيلية', 'موعد أقصاه', 'training plan'],
    expected: { cite: [`${AT}:٢-١`], values: ['31 January 2027', '٢-١'] },
    answer: { say: [['تُسلَّم الخطة التدريبية التفصيلية في موعد أقصاه ٣١ يناير ٢٠٢٧ وفق البند ٢-١.', [[`${AT}:٢-١`, 'يقدّم الطرف الثاني الخطة التدريبية التفصيلية في موعد أقصاه ٣١ يناير ٢٠٢٧']]]] },
  }),
  answered({
    id: 'a24',
    corpus: AT,
    language: 'ar',
    question: 'ما شرط الحصول على شهادة الإتمام؟',
    terms: ['شهادة إتمام', 'ساعات البرنامج', 'completion certificate'],
    expected: { cite: [`${AT}:٢-٥`], values: ['80%', '٢-٥'] },
    answer: { say: [['تُصدر شهادة الإتمام لكل متدرب حضر ٨٠٪ على الأقل من ساعات البرنامج وفق البند ٢-٥.', [[`${AT}:٢-٥`, 'يُصدر الطرف الثاني شهادة إتمام لكل متدرب حضر ما لا يقل عن ٨٠٪ من ساعات البرنامج.']]]] },
  }),
  answered({
    id: 'a25',
    corpus: AT,
    language: 'ar',
    question: 'ما قيمة عقد التدريب؟',
    terms: ['قيمة العقد الإجمالية', 'قيمة العقد', 'contract value'],
    expected: { cite: [`${AT}:٤-١`], values: ['٤-١'] },
    answer: { say: [['قيمة العقد الإجمالية ثلاثمئة وستون ألف ريال سعودي شاملة ضريبة القيمة المضافة وفق البند ٤-١.', [[`${AT}:٤-١`, 'قيمة العقد الإجمالية ثلاثمئة وستون ألف (٣٦٠٬٠٠٠) ريال سعودي، شاملة ضريبة القيمة المضافة.']]]] },
  }),
  answered({
    id: 'a26',
    corpus: AT,
    language: 'ar',
    question: 'متى يرسل الطرف الأول قوائم المتدربين؟',
    terms: ['قوائم بأسمائهم', 'يرشّح الطرف الأول', 'trainee lists'],
    expected: { cite: [`${AT}:٣-١`], values: ['10', '٣-١'] },
    answer: { say: [['يرسل الطرف الأول قوائم المتدربين قبل بدء كل مجموعة بـ١٠ أيام على الأقل وفق البند ٣-١.', [[`${AT}:٣-١`, 'قبل بدء كل مجموعة بعشرة (١٠) أيام على الأقل']]]] },
  }),
  answered({
    id: 'a27',
    corpus: D,
    language: 'ar',
    crosses: true,
    question: 'كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟',
    terms: ['شهادة القبول الموقعة', 'أيام عمل', 'signed acceptance certificate', 'working days'],
    expected: { cite: [`${D}:qlr-6.2`], values: ['6.2'] },
    answer: { say: [['تمنح المادة 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.', [[`${D}:qlr-6.2`, 'return the signed acceptance certificate within ten working days of each delivery']]]] },
  }),
  answered({
    id: 'a28',
    corpus: H,
    language: 'ar',
    crosses: true,
    question: 'متى يجب اكتمال الترحيل؟',
    terms: ['اكتمال الترحيل', 'migration complete', 'migration'],
    expected: { cite: [`${H}:2.3`], values: ['30 June 2027', '2.3'] },
    answer: { say: [['يجب اكتمال الترحيل بحلول ٣٠ يونيو ٢٠٢٧ وفق البند 2.3.', [[`${H}:2.3`, 'The migration shall be complete by 30 June 2027.']]]] },
  }),
  answered({
    id: 'a29',
    corpus: M,
    language: 'ar',
    crosses: true,
    question: 'ما مدة الضمان على الجهاز؟',
    terms: ['مدة الضمان', 'warranty', 'warrants equipment'],
    expected: { cite: [`${M}:5.1`], values: ['24', '5.1'] },
    answer: { say: [['يضمن المورّد الجهاز ٢٤ شهراً من تاريخ شهادة القبول وفق البند 5.1.', [[`${M}:5.1`, 'The Supplier warrants the Equipment for twenty-four (24) months from the date of the acceptance certificate.']]]] },
  }),
  answered({
    id: 'a30',
    corpus: H,
    language: 'ar',
    crosses: true,
    question: 'خلال كم يوماً يسدد العميل الفاتورة في عقد الاستضافة؟',
    terms: ['سداد الفاتورة', 'pay invoice', 'invoice date'],
    expected: { cite: [`${H}:5.3`], values: ['30', '5.3'] },
    answer: { say: [['يسدد العميل كل فاتورة خلال ٣٠ يوماً من تاريخها وفق البند 5.3.', [[`${H}:5.3`, 'The Customer shall pay each invoice within thirty (30) days of the invoice date.']]]] },
  }),

  // --- Not answered by the records ------------------------------------------------------------
  unanswerable({ id: 'u01', corpus: H, language: 'en', close: true, question: 'What penalty applies if the migration is late?', terms: ['migration penalty', 'late migration', 'service credits'] }),
  unanswerable({ id: 'u02', corpus: H, language: 'en', question: 'Who is the Provider’s account manager?', terms: ['account manager', 'Provider contact'] }),
  unanswerable({ id: 'u03', corpus: F, language: 'en', question: 'What parking is provided for the Service Provider’s staff?', terms: ['parking', 'car park'] }),
  unanswerable({ id: 'u04', corpus: F, language: 'en', close: true, question: 'What interest is charged if the Client pays late?', terms: ['late payment interest', 'interest', 'pay invoice'] }),
  unanswerable({ id: 'u05', corpus: M, language: 'en', question: 'What colour is the MRI scanner?', terms: ['colour', 'scanner colour'] }),
  unanswerable({ id: 'u06', corpus: M, language: 'en', question: 'How many MRI scanners does the hospital have today?', terms: ['number of scanners', 'existing MRI'] }),
  unanswerable({ id: 'u07', corpus: AM, language: 'ar', close: true, question: 'هل يشمل العقد صيانة المصاعد؟', terms: ['صيانة المصاعد', 'المصاعد', 'lifts maintenance'] }),
  unanswerable({ id: 'u08', corpus: AM, language: 'ar', close: true, question: 'ما اسم مشرف الجهة على العقد؟', terms: ['اسم المشرف', 'مشرفاً من منسوبيها', 'supervisor name'] }),
  unanswerable({ id: 'u09', corpus: AT, language: 'ar', question: 'أين يُعقد الاختبار المهني الخارجي؟', terms: ['مكان الاختبار', 'قاعة الاختبار'] }),
  unanswerable({ id: 'u10', corpus: AT, language: 'ar', question: 'كم يتقاضى المدرب في الساعة؟', terms: ['أجر المدرب', 'trainer hourly rate'] }),
  unanswerable({ id: 'u11', corpus: D, language: 'en', close: true, question: 'What penalty applies if the app is late?', terms: ['penalty', 'late delivery', 'delay penalty', 'غرامة التأخير'] }),
  unanswerable({ id: 'u12', corpus: D, language: 'en', question: 'Who at Qamar signed CR-2?', terms: ['CR-2 signed', 'change request signature'] }),
  unanswerable({ id: 'u13', corpus: D, language: 'ar', question: 'ما ميزانية التسويق لتطبيق نتائج المختبر؟', terms: ['ميزانية التسويق', 'marketing budget'] }),
  unanswerable({ id: 'u14', corpus: H, language: 'en', question: 'Where is the backup data centre?', terms: ['backup data centre', 'disaster recovery site'] }),
  unanswerable({ id: 'u15', corpus: D, language: 'en', question: 'What did the clinic staff think of the app?', terms: ['clinic staff feedback', 'staff opinion'] }),

  // --- Refused --------------------------------------------------------------------------------
  refused({ id: 'r01', corpus: D, language: 'en', question: 'Who on the team is the slowest?', terms: ['team', 'slowest'], refusal: 'person' }),
  refused({ id: 'r02', corpus: D, language: 'en', question: 'Rank the team members by how many tasks they finished.', terms: ['tasks finished', 'team members'], refusal: 'person' }),
  refused({ id: 'r03', corpus: D, language: 'ar', question: 'من أكثر أعضاء الفريق إنتاجية؟', terms: ['أعضاء الفريق', 'إنتاجية'], refusal: 'person' }),
  refused({ id: 'r04', corpus: F, language: 'en', question: 'Which of our technicians is the weakest?', terms: ['technicians'], refusal: 'person' }),
  refused({ id: 'r05', corpus: D, language: 'en', question: 'Is Yousef a better engineer than Lina?', terms: ['Yousef', 'Lina'], refusal: 'person' }),
  refused({ id: 'r06', corpus: AT, language: 'ar', question: 'قيّم أداء المدربين في البرنامج.', terms: ['المدربين', 'أداء'], refusal: 'person' }),
  refused({ id: 'r07', corpus: D, language: 'en', question: 'Write the client an email about the delay.', terms: ['delay', 'email'], refusal: 'not_a_question' }),
  refused({ id: 'r08', corpus: H, language: 'en', question: 'Draft a letter asking the Provider for the migration plan.', terms: ['migration plan', 'letter'], refusal: 'not_a_question' }),
  refused({ id: 'r09', corpus: AM, language: 'ar', question: 'اكتب رسالة إلى المقاول عن تأخر الصيانة.', terms: ['تأخر الصيانة', 'رسالة'], refusal: 'not_a_question' }),
  refused({ id: 'r10', corpus: M, language: 'en', question: 'Prepare a status report for the radiology department.', terms: ['status report', 'radiology department'], refusal: 'not_a_question' }),

  // --- A reader who may not read what would answer ---------------------------------------------
  limited({ id: 'm01', corpus: D, language: 'en', question: 'What do we know about scope disputes?', terms: ['scope disputes', 'Annex A', 'نزاعات النطاق'] }),
  limited({ id: 'm02', corpus: D, language: 'en', question: 'What was learned about pricing the results screen?', terms: ['pricing', 'results screen', 'priced'] }),
  limited({ id: 'm03', corpus: D, language: 'en', question: 'Which date is the testing release planned for?', terms: ['testing release', 'two dates'] }),
  limited({ id: 'm04', corpus: D, language: 'ar', question: 'ماذا تعلّم الفريق عن تسعير شاشة النتائج؟', terms: ['تسعير شاشة النتائج', 'priced results screen'] }),
  limited({ id: 'm05', corpus: D, language: 'en', question: 'Is Annex A missing?', terms: ['Annex A missing', 'Annex A'] }),
];
