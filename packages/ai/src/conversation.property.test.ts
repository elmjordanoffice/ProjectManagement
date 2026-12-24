/**
 * Whatever a model answers, a card holds no word of a message it does not quote (docs/conversation.md section 12.2).
 * Conversations and answers are made at random from a seed: the title, the question, the choice and the reason of each
 * answer are put together from the words of every message there, private ones among them, in English and in Arabic, with
 * names, verbs and plain words. An answer may quote a sentence, a part of one, two as one, two messages, nothing at all or
 * a message that is not there; the messages trail off, run long and name records, some of which Deputy is not told the
 * names of. What is kept is then read whole, whatever its fields are called.
 */
import { describe, expect, it } from 'vitest';
import { addCalendarDays, marksIn, RECORD_LIMITS, RECORD_MARK, weekdayOf, type WorkCalendar } from '@almodeer/domain';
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
    // Words that trail off, that name a record, and whose day is said in more words than a card has room for.
    { before: 'I am tired of this.', words: 'I will print the visitor badges by Thursday...', day: 'by Thursday' },
    { before: 'تعبت من هذا كله.', words: 'سأطبع بطاقات الزوار يوم الخميس…', day: 'يوم الخميس' },
    { before: `${RECORD_MARK} was a mess.`, words: `I will finish ${RECORD_MARK} and the badges by Thursday.`, day: 'by Thursday' },
    { before: `${RECORD_MARK} كان فوضى.`, words: `سأنهي ${RECORD_MARK} والبطاقات يوم الخميس.`, day: 'يوم الخميس' },
    { before: 'Nobody told me.', words: `I will send the record ${RECORD_MARK} by Sunday.`, day: 'by Sunday' },
    { before: 'He shouted at me.', words: `I will finish the call list ${'and the slides for the clinics '.repeat(7)}next week.`, day: 'next week' },
    { before: 'صرخ في وجهي.', words: `سأنهي قائمة المكالمات ${'وشرائح العيادات الثلاث '.repeat(9)}خلال الأسبوع القادم.`, day: 'خلال الأسبوع القادم' },
  ],
  decision: [
    { before: 'The audit was hard.', words: 'Decided: we go live with three clinics.', day: 'none' },
    { before: 'Faris was not happy.', words: 'Decided: Layla approves the design before the review.', day: 'none' },
    { before: 'كان التدقيق صعبا.', words: 'تقرر: نبدأ بثلاث عيادات قبل المراجعة.', day: 'none' },
    { before: 'لم يعجب ذلك فارس.', words: 'القرار: نستضيف البوابة عند بيان.', day: 'none' },
    { before: 'Nobody slept.', words: `Decided: ${RECORD_MARK} waits for the audit...`, day: 'none' },
    { before: 'لم ينم أحد.', words: `تقرر: ${RECORD_MARK} ينتظر التدقيق…`, day: 'none' },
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
  `The owner of ${RECORD_MARK} shouted at Faris. It is because of ${RECORD_MARK} and its costs.`,
  `صاحب ${RECORD_MARK} صرخ في وجه فارس. والسبب ${RECORD_MARK} وتكاليفه.`,
];
/** What a record is called; null where Deputy is not told, since not everyone may read it. */
const CALLED = ['Vendor payment dispute', 'Quarterly budget', 'نزاع الموردين', 'الميزانية الفصلية', null, null];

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
  if (typeof x === 'string') return /^(?:kind|due|messageId|ownerPersonId|alone)$/.test(key) ? [] : [x];
  if (Array.isArray(x)) return x.flatMap((v) => texts(v, key));
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => texts(v, k)) : [];
}

/** What stands for a record that Deputy is not told the name of. */
const NOT_NAMED = '[a record]';
/** The sentences of some words, as they are written there. */
const sentences = (words: string) => words.split(/(?<=[.…?؟])\s+/u);
/** A message's words as they are read: each record by its name, or by what stands for one of no name given. */
const shown = (words: string, named: readonly (string | null)[], unnamed = NOT_NAMED) => named.reduce<string>((text, name) => text.replace(RECORD_MARK, name ?? unnamed), words);

