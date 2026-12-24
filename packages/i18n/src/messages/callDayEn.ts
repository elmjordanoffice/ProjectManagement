import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The brief for a call with the client, and the brief for any other meeting (docs/ui/house-style.md sections 7 and 20), in
 * English. `callDayAr.ts` has exactly the same shape. The questions are said in Today's own words (dayEn.ts). What stands
 * open on the call's page may be read by someone beside the reader, so nothing here counts how late anything is, except
 * under `alone`, which is the manager's.
 */
export const callDayEn = {
  toAnswer: plural({ one: '1 to answer', other: '{count} to answer' }),
  allAnswered: 'All answered',
  copy: { act: 'Copy as text', done: 'Copied', failed: 'Not copied. Try again' },
  print: 'Print',
  /** Under "Message to Salma", once every question is answered. `{count}` is a word up to nine. */
  writeBack: plural({ one: 'The answer and its clauses, written back.', other: 'The {count} answers and their clauses, written back.' }),
  weOwe: 'What we owe {party}',
  theyOwe: 'What {party} owes us',
  /** The whole list: how many, and the day of the last. */
  all: 'All {count}, to {date}',
  contract: 'In the contract',
  schedule: 'In the Schedule',
  both: 'The contract holds both dates',
  recorded: 'Recorded today',
  neededBy: 'Needed by {date}',
  or: '{date} or {other}',
  questions: 'Questions',
  answer: 'Answer: {answer}',
  alone: {
    review: 'If the review comes up',
    named: 'If {name} comes up',
    /** Said to the client, so it can be read out. `{count}` is a word up to nine; `{when}` is one of `after`, or nothing. */
    aloud: plural({ one: 'Your one working day would be {from}{when}', other: 'Your {count} working days would run from {from} to {to}{when}' }),
    after: plural({ one: ', if the work before it finishes as planned', two: ', if both finish as planned', other: ', if all {count} finish as planned' }),
    sponsor: 'Still with the sponsor',
    decide: 'To decide by {date}.',
    undated: 'To decide, with no day set.',
    brings: 'Brings back {date}, if the rest goes to plan.',
    see: 'See it on Plan',
    nothing: 'Nothing on this project is likely to be raised.',
    topic: 'Let Deputy choose the one difficult topic',
    whole: 'Everything for this meeting',
  },
  /** The brief for any other meeting. Its large thing is the one difficult topic. */
  meeting: {
    /** While the brief is on its way, and when it isn't there. */
    name: 'Meeting brief',
    topic: { one: 'One hard topic', two: 'to open with' },
    working: { one: 'Deputy is choosing', two: 'the hard topic' },
    none: { one: 'Nothing here', two: 'looks hard to raise' },
    delete: 'Delete this brief',
    sure: 'Nothing else goes with it.',
    keep: 'Keep it',
    empty: 'Nothing owed either way, and nothing to decide.',
  },
};
