import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The thing in hand on Today, what was done with those before it, and the page when nothing is left (docs/one-today.md
 * section 5.3), in English. `handAr.ts` has exactly the same shape; every count, name and date is filled by handWords.ts.
 */
export const handEn = {
  /** Lines that have no room, behind one press. */
  more: 'and {count} more',
  /** Late tasks the dark tile has no row for. */
  moreTasks: plural({ one: 'and 1 more', other: 'and {count} more' }),
  by: 'By {date}',
  today: 'Today',
  bring: 'Bring it to the front',
  /** What kind of record a line names. */
  kind: {
    decision: 'Decision',
    request: 'Change request',
    carry: 'Signed change, to carry out',
    will_miss: 'Will miss its date',
    delivery: 'Delivery, still unanswered',
    sponsor: 'Waits for the sponsor’s answer',
    asked_back: 'The sponsor’s question',
    exceptions: 'The handover was accepted with this exception',
    accepted: 'Accepted, still open in the Schedule',
    risk: 'Risk {label}, to look at again',
    issue: 'Issue {label}',
    dependency: 'Dependency {label}',
  },
  done: {
    title: 'What you did today',
    more: plural({ one: 'and 1 more', other: 'and {count} more' }),
    notNow: 'Not this week: {what}',
    notToday: 'Not today: {what}',
    marked: 'Marked met: {name}',
    /** An answer the contract had left open is a paper of the project's now. */
    kept: 'Kept with the contract',
    answered: plural({ one: '{names} has answered', other: '{names} have answered' }),
    /** What was put off, by a short name of its own that goes on the sentence. */
    short: { questions: 'questions for {name}', questionsClient: 'questions for the client', unassigned: 'tasks with nobody on them', unlinked: 'milestones with no work before them', past_contract: 'contract dates the plan goes past', replan: 'tasks planned before today', late: 'the late tasks' },
  },
  /** Under or beside the figure, in one sentence with it. */
  questions: { of: plural({ one: 'One question\n{for}', other: 'questions\n{for}' }), named: 'for {name}', client: 'for the client' },
  replan: {
    planned: plural({ one: 'task is still\nplanned before today', other: 'tasks are still\nplanned before today' }),
    people: 'New days for {names}',
    peopleMore: plural({ one: '{names} and 1 other', other: '{names} and {count} others' }),
    see: 'See what moves',
  },
  decision: {
    left: plural({ one: 'day left for\nyour decision', other: 'days left for\nyour decision' }),
    dueToday: 'A decision\nto make today',
    toMake: 'A decision to make',
    decide: 'Decide',
    page: 'Open its page',
    asked: 'Asked beforehand: {names}',
    first: 'Choose an option first',
    whyFirst: 'Write why first',
    decided: 'Decided: {option}',
    choosing: 'Decide: {option}',
    why: 'Why, in one line',
    readers: plural({ one: '{names} can read what you decide and why, and so can the project’s managers.', other: '{names} can read what you decide and why, and so can the project’s managers.' }),
    managersOnly: 'Only the project’s managers can read what you decide and why.',
  },
  /** Another day for something whose day has passed. */
  newDay: { choose: 'Set the day', first: 'Choose a day first', to: 'Set it to {date}', another: 'Set another day' },
  /** A register's entry past its day: it is over, or it goes on. */
  entry: {
    goesOn: { issue: 'Still open', dependency: 'Still waiting' },
    given: 'They have it',
    ended: { happened: 'It happened: {name}', closed: 'Closed: {name}', resolved: 'Resolved: {name}', met: 'Delivered: {name}', given: 'They have it: {name}' },
    /** Looked at, and due again on another day. */
    next: { risk: 'Still likely, next look {date}: {name}', issue: 'Still open, next look {date}: {name}', dependency: 'Needed by {date}: {name}' },
  },
  request: { from: 'From {name}, on {date}', came: 'Received on {date}', by: 'To answer by {date}: {name}' },
  /** A delivery whose review ended in silence, and what was written down for whoever it went to. */
  delivery: {
    silent: 'No answer from {party} yet',
    said: { accepted: 'Accepted: {name}', defects: 'Changes asked for: {name}', counted: 'Counted as accepted: {name}' },
    drafted: '{said}. Its payment request is drafted.',
  },
  next: {
    name: 'Next in the contract',
    left: plural({ one: 'day left, {date}', other: 'days left, {date}' }),
    today: 'It is today, {date}',
  },
  /** The page when nothing needs the reader. */
  calm: {
    contract: { until: plural({ one: 'day to the next date in the contract', other: 'days to the next date in the contract' }), today: 'The next date in the contract is today' },
    /** For a client or a vendor who can't read where the contract gives it: a date of their own side. */
    yours: { until: plural({ one: 'day to your next date', other: 'days to your next date' }), today: 'Your next date is today' },
    /** A date of ours that they can't read there either, or one that was first agreed and that the contract doesn't have. */
    next: { until: plural({ one: 'day to the next date', other: 'days to the next date' }), today: 'The next date is today' },
    basis: 'in the contract',
    /** Under the line, where the contract's day isn't the one it goes live on. */
    contractDay: '{date}, contract',
    said: 'From {first} to {last}, today on {today}: {dates}.',
    dated: '{name}, {date}',
  },
  /** Once, as a project that was just started opens. */
  began: {
    runs: 'Your project runs from {from} to {to}',
    until: 'Your project runs until {to}',
    said: 'From {first} to {last}, today on {today}.',
    open: plural({ one: '1 date in the contract is still open', other: '{count} dates in the contract are still open' }),
  },
  accepted: { named: 'Accepted: {name}', has: '{party} has it', acceptedHas: 'Accepted. {party} has it' },
};
