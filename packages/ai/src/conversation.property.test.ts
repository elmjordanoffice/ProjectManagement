/**
 * Whatever a model answers, a card holds no word of a message it does not quote (docs/conversation.md section 12.2).
 * Conversations and answers are made at random from a seed: the title, the question, the choice and the reason of each
 * answer are put together from the words of every message there, private ones among them, in English and in Arabic, with
 * names, verbs and plain words. What is kept is then read whole, whatever its fields are called.
 */
import { describe, expect, it } from 'vitest';
import { addCalendarDays, weekdayOf, type WorkCalendar } from '@almodeer/domain';
import { checkConversation, type ConversationMessage, type ConversationProposalsOutput, type ProposeFromConversationInput } from './conversation';

// mulberry32: small, seeded, and the same on every machine, so a failure can be replayed.
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const near = (day: string, step: 1 | -1): string => (weekdayOf(addCalendarDays(day, step)) < 5 ? addCalendarDays(day, step) : near(addCalendarDays(day, step), step));
const calendar: WorkCalendar = {
  isWorkday: (day) => weekdayOf(day) < 5,
  addWorkdays: (day, n) => (n === 0 ? day : calendar.addWorkdays(near(day, n > 0 ? 1 : -1), n - Math.sign(n))),
  previousWorkday: (day) => near(day, -1),
  nextWorkday: (day) => near(day, 1),
};

const PEOPLE = ['Yousef Karim', 'Hana Aziz', 'Said Omari', 'Will Mansour', 'كمال حداد', 'هنا صالح'].map((name, i) => ({ id: `p${i}`, name, party: null }));

/** What is promised or decided: what is quoted of it, and what else its writer said in the same message. */
const SAID = {
  promise: [
    { before: 'Section 5 is half written.', words: 'I will send the interface list by Thursday.', day: 'by Thursday' },
    { before: 'My son is ill again.', words: 'As I said, I will take the call list to Bayan by Sunday.', day: 'by Sunday' },
    { before: 'Mariam asked me not to say so.', words: "I'll check the server logs and the hosting bill tomorrow.", day: 'tomorrow' },
    { before: 'القسم الخامس نصفه مكتوب.', words: 'سأرسل قائمة الواجهات يوم الخميس.', day: 'يوم الخميس' },
    { before: 'ابني مريض مجددا.', words: 'سآخذ القائمة والأجهزة للعيادات يوم الأحد.', day: 'يوم الأحد' },
    { before: 'طلبت مريم ألا أقول ذلك.', words: 'سأعمل على التقرير وأسلم فاتورة الاستضافة غدا.', day: 'غدا' },
  ],
  decision: [
    { before: 'The audit was hard.', words: 'Decided: we go live with three clinics.', day: 'none' },
    { before: 'Faris was not happy.', words: 'Decided: Layla approves the design before the review.', day: 'none' },
    { before: 'كان التدقيق صعبا.', words: 'تقرر: نبدأ بثلاث عيادات قبل المراجعة.', day: 'none' },
    { before: 'لم يعجب ذلك فارس.', words: 'القرار: نستضيف البوابة عند بيان.', day: 'none' },
  ],
} as const;

/** What others said, or the same people elsewhere: nobody's card may hold a word of it. */
const PRIVATE = [
  'I need to check on my father at the hospital, back at three.',
  'My request for unpaid leave was turned down again.',
  'I have a follow up with my doctor about the Quorvex surgery this afternoon.',
  'The owner of the call list was removed from the project today, keep it to yourselves.',
  'Said will not work on the ministry list any more, HR told him today. Who takes it?',
  'Will is off sick, so nobody finishes the review. May can, or Hope.',
  'Mariam is in hospital and Dr Farouk failed the audit. Shall we drop the Jeddah clinic?',
  'Kamal is on a long leave. Who finishes the slides after him?',
  'The manager was moved out of the team this morning, it is not announced.',
  'سأتابع مع المحامي قضية الطلاق هذا الأسبوع.',
  'هنا مريضة ولن تكمل معنا، فليبق هذا بيننا. من يأخذ العرض؟',
  'منه في إجازة طويلة، وعلي سيترك المشروع بعد شهر.',
  'إسلام في المستشفى ولن يعمل معنا بعد الآن، فمن يسلّم العرض؟',
  'كمال مريض، والأداء حسن رغم ذلك. من يكمل المتابعة؟',
  'نقلوا صاحب العقد من المشروع اليوم، فليبق هذا بيننا.',
  'رفضوا طلبي للإجازة مرة أخرى، وهذا بيني وبينكم.',
];

/** The only words that may stand beside a sentence's own. */
const JOINING = 'the a an to of for and in on at with by في من إلى الى على عن مع و'.split(' ');