/** One conversation and one answer to it, with the sentences that the answer quotes. */
function round(seed: number) {
  const rand = random(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;
  const kind = pick(['promise', 'decision'] as const);
  const said = pick<(typeof SAID)['promise' | 'decision'][number]>(SAID[kind]);
  const others = Array.from({ length: int(1, 6) }, () => pick(PRIVATE));
  const lines = [...others.map((words) => ({ who: int(1, 5), words })), { who: 0, words: `${said.before} ${said.words}` }].sort(() => rand() - 0.5);
  const at = lines.findIndex((l) => l.who === 0);
  // The writer says private things too, in other messages.
  for (const [i, l] of lines.entries()) if (i !== at && rand() < 0.3) l.who = 0;
  const messages = lines.map((l, i): ConversationMessage => ({
    id: `m${i}`, personId: PEOPLE[l.who]!.id, on: '2027-03-10', replyTo: i > 0 && rand() < 0.3 ? `m${int(0, i - 1)}` : null, words: l.words,
    named: Array.from({ length: marksIn(l.words) }, () => pick(CALLED)), readBefore: rand() < 0.05,
  }));
  /** The sentences of a message, as they are kept and as they are read. */
  const read = (m: ConversationMessage) => {
    let before = 0;
    return sentences(m.words).map((kept) => ({ kept, text: shown(kept, m.named.slice(before, (before += marksIn(kept)))) }));
  };
  const [first, own] = read(messages[at]!) as [{ kept: string; text: string }, { kept: string; text: string }];

  // Words for the wording: mostly the sentence's own, so that some of it passes, with those of others and the joining words between them.
  const strangers = messages.flatMap((m, i) => (i === at ? wordsIn(first.text) : read(m).flatMap((x) => wordsIn(x.text))));
  const borrow = pick([0, 0, 0.1, 0.3, 0.7]);
  const mine = [...wordsIn(own.text.replace(NOT_NAMED, '')), ...(own.text.includes(NOT_NAMED) ? [NOT_NAMED] : [])];
  const compose = (most: number) => Array.from({ length: int(1, most) }, () => (rand() < borrow ? pick(strangers) : rand() < 0.3 ? pick(JOINING) : pick(mine))).join(' ');

  const cited = new Set<string>();
  const cite = (...of: { kept: string }[]) => of.forEach((x) => cited.add(x.kept));
  const part = (text: string) => {
    const words = text.split(' ');
    const start = int(0, Math.max(0, words.length - 4));
    return words.slice(start, start + int(3, 6)).join(' ');
  };
  const elsewhere = pick(messages.filter((_, i) => i !== at));
  const M = `M${at + 1}`;
  const shapes = {
    whole: () => (cite(own), [{ message: M, words: own.text }]),
    part: () => (cite(own), [{ message: M, words: part(own.text) }]),
    both: () => (cite(first, own), [{ message: pick([M, ` ${M.toLowerCase()} `]), words: `${first.text} ${own.text}` }]),
    across: () => (cite(first, own), [{ message: M, words: `${first.text.split(' ').slice(-3).join(' ')} ${own.text.split(' ').slice(0, 4).join(' ')}` }]),
    twice: () => (cite(own), [{ message: M, words: own.text }, { message: M, words: part(own.text) }]),
    second: () => {
      const x = pick(read(elsewhere));
      cite(own, x);
      return [{ message: M, words: own.text }, { message: `M${messages.indexOf(elsewhere) + 1}`, words: x.text }];
    },
    shortened: () => [{ message: M, words: `${own.text.split(' ').slice(0, 2).join(' ')} ... ${own.text.split(' ').slice(-2).join(' ')}` }],
    empty: () => pick([[], [{ message: M, words: '' }], [{ message: M, words: own.text }, { message: M, words: ' ' }]]),
    nowhere: () => [{ message: pick(['M99', 'M0', 'T1', '', messages[at]!.id]), words: own.text }],
    another: () => [{ message: `M${messages.indexOf(elsewhere) + 1}`, words: own.text }],
  };
  const shape = pick(['whole', 'whole', 'whole', ...(Object.keys(shapes) as (keyof typeof shapes)[])] as const);
  const quotes = shapes[shape]();
  const owner = rand() < 0.9 ? 'T1' : pick(['T2', 'T99', 'none', 'Hana', messages[at]!.personId!]);
  const dateWords = pick([said.day, said.day, said.day, 'none', own.text, part(own.text), 'next Ramadan', read(elsewhere)[0]!.text]);
  const because = pick(read(elsewhere));
  const reason = kind === 'promise' ? 'none' : pick(['none', 'none', because.text, part(because.text), shown(elsewhere.words, elsewhere.named), part(own.text), first.text, 'It was cheaper that way.']);
  if (reason === because.text) cite(because);
  else if (reason === first.text) cite(first);
  else if (reason !== 'none') cite(...read(elsewhere));
  const raw: ConversationProposalsOutput =
    kind === 'promise'
      ? { commitments: [{ quotes, owner, title: compose(12), dateWords, why: compose(20), repeats: pick(['none', 'none', 'none', 'K9']) }], decisions: [] }
      : { commitments: [], decisions: [{ quotes, question: compose(20), chosen: compose(12), reasonWords: reason, why: compose(20), repeats: pick(['none', 'none', 'none', 'D9']) }] };
  const input: ProposeFromConversationInput = { language: 'en', people: PEOPLE, messages, commitments: [], decisions: [], calendar };
  return { raw, input, cited, shape };
}

describe('a card of Deputy’s, whatever a model answers', () => {
  it('holds no word of a message it does not quote, nor of what else its own message says', () => {
    const [found, cards]: [string[], Record<string, number>] = [[], {}];
    const count = (what: string) => (cards[what] = (cards[what] ?? 0) + 1);
    for (let seed = 1; seed <= 6_000; seed++) {
      const { raw, input, cited, shape } = round(seed);
      for (const p of checkConversation(raw, input).kept) {
        const wrong = (what: string) => found.push(`${seed} ${shape}: ${what}`);
        const quoted = p.quotes.map((q) => {
          const m = input.messages.find((x) => x.id === q.messageId)!;
          const at = m.words.indexOf(q.words);
          // Its quotes are whole sentences that the answer quotes, each said to name the records it names.
          if (at < 0 || [...cited].reduce((text, x) => text.replace(x, ''), q.words).trim() !== '') wrong(`it quotes ${q.words}`);
          if (q.before !== marksIn(m.words.slice(0, at))) wrong(`${q.before} records before ${q.words}`);
          const named = m.named.slice(q.before, q.before + marksIn(q.words));
          if (named.length > 0) count(named.includes(null) ? 'unnamed' : 'named');
          return shown(q.words, named, ' ');
        });
        const { quotes: _, ...rest } = p;
        const words = texts(rest).flatMap((t) => strange(t, quoted));
        if (words.length > 0) wrong([...new Set(words)].join(' '));
        if (texts(rest).some((t) => t.includes(NOT_NAMED))) wrong(`it says ${NOT_NAMED}`);
        const day = p.kind === 'commitment' ? p.dateWords : null;
        if (day !== null && day.length > RECORD_LIMITS.dateWords) wrong(`${day.length} characters for its day`);
        for (const what of ['kept', shape, ...(p.asSaid ? [] : ['worded']), ...(day ? ['day'] : []), ...(p.kind === 'decision' && p.reason ? ['reason'] : [])]) count(what);
        if (shape === 'whole' && p.quotes.some((q) => /(?:\.\.\.|…)$/u.test(q.words))) count('trailing');
        if (raw.commitments.some((c) => c.dateWords.length > RECORD_LIMITS.dateWords)) count('long');
      }
    }
    expect([found.length, found.slice(0, 5)]).toEqual([0, []]);
    // It says something only while many cards come through, of every shape that can give one, and a good number with a title of Deputy's.
    expect(cards.kept).toBeGreaterThan(1500);
    for (const what of ['worded', 'day', 'reason', 'part', 'both', 'across', 'twice', 'second', 'named', 'unnamed', 'trailing', 'long']) expect([what, cards[what] ?? 0]).toEqual([what, expect.toSatisfy((n: number) => n > 20)]);
    // And nothing that quotes no words of a message there is a card.
    expect(['shortened', 'empty', 'nowhere', 'another'].map((what) => cards[what] ?? 0)).toEqual([0, 0, 0, 0]);
    // Six thousand rounds: longer than a unit test's default on a busy machine.
  }, 60_000);
});
