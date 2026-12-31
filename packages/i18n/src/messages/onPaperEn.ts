import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** What a report says on its paper, whoever reads it and however it is given: the page, the link, the PDF, Word and the slides (docs/reports-and-sponsor.md section 12.4). */
export const onPaperEn = {
  title: { client: 'Progress report to {party}', sponsor: 'One page for {name}, sponsor', sponsorAlone: 'One page for the sponsor' },
  /** Slides are no page. */
  onSlides: { sponsor: 'For {name}, sponsor', sponsorAlone: 'For the sponsor' },
  /** A page of one day. */
  stands: 'As it stands on {date}',
  /** The day of the report, across the dates. */
  now: 'This report',
  /**
   * What a report opens with while nobody has written its opening: said of the days it holds, and nothing it doesn't.
   */
  head: {
    passed: plural({ one: '{name} was due on {date} and isn’t done yet.', other: '{count} milestones are past their dates and aren’t done yet.' }),
    next: 'The next milestone is {name}, due on {date}.',
    nextNoDate: 'The next milestone is {name}.',
    allDone: 'Every milestone in this report is done.',
  },
  status: {
    none: 'No status yet',
    since: '{status} since {date}',
    sinceWhy: '{status} since {date}: {why}.',
    /** The reason, inside a sentence. */
    why: {
      missed: '{name} is past its date in the contract',
      duty: '{name} is past its date',
      payment: 'a payment is overdue',
      spent: 'more is spent than the whole budget',
      finish: 'the finish is likely to come after the contract’s date',
      cost: 'the cost is likely to pass the budget',
      owed: 'work owed to others has been at risk for days',
    },
    more: plural({ one: '1 more reason: {whys}.', other: '{count} more reasons: {whys}.' }),
  },
  parts: {
    /** `client`: what we ask of whoever reads it. */
    asks: { client: 'What we need from you', sponsor: 'What we need from you', ours: 'What the project manager needs' },
    stands: 'Where the work stands',
    dates: 'The dates',
    risks: { client: plural({ one: 'A risk to the work', other: 'Risks to the work' }), worse: 'What could make it worse', wrong: 'What could go wrong' },
    issues: plural({ one: 'Open issue', other: 'Open issues' }),
    workDone: 'Work finished',
    workNext: 'Work due next',
    /** Two or three facts said large have no heading for whoever sees them. */
    facts: { status: 'The status and the finish', finish: 'The finish', cost: 'The cost', both: 'The finish and the cost', all: 'The status, the finish and the cost' },
  },
  /** What the columns of a table hold: its days, its names and its last. */
  cols: {
    contract: 'Contract',
    clause: 'Clause',
    work: 'Work',
    /** A day the app worked out is the earliest there is: "expected" is said only of a day its owner gave. */
    plan: 'Earliest, if the rest goes to plan',
    by: 'By',
    needed: 'What is needed',
    asked: 'Asked for',
    review: 'Review by',
    risk: 'Risk',
    rating: 'Likelihood, impact',
    issue: 'Issue',
    due: 'Due',
    done: 'Finished',
    payment: 'Payment',
    amount: 'Amount',
    day: 'Day',
    decision: 'Decision',
    sent: 'Sent',
    change: 'Change request',
    delivered: 'Delivered',
    delivery: 'Delivery',
    what: 'What',
  },
  day: { by: 'By {date}', none: 'No day yet', notSent: 'Not sent yet', noReview: 'No review day' },
  /** Beside a name. */
  state: { done: 'Done', doneOn: 'Done {date}', notDone: 'Not done yet', late: 'Late', overdue: 'Overdue', paidOn: 'Paid {date}', toDecide: 'To decide', accepted: 'Accepted', decided: 'Decided', sent: 'Sent' },
  note: {
    afterOurs: 'Nothing to do yet: our part comes first.',
    agreed: 'First agreed for {date}.',
    asAgreed: 'As first agreed.',
    chosen: 'Chosen: {chosen}.',
    baseline: 'The saved plan says {date}.',
    planned: 'Planned for {date}.',
    pace: 'At the pace so far: {date}.',
    review: 'Looked at again by this day.',
    sent: 'Sent {date}.',
    nextReport: 'The next progress report',
    clause: 'In the contract: {clause}.',
  },
  ratings: { low: 'low', medium: 'medium', high: 'high' },
  rating: { said: '{likelihood} likelihood, {impact} impact.', column: '{likelihood}, {impact}' },
  asks: { decide: 'Your decision', approve: 'Your approval', escalate: 'Escalated to you' },
  /** Under what is asked, on a line of its own. */
  askedOn: 'asked {date}',
  /** Under a list that stops: how much is left out, and why. */
  more: {
    later: plural({ one: '1 more after {date}.', other: '{count} more after {date}.' }),
    undated: plural({ one: '1 more has no day yet.', other: '{count} more have no day yet.' }),
    cut: plural({ one: '1 more by {date}.', other: '{count} more by {date}.' }),
    /** Among the dates, where they are the smaller things that we owe. */
    ours: {
      later: plural({ one: '1 more commitment of ours is due after {date}.', other: '{count} more commitments of ours are due after {date}.' }),
      undated: plural({ one: '1 more commitment of ours has no day yet.', other: '{count} more commitments of ours have no day yet.' }),
      cut: plural({ one: '1 more commitment of ours is due by {date}.', other: '{count} more commitments of ours are due by {date}.' }),
    },
    risks: plural({ one: '1 more risk, rated no higher, isn’t listed here.', other: '{count} more risks, rated no higher, aren’t listed here.' }),
    dates: plural({ one: '1 more date between', other: '{count} more dates between' }),
    milestones: plural({ one: '1 more milestone after {date}.', other: '{count} more milestones after {date}.' }),
    work: plural({ one: '1 more isn’t listed here.', other: '{count} more aren’t listed here.' }),
  },
  facts: {
    status: 'Status',
    finish: 'Finish',
    /** In place of the finish, for a client whose go-live no work of ours leads to yet. */
    contractDate: 'Contract date',
    cost: 'Cost',
    budget: 'Budget',
    range: '{from} to {to}',
    contract: 'The contract says {date}.',
    both: 'The first if the rest goes to plan, the second at the pace so far.',
    /** Where the work goes faster than planned. */
    bothFaster: 'The first at the pace so far, the second if the rest goes to plan.',
    unknown: 'Not known yet',
    budgetIs: 'The budget is {budget}.',
    spentTo: 'By\u00a0{date} {spent} was spent for work worth {work}.',
    spent: '{spent} was spent for work worth {work}.',
    /** Only on papers of more than one page. */
    rate: '{unit} of work has cost {cost}.',
    none: 'No costs are entered yet.',
    tooEarly: 'It is too early to say what it will cost.',
  },
  issue: plural({ one: 'Open issue: {names}.', other: 'Open issues: {names}.' }),
  nothing: 'Nothing this period: {parts}.',
  nothingNow: 'Nothing to report on: {parts}.',
  /** Where the figures come from, on our own side's papers. */
  from: 'The figures come from: {sources}.',
  page: '{page} of {pages}',
};
