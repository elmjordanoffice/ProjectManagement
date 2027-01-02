import type { Plural } from '../format';
import { finishEn } from './finishEn';

const plural = (p: Plural): Plural => p;

/** The words of the drawings of dates and promises (docs/ui/house-style.md sections 6.3 and 14). `slipWords.ts` puts them together. */
export const slipEn = {
  today: 'Today',
  /** What a date rests on. Dates that fall on one day are said once, with every basis they have. */
  basis: {
    due: 'in the contract',
    plan: 'if the rest goes to plan',
    pace: 'at the pace so far',
    'due plan': 'in the contract and if the rest goes to plan',
    'due pace': 'in the contract and at the pace so far',
    'plan pace': 'if the rest goes to plan and at the pace so far',
    'due plan pace': 'in the contract, if the rest goes to plan and at the pace so far',
  },
  /** The same in a narrow place. */
  brief: {
    due: 'in the contract',
    plan: 'if the rest goes to plan',
    pace: 'at the pace so far',
    'due plan': 'in the contract and if the rest goes to plan',
    'due pace': 'in the contract and at the pace so far',
    'plan pace': 'if the rest goes to plan and at the pace so far',
    'due plan pace': 'in the contract, if the rest goes to plan and at the pace so far',
  },
  tooEarly: 'Too early to forecast',
  /** Said in its place while no work leads to go-live: no day of the plan's is go-live's then. */
  unlinked: finishEn.unlinked.it,
  /** What stands before the day it went live. */
  live: 'Live since',
  due: 'due {date}',
  dueRow: 'Due {date}',
  onDate: 'on its date',
  late: plural({ one: '1 day late', other: '{count} days late' }),
  early: plural({ one: '1 day early', other: '{count} days early' }),
  /** `late`, after a verb: "Delivered 9 March, 3 days late". */
  doneLate: plural({ one: '1 day late', other: '{count} days late' }),
  /** Against two dates: both counts, the smaller first; or the most it can be, when it is past the first alone. */
  lateEither: plural({ one: '{first} or 1 day late', other: '{first} or {count} days late' }),
  lateUpTo: plural({ one: 'up to 1 day late', other: 'up to {count} days late' }),
  meetsBoth: 'meets both dates',
  room: {
    days: plural({ one: '1 day before go-live', other: '{count} days before go-live' }),
    weeks: plural({ one: '1 week before go-live', other: '{count} weeks before go-live' }),
    none: 'on the day of go-live',
    daysAfter: plural({ one: '1 day after go-live', other: '{count} days after go-live' }),
    weeksAfter: plural({ one: '1 week after go-live', other: '{count} weeks after go-live' }),
  },
  asItIs: 'in the plan as it is',
  /** Heard before a change's own name; the eye finds it as the drawing's caption. */
  withChange: 'With this change:',
  fixed: 'Go-live doesn’t move',
  /** Said in its place while no work leads to go-live: no change of the work could move it. */
  fixedUnlinked: finishEn.unlinked.title,
  /** A change that leaves no work before go-live: it gives it no day. */
  cutOff: 'No work would lead to go-live',
  goLive: 'Go-live',
  /** To whoever can't read the clause that gives the day: nothing says that a contract does. */
  goLiveOn: 'Go-live {date}',
  /** Between two dates of one sentence, between a date and how it stands, and after the name of the thing a date is of. */
  then: ', ',
  comma: ', ',
  of: ', ',
  said: {
    goLive: 'Go-live: {dates}.',
    room: '{name}: go-live waits for it, and it has room before go-live.',
    noRoom: '{name}: go-live waits for it.',
    moves: 'It moves too.',
    post: '{lanes} against what we promised.',
  },
  list: {
    title: 'Every contract date',
    /** Under a drawing that hasn't the room to name them all: it opens the list. */
    more: plural({ one: '1 more contract date', other: '{count} more contract dates' }),
    moreSaid: '{more}, show as a list',
    pace: 'Where each one lands at the pace so far.',
    paceChange: 'Where each one lands at the pace so far, with the change chosen.',
    /** A day the app worked out is the earliest there is: "expected" is said only of a day a person gave. */
    plan: 'The earliest day of each, if the rest goes to plan.',
    planChange: 'The earliest day of each, if the rest goes to plan, with the change chosen.',
    contract: 'As the contract gives them.',
    room: 'Has room before go-live',
    noRoom: 'Go-live waits for it',
    met: 'Met',
    noPace: 'No date at the pace so far is worked out for it',
    ifPlan: '{room}, if the rest goes to plan',
  },
  post: {
    head: 'What we promised',
    lanes: { time: 'Time', money: 'Money', work: 'Work' },
    /** The promise of the work is the whole of it. */
    all: 'All of it',
    used: '{percent} used',
    usedDays: plural({ one: '1 day used of {whole}', other: '{count} days used of {whole}' }),
    spent: '{amount} spent to {date}',
    done: '{percent} done',
    worth: '{amount} worth',
    atBudget: 'counted at its budget',
    over: '{amount} over',
    under: '{amount} under',
    onIt: 'on the budget',
    plan: 'if the rest is on budget',
    pace: 'if costs carry on',
    both: 'if the rest is on budget, or if costs carry on',
    noForecast: 'No forecast yet',
    starts: 'it starts after four weeks of work',
    /** The same, while no work leads to go-live. */
    unlinked: 'no work leads to go-live yet',
    /** A whole lane in a sentence, for a screen reader. */
    said: '{name}. What we promised: {promise}. {used}. {lands}.',
  },
  changes: {
    label: 'Changes tried',
    asItIs: 'The plan as it is',
    plan: 'If the rest goes to plan',
    pace: 'At the pace so far',
    sooner: plural({ one: '1 day sooner', other: '{count} days sooner' }),
    later: plural({ one: '1 day later', other: '{count} days later' }),
    onDate: 'on the contract’s date',
    /** What a change moves when go-live stays: by how much, and the thing. */
    movesSaid: '{by}, {what}',
  },
};
