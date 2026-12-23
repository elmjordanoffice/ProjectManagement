import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * When something finishes, each date with what it rests on, and a contract date with the second date the
 * contract gives (packages/domain/src/finish.ts and status.ts; docs/architecture.md section 3.19). Distances
 * from a contract date are in calendar days.
 */
export const finishEn = {
  /** Each date's label. */
  basis: { contract: 'Contract date', restToPlan: 'If the rest goes to plan', atPace: 'At the pace so far', finished: 'Finished' },
  labelled: '{label}: {date}',
  /** A date with its basis, inside a line. */
  restToPlan: '{date} if the rest goes to plan',
  atPace: '{date} at the pace so far',
  both: '{first}, or {second}',
  /** A milestone's name, as a sentence sets it. */
  named: '{name}',
  /** The two sentences, each date with how far it is from the contract date. */
  sentence: 'If the rest goes to plan, {name} is on {date}{distance}.',
  paceSentence: 'At the pace so far, it is on {date}{distance}.',
  /** The project's finish, when no milestone carries the contract's date. */
  theFinish: 'the finish',
  distance: {
    after: plural({ one: ', 1 day after its contract date{contract}', other: ', {count} days after its contract date{contract}' }),
    before: plural({ one: ', 1 day before its contract date{contract}', other: ', {count} days before its contract date{contract}' }),
    on: ', its contract date',
    /** The contract date itself, where the sentence says which day it is. */
    contract: ', {date}',
    /** The second date's distance, from the contract date already named. */
    again: {
      after: plural({ one: ', 1 day after it', other: ', {count} days after it' }),
      before: plural({ one: ', 1 day before it', other: ', {count} days before it' }),
      on: ', the contract date',
    },
  },
  finished: 'Finished on {date}{distance}',
  /** After it, where the finish is told in full: the client's acceptance, a later day of its own. */
  accepted: 'Accepted on {date}.',
  /** A delivery that waits (E168; `isDelivered` in packages/domain/src/trouble.ts): its day, how late that was, and whom it waits for. */
  delivered: {
    on: 'Delivered on {date}{after}',
    after: plural({ one: ', 1 day after its date', other: ', {count} days after its date' }),
    client: '{delivered}, waiting for the client',
    party: '{delivered}, waiting for {party}',
    /** Where the reader is not told whom it waits for. */
    acceptance: '{delivered}, waiting to be accepted',
    /** Owed to nobody outside the team. */
    nobody: '{delivered}, not marked done yet',
    /** To the one who answers it, with the last day of the review where the contract gives one. */
    yours: '{delivered}. It waits for your answer.',
    yoursBy: '{delivered}. Your answer is due by {day}.',
    yoursWasBy: '{delivered}. Your answer was due by {day}.',
  },
  done: 'Done {date}',
  doneNoDate: 'Done',
  noDate: {
    no_baseline: 'No baseline is saved, so the pace cannot be measured.',
    too_early: 'It is too early to say when at the pace so far.',
    too_slow: 'At the pace so far the work would take more than five times as long as planned, so no date is given for it.',
    no_schedule: 'The Schedule has no task yet, so no date can be given.',
    held_before_today: 'The Schedule holds it to a day that has passed, so no date can be given.',
  },
  /** Under a drawing of milestones, where each date stands alone. */
  drawn: {
    restToPlan: 'Open milestones are drawn on the day each is expected if the rest goes to plan.',
    withPace: 'Open milestones are drawn on the day each is expected if the rest goes to plan; a release’s, at the pace so far.',
  },
  due: 'due {date}',
  dueTwo: 'due {first} or {second}; the contract gives two dates',
  /** The two days alone, where a sentence has its own words around a due day. */
  twoDays: '{first} or {second}',
  withSource: '{date} ({source})',
  missed: plural({ one: '1 contract date already missed', other: '{count} contract dates already missed' }),
  metLate: plural({ one: '1 contract date met late', other: '{count} contract dates met late' }),
  expectedMissed: plural({ one: '1 contract date expected to be missed', other: '{count} contract dates expected to be missed' }),
};
