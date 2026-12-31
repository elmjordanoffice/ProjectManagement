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
  copy: { act: 'Copy as text', done: 'Copied' },
  print: 'Print',
  /** Under "Message to Salma", once every question is answered. `{count}` is a word up to nine. */
  writeBack: plural({ one: 'The answer and its clauses, written back.', other: 'The {count} answers and their clauses, written back.' }),
  weOwe: 'What we owe {party}',
  theyOwe: 'What {party} owes us',
  /** The whole list: how many, and the day of the last. */
  all: 'All {count}, to {date}',
  /** The same where some of them have no day. */
  allUndated: 'All {count}',
  contract: 'In the contract',
  /** A day of the saved baseline: on a client's or vendor's page it is said in the same words. */
  agreed: 'As first agreed',
  schedule: 'In the Schedule',
  /** Delivered to the client, who was asked in the app to answer it. */
  delivered: 'Delivered on {date}',
  deliveredBy: 'Delivered on {date}, answer by {by}',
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
    /** What we delivered and they haven't answered, with whether they were asked to. */
    delivered: 'Delivered, waiting for their answer',
    asked: 'Asked in the app',
    askedBy: 'Asked in the app, answer by {date}',
    notAsked: 'Not asked in the app yet',
    sponsor: 'Still with the sponsor',
    decide: 'To decide by {date}.',
    undated: 'To decide, with no day set.',
    brings: 'Brings back {date}, if the rest goes to plan.',
    see: 'See it on Plan',
    nothing: 'Nothing on this project is likely to be raised.',
    topic: 'Let Deputy choose the one difficult topic',
    whole: 'Everything for this meeting',
  },
  /**
   * The brief for any other meeting. What stands open is the sheet: what each side owes, and nothing that is ours alone.
   * `stands` and what follows it are the manager's, behind the closed row.
   */
  meeting: {
    /** While the brief is on its way, and when it isn't there. */
    name: 'Meeting brief',
    asOf: 'As it stands on {date}',
    /** With the sponsor, who answers to the client: what is owed to either. */
    deliver: 'Still to deliver',
    /** With the team: its own work of the next two weeks, and what it waits for. */
    teamOwes: 'The team’s work to {date}',
    teamWaits: 'What the team is waiting for',
    /** What the contract asks of one side with no day of its own. */
    asksUs: 'The contract also asks of us',
    asksThem: 'The contract also asks of {party}',
    stands: { ours: 'Where our work stands', theirs: 'Where their work stands', team: 'Where the team’s work stands' },
    open: 'Still open',
    delete: 'Delete this brief',
    sure: 'Nothing else goes with it.',
    keep: 'Keep it',
  },
};
