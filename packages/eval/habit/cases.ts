/**
 * "Suggest a habit"'s evaluation set (docs/foresight.md section 13.3): 20 cases, written by hand, each a
 * small fictional private review's facts as code composes them (packages/domain composeReview), asked
 * once in English and once in Arabic (10 each), with the habits of the fixed list an expert would
 * expect for it. Every review has something caught late or a decision, as "Suggest a habit" is offered
 * only then. Projects, records and people are fictional and written by us; the people are listed for
 * the check that no habit names one, as the server lists everyone in the organisation, and are never
 * in the facts, as the database refuses a review whose facts name anyone but its reader.
 *
 * Each also holds a HAND-WRITTEN answer in both languages, citing facts by number, which
 * `pnpm --filter @almodeer/eval habit:hand-written` records through the replay provider under the label
 * "hand-written-habit-eval". They are not model output: they stand in until a live run (`habit:record`,
 * with ANTHROPIC_API_KEY and AI_MODEL) records what the model answers. Three name a person or hold a
 * figure their facts do not, as a model might, so the checks are seen to drop them.
 */
import type { HabitKey, ReviewDecision, ReviewFact, ReviewFacts } from '@almodeer/domain';

type Words = { en: string; ar: string };

/** A hand-written answer: the habit and its reasoning in both languages, the facts it cites by number, and the fixed habit it is closest to. */
export interface HandHabit {
  habit: Words;
  reasoning: Words;
  facts: string[];
  from: HabitKey | null;
}

export interface HabitScenario {
  id: string;
  facts: ReviewFacts;
  /** Everyone in the fictional organisation, for the check that no habit names one. Never sent. */
  people: string[];
  /** The habits of the fixed list an expert would expect for these facts. */
  expected: HabitKey[];
  answer: HandHabit;
}

export interface HabitCase extends HabitScenario {
  /** The scenario's id and its language, such as "h01-en". */
  case: string;
  language: 'en' | 'ar';
}

const w = (en: string, ar: string): Words => ({ en, ar });
const task = (id: string, name: string) => ({ kind: 'task' as const, id, name });

const overdue = (id: string, name: string, due: string, party = false): Omit<ReviewFact, 'id'> => ({ kind: 'overdue_no_sign', record: task(id, name), signOn: null, eventOn: due, party });
const missed = (id: string, name: string, on: string): Omit<ReviewFact, 'id'> => ({ kind: 'contract_date_missed', record: task(id, name), signOn: null, eventOn: on, party: true });
const low = (id: string, name: string, on: string, due: string, confidence: 'at_risk' | 'will_miss' = 'at_risk'): Omit<ReviewFact, 'id'> => ({
  kind: 'low_checkin',
  record: task(id, name),
  signOn: on,
  confidence,
  eventOn: due,
  followedBy: null,
  party: false,
});
const issue = (id: string, name: string, on: string, riskOn: string | null = null): Omit<ReviewFact, 'id'> => ({ kind: 'issue_no_risk', record: { kind: 'issue', id, name }, signOn: riskOn, eventOn: on });
const slip = (id: string, name: string, decided: string, due: string): Omit<ReviewFact, 'id'> => ({ kind: 'late_slip', record: { kind: 'decision', id, name }, signOn: decided, eventOn: due });
const riskBefore = (id: string, name: string, raised: string, happened: string): Omit<ReviewFact, 'id'> => ({ kind: 'risk_before', record: { kind: 'risk', id, name }, signOn: raised, eventOn: happened });
const decision = (id: string, question: string, decidedOn: string, lookBackOn: string | null, outcome: string | null = null, outcomeOn: string | null = null): ReviewDecision => ({
  id,
  question,
  decidedOn,
  lookBackOn,
  outcome,
  outcomeOn,
});

/** A review's facts, numbered F1… across caught early and caught late, as composeReview numbers them. */
function review(milestone: string, on: string, from: string, early: Omit<ReviewFact, 'id'>[], late: Omit<ReviewFact, 'id'>[], decisions: ReviewDecision[] = []): ReviewFacts {
  let n = 0;
  const number = (f: Omit<ReviewFact, 'id'>): ReviewFact => ({ id: `F${++n}`, ...f });
  return { milestone: { taskId: `m-${milestone}`, name: milestone, occasion: 'passed', on }, from, to: on, early: early.map(number), late: late.map(number), decisions, lastHabit: null };
}

