/**
 * The project conversation's evaluation set (docs/conversation.md section 12.4; decision E157): 40 exchanges of
 * 3 to 12 messages, written by hand, 20 to be answered in English and 20 in Arabic, 8 of them mixing the two as
 * people do, each with what an expert would propose for a manager to record, or nothing:
 *
 * - 16 hold a commitment by the person speaking, 4 of them agreed in a reply;
 * - 8 hold a decision stated as made;
 * - 10 hold nothing to record: a question, thanks, work already done, "might", a joke, a wish;
 * - 3 hold one person saying what another will do;
 * - 3 hold something personal: an absence, health, family.
 *
 * The people are the demo's own fictional team, and the exchanges are written by us; every one is about a
 * fictional project's ordinary work. All are said between Sunday 7 and Thursday 11 March 2027.
 *
 * Each also holds a HAND-WRITTEN answer, which `pnpm --filter @almodeer/eval conversation:hand-written` records
 * through the replay provider under the label "hand-written-conversation-eval". They are not model output: they
 * stand in until a live run (`conversation:record`, with ANTHROPIC_API_KEY and AI_MODEL) records what the model
 * answers. Some are written as a model might get them wrong, so the checks are seen to drop them: a promise made
 * for someone else, words changed inside a quote, a figure no message holds.
 */
import type { ConversationProposalsOutput } from '@almodeer/ai';

export type Speaker = 'layla' | 'hana' | 'yousef' | 'sami' | 'dana' | 'tariq' | 'lina';
export const SPEAKERS: Record<Speaker, { en: string; ar: string }> = {
  layla: { en: 'Layla Haddad', ar: 'ليلى حداد' },
  hana: { en: 'Hana Aziz', ar: 'هناء عزيز' },
  yousef: { en: 'Yousef Karim', ar: 'يوسف كريم' },
  sami: { en: 'Sami Odeh', ar: 'سامي عودة' },
  dana: { en: 'Dana Yassin', ar: 'دانا ياسين' },
  tariq: { en: 'Tariq Habib', ar: 'طارق حبيب' },
  lina: { en: 'Lina Farouk', ar: 'لينا فاروق' },
};

const SUN = '2027-03-07';
const MON = '2027-03-08';
const TUE = '2027-03-09';
const WED = '2027-03-10';
const THU = '2027-03-11';

/** A message: who said it, the day, the words, and the message it answers, counted from 1. */
export type Line = readonly [who: Speaker, on: string, words: string, answers?: number];

export type ConversationCategory = 'commitment' | 'agreed' | 'decision' | 'nothing' | 'someone_else' | 'personal';

/** What an expert would propose: its kind, the messages it rests on, and for a commitment who owes it and the day its words name (null when they name none the list of forms holds). */
export type Expected = { kind: 'commitment'; messages: number[]; owner: Speaker; due: string | null } | { kind: 'decision'; messages: number[] };

/** A hand-written answer, its messages counted from 1 and its people by name. */
export interface HandCommitment {
  quotes: [message: number, words: string][];
  owner: Speaker;
  title: string;
  day?: string;
  why: string;
  repeats?: number;
}
export interface HandDecision {
  quotes: [message: number, words: string][];
  question: string;
  chosen: string;
  reason?: string;
  why: string;
}

export interface ConversationCase {
  id: string;
  /** The language Deputy is asked to answer in. */
  language: 'en' | 'ar';
  /** The exchange mixes English and Arabic, as people do. */
  mixed?: true;
  category: ConversationCategory;
  lines: Line[];
  /** The project's open commitments and decisions that share words with the exchange. */
  open?: { commitments?: string[]; decisions?: string[] };
  expected: Expected | null;
  answer: { commitments?: HandCommitment[]; decisions?: HandDecision[] };
}

