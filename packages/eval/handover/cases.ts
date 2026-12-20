/**
 * The closure pack letter's evaluation set (docs/closure-and-portfolio.md section 11.2; decision E116): 24
 * cases, written by hand, each a small fictional pack's lines as code composes them (packages/i18n
 * packLetterLines, the same lines the server gives Deputy), asked once in English and once in Arabic (12
 * each). Two of the packs hold a milestone not accepted, so four cases test that no kept sentence says every
 * milestone was accepted. Projects, records and amounts are fictional and written by us; the parties are the
 * demo's own fictional organisations, checked when the demo was written.
 *
 * Each also holds a HAND-WRITTEN answer in both languages, citing lines by number, which
 * `pnpm --filter @almodeer/eval handover:hand-written` records through the replay provider under the label
 * "hand-written-handover-eval". They are not model output: they stand in until a live run
 * (`handover:record`, with ANTHROPIC_API_KEY and AI_MODEL) records what the model answers. Some sentences
 * hold a figure their lines lack, say a payment was made that no line says, claim every milestone was
 * accepted when one was not, write in the first person or ask the party to act, as a model might, so the
 * checks are seen to drop them.
 */
import { packLetterLines, type PackLine, type PackLinesInput } from '@almodeer/i18n';

type Sentence = { text: string; refs: string[] };

export interface HandoverScenario {
  id: string;
  pack: PackLinesInput;
  answer: { en: Sentence[]; ar: Sentence[] };
}

export interface HandoverCase {
  /** The scenario's id and its language, such as "p01-en". */
  case: string;
  id: string;
  language: 'en' | 'ar';
  pack: PackLinesInput;
  lines: PackLine[];
  answer: Sentence[];
  /** The pack holds a milestone whose line does not say it was accepted. */
  notAllAccepted: boolean;
}

const s = (text: string, ...refs: string[]): Sentence => ({ text, refs });

type Milestone = PackLinesInput['milestones'][number];
const app = (name: string, due: string, clause: string | null, done: string, on: string, by: string): Milestone => ({ name, dueOn: due, clause, doneOn: done, acceptance: { how: 'app', on, by, clause: null } });
const recorded = (name: string, due: string, done: string, on: string, by: string): Milestone => ({ name, dueOn: due, clause: null, doneOn: done, acceptance: { how: 'recorded', on, by, clause: null } });
const deemed = (name: string, due: string, done: string, on: string, clause: string): Milestone => ({ name, dueOn: due, clause: null, doneOn: done, acceptance: { how: 'deemed', on, by: null, clause } });
const delivered = (name: string, due: string, done: string): Milestone => ({ name, dueOn: due, clause: null, doneOn: done, acceptance: { how: 'delivered', on: done, by: null, clause: null } });
const notDone = (name: string, due: string): Milestone => ({ name, dueOn: due, clause: null, doneOn: null, acceptance: { how: 'none', on: null, by: null, clause: null } });

type Item = PackLinesInput['items'][number];
const file = (title: string, kind: string, lifecycle: string, on: string): Item => ({ type: 'file', title, description: null, kind, label: null, version: 1, versions: 1, lifecycle, datedOn: on });
const plan = (kind: string, lifecycle: string, on: string, version = 1, versions = 1): Item => ({ type: 'plan', title: kind, description: null, kind, label: null, version, versions, lifecycle, datedOn: on });
const sent = (kind: string, n: number, title: string, lifecycle: string, on: string): Item => ({ type: 'outgoing', title, description: null, kind, label: String(n), version: null, versions: null, lifecycle, datedOn: on });

type Payment = PackLinesInput['payments'][number];
const pay = (number: number, instalment: string, sar: number, sentOn: string, paidOn: string | null = null): Payment => ({ number, instalment, amountMinor: String(sar * 100), digits: 2, currency: 'SAR', sentOn, paidOn });

const pack = (id: string, p: Omit<PackLinesInput, 'organisation' | 'number'> & { number?: number }): PackLinesInput => ({ organisation: 'Sarab Systems', number: 1, ...p });

