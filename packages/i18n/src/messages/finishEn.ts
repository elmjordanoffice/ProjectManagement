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
  distance: {
    after: plural({ one: ', 1 day after its contract date{contract}', other: ', {count} days after its contract date{contract}' }),
    before: plural({ one: ', 1 day before its contract date{contract}', other: ', {count} days before its contract date{contract}' }),
    on: ', its contract date',
    /** The contract date itself, where the sentence says which day it is. */
    contract: ', {date}',
  },
  finished: 'Finished on {date}{distance}',
  /** After it, where the finish is told in full: the client's acceptance, a later day of its own. */
  accepted: 'Accepted on {date}.',
  clientAccepted: 'The client accepted it on {date}.',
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
    unlinked: 'No work leads to go-live yet, so the plan gives no date for it.',
    held_before_today: 'The Schedule holds it to a day that has passed, so no date can be given.',
  },
  /**
   * Go-live while no work leads to it (`isUnlinked` in packages/domain/src/forecast.ts): the
   * contract's date and the day the work ends are said side by side, and neither is given as when go-live will be.
   */
  unlinked: {
    title: 'No work leads to go-live yet',
    contract: 'The contract asks for {date}.',
    ends: 'The work ends on {date} if the rest goes to plan.',
    /** The way on, for whoever plans the work: the milestone's own Order. */
    act: 'Choose what go-live waits for',
    /** The same while the plan holds no work at all. */
    add: 'Add a task',
    /** The last of the open work, linked to go-live in one press. */
    wait: 'Make go-live wait for: {name}',
    until: 'Until some of the work comes before it, the plan can’t say when go-live will be.',
    /** Any other milestone of the contract in the same case (`unlinkedAmong`), where its name stands beside the words. */
    it: 'No work leads to it yet',
    actIt: 'Choose what it waits for',
    waitIt: 'Make it wait for: {name}',
    /** By its name, on a line of its own. */
    named: 'No work leads to {name} yet',
    /** Several of them on one line, go-live among them. */
    several: plural({ one: '1 contract milestone has no work before it yet', other: '{count} contract milestones have no work before them yet' }),
    actSeveral: 'Choose what they wait for',
    untilSeveral: 'Until some of the work comes before a milestone, the plan can’t say when it will be met.',
  },
  due: 'due {date}',
  dueTwo: 'due {dates}; the contract gives two dates',
  withSource: '{date} ({source})',
};