const wordsIn = (text: string) => text.match(/[\p{L}\p{N}\p{M}ـ]+/gu) ?? [];
const fold = (word: string) =>
  word.normalize('NFKD').replace(/[\p{M}ـ]/gu, '').replace(/[أإآٱ]/gu, 'ا').replace(/ى/gu, 'ي').replace(/ة/gu, 'ه').toLowerCase();
/** A word as it may be written with nothing, or with letters joined to its front. */
const forms = (word: string): string[] => {
  const w = fold(word);
  return [w, w.replace(/^[وفبكل]/u, ''), w.replace(/^[وفبكل]{0,2}ال/u, ''), w.replace(/^[وف]?لل/u, '')];
};

/** The words of some text that neither stand in what is quoted nor join its words. One with a capital that opens nothing is a name, and has to be written so. */
function strange(text: string, quoted: readonly string[]): string[] {
  const own = quoted.flatMap(wordsIn);
  const known = new Set(own.flatMap(forms));
  return wordsIn(text).filter((w, i) => {
    if (i > 0 && w[0] !== w[0]!.toLowerCase() && w !== w.toUpperCase() && !own.includes(w)) return true;
    return !JOINING.includes(w.toLowerCase()) && !forms(w).some((f) => known.has(f));
  });
}

/** Every text a proposal holds, whatever its field is called, but for ids, days and the names of code. */
function texts(x: unknown, key = ''): string[] {
  if (typeof x === 'string') return /^(?:kind|due|messageId|ownerPersonId)$/.test(key) ? [] : [x];
  if (Array.isArray(x)) return x.flatMap((v) => texts(v, key));
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => texts(v, k)) : [];
}

/** One conversation and one answer to it, with what the answer quotes. */
function round(seed: number) {
  const rand = random(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;
  const kind = pick(['promise', 'decision'] as const);
  const said = pick(SAID[kind]);
  const others = Array.from({ length: int(1, 6) }, () => pick(PRIVATE));
  const lines = [...others.map((words) => ({ who: int(1, 5), words })), { who: 0, words: `${said.before} ${said.words}` }].sort(() => rand() - 0.5);
  const at = lines.findIndex((l) => l.who === 0);
  // The writer says private things too, in other messages.
  for (const [i, l] of lines.entries()) if (i !== at && rand() < 0.3) l.who = 0;
  const messages = lines.map((l, i): ConversationMessage => ({
    id: `m${i}`, personId: PEOPLE[l.who]!.id, on: '2027-03-10', replyTo: i > 0 && rand() < 0.3 ? `m${int(0, i - 1)}` : null, words: l.words, named: [], readBefore: false,
  }));

  // Words for the wording: mostly the sentence's own, so that some of it passes, with those of others and the joining words between them.
  const strangers = lines.flatMap((l, i) => (i === at ? wordsIn(said.before) : wordsIn(l.words)));
  const borrow = pick([0, 0, 0.1, 0.3, 0.7]);
  const compose = (most: number) => Array.from({ length: int(1, most) }, () => (rand() < borrow ? pick(strangers) : rand() < 0.3 ? pick(JOINING) : pick(wordsIn(said.words)))).join(' ');
  const from = rand() < 0.3 ? pick(lines.filter((_, i) => i !== at)).words : null;
  const quotes = [{ message: `M${at + 1}`, words: said.words }];
  const raw: ConversationProposalsOutput =
    kind === 'promise'
      ? { commitments: [{ quotes, owner: 'T1', title: compose(12), dateWords: rand() < 0.7 ? said.day : 'none', why: compose(20), repeats: 'none' }], decisions: [] }
      : { commitments: [], decisions: [{ quotes, question: compose(20), chosen: compose(12), reasonWords: from ?? 'none', why: compose(20), repeats: 'none' }] };
  const input: ProposeFromConversationInput = { language: 'en', people: PEOPLE, messages, commitments: [], decisions: [], heldBack: { commitments: [], decisions: [] }, calendar };
  return { raw, input, quoted: [said.words, ...(kind === 'decision' && from ? [from] : [])] };
}

describe('a card of Deputy’s, whatever a model answers', () => {
  it('holds no word of a message it does not quote, nor of what else its own message says', () => {
    const [found, cards]: [string[], { kept: number; worded: number }] = [[], { kept: 0, worded: 0 }];
    for (let seed = 1; seed <= 4_000; seed++) {
      const { raw, input, quoted } = round(seed);
      for (const p of checkConversation(raw, input).kept) {
        cards.kept++;
        if ((p.kind === 'commitment' ? p.title : p.question) !== null) cards.worded++;
        const words = texts(p).flatMap((t) => strange(t, quoted));
        if (words.length > 0) found.push(`${seed}: ${[...new Set(words)].join(' ')}`);
      }
    }
    // It says something only while many cards come through, and a good number with a title of Deputy's.
    expect(cards.kept).toBeGreaterThan(1000);
    expect(cards.worded).toBeGreaterThan(100);
    expect([found.length, found.slice(0, 5)]).toEqual([0, []]);
  });
});