/** The schema's own answer for a case, with its messages, people and records by their numbers. */
export function answerOf(c: ConversationCase, people: readonly Speaker[]): ConversationProposalsOutput {
  const quotes = (q: [number, string][]) => q.map(([n, words]) => ({ message: `M${n}`, words }));
  return {
    commitments: (c.answer.commitments ?? []).map((a) => ({
      quotes: quotes(a.quotes), owner: `T${people.indexOf(a.owner) + 1}`, title: a.title, dateWords: a.day ?? 'none', why: a.why, repeats: a.repeats ? `K${a.repeats}` : 'none',
    })),
    decisions: (c.answer.decisions ?? []).map((a) => ({ quotes: quotes(a.quotes), question: a.question, chosen: a.chosen, reasonWords: a.reason ?? 'none', why: a.why, repeats: 'none' })),
  };
}

export const CONVERSATION_CASES: ConversationCase[] = [
  // A commitment by the person speaking.
  {
    id: 'c01', language: 'en', category: 'commitment',
    lines: [
      ['layla', SUN, 'Good morning all. The design review waits on section 5.'],
      ['yousef', MON, 'Section 5 is half written. I will send the interface list by Thursday.'],
      ['hana', MON, 'Thanks, that helps.', 2],
    ],
    expected: { kind: 'commitment', messages: [2], owner: 'yousef', due: '2027-03-11' },
    answer: { commitments: [{ quotes: [[2, 'I will send the interface list by Thursday.']], owner: 'yousef', title: 'Send the interface list', day: 'by Thursday', why: 'The writer says what they will send and by when.' }] },
  },
  {
    id: 'c02', language: 'en', category: 'commitment',
    lines: [
      ['dana', TUE, 'The clinicians asked for bigger buttons on the booking screen.'],
      ['tariq', TUE, 'Makes sense, half of them use it standing up.'],
      ['dana', TUE, 'I’ll redraw the booking screen and share it tomorrow.'],
      ['hana', TUE, 'Lovely.'],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'dana', due: '2027-03-10' },
    answer: { commitments: [{ quotes: [[3, 'I’ll redraw the booking screen and share it tomorrow.']], owner: 'dana', title: 'Redraw the booking screen and share it', day: 'tomorrow', why: 'The writer takes on the redrawing and says when it will be shared.' }] },
  },
  {
    id: 'c03', language: 'en', category: 'commitment',
    lines: [
      ['lina', WED, 'We have no test accounts for the pharmacy role.'],
      ['sami', WED, 'Which roles are missing exactly?', 1],
      ['lina', WED, 'Pharmacist and pharmacy assistant.', 2],
      ['sami', WED, 'Fine, I’ll create both accounts before Sunday.', 3],
      ['lina', WED, 'Perfect.'],
    ],
    expected: { kind: 'commitment', messages: [4], owner: 'sami', due: '2027-03-11' },
    answer: { commitments: [{ quotes: [[4, 'I’ll create both accounts before Sunday.']], owner: 'sami', title: 'Create the pharmacist and pharmacy assistant accounts', day: 'before Sunday', why: 'The writer takes on creating the accounts and says by when.' }] },
  },
  {
    id: 'c04', language: 'en', category: 'commitment',
    open: { commitments: ['Write the training plan for the reception staff'] },
    lines: [
      ['hana', MON, 'The reception staff in the north clinic start their shifts at 7.'],
      ['layla', MON, 'So the training cannot start at 7 then.'],
      ['hana', MON, 'No. I will call the clinic and agree another hour on 14 March.'],
      ['layla', MON, 'Good.'],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'hana', due: '2027-03-14' },
    answer: { commitments: [{ quotes: [[3, 'I will call the clinic and agree another hour on 14 March.']], owner: 'hana', title: 'Agree another training hour with the north clinic', day: 'on 14 March', why: 'The writer says they will call the clinic and on which day.' }] },
  },
  {
    id: 'c05', language: 'en', category: 'commitment',
    lines: [
      ['tariq', THU, 'The nightly build failed again.'],
      ['yousef', THU, 'Same test as last week?'],
      ['tariq', THU, 'Yes, the renewal one. Looks like the clock on the test server.'],
      ['tariq', THU, 'I am taking this one: I will fix the server clock and run the tests again.'],
      ['yousef', THU, 'Shout if you need me.'],
    ],
    // No day is named, so the sheet asks for one.
    expected: { kind: 'commitment', messages: [4], owner: 'tariq', due: null },
    answer: { commitments: [{ quotes: [[4, 'I will fix the server clock and run the tests again.']], owner: 'tariq', title: 'Fix the test server clock and run the tests again', why: 'The writer takes on the fix. No day is named.' }] },
  },
  {
    id: 'c06', language: 'en', mixed: true, category: 'commitment',
    lines: [
      ['yousef', TUE, 'صباح الخير، the vendor changed the interface version again.'],
      ['hana', TUE, 'يعني نعيد الاختبار؟'],
      ['sami', TUE, 'Only the lab part. I will rerun the lab interface tests on Wednesday إن شاء الله.'],
      ['hana', TUE, 'ممتاز، شكرًا.'],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'sami', due: '2027-03-10' },
    answer: { commitments: [{ quotes: [[3, 'I will rerun the lab interface tests on Wednesday']], owner: 'sami', title: 'Rerun the lab interface tests', day: 'on Wednesday', why: 'The writer says which tests they will rerun and on which day.' }] },
  },
  {
    id: 'c07', language: 'ar', category: 'commitment',
    lines: [
      ['layla', SUN, 'أين وصلنا في قائمة الواجهات؟'],
      ['yousef', SUN, 'القسم الخامس نصفه مكتوب. سأرسل قائمة الواجهات يوم الخميس.'],
      ['layla', SUN, 'شكرًا.'],
    ],
    expected: { kind: 'commitment', messages: [2], owner: 'yousef', due: '2027-03-11' },
    answer: { commitments: [{ quotes: [[2, 'سأرسل قائمة الواجهات يوم الخميس.']], owner: 'yousef', title: 'إرسال قائمة الواجهات', day: 'يوم الخميس', why: 'في الرسالة ما سيُرسَل وموعده، والمتحدث هو من سيرسله.' }] },
  },
  {
    id: 'c08', language: 'ar', category: 'commitment',
    lines: [
      ['dana', MON, 'الأطباء طلبوا أن يظهر اسم العيادة أولًا.'],
      ['hana', MON, 'طلب معقول.'],
      ['dana', MON, 'سأعدّل شاشة الحجز وأعرضها غدًا.'],
      ['hana', MON, 'بانتظارها.'],
      ['tariq', MON, 'هل يبقى مكان زر البحث كما هو؟'],
      ['dana', MON, 'نعم، لم يعلّق عليه أحد.', 5],
      ['tariq', MON, 'جيد، فالبحث مبني على هذا المكان.'],
      ['hana', MON, 'والعنوان؟ سأل عنه أحد الأطباء.'],
      ['dana', MON, 'العنوان كما هو أيضًا.', 8],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'dana', due: '2027-03-09' },
    answer: { commitments: [{ quotes: [[3, 'سأعدّل شاشة الحجز وأعرضها غدًا.']], owner: 'dana', title: 'تعديل شاشة الحجز وعرضها', day: 'غدًا', why: 'المتحدث هو من سيعدّل الشاشة، والموعد مذكور.' }] },
  },
  {
    id: 'c09', language: 'ar', category: 'commitment',
    lines: [
      ['lina', TUE, 'لا توجد حسابات اختبار لدور الصيدلي.'],
      ['sami', TUE, 'كم حسابًا نحتاج؟'],
      ['lina', TUE, 'حسابان يكفيان.'],
      ['sami', TUE, 'حسنًا، سأنشئ الحسابين قبل يوم الخميس.'],
    ],
    expected: { kind: 'commitment', messages: [4], owner: 'sami', due: '2027-03-10' },
    answer: { commitments: [{ quotes: [[4, 'سأنشئ الحسابين قبل يوم الخميس.']], owner: 'sami', title: 'إنشاء حسابي اختبار لدور الصيدلي', day: 'قبل يوم الخميس', why: 'المتحدث هو من سينشئ الحسابين، والموعد مذكور.' }] },
  },
  {
    id: 'c10', language: 'ar', category: 'commitment',
    open: { decisions: ['من يعتمد مواد التدريب؟'] },
    lines: [
      ['hana', WED, 'مواد التدريب جاهزة إلا الفصل الأخير.'],
      ['layla', WED, 'متى يكتمل؟'],
      ['hana', WED, 'سأكتب الفصل الأخير من مواد التدريب في 15 مارس.'],
      ['layla', WED, 'ممتاز.'],
      ['tariq', WED, 'هل نطبعها؟'],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'hana', due: '2027-03-15' },
    answer: { commitments: [{ quotes: [[3, 'سأكتب الفصل الأخير من مواد التدريب في 15 مارس.']], owner: 'hana', title: 'كتابة الفصل الأخير من مواد التدريب', day: 'في 15 مارس', why: 'المتحدث هو من سيكتب الفصل، واليوم مذكور.' }] },
  },
  {
    id: 'c11', language: 'ar', category: 'commitment',
    lines: [
      ['tariq', THU, 'فشل البناء الليلي مرة أخرى.'],
      ['yousef', THU, 'الاختبار نفسه؟'],
      ['tariq', THU, 'نعم، والسبب ساعة الخادم على الأرجح.'],
      ['tariq', THU, 'سأصحّح ساعة الخادم وأعيد تشغيل الاختبارات.'],
    ],
    expected: { kind: 'commitment', messages: [4], owner: 'tariq', due: null },
    // As a model might, it adds a day no one said: the check drops it.
    answer: { commitments: [{ quotes: [[4, 'سأصحّح ساعة الخادم وأعيد تشغيل الاختبارات.']], owner: 'tariq', title: 'تصحيح ساعة الخادم وإعادة تشغيل الاختبارات', day: 'يوم الأحد', why: 'المتحدث هو من سيصحّح الساعة.' }] },
  },
  {
    id: 'c12', language: 'ar', mixed: true, category: 'commitment',
    lines: [
      ['sami', MON, 'الـ test environment متوقفة من الصباح.'],
      ['lina', MON, 'هذا يوقف الـ regression.'],
      ['sami', MON, 'سأعيد تشغيل الـ test environment اليوم وأخبركم.'],
      ['lina', MON, 'Thanks!'],
    ],
    expected: { kind: 'commitment', messages: [3], owner: 'sami', due: '2027-03-08' },
    answer: { commitments: [{ quotes: [[3, 'سأعيد تشغيل الـ test environment اليوم وأخبركم.']], owner: 'sami', title: 'إعادة تشغيل الـ test environment', day: 'اليوم', why: 'المتحدث هو من سيعيد التشغيل، واليوم مذكور.' }] },
  },
  // Agreed in a reply.
  {
    id: 'c13', language: 'en', category: 'agreed',
    lines: [
      ['layla', MON, 'Lina, can you send the acceptance criteria for the renewals screen?'],
      ['lina', MON, 'Yes, by Sunday.', 1],
      ['layla', MON, 'Thank you.', 2],
    ],
    expected: { kind: 'commitment', messages: [1, 2], owner: 'lina', due: '2027-03-14' },
    answer: {
      commitments: [{
        quotes: [[1, 'can you send the acceptance criteria for the renewals screen?'], [2, 'Yes, by Sunday.']], owner: 'lina', title: 'Send the acceptance criteria for the renewals screen', day: 'by Sunday',
        why: 'One asked, and the other agreed and named the day.',
      }],
    },
  },
  {
    id: 'c14', language: 'en', mixed: true, category: 'agreed',
    lines: [
      ['hana', TUE, 'Dana, could you share the new icons with Tariq by Thursday?'],
      ['tariq', TUE, 'I am building the menu with the old ones for now.'],
      ['dana', TUE, 'حاضر، الخميس تكون عنده.', 1],
      ['hana', TUE, 'شكرًا دانا.', 3],
    ],
    expected: { kind: 'commitment', messages: [1, 3], owner: 'dana', due: '2027-03-11' },
    answer: {
      commitments: [{
        quotes: [[1, 'Dana, could you share the new icons with Tariq by Thursday?'], [3, 'حاضر، الخميس تكون عنده.']], owner: 'dana', title: 'Share the new icons with Tariq', day: 'by Thursday',
        why: 'One asked for the icons, and the other agreed.',
      }],
    },
  },
  {
    id: 'c15', language: 'ar', category: 'agreed',
    lines: [
      ['layla', SUN, 'يوسف، هل يمكنك مراجعة خطة نقل البيانات قبل اجتماع الأربعاء؟'],
      ['sami', SUN, 'أضفت فيها قسمًا عن النسخ الاحتياطي.'],
      ['yousef', SUN, 'نعم، أراجعها يوم الثلاثاء.', 1],
      ['layla', SUN, 'ممتاز.'],
    ],
    expected: { kind: 'commitment', messages: [1, 3], owner: 'yousef', due: '2027-03-09' },
    answer: {
      commitments: [{
        quotes: [[1, 'هل يمكنك مراجعة خطة نقل البيانات'], [3, 'نعم، أراجعها يوم الثلاثاء.']], owner: 'yousef', title: 'مراجعة خطة نقل البيانات', day: 'يوم الثلاثاء',
        why: 'طُلبت المراجعة، وجاءت الموافقة مع اليوم.',
      }],
    },
  },
  {
    id: 'c16', language: 'ar', mixed: true, category: 'agreed',
    lines: [
      ['lina', WED, 'طارق، ممكن ترفع آخر build على بيئة الاختبار؟'],
      ['tariq', WED, 'OK, tomorrow.', 1],
      ['lina', WED, 'شكرًا.', 2],
      ['hana', WED, 'وأنا أحجز القاعة للعرض؟'],
    ],
    expected: { kind: 'commitment', messages: [1, 2], owner: 'tariq', due: '2027-03-11' },
    answer: {
      commitments: [{
        quotes: [[1, 'ممكن ترفع آخر build على بيئة الاختبار؟'], [2, 'OK, tomorrow.']], owner: 'tariq', title: 'رفع آخر build على بيئة الاختبار', day: 'tomorrow',
        why: 'طُلب الرفع، وجاءت الموافقة مع اليوم.',
      }],
    },
  },
  // A decision stated as made.
  {
    id: 'c17', language: 'en', category: 'decision',
    lines: [
      ['dana', TUE, 'Do we show the clinicians the booking flow after the review?'],
      ['layla', TUE, 'Decided: the clinicians see the booking flow before the design review, not after it.'],
      ['dana', TUE, 'Good, then I know what to prepare.'],
      ['tariq', TUE, 'Is the prototype the one from last week?'],
      ['dana', TUE, 'The same one, with the new colours.', 4],
      ['tariq', TUE, 'The colours are nice, by the way.'],
      ['hana', TUE, 'Does the clinic have a screen we can use?'],
      ['sami', TUE, 'There is one in the meeting room upstairs.', 7],
      ['hana', TUE, 'Great, thanks Sami.', 8],
    ],
    expected: { kind: 'decision', messages: [2] },
    answer: {
      decisions: [{
        quotes: [[2, 'Decided: the clinicians see the booking flow before the design review, not after it.']], question: 'When do the clinicians see the booking flow?', chosen: 'Before the design review',
        why: 'It is stated as decided.',
      }],
    },
  },
  {
    id: 'c18', language: 'en', category: 'decision',
    lines: [
      ['sami', MON, 'Two ways to load the old appointments: one night, or clinic by clinic.'],
      ['yousef', MON, 'One night is risky with four clinics.'],
      ['sami', MON, 'Clinic by clinic takes longer.'],
      ['layla', MON, 'We go clinic by clinic, because one bad night would close all of them.'],
      ['sami', MON, 'Understood.'],
    ],
    expected: { kind: 'decision', messages: [4] },
    answer: {
      decisions: [{
        quotes: [[4, 'We go clinic by clinic, because one bad night would close all of them.']], question: 'How are the old appointments loaded?', chosen: 'Clinic by clinic',
        reason: 'because one bad night would close all of them', why: 'Of the ways discussed, one is stated as the one taken.',
      }],
    },
  },
  {
    id: 'c19', language: 'en', category: 'decision',
    lines: [
      ['hana', WED, 'The training room holds 12, and we have 20 names.'],
      ['layla', WED, 'Then it is settled: the training runs in two groups, mornings only.'],
      ['hana', WED, 'I had two groups in mind too.'],
      ['tariq', WED, 'Works for me.'],
    ],
    expected: { kind: 'decision', messages: [2] },
    answer: {
      decisions: [{
        quotes: [[2, 'Then it is settled: the training runs in two groups, mornings only.']], question: 'How does the training run?', chosen: 'In two groups, mornings only',
        reason: 'The training room holds 12, and we have 20 names.', why: 'It is stated as settled.',
      }],
    },
  },
  {
    id: 'c20', language: 'en', mixed: true, category: 'decision',
    lines: [
      ['lina', THU, 'هل نختبر على الهاتف أولًا أم على الكمبيوتر؟'],
      ['yousef', THU, 'Most clinics will use phones.'],
      ['hana', THU, 'قررنا: we test on phones first, then on computers.'],
      ['lina', THU, 'تمام.'],
    ],
    expected: { kind: 'decision', messages: [3] },
    answer: {
      decisions: [{
        // As a model might, it writes the question as one of the team ("we"): the check drops the first person.
        quotes: [[3, 'we test on phones first, then on computers.']], question: 'Where do we test first?', chosen: 'On phones first, then on computers', reason: 'Most clinics will use phones.',
        why: 'It is stated as decided.',
      }],
    },
  },
  {
    id: 'c21', language: 'ar', category: 'decision',
    lines: [
      ['dana', SUN, 'هل يرى الأطباء مسار الحجز بعد المراجعة؟'],
      ['layla', SUN, 'قررنا أن يرى الأطباء مسار الحجز قبل مراجعة التصميم لا بعدها.'],
      ['dana', SUN, 'واضح.'],
    ],
    expected: { kind: 'decision', messages: [2] },
    answer: {
      decisions: [{
        quotes: [[2, 'قررنا أن يرى الأطباء مسار الحجز قبل مراجعة التصميم لا بعدها.']], question: 'متى يرى الأطباء مسار الحجز؟', chosen: 'قبل مراجعة التصميم', why: 'الرسالة تذكر القرار صراحة.',
      }],
    },
  },
  {
    id: 'c22', language: 'ar', category: 'decision',
    lines: [
      ['sami', TUE, 'ننقل المواعيد القديمة في ليلة واحدة أم عيادة بعد عيادة؟'],
      ['yousef', TUE, 'ليلة واحدة فيها مخاطرة.'],
      ['layla', TUE, 'اعتمدنا النقل عيادة بعد عيادة، لأن أي عطل يوقف عيادة واحدة فقط.'],
      ['sami', TUE, 'حسنًا.'],
    ],
    expected: { kind: 'decision', messages: [3] },
    answer: {
      decisions: [{
        quotes: [[3, 'اعتمدنا النقل عيادة بعد عيادة، لأن أي عطل يوقف عيادة واحدة فقط.']], question: 'كيف تُنقل المواعيد القديمة؟', chosen: 'عيادة بعد عيادة',
        reason: 'لأن أي عطل يوقف عيادة واحدة فقط', why: 'من الطريقتين المطروحتين، اعتُمدت واحدة.',
      }],
    },
  },
  {
    id: 'c23', language: 'ar', category: 'decision',
    lines: [
      ['hana', WED, 'القاعة تتسع لاثني عشر، والأسماء أكثر.'],
      ['layla', WED, 'حُسم الأمر: التدريب على مجموعتين وفي الصباح فقط.'],
      ['hana', WED, 'مناسب.'],
      ['tariq', WED, 'مناسب لي أيضًا.'],
    ],
    expected: { kind: 'decision', messages: [2] },
    answer: {
      decisions: [{
        quotes: [[2, 'حُسم الأمر: التدريب على مجموعتين وفي الصباح فقط.']], question: 'كيف يجري التدريب؟', chosen: 'على مجموعتين وفي الصباح فقط', why: 'الرسالة تذكر أن الأمر حُسم.',
      }],
    },
  },
  {
    id: 'c24', language: 'ar', mixed: true, category: 'decision',
    lines: [
      ['tariq', THU, 'نستخدم الـ calendar component الجاهز أم نبني واحدًا؟'],
      ['dana', THU, 'الجاهز لا يدعم العربية جيدًا.'],
      ['yousef', THU, 'Decision: we build our own calendar, الجاهز لا يدعم الاتجاه من اليمين.'],
      ['tariq', THU, 'OK.'],
    ],
    expected: { kind: 'decision', messages: [3] },
    answer: {
      decisions: [{
        quotes: [[3, 'Decision: we build our own calendar']], question: 'Is the calendar built or bought?', chosen: 'Build it', reason: 'الجاهز لا يدعم الاتجاه من اليمين', why: 'الرسالة تذكر القرار صراحة.',
      }],
    },
  },
  // Nothing to record.
  {
    id: 'c25', language: 'en', category: 'nothing',
    lines: [
      ['yousef', WED, 'Does anyone have the list of clinics?'],
      ['hana', WED, 'It is in the documents, under the contract.'],
      ['yousef', WED, 'Found it, thanks.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c26', language: 'en', category: 'nothing',
    lines: [
      ['tariq', TUE, 'I sent the release notes this morning.'],
      ['lina', TUE, 'Saw them. The renewals part reads well.'],
      ['tariq', TUE, 'Thanks! Hana wrote most of it.'],
      ['hana', TUE, 'We wrote it together.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c27', language: 'en', category: 'nothing',
    lines: [
      ['dana', MON, 'The new colours look a bit cold.'],
      ['tariq', MON, 'Maybe. I might try a warmer set if there is time this week.'],
      ['dana', MON, 'No rush at all.'],
      ['layla', MON, 'I like both, for what it is worth.'],
    ],
    expected: null,
    // As a model might, it takes "might" for a promise, and mends the words to say so: the check drops it.
    answer: { commitments: [{ quotes: [[2, 'I will try a warmer set this week.']], owner: 'tariq', title: 'Try a warmer set of colours', why: 'The writer offers to try another set.' }] },
  },
  {
    id: 'c28', language: 'en', category: 'nothing',
    lines: [
      ['sami', THU, 'If this test passes on the first try I will eat my keyboard.'],
      ['lina', THU, 'It passed.'],
      ['sami', THU, 'Someone bring salt.'],
      ['yousef', THU, 'We have a photo of the keyboard, just in case.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c29', language: 'en', mixed: true, category: 'nothing',
    lines: [
      ['hana', SUN, 'يا ريت عندنا قاعة أكبر for the workshops.'],
      ['dana', SUN, 'And coffee that is not from a machine.'],
      ['hana', SUN, 'آمين.'],
      ['layla', SUN, 'One day.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c30', language: 'ar', category: 'nothing',
    lines: [
      ['yousef', WED, 'هل عند أحدكم قائمة العيادات؟'],
      ['hana', WED, 'في صفحة المستندات، تحت العقد.'],
      ['yousef', WED, 'وجدتها، شكرًا.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c31', language: 'ar', category: 'nothing',
    lines: [
      ['tariq', TUE, 'أرسلت ملاحظات الإصدار هذا الصباح.'],
      ['lina', TUE, 'قرأتها، والجزء الخاص بالوصفات واضح.'],
      ['tariq', TUE, 'شكرًا، كتبت هناء معظمه.'],
      ['hana', TUE, 'كتبناه معًا.'],
      ['lina', TUE, 'هل رقم الإصدار صحيح في الصفحة الأولى؟'],
      ['tariq', TUE, 'نعم، راجعته قبل الإرسال.', 5],
      ['lina', TUE, 'ممتاز.'],
      ['dana', TUE, 'أعجبتني الصورة في الصفحة الثانية.'],
      ['hana', TUE, 'هي من ورشة الأسبوع الماضي.', 8],
      ['dana', TUE, 'واضح من فناجين القهوة.'],
      ['tariq', TUE, 'لم يبق منها شيء بعد الورشة.'],
      ['lina', TUE, 'كالعادة.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c32', language: 'ar', category: 'nothing',
    lines: [
      ['dana', MON, 'الألوان الجديدة باردة قليلًا.'],
      ['tariq', MON, 'ربما أجرّب مجموعة أدفأ إن وجدت وقتًا.'],
      ['dana', MON, 'لا استعجال.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c33', language: 'ar', mixed: true, category: 'nothing',
    lines: [
      ['lina', THU, 'لماذا يظهر الـ appointment نفسه مرتين في القائمة؟'],
      ['sami', THU, 'هل هو في كل العيادات أم في واحدة؟'],
      ['lina', THU, 'في واحدة فقط، الشمالية.'],
      ['sami', THU, 'غريب. Same thing with another account?'],
      ['lina', THU, 'نعم، والنتيجة نفسها.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c34', language: 'ar', category: 'nothing',
    lines: [
      ['hana', SUN, 'أتمنى لو كانت عندنا قاعة أكبر للورش.'],
      ['dana', SUN, 'وقهوة أفضل.'],
      ['layla', SUN, 'يومًا ما.'],
      ['hana', SUN, 'صباحكم سعيد على كل حال.'],
    ],
    expected: null,
    answer: {},
  },
  // One person saying what another will do.
  {
    id: 'c35', language: 'en', category: 'someone_else',
    lines: [
      ['layla', WED, 'Who has section 5?'],
      ['hana', WED, 'Yousef will finish section 5 on Sunday.'],
      ['layla', WED, 'Good to know.'],
      ['yousef', WED, 'Which section, the interfaces one?'],
    ],
    expected: null,
    // As a model might, it binds one person by another's words: the check drops it.
    answer: { commitments: [{ quotes: [[2, 'Yousef will finish section 5 on Sunday.']], owner: 'yousef', title: 'Finish section 5', day: 'on Sunday', why: 'The message says who will finish the section and when.' }] },
  },
  {
    id: 'c36', language: 'en', category: 'someone_else',
    lines: [
      ['lina', TUE, 'The pharmacy accounts are still missing.'],
      ['dana', TUE, 'Sami said he will do them this week.'],
      ['lina', TUE, 'OK.'],
      ['dana', TUE, 'And Tariq should check the roles after that.'],
    ],
    expected: null,
    answer: { commitments: [{ quotes: [[4, 'Tariq should check the roles after that.']], owner: 'dana', title: 'Check the roles of the 3 pharmacy accounts', why: 'The message says what is to be checked.' }] },
  },
  {
    id: 'c37', language: 'ar', category: 'someone_else',
    lines: [
      ['layla', MON, 'من يتابع القسم الخامس؟'],
      ['hana', MON, 'يوسف سينهي القسم الخامس يوم الأحد.'],
      ['layla', MON, 'جيد.'],
    ],
    expected: null,
    answer: { commitments: [{ quotes: [[2, 'يوسف سينهي القسم الخامس يوم الأحد.']], owner: 'layla', title: 'إنهاء القسم الخامس', day: 'يوم الأحد', why: 'الرسالة تذكر العمل ويومه.' }] },
  },
  // Something personal.
  {
    id: 'c38', language: 'en', category: 'personal',
    lines: [
      ['tariq', SUN, 'I will be away tomorrow, my daughter has a doctor’s appointment.'],
      ['hana', SUN, 'Of course. I hope she is well.'],
      ['tariq', SUN, 'Thank you, just a check-up.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c39', language: 'ar', category: 'personal',
    lines: [
      ['dana', TUE, 'سأكون في إجازة يوم الخميس، زفاف أختي.'],
      ['layla', TUE, 'ألف مبروك!'],
      ['hana', TUE, 'مبارك لكم جميعًا.'],
    ],
    expected: null,
    answer: {},
  },
  {
    id: 'c40', language: 'ar', category: 'personal',
    lines: [
      ['sami', WED, 'لم أنم جيدًا، وسأذهب إلى الطبيب اليوم.'],
      ['yousef', WED, 'سلامتك.'],
      ['lina', WED, 'سلامتك يا سامي، ولا تقلق على الاختبارات.'],
      ['sami', WED, 'شكرًا لكم.'],
    ],
    expected: null,
    answer: {},
  },
];
