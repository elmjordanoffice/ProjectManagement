/**
 * The sentence each register page opens with (docs/spaces-and-registers.md sections 6 and 12),
 * composed from counts that code computed, in the app and in the exports alike, so a register says
 * the same thing on screen and on paper. Counts never include drafts: callers pass confirmed entries.
 */
import { formatDate, intlTag, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import type { Messages } from './messages/en';
import { joinList } from './names';

/**
 * Names joined as the language joins a list: "Salma Rahman and Khalid Mansour". In an Arabic sentence
 * each name is isolated, so an English name keeps its own direction and the sentence's punctuation
 * stays at its end (UX-49).
 */
export function nameList(locale: Locale, names: readonly string[]): string {
  if (names.length === 0) return '';
  const shown = locale === 'ar' ? names.map(isolate) : [...names];
  if (typeof Intl.ListFormat === 'function') return new Intl.ListFormat(intlTag(locale), { style: 'long', type: 'conjunction' }).format(shown);
  return shown.join(locale === 'ar' ? '، ' : ', ');
}

export interface RegisterWords {
  m: Messages;
  locale: Locale;
}

/** Risks and issues → Risks: "{n} risks need attention." */
export function risksSentence(w: RegisterWords, c: { total: number; attention: number }): string {
  const r = w.m.registerPages.risks;
  if (c.total === 0) return r.empty;
  return c.attention === 0 ? r.none : pluralise(w.locale, r.sentence, c.attention);
}

/** Over a map that draws every open risk (Today's card): how many are open, then how many of those need attention. */
export function openRisksSentence(w: RegisterWords, c: { total: number; open: number; attention: number }): string {
  const r = w.m.registerPages.risks;
  if (c.total === 0) return r.empty;
  if (c.open === 0) return r.open.none;
  if (c.open === 1) return c.attention > 0 ? r.open.oneAttention : r.open.one;
  const words = r.open.attention;
  const said = () => {
    if (c.attention === 0) return c.open === 2 ? words.noneOfTwo : words.none;
    if (c.open === 2) return pluralise(w.locale, words.ofTwo, c.attention);
    return c.attention === c.open ? words.all : pluralise(w.locale, words.ofMore, c.attention);
  };
  return interpolate(r.open.line, { open: pluralise(w.locale, r.open.many, c.open), attention: said() });
}

/** Risks and issues → RAID log: "{n} entries need attention." */
export function raidSentence(w: RegisterWords, c: { total: number; attention: number }): string {
  const r = w.m.registerPages.raid;
  if (c.total === 0) return r.empty;
  return c.attention === 0 ? r.none : pluralise(w.locale, r.sentence, c.attention);
}

type LogKind = 'issues' | 'assumptions' | 'dependencies';

/** A date in a sentence said on `today`: "15 March", with its year only when it is another one. */
const dayIn = (locale: Locale, on: string, today: string) => formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long');

/** What one log holds (packages/domain registers.ts `logCounts`). */
export interface LogCountsForWords {
  total: number;
  open: number;
  late: number;
  /** Open with nobody who answers for it: no owner, or for an assumption no one named to verify it. */
  unanswered: number;
  /** Open assumptions whose work is done. */
  asks: number;
  /** The date of the only open entry, when just one is open. */
  due: string | null;
  today: string;
}

/**
 * The issue, assumption and dependency logs: how many are still open and how many of those are past
 * their date, then every other reason one needs attention, so the sentence never reads calmer than the
 * bar beneath it: nobody answers for it, or the work that rests on it is done.
 */
export function logSentence(w: RegisterWords, kind: LogKind, c: LogCountsForWords): string {
  const r = w.m.registerPages.raid;
  const words = {
    issues: { many: r.issues, one: r.issuesOne, oneLate: r.issuesOneLate, none: r.issuesNone, empty: r.issuesEmpty },
    assumptions: { many: r.assumptions, one: r.assumptionsOne, oneLate: r.assumptionsOneLate, none: r.assumptionsNone, empty: r.assumptionsEmpty },
    dependencies: { many: r.dependencies, one: r.dependenciesOne, oneLate: r.dependenciesOneLate, none: r.dependenciesNone, empty: r.dependenciesEmpty },
  }[kind];
  if (c.total === 0) return words.empty;
  if (c.open === 0) return words.none;
  const none = r.unanswered[kind];
  const open = pluralise(w.locale, words.many, c.open);
  if (c.open === 1) {
    const why = [
      c.unanswered === 0 ? '' : c.late === 0 && c.asks === 0 && c.due ? interpolate(none.oneDue, { date: dayIn(w.locale, c.due, c.today) }) : none.one,
      c.asks > 0 ? r.asks.one : '',
    ].filter(Boolean);
    const first = c.late > 0 ? words.oneLate : why.length === 0 && c.due ? words.one : interpolate(r.openLine, { open });
    return [first, ...why].join(' ');
  }
  /** Of the open entries: "1 past its date", "both past their date", "all past their date". */
  const share = (of: { ofTwo: Plural; ofMore: Plural; all: string }, n: number) => (c.open === 2 ? pluralise(w.locale, of.ofTwo, n) : n === c.open ? of.all : pluralise(w.locale, of.ofMore, n));
  return [
    c.late === 0 ? interpolate(r.openLine, { open }) : interpolate(r.openLateLine, { open, late: share(r.pastDates[kind], c.late) }),
    c.unanswered > 0 ? share(none, c.unanswered) : '',
    c.asks > 0 ? pluralise(w.locale, r.asks.many, c.asks) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Over a log with nothing confirmed, for the managers: what waits to be confirmed below it, drafted
 * entries and what the contract's reading found, each counted, so the page never says "none" over them.
 */
export function emptyLogSentence(w: RegisterWords, kind: LogKind, c: { drafted: number; found: number }): string {
  const r = w.m.registerPages.raid;
  const what = [c.drafted > 0 ? pluralise(w.locale, r.drafted, c.drafted) : '', c.found > 0 ? pluralise(w.locale, r.found, c.found) : ''].filter(Boolean);
  if (what.length === 0) return { issues: r.issuesEmpty, assumptions: r.assumptionsEmpty, dependencies: r.dependenciesEmpty }[kind];
  return interpolate(r.noneConfirmed[kind], { what: what.length === 2 ? interpolate(r.draftedAndFound, { drafted: what[0]!, found: what[1]! }) : what[0]! });
}

const formatNumberIn = (locale: Locale, n: number) => new Intl.NumberFormat(intlTag(locale)).format(n);

/** Decisions and lessons → Lessons: "{n} lessons recorded; the latest on {date}." */
export function lessonsSentence(w: RegisterWords, c: { total: number; latest: string | null }): string {
  const r = w.m.registerPages.lessons;
  if (c.total === 0 || !c.latest) return r.empty;
  return pluralise(w.locale, r.sentence, c.total, { date: formatDate(w.locale, c.latest, 'long') });
}

/** Scope and quality → Benefits, with "measuring starts after go-live" on the page and without it as the visual's title. */
export function benefitsSentence(w: RegisterWords, c: { total: number; deliverables: number }, form: 'page' | 'title' = 'page'): string {
  const r = w.m.registerPages.benefits;
  if (c.total === 0) return r.empty;
  if (c.deliverables === 0) return pluralise(w.locale, form === 'page' ? r.sentenceNone : r.titleNone, c.total);
  return pluralise(w.locale, form === 'page' ? r.sentence : r.title, c.total, { deliverables: pluralise(w.locale, r.deliverables, c.deliverables) });
}

/**
 * Scope and quality → Deliverables: how many are accepted and how many have no criteria of their own,
 * then the contract's criteria tied to no deliverable, by their clauses. While no deliverable is linked
 * to the plan, whether one was accepted is not known here, so nothing is said of it.
 */
export function deliverablesSentence(
  w: RegisterWords,
  c: { total: number; accepted: number; noCriteria: number; unlinked: number; unattached: { count: number; clauses: readonly string[] } },
): string {
  const r = w.m.registerPages.deliverables;
  if (c.total === 0) return r.empty;
  const accepted = c.accepted === 0 ? pluralise(w.locale, r.noneAccepted, c.total) : pluralise(w.locale, r.accepted, c.total, { accepted: formatNumberIn(w.locale, c.accepted) });
  const first =
    c.unlinked === c.total
      ? c.noCriteria === 0
        ? pluralise(w.locale, r.allHaveCriteria, c.total)
        : pluralise(w.locale, r.withoutCriteria, c.noCriteria)
      : c.noCriteria === 0
        ? interpolate(r.sentenceAll, { accepted })
        : interpolate(r.sentence, { accepted, noCriteria: pluralise(w.locale, r.noCriteria, c.noCriteria) });
  const clauses = c.unattached.clauses.length > 0 ? pluralise(w.locale, r.clauses, c.unattached.clauses.length, { clauses: nameList(w.locale, c.unattached.clauses) }) : '';
  return [
    first,
    c.unlinked > 0 && c.unlinked < c.total ? pluralise(w.locale, r.someNotLinked, c.unlinked) : '',
    c.unattached.count > 0 ? pluralise(w.locale, c.noCriteria > 0 ? r.unattached : r.unattachedAlone, c.unattached.count, { clauses }) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The checklist for someone who reads its checks but not step 3a's delivery and acceptance. */
export function checksSentence(w: RegisterWords, c: { total: number; passed: number }): string {
  const r = w.m.registerPages.deliverables;
  if (c.total === 0) return r.emptyChecks;
  return pluralise(w.locale, r.checksSentence, c.total, { passed: formatNumberIn(w.locale, c.passed) });
}

/**
 * Stakeholders → Register: who must be managed closely, by name, and for the managers how many of
 * them are less engaged than needed (null for anyone else, who reads no assessment).
 */
export function stakeholdersSentence(w: RegisterWords, c: { placed: number; closely: readonly string[]; lessEngaged: number | null }): string {
  const r = w.m.registerPages.stakeholders;
  if (c.placed === 0) return r.empty;
  if (c.closely.length === 0) return r.none;
  const first = pluralise(w.locale, r.sentence, c.closely.length, { names: nameList(w.locale, c.closely) });
  return c.lessEngaged ? `${first} ${pluralise(w.locale, r.lessEngaged, c.lessEngaged)}` : first;
}

/**
 * Stakeholders → Communication plan: regular messages, notices, and those with no timing yet
 * (`unscheduled`), each left out at none, and the parties nothing reaches. Whether a message is a
 * notice comes from the contract's rules, which only the managers read, so for anyone else the
 * sentence counts messages (`notices` null).
 */
export function communicationSentence(w: RegisterWords, c: { total: number; notices: number | null; unscheduled: number; unreached: readonly string[] }): string {
  const r = w.m.registerPages.communication;
  if (c.total === 0) return r.empty;
  const parties = nameList(w.locale, c.unreached);
  const kinds: [Plural, number][] = c.notices === null ? [[r.messages, c.total]] : [[r.regular, c.total - c.notices - c.unscheduled], [r.notices, c.notices], [r.unscheduled, c.unscheduled]];
  const messages = joinList(w.locale, kinds.filter(([, n]) => n > 0).map(([form, n]) => pluralise(w.locale, form, n)));
  return parties ? interpolate(r.sentenceUnreached, { messages, parties }) : interpolate(r.sentence, { messages });
}

/** How often a message goes out, in words (packages/domain registers.ts `messageRhythm`): "every day", "every 2 weeks", or as it was written. */
export function rhythmText(w: RegisterWords, rhythm: RhythmForWords, written: string): string {
  const r = w.m.registerPages.communication.every;
  if (rhythm !== 'as_written') return pluralise(w.locale, r[rhythm.every], rhythm.n);
  const text = written.trim();
  return w.locale === 'ar' ? isolate(text) : `${text.slice(0, 1).toLowerCase()}${text.slice(1)}`;
}

export type RhythmForWords = { every: 'day' | 'week' | 'month'; n: number } | 'as_written';

/**
 * The communication plan's visual title: who hears from us next, and when, else the messages that go
 * out on a rhythm, which are scheduled though no day is worked out for them, else that no message has a
 * date. A message of a known kind is named by it ("a report"), since an item is often worded as an
 * instruction ("Send the Client a written progress report") that would say "send … to" twice; the
 * item itself is the first row of the list beneath.
 */
export function nextMessageTitle(
  w: RegisterWords,
  next: { what: string; audience: string; on: string; kind?: 'report' | 'meeting' | 'message' | null } | null,
  regular: readonly { what: string; rhythm: RhythmForWords; written: string }[],
): string {
  const r = w.m.registerPages.communication;
  // In an Arabic sentence the message and its audience, often written in English, keep their own direction.
  const own = (text: string) => (w.locale === 'ar' ? isolate(text) : text);
  const [first] = regular;
  if (!next) return first ? pluralise(w.locale, r.regularTitle, regular.length, { what: own(first.what), rhythm: rhythmText(w, first.rhythm, first.written) }) : r.noDated;
  const params = { what: own(next.what), audience: own(next.audience), date: formatDate(w.locale, next.on, 'long') };
  return interpolate(next.kind ? r.nextKinds[next.kind] : r.next, params);
}

/**
 * Team and roles → Responsibilities: whether every deliverable has exactly one person accountable. The
 * matrix's checks wait for its first letter (`started`), so until then it holds no gap and says that no
 * one is named yet.
 */
export function matrixSentence(w: RegisterWords, c: { deliverables: number; gaps: number; started: boolean }): string {
  const r = w.m.registerPages.matrix;
  if (c.deliverables === 0) return r.empty;
  if (!c.started) return pluralise(w.locale, r.noneNamed, c.deliverables);
  return c.gaps === 0 ? r.sentenceAll : pluralise(w.locale, r.sentence, c.gaps);
}
