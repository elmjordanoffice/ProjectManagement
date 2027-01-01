/**
 * What Not heard yet says (docs/ui/pages/roles.md section 8), filled by code from messages/heardEn.ts and heardAr.ts. It names
 * records and companies, never a person, and what is late is the thing that was needed.
 */
import { clauseNumber } from './clauseLabel';
import { secondCount } from './counts';
import { dayWords } from './dayWords';
import { interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { heardAr } from './messages/heardAr';
import { heardEn } from './messages/heardEn';
import { isolateName } from './names';
import { slipLateness } from './slipWords';

/** A line of Not heard yet, as far as its words go. */
export interface Unheard {
  kind: 'commitment' | 'party' | 'review' | 'reply' | 'dependency' | 'duty' | 'risk';
  name: string;
  neededOn: string;
  lastWordOn: string | null;
  sentOn: string | null;
  clause: string | null;
  silenceAccepts: boolean;
  documentKind: 'payment_request' | 'change_request' | 'question' | null;
  sequence: number | null;
  party: { name: string } | null;
}

export type HeardHow = keyof typeof heardEn.hows;

/** A clause named as the contract names it: "clause 5.2", or as the record holds it when it already says so. */
const clauseOf = (locale: Locale, ref: string) => {
  const clause = clauseNumber(ref);
  return /^[0-9A-Z]{1,3}([.-][0-9]+)*$/.test(clause) ? interpolate((locale === 'ar' ? ar : en).notHeard.clause, { clause }) : isolateName(locale, clause);
};

export function heardWords(locale: Locale, today: string) {
  const w: typeof heardEn = locale === 'ar' ? heardAr : heardEn;
  const { date } = dayWords(locale, today);
  const plural = (forms: Plural, n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  const name = (words: string) => isolateName(locale, words.replace(/[.。]\s*$/, ''));
  const past = (on: string) => on < today;
  const kindOf = (l: Unheard): string => {
    if (l.kind === 'reply') return l.documentKind === 'question' || !l.documentKind ? w.kinds.question : interpolate(w.kinds[l.documentKind], { number: String(l.sequence ?? '') }).trim();
    if (l.kind === 'duty') return l.clause ? interpolate(w.kinds.dutyClause, { clause: clauseOf(locale, l.clause) }) : w.kinds.duty;
    if (l.kind === 'commitment' || l.kind === 'party') return l.party ? w.kinds.theirs : w.kinds.ours;
    return w.kinds[l.kind];
  };
  /** Silence counts as an answer, by the clause that says so. */
  const accepts = (l: Unheard) => (l.kind === 'review' && l.silenceAccepts && l.clause ? interpolate(w.asks.silence, { clause: clauseOf(locale, l.clause) }) : null);
  /** What was expected of it, and by when. */
  const expected = (l: Unheard): string => {
    const on = date(l.neededOn);
    const say = (form: string) => interpolate(form, { date: on });
    switch (l.kind) {
      case 'commitment':
        return say(l.lastWordOn ? (past(l.neededOn) ? w.asks.checkInWas : w.asks.checkIn) : past(l.neededOn) ? w.asks.firstWas : w.asks.first);
      case 'review':
        return [say(past(l.neededOn) ? w.asks.reviewWas : w.asks.review), accepts(l)].filter(Boolean).join(' ');
      case 'reply':
        return say(past(l.neededOn) ? w.asks.replyWas : w.asks.reply);
      case 'duty':
        return say(w.asks.duty);
      case 'risk':
        return say(w.asks.risk);
      case 'party':
      case 'dependency':
        return say(past(l.neededOn) ? w.asks.needWas : w.asks.need);
    }
  };
  return {
    ...w,
    date,
    /** What kind of thing it is, and whose. */
    kind: (l: Unheard) => (l.party ? interpolate(w.of, { kind: kindOf(l), party: name(l.party.name) }) : kindOf(l)),
    /** What the days under it can't say: the drawing has when it was needed, and the last word. A risk is asked for its review. */
    besides: (l: Unheard) => (l.kind === 'risk' ? expected(l) : accepts(l)),
    /** How many things a company owes a word on. */
    owes: (n: number) => plural(w.asks.many, n),
    /** One of several under their company's name: what kind of thing it is, and what was expected. A review says so itself. */
    under: (l: Unheard) => (l.kind === 'review' ? expected(l) : `${kindOf(l)}. ${expected(l)}`),
    neededOn: (on: string) => interpolate(w.needed, { date: date(on) }),
    /** Under the days: how late it is, once its day is past, and the last word; or how long ago that was, or how long there is without one. */
    silence: ({ since, sent, needed, days, late }: { since: string | null; sent: boolean; needed: string; days: number; late: number }): { late: string | null; words: string } =>
      late > 0
        ? { late: slipLateness(locale, late), words: interpolate(w.past[since ? (sent ? 'sent' : 'last') : 'none'], { date: since ? date(since) : '' }) }
        : { late: null, words: since ? plural(sent ? w.sent : w.last, days, { date: date(since) }) : needed === today ? w.none.today : plural(w.none.ahead, days) },
    /** What "We heard" kept: how the word came, and the day where it wasn't today. */
    heardBy: (how: HeardHow, on: string) => (on === today ? w.heardToday[how] : interpolate(w.heardOn[how], { date: date(on) })),
    quote: (words: string) => interpolate(w.quoted, { words: isolate(words) }),
    /** On a line that is back, what was said the last time. The day stands under the days already, unless a later word came. */
    before: ({ heard, lastWordOn }: { heard: { on: string; how: HeardHow | null; note: string | null } | null; lastWordOn: string | null }) =>
      !heard?.note
        ? null
        : heard.how
          ? interpolate(w.before, { how: heard.on === lastWordOn ? w.hows[heard.how] : interpolate(w.heardOn[heard.how], { date: date(heard.on) }), words: isolate(heard.note) })
          : interpolate(w.quoted, { words: isolate(heard.note) }),
    askedOn: (on: string) => (on === today ? w.askedToday : interpolate(w.asked, { date: date(on) })),
    writeTo: (party: string) => interpolate(w.ways.write, { party: name(party) }),
    messageTo: (party: string) => interpolate(w.letter.title, { party: name(party) }),
    about: (way: string, of: string) => interpolate(w.ways.about, { way, name: name(of) }),
    wentOn: (on: string) => interpolate(w.letter.went, { date: date(on) }),
    /** What comes next, and from whom. */
    from: (e: { kind: keyof typeof heardEn.next.kinds; party: string | null }) =>
      e.party ? interpolate(w.of, { kind: w.next.kinds[e.kind], party: name(e.party) }) : e.kind === 'dependency' ? w.next.nobody : w.next.kinds[e.kind],
  };
}

export type HeardWords = ReturnType<typeof heardWords>;

/** A message to another company as it was kept when it was prepared. One kept before messages named their project says less. */
export interface WordRequest {
  project?: string;
  party: { name: string };
  records: readonly { name: string; on: string; lastWordOn: string | null }[];
}

/** A message in its parts: its subject, what stands over the things it asks about, those, and what stands under them. */
export interface WordRequestSaid {
  subject: string;
  before: string[];
  lines: string[];
  after: string[];
}

/** The message that asks another company for word, in its own language, from the records it was kept with; `from` is the project manager, who sends it and whose name stands under it. */
export function wordRequest(language: Locale, { project, party, records }: WordRequest, from: string | null): WordRequestSaid {
  const w = (language === 'ar' ? ar : en).notHeard;
  const day = (on: string) => dayWords(language, '').date(on);
  const lines = (since: string) =>
    records.map((r) => interpolate(r.lastWordOn ? since : w.messageLine, { name: isolateName(language, r.name.replace(/[.。]\s*$/, '')), date: day(r.on), last: r.lastWordOn ? day(r.lastWordOn) : '' }));
  if (!project) return { subject: interpolate(w.messageTitle, { party: party.name }), before: [w.messageIntro], lines: lines(w.messageLineSince), after: [] };
  const n = records.length;
  return {
    subject: pluralise(language, w.letter.subject, n, { project, count: secondCount(language, n) }),
    before: [w.letter.hello, w.letter.opens],
    lines: lines(w.letter.since),
    after: [pluralise(language, w.letter.closes, n), ...(from ? [`${w.letter.thanks}\n${from}`] : [])],
  };
}

/** What is written in the message, under its subject. */
export const wordRequestText = ({ before, lines, after }: WordRequestSaid): string => [...before, lines.map((line) => `• ${line}`).join('\n'), ...after].join('\n\n').replaceAll('\u00a0', ' ');
