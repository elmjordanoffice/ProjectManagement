import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * "What if…" (docs/foresight.md section 6), in English: a change in a line, the money it moves, the penalty's question
 * and what the server refuses. The page's own words are in `whatIfPageEn.ts`. `whatIfAr.ts` has exactly the same shape.
 * Code fills every count, date, amount and name; a count that can be nought has a sentence of its own.
 */
export const whatIfEn = {
  phrases: {
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    commitmentsLate: plural({ one: '1 commitment lands after its due date', other: '{count} commitments land after their due dates' }),
  },

  title: 'What if…',
  line: 'Change one thing and see the dates, the money and the commitments move, before the plan changes.',

  list: {
    removed: 'Deleted.',
  },

  sentence: {
    /** `when` is the date with its basis; the distance is in calendar days. */
    later: '{key} on {when}, {days} later than the plan as it is; {late}.',
    earlier: '{key} on {when}, {days} earlier than the plan as it is; {late}.',
    same: '{key} on {when}, the same day as the plan as it is; {late}.',
    noneLate: 'every commitment lands on its date',
    noKey: 'The plan ends on {when}.',
    noPace: 'At the pace so far gives no date yet: the finish forecast has too little data. Read it if the rest goes to plan.',
  },

  kinds: {
    duration: 'A task takes longer or shorter',
    start: 'A task starts later or earlier',
    dependency: 'A dependency arrives on another day',
    assumption: 'An assumption proves wrong',
    duty: 'A client duty arrives late',
    overlap: 'Run two tasks side by side',
    daysOff: 'Days off',
    weekdays: 'A working day more or less',
    defer: 'Move work after go-live',
    cost: 'An extra cost',
  },

  /** Each change in a line, as the list, a change request and the history read it. */
  says: {
    duration: '{task} takes {days}',
    start: '{task} starts no earlier than {date}',
    dependency: '{entry} arrives on {date}',
    assumption: '{entry} proves wrong: {task} slips {days}',
    duty: '{duty} arrives on {date}; {task} waits for it',
    overlap: '{task} starts when {from} is {percent}% done',
    daysOff: 'Days off from {from} to {to}',
    weekdays: 'Working weekdays: {days}',
    defer: '{task} moves after go-live',
    cost: '{amount} more on {line}',
    unknown: 'A change to a record the plan no longer holds',
  },

  results: {
    /** The plan as it is beside a scenario's chances (docs/foresight.md section 6.3). */
    chancesAsIs: plural({ one: 'As it is, 1 of {k} makes it.', other: 'As it is, {count} of {k} make it.' }),
    chancesAsIsNone: 'As it is, none of {k} makes it.',
    chancesAsIsAll: 'As it is, all {k} make it.',
    chancesAsIsLine: 'As it is: {line}',
    payments: 'Payments that move',
    noPayment: 'No payment moves.',
    /** What could not be compared, and why: "No payment moves" is said only when every instalment was. */
    noPaymentCompared: 'No payment that could be compared moves.',
    notCompared: plural({
      one: '1 instalment could not be compared, because the plan has no milestone for it, no work leads to its milestone, or the contract gives no share of the fee: {names}.',
      other: '{count} instalments could not be compared, because the plan has no milestone for them, no work leads to their milestones, or the contract gives no share of the fee: {names}.',
    }),
    paymentsUnread: {
      fee: 'The contract’s fee is not confirmed yet, so payments can’t be worked out.',
      terms: 'No payment term is confirmed, so there is no payment to compare.',
    },
    payment: '{label} ({clause}): {amount}',
    paymentNoClause: '{label}: {amount}',
    invoiced: 'Invoiced when {milestone} is done: {date} · due by {due}',
    invoicedNoTerms: 'Invoiced when {milestone} is done: {date}',
    invoicedAsIs: 'As it is: invoiced {date} · due by {due}',
    invoicedAsIsNoTerms: 'As it is: invoiced {date}',
    payTerms: 'Due {days} after the invoice arrives ({clause}).',
    payTermsNoClause: 'Due {days} after the invoice arrives.',
    noPayPeriod: 'When it falls due needs the payment period in About the contract.',
    costs: 'Extra costs',
    costLine: '{line}: {amount} more',
    forecast: 'Forecast to completion: {before}; with these costs, {after}',
    penalty: 'Delay penalty',
    /** What the change does to it first, and only then what it comes to on each forecast and how it is counted. */
    penaltyAdds: 'If the delay is ours, this change adds {amount}.',
    penaltyTakes: 'If the delay is ours, this change takes {amount} off.',
    penaltySame: 'This change adds nothing to it.',
    penaltyNow: { plan: '{now} if the rest goes to plan', pace: '{now} at the pace so far' },
    penaltyWas: '{now}, instead of {was}.',
    penaltyAsBefore: '{now}, as it is.',
    penaltyNone: 'No penalty',
    penaltyWasNone: '{now}, where there was none.',
    penaltyWeeks: 'Full weeks only.',
    penaltyHow: 'How it is counted',
    /** The terms once, then each date read both ways, with the plan as it is beside it (section 6.4). */
    penaltyTerms: 'If the delay is ours: {rate} for each full week ({clause}), at most {cap} ({capClause}), counted from {milestone}, due {deadline}. Whether a delay is ours is for the contract and the parties to settle.',
    penaltyTermsNoCap: 'If the delay is ours: {rate} for each full week ({clause}), counted from {milestone}, due {deadline}. Whether a delay is ours is for the contract and the parties to settle.',
    penaltyTable: 'The delay penalty at each date',
    penaltyAt: 'Read at',
    penaltyFull: 'Full weeks only',
    penaltyPart: 'Part weeks counted',
    penaltyPlan: 'If the rest goes to plan: {date}',
    penaltyPace: 'At the pace so far: {date}',
    penaltyAsIs: 'As it is: {date}',
    penaltyNoPace: 'At the pace so far: too early to say',
    penaltyOnTime: 'By {deadline}',
    penaltyAfter: plural({ one: '1 day after {deadline}', other: '{count} days after {deadline}' }),
    /** Under a date that the contract gives twice. */
    penaltyEarlier: 'It counts from the earlier date until one of the two is settled.',
    noDelay: 'No delay',
    calendarDays: plural({ one: '1 day', other: '{count} days' }),
  },

  question: {
    title: 'Which date does the delay penalty count from?',
    body: 'The confirmed penalty of {clause}: {rate} for each week of delay. It is asked once and kept; you can change it later.',
    choose: 'Count from this date',
    change: 'Change the date it counts from',
    kept: 'Kept: the penalty counts from {milestone}, {date}.',
    due: 'Due {date}',
  },

  apply: {
    refused: 'Since this was worked out, {name} changed {task}. Work it out again first.',
    refusedNoName: 'Since this was worked out, {task} changed, and the project’s history does not say who changed it. Work it out again first.',
    refusedGone: 'Since this was worked out, a task it changes has been deleted. Work it out again first.',
    refusedSummary: 'Since this was worked out, {task} has tasks under it, and its dates come from them. Work it out again first.',
    refusedKind: 'Since this was worked out, {task} has changed between a milestone and a task. Work it out again first.',
    refusedLink: 'Since this was worked out, the link into {task} that it runs side by side is gone or no longer finish to start. Work it out again first.',
    refusedLinkGone: 'Since this was worked out, the link it runs side by side is gone. Work it out again first.',
    refusedEntry: 'Since this was worked out, {entry} is linked to another task, to none, or is no longer open. Work it out again first.',
    refusedCalendar: 'Since this was worked out, the project calendar changed. Work it out again first.',
    undoRefused: 'Since the tasks were moved, {name} changed {task}. Nothing was put back.',
    undoRefusedNoName: 'Since the tasks were moved, {task} changed, and the project’s history does not say who changed it. Nothing was put back.',
    undoRefusedCalendar: 'Since the tasks were moved, the project calendar changed. Nothing was put back.',
  },

  own: {
    changeText: '{name}: {changes}. Worked out in What if… on {date}: {result}',
  },

  compare: {
    noneCompared: 'None that could be compared',
    paymentsUnread: { fee: 'Not worked out until the fee is confirmed', terms: 'No payment term is confirmed' },
    penaltyNotAsked: 'Not counted until its date is named',
    penaltyUnread: { fee: 'Not counted until the fee is confirmed', none: 'No delay penalty is confirmed', unlinked: 'Not counted until some work leads to its milestone' },
  },

  errors: {
    notAllowed: 'What if… is for the project manager and co-manager only.',
    tooMany: 'Ten changes are saved, the most there can be. Delete one first.',
    compareThree: 'Compare up to three at a time.',
    changedElsewhere: 'Someone changed this since you opened it. It has been loaded again.',
    nothingToApply: 'Nothing here changes the Schedule.',
    invalid: 'That change cannot be worked out. Check its dates and numbers.',
    generic: 'Something went wrong. Try again.',
  },

  /** A change in two or three words, for the head of a comparison; its full name stands beside it. */
  short: {
    longer: 'Longer task',
    shorter: 'Shorter task',
    start: 'Another start',
    arrivesLate: 'Late arrival',
    arrivesEarly: 'Early arrival',
    assumption: 'Assumption wrong',
    duty: 'Client late',
    overlap: 'Earlier start',
    daysOff: 'Days off in {month}',
    weekdays: plural({ one: '1-day week', other: '{count}-day week' }),
    defer: 'After go-live',
    cost: 'Extra cost',
  },
};
