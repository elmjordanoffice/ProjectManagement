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
   * The brief for any other meeting, in its two halves: the manager's own, which it opens on, and the sheet for the table,
   * which says what each side owes and nothing that is ours alone.
   */
  meeting: {
    /** While the brief is on its way, and when it isn't there. */
    name: 'Meeting brief',
    halves: { own: 'For you', table: 'For the table' },
    /** Under its name: the day of the meeting, and how near it is. */
    when: {
      today: '{day}, today',
      tomorrow: '{day}, tomorrow',
      in: plural({ one: '{day}, in 1 day', other: '{day}, in {count} days' }),
      ago: plural({ one: '{day}, 1 day ago', other: '{day}, {count} days ago' }),
    },
    asOf: 'As it stands on {date}',
    /** With the sponsor, who answers to the client: what is owed to either. */
    deliver: 'Still to deliver',
    /** With the team: its own work of the next two weeks, and what it waits for. */
    teamOwes: 'The team’s work to {date}',
    teamWaits: 'What the team is waiting for',
    /** What the contract asks of one side with no day of its own. */
    asksUs: 'The contract also asks of us',
    asksThem: 'The contract also asks of {party}',
    /** What is to be answered at it: the questions the contract leaves open, or what waits for the sponsor's decision. */
    bringBack: 'Bring back',
    stands: { ours: 'Where our work stands', theirs: 'Where their work stands', team: 'Where the team’s work stands' },
    open: 'Still open',
    delete: 'Delete this brief',
    sure: 'Nothing else goes with it.',
    keep: 'Keep it',
  },
  /**
   * The one difficult topic, for the manager alone: what is hard about it, a sentence to say aloud, and what isn't for
   * them. The sentence promises nothing that nobody decided, and says a day only where their own page gives it.
   */
  hard: {
    say: 'Say',
    late: 'It is past its date, and they will ask for a new one.',
    /** The day is our plan's alone, so it isn't in the sentence. */
    lateOurs: 'It was due on {date} by our plan, and they will ask for a day.',
    risk: 'It may miss its date, and they may ask if it holds.',
    riskOurs: 'It is due on {date} by our plan and may be late.',
    aloud: {
      late: 'It was due on {date} and isn’t finished. I don’t have a new day to give you yet.',
      noDay: 'It isn’t finished, and I don’t have a day to give you yet.',
      risk: 'It is due on {date}. I can’t confirm that day yet.',
      theirsLate: 'It was due on {date}, and the work after it waits for it. Which day can you give us?',
      theirsDue: 'It is due on {date}, and the work after it waits for it. Does that day hold?',
      theirs: 'The work after it waits for it. Which day can you give us?',
      issue: 'This isn’t clear to us in the contract. How do you read it?',
    },
    apart: 'Not for them: {what}',
    expected: 'its owner expects it on {date}.',
    /** A day the app worked out is the earliest there is. */
    earliest: 'the earliest it can be done is {date}, if the rest goes to plan.',
  },
};
