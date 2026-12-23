/**
 * HAND-WRITTEN stand-in for Deputy's `suggest_habit` (docs/foresight.md sections 9.3, 13.2 and 14.2):
 * one habit for Layla Haddad's private review of Solution design accepted, citing its facts by the
 * numbers the request gives them, found by the records' own names, which read the same in English and
 * Arabic. Any other review gets one habit citing its first fact. Written by us, never model output, and
 * labelled hand-written wherever it shows.
 */
import type { AiRequest } from '@almodeer/ai';

/** The facts and habits of a request, as its documents number them. */
function numbered(documents: string) {
  const facts = [...documents.matchAll(/^(F\d+) \(([a-z ]+)\) (.*?): (.*)$/gm)].map((m) => ({ ref: m[1]!, section: m[2]!, name: m[3]!, words: m[4]! }));
  const habits = [...documents.matchAll(/^(H\d+): (.*)$/gm)].map((m) => ({ ref: m[1]!, words: m[2]! }));
  return { facts, habits };
}

export function demoHabit(request: AiRequest<unknown>): unknown {
  const { facts, habits } = numbered(request.documents);
  const ar = /Write in Arabic/.test(request.instruction);
  const fact = (name: string) => facts.find((f) => f.name === name)?.ref ?? null;
  const habit = (words: RegExp) => habits.find((h) => words.test(h.words))?.ref ?? 'none';
  const review = fact('Client review of the design');
  const accepted = fact('Solution design accepted');
  if (review && accepted) {
    return {
      habit: ar ? 'طلب إفادة من العميل قبل انتهاء كل مراجعة لديه بأسبوع.' : 'Ask the client for word a week before each of their reviews ends.',
      reasoning: ar
        ? 'لم يسبق موعدَ مراجعة العميل للتصميم في 28 فبراير 2027 أيُّ تقدير «معرّض للخطر» أو طلب إفادة، ثم فات موعد العقد في 7 مارس 2027.'
        : 'The client’s review of the design was due on 28 February 2027 with no at-risk check-in or ask before it, and the contract date of 7 March 2027 was then missed.',
      facts: [review, accepted],
      from: habit(/review period|فترة مراجعة|انتهاء فترة/),
    };
  }
  const first = facts[0];
  return {
    habit: ar ? 'قراءة وقائع هذه المراجعة مرة أخرى قبل المَعلَم التالي.' : 'Read this review’s facts again before the next milestone.',
    reasoning: ar ? 'ما جرى في هذه الفترة يتكرر إن لم يُنظر فيه.' : 'What happened in this period repeats unless it is looked at.',
    facts: first ? [first.ref] : [],
    from: 'none',
  };
}

export const DEMO_HABIT = { suggest_habit: demoHabit };
