/**
 * The words of "Since you last looked" (docs/reports-and-sponsor.md section 13): each line from what
 * the server composed, the line beneath it with who and when, and the line under a visual's title
 * saying what moved (docs/design-system.md section 14.5). Nothing here computes; the types are the
 * parts of a line the words read. In an Arabic sentence, names, titles and the people's own words
 * keep their own direction.
 */
import { asHeading, detailLine, formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { finishedText } from './finishWords';
import { codeOptionText, decisionQuestion } from './moneyWords';
import { moneyText, projectStatusWord, type ProjectStatusWord } from './reportingWords';
import { agileSinceLineText, type AgileSinceLineForWords } from './agileWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).since;
/** Text of the project's own, or of a person's, set apart from an Arabic sentence. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type SinceTaskFieldWord = 'dates' | 'duration' | 'constraint' | 'deadline' | 'links';
export type SinceAsksWord = 'decide' | 'approve' | 'escalate';
export type SinceChoiceWord = 'approve' | 'decline' | 'take_on' | 'back_to_project';

/** A piece of work with its new day: when it starts, when it is due where it is under way, or the milestone's day. */
export interface SinceMovedWord {
  task: string;
  says: 'starts' | 'ends' | 'is';
  to: string;
}

/** How sure the owner of a commitment is of its date (packages/domain `CONFIDENCE_LEVELS`). */
export type SinceSaidWord = 'sure' | 'likely' | 'at_risk' | 'will_miss';

/** The parts of a line its words read, by kind (packages/domain `SINCE_KINDS`), those of work in sprints included. */
export type SinceLineForWords =
  | AgileSinceLineForWords
  | { kind: 'task_comment'; task: string }
  | { kind: 'comment'; on: 'status'; reply: boolean }
  | { kind: 'comment'; on: 'risk' | 'decision' | 'other'; name: string; reply: boolean }
  /** `said`: how sure its owner is now. */
  | { kind: 'checkin'; task: string; said: SinceSaidWord }
  | { kind: 'task_changed'; task: string; fields: readonly SinceTaskFieldWord[] }
  /** All of the reader's work that has new days, the soonest first, and the one task that moved it. */
  | { kind: 'task_moved'; moved: readonly SinceMovedWord[]; cause: string | null; today: string }
  | { kind: 'milestone_done'; task: string }
  | { kind: 'overdue'; task: string; due: string }
  | { kind: 'baseline'; again: boolean }
  /** `status` is null where what counted against the project no longer does and it has no status yet (packages/domain `NoStatusReason`). */
  | { kind: 'status'; status: ProjectStatusWord | null; since: string; likely: string | null; finished?: { on: string | null; days: number | null } | null; before: { status: ProjectStatusWord; likely: string | null } | null }
  | { kind: 'note'; body: string }
  | { kind: 'risk'; risk: string; change: 'added' | 'closed' | 'changed' }
  | { kind: 'question'; asks: SinceAsksWord; question: string }
  /** A decision made. `coded` is the option where code worded it, `slip` where the question is worded by code from its task's name, and `reason` why it was chosen. */
  | { kind: 'answer'; choice: SinceChoiceWord | null; option: string | null; coded?: { id: string; words?: Record<string, string> } | undefined; slip?: boolean; question: string; reason?: string | null }
  | { kind: 'report_prepared'; title: string; scheduled: boolean }
  | { kind: 'shared'; title: string }
  | { kind: 'budget'; part: 'costs' | 'lines'; count: number; amount: { minor: string; currency: string; digits: number } }
  | { kind: 'delivery'; task: string; deliveredOn: string; reviewDue: string | null }
  | { kind: 'benefit'; benefit: string; verdict: 'realised' | 'not_realised' | 'stopped' | 'measuring' }
  /** Phase 5's join: the party's answer to a closure pack, accepted or returned in the app, or signed or returned on paper. */
  | { kind: 'pack_answer'; title: string; answer: 'accepted' | 'signed' | 'returned' };

/** "the dates and the length", «التواريخ والمدة»: the fields of a task that changed, in the order given. */
function fieldList(locale: Locale, fields: readonly SinceTaskFieldWord[]): string {
  const l = words(locale).lines;
  const named = fields.map((f) => l.fields[f]);
  if (named.length <= 1) return named.join('');
  return `${named.slice(0, -1).join(l.fieldsJoin)}${l.fieldsLast}${named.at(-1)}`;
}

/** As many of them are named; the rest are counted. */
const MOVED_NAMED = 3;

/** One piece of work is one sentence: "Prepare the training materials now starts on 26 July, because User acceptance testing moved." Of several, each has its own. A day of this year is said without it. */
function newDaysText(locale: Locale, { moved, cause, today }: Extract<SinceLineForWords, { kind: 'task_moved' }>): string {
  const l = words(locale).lines.taskMoved;
  const because = cause ? interpolate(l.because, { cause: own(locale, cause) }) : '';
  const facts = moved.slice(0, MOVED_NAMED).map(({ task, says, to }) => interpolate(l[says], { task: own(locale, task), date: formatDate(locale, to, to.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long') }));
  if (moved.length === 1) return `${facts[0]}${because}.`;
  const more = moved.length > MOVED_NAMED ? [pluralise(locale, l.more, moved.length - MOVED_NAMED)] : [];
  return [`${pluralise(locale, l.several, moved.length)}${because}`, ...facts, ...more].map((said) => `${said}.`).join(' ');
}

/** The status line: the status the snapshot holds and, where the finish at the pace so far moved, where it moved from and to; for a project that finished, the day it did. */
function statusText(locale: Locale, line: Extract<SinceLineForWords, { kind: 'status' }>): string {
  const l = words(locale).lines;
  if (!line.status) return l.statusNone;
  const status = interpolate(l.status, { status: projectStatusWord(locale, line.status), date: longDate(locale, line.since) });
  if (line.finished) {
    const said = line.finished.on ? `${finishedText(locale, line.finished.on, line.finished.days)}.` : l.finishedNoDate;
    // "Finished" is the line itself; any other status still counts something against the project, and is said when it changed.
    return line.status === 'finished' || line.status === line.before?.status ? said : `${said} ${status}`;
  }
  const finish = line.likely
    ? line.before?.likely
      ? interpolate(l.finishMoved, { before: longDate(locale, line.before.likely), likely: longDate(locale, line.likely) })
      : interpolate(l.finishNow, { likely: longDate(locale, line.likely) })
    : null;
  if (!line.before) return finish ? `${status} ${finish}` : status;
  const parts = [line.before.status !== line.status ? status : null, line.likely !== line.before.likely ? finish : null].filter((p): p is string => !!p);
  return parts.length > 0 ? parts.join(' ') : status;
}

/** What was decided, and why where a reason was given. */
function answerText(locale: Locale, line: Extract<SinceLineForWords, { kind: 'answer' }>): string {
  const l = words(locale).lines.answer;
  const question = own(locale, decisionQuestion(locale, { kind: line.slip ? 'slip' : 'general', question: line.question }));
  const option = ((line.coded && codeOptionText(locale, line.coded.id, line.coded.words)?.label) ?? line.option ?? '').replace(/[.،]$/, '');
  const said = line.choice ? interpolate(l[line.choice], { question }) : interpolate(l.decide, { option, question });
  return line.reason ? `${said} ${interpolate(l.why, { reason: own(locale, line.reason) })}` : said;
}

/**
 * What a line says changed, ended once. A risk or a decision is often written as a sentence: named inside a line, it has the line's
 * full stop and not its own. Whatever else ends its own sentence, as a question or a note, ends the line's too.
 */
export const sinceLineText = (locale: Locale, line: SinceLineForWords): string => textOf(locale, line).replace(/([.!?؟…][\u2069”»]*)\.$/u, '$1');

function textOf(locale: Locale, line: SinceLineForWords): string {
  const l = words(locale).lines;
  switch (line.kind) {
    case 'task_comment':
      return interpolate(l.taskComment, { task: line.task });
    case 'comment': {
      const forms = line.reply ? l.reply : l.comment;
      return line.on === 'status' ? forms.status : interpolate(forms[line.on], { name: asHeading(line.name) });
    }
    case 'checkin':
      return interpolate(l.checkin[line.said], { task: line.task });
    case 'task_changed':
      return interpolate(l.taskChanged, { task: line.task, fields: fieldList(locale, line.fields) });
    case 'task_moved':
      return newDaysText(locale, line);
    case 'milestone_done':
      return interpolate(l.milestoneDone, { task: line.task });
    case 'overdue':
      return interpolate(l.overdue, { task: line.task, date: longDate(locale, line.due) });
    case 'baseline':
      return line.again ? l.baselineAgain : l.baseline;
    case 'status':
      return statusText(locale, line);
    case 'note':
      return interpolate(l.note, { body: own(locale, line.body) });
    case 'risk':
      return interpolate(l.risk[line.change], { risk: asHeading(line.risk) });
    case 'question':
      return interpolate(l.question[line.asks], { question: own(locale, line.question) });
    case 'answer':
      return answerText(locale, line);
    case 'report_prepared':
      return interpolate(line.scheduled ? l.reportScheduled : l.reportPrepared, { title: line.title });
    case 'shared':
      return interpolate(l.shared, { title: line.title });
    case 'budget':
      return pluralise(locale, l.budget[line.part], line.count, {
        amount: moneyText(locale, BigInt(line.amount.minor), { currency: line.amount.currency, digits: line.amount.digits }),
      });
    case 'delivery': {
      const params = { task: line.task, date: longDate(locale, line.deliveredOn) };
      return line.reviewDue ? interpolate(l.deliveryDue, { ...params, due: longDate(locale, line.reviewDue) }) : interpolate(l.delivery, params);
    }
    case 'benefit':
      return interpolate((locale === 'ar' ? ar : en).benefits.since[line.verdict], { benefit: own(locale, line.benefit) });
    case 'pack_answer':
      return interpolate((locale === 'ar' ? ar : en).closure.since[line.answer], { title: own(locale, line.title) });
    default:
      return agileSinceLineText(locale, line);
  }
}

/** The muted line beneath a line: who changed it, where the record names them, and when. */
export function sinceDetail(locale: Locale, who: string | null, when: string): string {
  return detailLine(locale, [who, when]);
}

/** "Late since 8 March 2027": when an item became late, the day after it was due. */
export function overdueSinceText(locale: Locale, day: string): string {
  return interpolate(words(locale).overdueSince, { date: longDate(locale, day) });
}

/** "{n} earlier changes are not listed, and clear with the rest." */
export function earlierNotListedText(locale: Locale, count: number): string {
  return pluralise(locale, words(locale).earlierNotListed, count);
}

/** The line under a visual's title on Plan's or Run's home: how much moved since the last look, and on what day. */
export function movedText(locale: Locale, space: 'plan' | 'run', count: number, lastLookDay: string): string {
  return pluralise(locale, words(locale).moved[space], count, { date: longDate(locale, lastLookDay) });
}
