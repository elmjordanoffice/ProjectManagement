/**
 * TEST FIXTURES standing in for Deputy's daily-use tasks. Every answer here was written by hand for
 * these tests; none is model output, and none is shown as Deputy's work. Answers find comment and
 * item numbers by phrases in what the task renders, so they stay valid whatever ids the database gave.
 */
import type { FixtureAnswers } from './fixture-provider';

/** The number ("C2", "T1") of the first numbered line containing the phrase. */
export function lineNumber(text: string, phrase: string): string {
  const line = text.split('\n').find((l) => /^[A-Z]\d+[: ]/.test(l) && l.includes(phrase));
  if (!line) throw new Error(`No numbered line contains "${phrase}"`);
  return line.split(/[: ]/)[0]!;
}

/** What the fixtures answer: as an owner would want, or with a number nobody wrote, which the checks must drop. */
export const dailyMode: { progress: 'good' | 'invented' } = { progress: 'good' };

export const PROGRESS_NOTE = 'Sections 1 to 4 are with Layla for an early read. Section 5, the integration design, is half written.';
export const TOPIC_WHY = 'The design review is past its due date, and the design acceptance and the build wait on it.';
export const TOPIC_OPENING = 'Could we start with the design review, and agree what you need from us to finish it?';

export const DAILY_ANSWERS: FixtureAnswers = {
  draft_progress: (d) => {
    if (dailyMode.progress === 'invented') return { percent: null, note: 'All 9 sections are drafted.', refs: [lineNumber(d, 'Section 5')] };
    if (d.includes('Sent sections 1 to 4')) return { percent: null, note: PROGRESS_NOTE, refs: [lineNumber(d, 'Section 5'), lineNumber(d, 'early read')] };
    return { percent: null, note: 'Section 5 is written and out for review.', refs: [lineNumber(d, 'Section 5')] };
  },
  brief_topic: (d) => ({ ref: lineNumber(d, 'Client review of the design'), why: TOPIC_WHY, opening: TOPIC_OPENING }),
};
