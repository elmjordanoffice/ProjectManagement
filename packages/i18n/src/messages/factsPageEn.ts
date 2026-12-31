import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The facts read from the project's files, checked together by what they are (docs/ui/pages/paper.md section 6). The files' own words are theirs and never stand here. */
export const factsPageEn = {
  name: 'Facts',
  checked: 'The last one was checked on {date}.',
  /** Once every fact is checked: what the contract itself still leaves open, and the way to it. */
  open: plural({ one: 'The contract still leaves 1 point to settle.', other: 'The contract still leaves {count} points to settle.' }),
  settle: plural({ one: 'Settle the point', other: 'Settle {count} points' }),
  none: 'Deputy found no date, sum or promise in these files.',
  reading: 'Deputy is reading the files again.',
  /** What checking is for, where no date was read. */
  why: 'Dates and money in the project rest only on what you have confirmed.',
  /** The dates that were read, whichever kind of fact each is. */
  dates: {
    title: 'Dates',
    why: 'Deputy found what each date is for. Compare it with the contract’s own words, and confirm what is right. Dates and money in the project rest only on what you have confirmed.',
    done: 'Every date is confirmed. The rest can wait: nothing on this page has to be finished before you go on.',
    confirm: plural({ one: 'Confirm this date', other: 'Confirm these {count} dates' }),
  },
  /** The facts that name no day, by kind: after the dates, and where there are none. */
  rest: { title: 'What else it says', all: 'What it says' },
  /** What a fact is, as its group is named. */
  kinds: {
    milestone: 'Milestones',
    deliverable: 'Deliverables',
    payment_term: 'Payments',
    penalty: 'Penalties',
    obligation: 'Promises',
    scope: 'Scope',
    acceptance_criterion: 'Acceptance',
    party: 'Parties',
    agreement: 'The agreement',
  },
  /** The page's first action: the first group that waits. */
  start: {
    milestone: 'Check the milestones',
    deliverable: 'Check the deliverables',
    payment_term: 'Check the payments',
    penalty: 'Check the penalties',
    obligation: 'Check the promises',
    scope: 'Check the scope',
    acceptance_criterion: 'Check the acceptance terms',
    party: 'Check the parties',
    agreement: 'Check the agreement',
  },
  show: plural({ one: 'Show the confirmed one', other: 'Show the {count} confirmed' }),
  hide: 'Hide what is confirmed',
  more: 'More for this fact: {fact}',
  confirm: 'Confirm: {fact}',
  look: 'Check it again',
  read: 'Read it in the document',
  left: { title: 'Left out', back: 'Bring it back', backSaid: 'Bring it back: {fact}' },
  told: { opened: 'It waits to be checked again' },
  again: {
    title: 'The reading',
    on: 'Deputy read the files on {date}.',
    answers: 'Deputy hasn’t used your answers yet. It does when it reads the files again.',
    keeps: 'What you have checked stays, wherever the words are the same.',
    do: 'Read the files again',
  },
};