export const HABIT_SCENARIOS: HabitScenario[] = [
  {
    id: 'h01',
    facts: review('Network design accepted', '2027-04-11', '2027-02-01', [], [overdue('t1', 'Client review of the network design', '2027-03-28', true), missed('t2', 'Network design accepted', '2027-04-11')]),
    people: ['Rana Saeed', 'Khalid Omar'],
    expected: ['raise_duty_as_risk', 'ask_before_review_ends'],
    answer: {
      habit: w('Ask the client for word a week before each of their reviews ends.', 'طلب إفادة من العميل قبل انتهاء كل مراجعة لديه بأسبوع.'),
      reasoning: w(
        'The client’s review of the network design passed its date of 28 March 2027 with nothing asked before it, and the milestone after it missed its contract date.',
        'فات موعد مراجعة العميل لتصميم الشبكة في 28 مارس 2027 دون طلب إفادة قبله، ثم فات المعلَمَ الذي يليه موعدُه في العقد.',
      ),
      facts: ['F1', 'F2'],
      from: 'ask_before_review_ends',
    },
  },
  {
    id: 'h02',
    facts: review('Payments live', '2027-05-20', '2027-03-01', [], [issue('i1', 'Payment gateway outage on launch day', '2027-05-18')]),
    people: ['Huda Nasser'],
    expected: ['risk_behind_issue'],
    answer: {
      habit: w('When an issue comes, look for the risk that should have named it, and raise it now.', 'البحث، عند كل مشكلة، عن الخطر الذي كان ينبغي أن يسمّيها، وتسجيله الآن.'),
      reasoning: w('The gateway outage came as an issue with no risk raised before it.', 'جاء انقطاع بوابة الدفع مشكلةً دون خطر سُجّل قبلها.'),
      facts: ['F1'],
      from: 'risk_behind_issue',
    },
  },
  {
    id: 'h03',
    facts: review(
      'Pilot started',
      '2027-04-15',
      '2027-02-15',
      [],
      [slip('d1', 'Move the pilot start by a week?', '2027-04-08', '2027-04-15')],
      [decision('d2', 'Which clinics join the pilot first?', '2027-03-03', '2027-04-01')],
    ),
    people: ['Omar Fadel'],
    expected: ['decide_slips_early', 'record_outcomes'],
    answer: {
      habit: w('Decide a slip at least two weeks before its date.', 'البتّ في كل تأجيل قبل موعده بأسبوعين على الأقل.'),
      reasoning: w('The pilot’s start was moved within 10 working days of its date of 15 April 2027.', 'تقرّر تأجيل بدء التجربة قبل أقل من عشرة أيام عمل من موعده في 15 أبريل 2027.'),
      facts: ['F1'],
      from: 'decide_slips_early',
    },
  },
  {
    id: 'h04',
    facts: review('Data migrated', '2027-06-10', '2027-04-20', [], [overdue('t3', 'Map the legacy fields', '2027-05-27'), overdue('t4', 'Clean the customer records', '2027-06-03')]),
    people: ['Laila Mansour', 'Tariq Nour'],
    expected: ['checkin_two_weeks_before'],
    answer: {
      habit: w('Ask each owner for a check-in two weeks before a due date.', 'طلب تقدير من كل صاحب التزام قبل موعد استحقاقه بأسبوعين.'),
      reasoning: w(
        'Mapping the legacy fields and cleaning the customer records both went past their due dates with no at-risk check-in or ask before them.',
        'تجاوز ربط الحقول القديمة وتنظيف سجلات العملاء موعدَي استحقاقهما دون تقدير «معرّض للخطر» أو طلب إفادة قبلهما.',
      ),
      facts: ['F1', 'F2'],
      from: 'checkin_two_weeks_before',
    },
  },
  {
    id: 'h05',
    facts: review(
      'Design signed off',
      '2027-03-25',
      '2027-01-10',
      [],
      [],
      [decision('d3', 'Do we build the booking screens first?', '2027-01-20', '2027-03-01'), decision('d4', 'Which hosting company do we propose?', '2027-02-02', '2027-03-15')],
    ),
    people: ['Sara Haddad'],
    expected: ['record_outcomes'],
    answer: {
      habit: w('Record each decision’s outcome on its look-back date.', 'تسجيل ما آل إليه كل قرار في موعد مراجعته.'),
      reasoning: w(
        'Both decisions of this period reached their look-back dates, 1 March 2027 and 15 March 2027, with no outcome recorded yet.',
        'بلغ قرارا هذه الفترة موعدَي مراجعتهما، 1 مارس 2027 و15 مارس 2027، ولم يُسجَّل ما آل إليه أيٌّ منهما بعد.',
      ),
      facts: ['F1', 'F2'],
      from: 'record_outcomes',
    },
  },
  {
    id: 'h06',
    facts: review(
      'Integration complete',
      '2027-07-01',
      '2027-04-15',
      [low('t5', 'Build the claims interface', '2027-05-03', '2027-06-01')],
      [overdue('t6', 'Test data extract from the client', '2027-06-14', true)],
    ),
    people: ['Nabil Aziz'],
    expected: ['raise_duty_as_risk', 'ask_before_review_ends'],
    answer: {
      habit: w('Raise a client’s duty as a risk on the day it is made.', 'تسجيل التزام العميل خطرًا في يوم نشوئه.'),
      reasoning: w(
        'The client’s test data extract was due on 14 June 2027 and went past its date with nothing raised before it, while our own work was flagged early.',
        'كان مستخرج بيانات الاختبار من العميل مستحقًا في 14 يونيو 2027 وفات موعده دون أن يُسجَّل شيء قبله، بينما رُصد عملنا مبكرًا.',
      ),
      facts: ['F2', 'F1'],
      from: 'raise_duty_as_risk',
    },
  },
  {
    // The hand-written answer names a person, as a model might: the checks drop it in both languages.
    id: 'h07',
    facts: review('Mobile release', '2027-05-05', '2027-03-15', [], [low('t7', 'Build the offline mode', '2027-04-29', '2027-05-02', 'will_miss')]),
    people: ['Mona Khalil', 'Ziad Faris'],
    expected: ['checkin_two_weeks_before'],
    answer: {
      habit: w('Ask Ziad Faris for a check-in two weeks before each due date.', 'طلب تقدير من Ziad Faris قبل كل موعد استحقاق بأسبوعين.'),
      reasoning: w('The offline mode was flagged will-miss only days before its due date.', 'جاء تقدير «سيفوت» على الوضع غير المتصل قبل موعد استحقاقه بأيام فقط.'),
      facts: ['F1'],
      from: 'checkin_two_weeks_before',
    },
  },
  {
    id: 'h08',
    facts: review(
      'User acceptance testing complete',
      '2027-08-29',
      '2027-06-20',
      [],
      [low('t8', 'Fix the defects found in testing', '2027-08-22', '2027-08-26'), missed('t9', 'User acceptance testing complete', '2027-08-29')],
    ),
    people: ['Samir Adel'],
    expected: ['ask_before_review_ends', 'checkin_two_weeks_before'],
    answer: {
      habit: w('Ask for word a week before a review period ends.', 'طلب إفادة قبل انتهاء فترة المراجعة بأسبوع.'),
      reasoning: w(
        'User acceptance testing missed its contract date of 29 August 2027, and the first sign on the defects came only on 22 August 2027.',
        'فات اختبارَ قبول المستخدم موعدُه في العقد في 29 أغسطس 2027، ولم تأتِ أول إشارة على العيوب إلا في 22 أغسطس 2027.',
      ),
      facts: ['F2', 'F1'],
      from: 'ask_before_review_ends',
    },
  },
  {
    // The English answer holds a figure its facts do not ("three weeks"): the checks drop it. The Arabic keeps to the facts.
    id: 'h09',
    facts: review(
      'Reporting live',
      '2027-09-15',
      '2027-07-01',
      [],
      [issue('i2', 'Dashboards show last month’s figures', '2027-09-02', '2027-08-30'), overdue('t10', 'Load the history tables', '2027-09-08')],
    ),
    people: ['Lubna Tarek', 'Adam Wael'],
    expected: ['risk_behind_issue', 'checkin_two_weeks_before'],
    answer: {
      habit: w('When an issue comes, look for the risk that should have named it three weeks earlier.', 'البحث، عند كل مشكلة، عن الخطر الذي كان ينبغي أن يسمّيها قبلها بوقت كافٍ.'),
      reasoning: w(
        'The stale dashboards came as an issue on 2 September 2027 whose risk was raised only on 30 August 2027.',
        'جاءت لوحات المعلومات المتأخرة مشكلةً في 2 سبتمبر 2027، ولم يُسجَّل خطرها إلا في 30 أغسطس 2027.',
      ),
      facts: ['F1'],
      from: 'risk_behind_issue',
    },
  },
  {
    id: 'h10',
    facts: review(
      'Training complete',
      '2027-10-20',
      '2027-08-15',
      [riskBefore('r1', 'Trainers unavailable in October', '2027-08-20', '2027-10-04')],
      [slip('d5', 'Move the second training week?', '2027-10-14', '2027-10-20')],
      [decision('d6', 'Do we train the clinics in groups?', '2027-09-01', null, 'Groups of eight worked well.', '2027-10-01')],
    ),
    people: ['Rula Sami', 'Hadi Amin'],
    expected: ['decide_slips_early'],
    answer: {
      habit: w('Decide a slip at least two weeks before its date.', 'البتّ في كل تأجيل قبل موعده بأسبوعين على الأقل.'),
      reasoning: w(
        'The second training week was moved on 14 October 2027, within 10 working days of its date, though the trainers’ risk had been raised early.',
        'تقرّر تأجيل أسبوع التدريب الثاني في 14 أكتوبر 2027، قبل أقل من عشرة أيام عمل من موعده، مع أن خطر غياب المدرّبين سُجّل مبكرًا.',
      ),
      facts: ['F2', 'F1'],
      from: 'decide_slips_early',
    },
  },
];

/** Every scenario in English and in Arabic: the 20 cases. */
export const HABIT_CASES: HabitCase[] = HABIT_SCENARIOS.flatMap((x) => (['en', 'ar'] as const).map((language) => ({ ...x, case: `${x.id}-${language}`, language })));