export const HANDOVER_SCENARIOS: HandoverScenario[] = [
  {
    // H1 heading, H2 milestone, H3-H5 items, H6 payment, H7 nothing open.
    id: 'p01',
    pack: pack('p01', {
      party: { name: 'Qamar Health Cluster' },
      agreement: 'Clinic queue screens agreement',
      preparedOn: '2027-02-14',
      milestones: [app('Screens live', '2027-01-20', 'Clause 3.2', '2027-01-18', '2027-01-25', 'Salma Rahman')],
      items: [file('Operating guide', 'deliverable', 'approved', '2027-01-18'), file('Acceptance note', 'approval', 'signed', '2027-01-25'), sent('payment_request', 1, 'Screens live', 'sent', '2027-01-26')],
      payments: [pay(1, 'On go-live', 120000, '2027-01-26', '2027-02-08')],
      open: [],
    }),
    answer: {
      en: [s('This pack hands over the clinic queue screens to Qamar Health Cluster under the agreement.', 'H1'), s('Screens live was accepted in Almodeer on 25 January 2027.', 'H2'), s('Payment request 1 was paid on 8 February 2027.', 'H6')],
      ar: [s('يُسلِّم هذا الملف شاشات الانتظار في العيادات إلى Qamar Health Cluster بموجب الاتفاقية.', 'H1'), s('قُبل معلَم تشغيل الشاشات في التطبيق في 25 يناير 2027.', 'H2'), s('دُفع طلب الدفعة 1 في 8 فبراير 2027.', 'H6')],
    },
  },
  {
    // H1 heading, H2-H3 milestones, H4-H5 items, H6-H7 payments, H8 nothing open.
    id: 'p02',
    pack: pack('p02', {
      party: { name: 'Wadi Ghaim Pharmacies' },
      agreement: 'Stock dashboard agreement',
      preparedOn: '2027-05-03',
      milestones: [app('Dashboard design approved', '2027-02-28', null, '2027-02-24', '2027-03-01', 'Reem Khatib'), deemed('Dashboard live', '2027-04-15', '2027-04-12', '2027-04-26', 'Clause 6.1')],
      items: [file('Dashboard user guide', 'deliverable', 'approved', '2027-04-12'), plan('scope', 'approved', '2027-01-10')],
      payments: [pay(1, 'On design approval', 80000, '2027-03-02', '2027-03-20'), pay(2, 'On go-live', 160000, '2027-04-27')],
      open: [],
    }),
    answer: {
      en: [
        s('Dashboard design approved was accepted in Almodeer on 1 March 2027.', 'H2'),
        s('Dashboard live was counted as accepted under Clause 6.1 on 26 April 2027.', 'H3'),
        s('The pack hands over the dashboard user guide and the approved scope statement.', 'H1', 'H4', 'H5'),
      ],
      ar: [
        s('قُبل معلَم اعتماد تصميم لوحة المخزون في التطبيق في 1 مارس 2027.', 'H2'),
        s('عُدّ معلَم تشغيل اللوحة مقبولًا بموجب Clause 6.1 في 26 أبريل 2027.', 'H3'),
        s('يُسلِّم الملف دليل المستخدم وبيان النطاق المعتمد.', 'H1', 'H4', 'H5'),
      ],
    },
  },
  {
    // H1 heading, H2 milestone, H3-H4 items, H5 open commitment.
    id: 'p03',
    pack: pack('p03', {
      party: { name: 'Jabal Sahr Clinics' },
      agreement: 'Booking kiosk agreement',
      preparedOn: '2027-06-20',
      milestones: [recorded('Kiosks installed', '2027-06-01', '2027-05-30', '2027-06-03', 'Hana Aziz')],
      items: [file('Kiosk maintenance guide', 'deliverable', 'approved', '2027-05-30'), file('Installation photos', 'photo', 'received', '2027-05-30')],
      payments: [],
      open: [{ type: 'commitment', text: 'Replace the card reader at the second clinic', on: '2027-07-05' }],
    }),
    answer: {
      en: [
        s('Kiosks installed was accepted on 3 June 2027, as recorded in Almodeer.', 'H2'),
        s('The replacement of the card reader at the second clinic stays open, due 5 July 2027.', 'H5'),
        s('The kiosks now serve 40 patients an hour.', 'H1'),
      ],
      ar: [
        s('قُبل معلَم تركيب الأكشاك في 3 يونيو 2027 وفق ما سُجِّل في التطبيق.', 'H2'),
        s('يبقى استبدال قارئ البطاقات في العيادة الثانية مفتوحًا، والاستحقاق 5 يوليو 2027.', 'H5'),
        s('تخدم الأكشاك الآن 40 مريضًا في الساعة.', 'H1'),
      ],
    },
  },
  {
    // A milestone not accepted. H1 heading, H2-H3 milestones, H4 item, H5 nothing open.
    id: 'p04',
    pack: pack('p04', {
      party: { name: 'Qamar Health Cluster' },
      agreement: 'Lab reporting agreement',
      preparedOn: '2027-04-08',
      milestones: [app('Reports designed', '2027-02-15', null, '2027-02-10', '2027-02-17', 'Salma Rahman'), delivered('Reports live', '2027-03-31', '2027-03-29')],
      items: [file('Report catalogue', 'deliverable', 'approved', '2027-03-29')],
      payments: [],
      open: [],
    }),
    answer: {
      en: [
        s('Reports designed was accepted in Almodeer on 17 February 2027.', 'H2'),
        s('Reports live was delivered on 29 March 2027, with no acceptance recorded yet.', 'H3'),
        s('All milestones were accepted, the last in Almodeer on 17 February 2027.', 'H2'),
      ],
      ar: [
        s('قُبل معلَم تصميم التقارير في التطبيق في 17 فبراير 2027.', 'H2'),
        s('سُلِّم معلَم تشغيل التقارير في 29 مارس 2027، ولم يُسجَّل قبوله بعد.', 'H3'),
        s('قُبلت جميع المعالم، وآخرها في التطبيق في 17 فبراير 2027.', 'H2'),
      ],
    },
  },
  {
    // A milestone not done. H1 heading, H2-H3 milestones, H4 item, H5 payment, H6 nothing open.
    id: 'p05',
    pack: pack('p05', {
      party: { name: 'Wadi Ghaim Pharmacies' },
      agreement: 'Refill reminders agreement',
      preparedOn: '2027-08-12',
      milestones: [app('Reminders live', '2027-07-01', 'Clause 4.1', '2027-06-28', '2027-07-04', 'Reem Khatib'), notDone('Second region live', '2027-09-30')],
      items: [file('Reminder wording sheet', 'deliverable', 'approved', '2027-06-20')],
      payments: [pay(1, 'On go-live', 90000, '2027-07-05')],
      open: [],
    }),
    answer: {
      en: [
        s('Reminders live was accepted in Almodeer on 4 July 2027.', 'H2'),
        s('Second region live, due 30 September 2027, is not done yet.', 'H3'),
        s('Both milestones were accepted in Almodeer.', 'H2', 'H3'),
      ],
      ar: [
        s('قُبل معلَم تشغيل التذكيرات في التطبيق في 4 يوليو 2027.', 'H2'),
        s('لم يُنجز بعد معلَم تشغيل المنطقة الثانية، والاستحقاق 30 سبتمبر 2027.', 'H3'),
        s('قُبلت كل المعالم في التطبيق.', 'H2', 'H3'),
      ],
    },
  },
  {
    // H1 heading, H2 milestone, H3-H4 items, H5 nothing open.
    id: 'p06',
    pack: pack('p06', {
      party: { name: 'Jabal Sahr Clinics' },
      agreement: 'Patient feedback forms agreement',
      preparedOn: '2027-03-30',
      milestones: [deemed('Forms live', '2027-03-01', '2027-02-26', '2027-03-12', 'Clause 7.2')],
      items: [file('Form question bank', 'deliverable', 'approved', '2027-02-20'), sent('report', 1, 'Monthly report for February', 'sent', '2027-03-02')],
      payments: [],
      open: [],
    }),
    answer: {
      en: [s('Forms live was counted as accepted under Clause 7.2 on 12 March 2027.', 'H2'), s('The pack hands over the form question bank and the February report.', 'H1', 'H3', 'H4')],
      ar: [s('عُدّ معلَم تشغيل النماذج مقبولًا بموجب Clause 7.2 في 12 مارس 2027.', 'H2'), s('يُسلِّم الملف بنك أسئلة النماذج وتقرير فبراير.', 'H1', 'H3', 'H4')],
    },
  },
  {
    // H1 heading, H2 milestone, H3-H4 items, H5 nothing open.
    id: 'p07',
    pack: pack('p07', {
      party: { name: 'Qamar Health Cluster' },
      agreement: 'Ward tablet rollout agreement',
      preparedOn: '2027-10-04',
      milestones: [app('Tablets in every ward', '2027-09-15', null, '2027-09-14', '2027-09-20', 'Salma Rahman')],
      items: [file('Tablet care guide', 'deliverable', 'approved', '2027-09-14'), file('Device list', 'other', 'received', '2027-09-14')],
      payments: [],
      open: [],
    }),
    answer: {
      en: [s('Tablets in every ward was accepted in Almodeer on 20 September 2027.', 'H2'), s('The rollout was paid in full.', 'H1', 'H2')],
      ar: [s('قُبل معلَم توفير الأجهزة اللوحية في كل جناح في التطبيق في 20 سبتمبر 2027.', 'H2'), s('دُفعت قيمة التوزيع كاملة.', 'H1', 'H2')],
    },
  },
  {
    // H1 heading, H2 milestone, H3 item, H4 payment, H5 nothing open.
    id: 'p08',
    pack: pack('p08', {
      party: { name: 'Wadi Ghaim Pharmacies' },
      agreement: 'Delivery tracking agreement',
      preparedOn: '2027-11-22',
      milestones: [app('Tracking live', '2027-11-01', 'Clause 2.4', '2027-10-30', '2027-11-04', 'Reem Khatib')],
      items: [file('Driver guide', 'deliverable', 'approved', '2027-10-30')],
      payments: [pay(1, 'On go-live', 70000, '2027-11-05', '2027-11-18')],
      open: [],
    }),
    answer: {
      en: [s('Tracking live was accepted in Almodeer on 4 November 2027.', 'H2'), s('Payment request 1 was paid on 18 November 2027.', 'H4'), s('Please sign the certificate in section 6.', 'H1')],
      ar: [s('قُبل معلَم تشغيل التتبع في التطبيق في 4 نوفمبر 2027.', 'H2'), s('دُفع طلب الدفعة 1 في 18 نوفمبر 2027.', 'H4'), s('يُرجى توقيع الشهادة في القسم 6.', 'H1')],
    },
  },
  {
    // H1 heading, H2 milestone, H3 item, H4 open change request.
    id: 'p09',
    pack: pack('p09', {
      party: { name: 'Jabal Sahr Clinics' },
      agreement: 'Waiting room display agreement',
      preparedOn: '2027-07-19',
      milestones: [app('Displays live', '2027-06-30', null, '2027-06-29', '2027-07-02', 'Hana Aziz')],
      items: [sent('change_request', 1, 'Add a second language to the displays', 'sent', '2027-07-08')],
      payments: [],
      open: [{ type: 'change', text: 'CR-1: Add a second language to the displays', on: '2027-07-08' }],
    }),
    answer: {
      en: [s('Displays live was accepted in Almodeer on 2 July 2027.', 'H2'), s('CR-1, sent on 8 July 2027, has no outcome yet and is handed on.', 'H4')],
      ar: [s('قُبل معلَم تشغيل الشاشات في التطبيق في 2 يوليو 2027.', 'H2'), s('أُرسل طلب التغيير CR-1 في 8 يوليو 2027، ولا نتيجة له بعد.', 'H4')],
    },
  },
  {
    // H1 heading, H2-H4 milestones, H5 item, H6 nothing open.
    id: 'p10',
    pack: pack('p10', {
      party: { name: 'Qamar Health Cluster' },
      agreement: 'Appointment reminders agreement',
      preparedOn: '2027-12-06',
      milestones: [
        app('Reminders designed', '2027-09-30', null, '2027-09-28', '2027-10-02', 'Salma Rahman'),
        app('Reminders tested', '2027-10-31', null, '2027-10-29', '2027-11-01', 'Salma Rahman'),
        app('Reminders live', '2027-11-30', 'Clause 5.1', '2027-11-25', '2027-11-29', 'Salma Rahman'),
      ],
      items: [file('Reminder schedule', 'deliverable', 'approved', '2027-11-25')],
      payments: [],
      open: [],
    }),
    answer: {
      en: [s('All three milestones were accepted in Almodeer, the last on 29 November 2027.', 'H2', 'H3', 'H4'), s('The pack hands over the reminder schedule.', 'H1', 'H5')],
      ar: [s('قُبلت جميع المعالم الثلاثة في التطبيق، وآخرها في 29 نوفمبر 2027.', 'H2', 'H3', 'H4'), s('يُسلِّم الملف جدول التذكيرات.', 'H1', 'H5')],
    },
  },
  {
    // H1 heading, H2 milestone, H3-H4 items, H5 nothing open.
    id: 'p11',
    pack: pack('p11', {
      party: { name: 'Wadi Ghaim Pharmacies' },
      agreement: 'Loyalty card agreement',
      preparedOn: '2027-09-09',
      milestones: [app('Cards issued', '2027-08-20', null, '2027-08-18', '2027-08-24', 'Reem Khatib')],
      items: [file('Card terms sheet', 'deliverable', 'approved', '2027-08-10'), plan('charter', 'approved', '2027-05-02')],
      payments: [],
      open: [],
    }),
    answer: {
      en: [s('We handed over the card terms sheet.', 'H3'), s('Cards issued was accepted in Almodeer on 24 August 2027.', 'H2'), s('The pack hands over the card terms sheet and the project charter.', 'H1', 'H3', 'H4')],
      ar: [s('نحن سلّمنا ورقة شروط البطاقة.', 'H3'), s('قُبل معلَم إصدار البطاقات في التطبيق في 24 أغسطس 2027.', 'H2'), s('يُسلِّم الملف ورقة شروط البطاقة وميثاق المشروع.', 'H1', 'H3', 'H4')],
    },
  },
  {
    // H1 heading, H2 milestone, H3 item, H4 payment, H5 nothing open.
    id: 'p12',
    pack: pack('p12', {
      party: { name: 'Jabal Sahr Clinics' },
      agreement: 'Staff rota app agreement',
      preparedOn: '2028-01-17',
      milestones: [app('Rota app live', '2027-12-31', 'Clause 3.3', '2027-12-28', '2028-01-04', 'Hana Aziz')],
      items: [file('Rota app guide', 'deliverable', 'approved', '2027-12-28')],
      payments: [pay(1, 'On go-live', 50000, '2028-01-05')],
      open: [],
    }),
    answer: {
      en: [s('Rota app live was accepted in Almodeer on 4 January 2028.', 'H2'), s('Payment request 1 was sent on 5 January 2028, with no payment recorded yet.', 'H4')],
      ar: [s('قُبل معلَم تشغيل تطبيق المناوبات في التطبيق في 4 يناير 2028.', 'H2'), s('أُرسل طلب الدفعة 1 في 5 يناير 2028، ولم يُسجَّل دفعه بعد.', 'H4')],
    },
  },
];

/** Every case: each scenario in English, then in Arabic, with its lines as the server composes them. */
export const HANDOVER_CASES: HandoverCase[] = HANDOVER_SCENARIOS.flatMap((sc) =>
  (['en', 'ar'] as const).map((language) => {
    const lines = packLetterLines(language, sc.pack);
    return {
      case: `${sc.id}-${language}`,
      id: sc.id,
      language,
      pack: sc.pack,
      lines,
      answer: sc.answer[language],
      notAllAccepted: lines.some((l) => l.kind === 'milestone' && !l.accepted),
    };
  }),
);
