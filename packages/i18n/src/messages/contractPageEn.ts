import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The Contract page's own words (docs/ui/pages/roles.md section 17). A clause's words are the contract's and never stand here. */
export const contractPageEn = {
  /** The page's first view, beside its documents. */
  terms: 'Terms and dates',
  checked: plural({ one: '1 fact read and checked', other: '{count} facts read and checked' }),
  read: 'Read the contract',
  /** Where there is no contract, here and in Documents. It holds with Deputy and without it. */
  none: 'Start with the contract. The project’s dates, money and promises come from it, and you confirm each one.',
  /** On its empty page, under the drawing: the sentence, and quieter what follows. */
  begin: ['The project’s dates, money and promises come from the contract', 'You confirm each one before anything rests on it.'] as readonly [string, string],
  add: 'Add the contract',
  check: plural({ one: 'Check 1 fact', other: 'Check {count} facts' }),
  reading: 'Deputy is reading the contract. Its facts come here for you to check.',
  notRead: 'Deputy hasn’t read the contract yet. It lists what each side owes, with the words behind every fact.',
  readFailed: 'Reading stopped before it finished.',
  readAgain: 'Read it again',
  startReading: 'Have Deputy read it',
  /** Under the large thing while facts wait. */
  waitFacts: 'Dates and money rest only on facts that you have checked.',
  /** Beside the points, which lead the page: what waits to be checked before them. */
  factsFirst: plural({ one: '1 fact waits to be checked first.', other: '{count} facts wait to be checked first.' }),
  /** Over the points, where the headline counts them. */
  leavesOpen: 'What the contract leaves open',
  /** The dates the contract writes, before anybody has read it. */
  written: {
    next: 'The next is {date}, {clause}.',
    nextBare: 'The next is {date}.',
    allPassed: 'All of them have passed.',
    copied: 'Copied from the text as it stands.',
    title: 'The dates in it',
    passed: 'Passed',
    showAll: 'Show all {count}',
    also: 'also in {clause}',
    /** They are never converted, and never passed over in silence. */
    hijri: plural({ one: '1 date is in the Hijri calendar and isn’t converted: {clauses}.', other: '{count} dates are in the Hijri calendar and aren’t converted: {clauses}.' }),
    hijriBare: plural({ one: '1 date is in the Hijri calendar and isn’t converted.', other: '{count} dates are in the Hijri calendar and aren’t converted.' }),
    /** What the contract leaves open: "05/06/2027", and what looks like a date and isn't read. Nobody's reading is shown as the contract's. */
    open: {
      title: 'Dates it leaves open',
      twoWays: plural({ one: '1 can be read two ways', other: '{count} can be read two ways' }),
      settlesBoth: '{some}, and one answer settles both',
      settlesAll: '{some}, and one answer settles them all',
      /** No such day, a month without a day, or a form that isn't read. */
      noDay: plural({ one: '1 has no clear day', other: '{count} have no clear day' }),
      next: 'The next one that is certain is {date}, {clause}.',
      nextBare: 'The next one that is certain is {date}.',
      /** None is certain. */
      none: 'Say which day it is, and it goes onto the line.',
      /** Beside each, why it is open. */
      because: { two_ways: 'Can be read two ways', no_such_day: 'There is no such day', no_day: 'Names no day', unread: 'Couldn’t be read' },
      /** The two answers in place, as heard. */
      which: 'Which day is {written}?',
      day: 'Its day',
      take: 'Use this day',
      instead: 'Read it as {date} instead',
      change: 'Change it',
      leave: 'Leave it as it is',
      /** Heard where one answer moves more than the date it was given at. */
      settled: plural({ one: '1 date has its day now.', other: '{count} dates have their day now.' }),
      turned: plural({ one: '1 date is read the other way now.', other: '{count} dates are read the other way now.' }),
      changed: 'Someone else has said which day it is. It now shows as they said.',
    },
    /** What Deputy is doing, a line for each step that is really under way. */
    steps: {
      extract: 'Deputy is finding who owes what, and by when.',
      issues: plural({ one: '1 fact found. Looking for what contradicts itself or is missing.', other: '{count} facts found. Looking for what contradicts itself or is missing.' }),
      questions: plural({ one: '1 point found. Writing the questions only the client can answer.', other: '{count} points found. Writing the questions only the client can answer.' }),
      noPoints: 'Nothing contradicts itself. Writing the questions only the client can answer.',
    },
    leave: 'You can leave this page. The reading goes on.',
    /** Nobody to read with: a person goes through the dates themselves. */
    alone: 'Deputy isn’t set up here, so these are the contract’s own dates and nothing more. Keep the ones that matter.',
    through: 'Go through the dates',
    rest: plural({ one: 'Go through the last date', other: 'Go through the other {count} dates' }),
  },
  /** Deputy stopped after it had found the facts. */
  partly: {
    issues: 'It hasn’t looked for contradictions yet.',
    questions: 'It hasn’t written the questions for the client yet.',
    goOn: 'Go on from there',
  },
  /** Dates kept by a person, and nothing read by Deputy. */
  byHand: 'Nobody has looked for what the contract leaves out or contradicts.',
  /** Its facts were written down by hand, and its file was never added. */
  noFile: 'The contract itself isn’t here yet.',
  /** One date of the contract, and what it is. */
  keep: {
    title: 'What is due on {date}?',
    at: 'Date {n} of {count}',
    what: 'What it is',
    as: { milestone: 'A milestone', delivery: 'A delivery', owed: 'Something owed by then' },
    name: 'Its name',
    owedName: 'What is owed',
    needsWhat: 'Say what it is first.',
    needsWho: 'Say who owes it first.',
    needsName: 'Give it a name.',
    who: 'Who owes it',
    side: { supplier: 'Us', client: 'The client', other: 'Someone else' },
    keep: 'Keep this date',
    not: 'Not one of ours',
    done: plural({ one: '1 date kept', other: '{count} dates kept' }),
    doneNone: 'Every date is gone through',
  },
  /** A clause's own card. */
  clause: { place: '{title}, page {page}', open: 'Read it in the document', gone: 'These words are no longer in the document.' },
  settled: 'Settled points',
  change: 'Change',
  openAgain: 'This point is open again',
  answeredElsewhere: 'Someone else changed this point. It now shows as it is.',

  dates: {
    title: 'Dates, and the fee they release',
    alone: 'Dates in the contract',
    done: 'done',
    /** On another day than the contract's: "met 28 October, 28 days late". */
    met: 'met {date}, {late}',
    /** Delivered, and waiting for whom it is owed to. */
    delivered: 'delivered',
    notRequested: 'payment not requested yet',
    requested: 'payment requested',
    paid: 'paid',
    noDate: 'no date in the contract',
    /** For someone who can't see the line. */
    said: '{date} {name}',
    saidLate: '{date} {name}, {late}',
    share: '{percent} of the fee: {trigger}',
    empty: 'No date in the Schedule or the contract yet.',
    /** Kept from the contract, and no milestone of the Schedule stands for them. */
    notPlaced: plural({ one: '1 date isn’t in the Schedule yet.', other: '{count} dates aren’t in the Schedule yet.' }),
    place: plural({ one: 'Add the date to the Schedule', other: 'Add the {count} dates to the Schedule' }),
    more: plural({ one: '1 more date in the list', other: '{count} more dates in the list' }),
  },
  list: {
    title: 'Dates in the contract',
    calendar: 'Working days are {days}. {holidays}',
    noHoliday: 'No holiday is entered.',
    holidays: plural({ one: '1 holiday is entered.', other: '{count} holidays are entered.' }),
    from: 'Reminder from {date}',
    began: 'Reminders began',
    fee: 'The fee, share by share',
    notPlaced: 'Not in the Schedule yet',
    events: 'When something happens',
    always: 'Holds always',
    past: 'Passed before its rule was confirmed',
    off: 'Kept off the calendar',
  },

  before: {
    title: 'Before the first payment request',
    titleOnce: 'What payment requests rest on',
    client: 'The client',
    fee: 'The fee',
    vat: 'Value added tax',
    paid: 'Paid within',
    vatIs: { excluded: 'on top of the fee', included: 'inside the fee', not_stated: 'the contract doesn’t say' },
    days: plural({ one: '1 day', other: '{count} days' }),
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    toChoose: plural({ one: '1 found, to choose', other: '{count} found, to choose' }),
    notFound: 'not read from the contract',
    confirm: 'Confirm these four',
    save: 'Save',
    choose: 'Choose what isn’t clear',
    needsAll: 'Choose one of each.',
    /** Where the project has no contract yet to look in. */
    unknown: 'not known yet',
    /** What a person writes themselves, where the contract doesn't give it. */
    write: {
      start: 'Write them down',
      fee: 'Write the fee',
      noFee: 'No fee is agreed yet',
      sum: 'How much',
      currency: 'Its currency',
      currencyHelp: 'Three letters, such as SAR',
      needsSum: 'Write the fee as a number first.',
      needsCurrency: 'Write its currency in three letters first.',
      days: 'Write the days',
      noDays: 'No days are agreed yet',
      many: 'How many days',
      needsDays: 'Write the days as a number first.',
      counted: 'Which days count',
      count: { calendar_days: 'Every day', working_days: 'Working days' },
      needsCounted: 'Choose which days count.',
      vatNone: 'Not known yet',
      /** Under the four, where one of them has no clause beside it. */
      by: 'What has no clause beside it was written by hand: {name}, {date}',
      byNobody: 'What has no clause beside it was written by hand on {date}',
    },
    confirmed: 'Confirmed',
    changeOne: 'Change one',
    readOnly: 'The project manager confirms these.',
    check: 'This changed in the latest reading. Check it again.',
  },
  /** Why a rule can't be confirmed yet: its clause is still being read. */
  readingClause: 'Reading the clause',
  /** What a field of a rule says until one is chosen. */
  pick: { fact: 'Choose a date', task: 'Choose a task', event: 'Choose what it counts from', unit: 'Choose a unit', clause: 'Choose a clause', noTasks: 'The plan has no task yet to count from.' },
  late: {
    goLive: 'If go-live is late',
    other: 'If a date is missed',
    /** Each part stands before the clause that proves it. */
    each: { day: '{rate} {base} for each day after {date}', week: '{rate} {base} for each week after {date}', month: '{rate} {base} for each month after {date}', occurrence: '{rate} {base} each time it happens' },
    eachUndated: { day: '{rate} {base} for each day of delay', week: '{rate} {base} for each week of delay', month: '{rate} {base} for each month of delay', occurrence: '{rate} {base} each time it happens' },
    ofFee: 'of the fee',
    /** The comma stands with the clause before it. */
    join: ',',
    upTo: ' up to {cap}',
    sums: { day: 'That is {each} a day', week: 'That is {each} a week', month: 'That is {each} a month', occurrence: 'That is {each} each time' },
    most: ', and at most {most}.',
    noSum: 'No sum is given before the fee is confirmed.',
  },

  undated: {
    title: plural({ one: '1 promise needs a date', other: '{count} promises need a date' }),
    /** Each of those with no date waits for something else, always holds, or was kept. */
    waiting: 'No date is left to set',
    none: 'Every promise in the contract has its date',
    twice: plural({ one: 'One promise has two dates, every other has its date', other: '{count} promises have two dates, every other has its date' }),
    list: 'Promises with no date',
    fromClause: 'Add a date from a clause',
    facts: plural({ one: 'Open the one fact', other: 'Open the {count} facts' }),
    by: { check: 'To check again', words: 'A day follows from the words', waits: 'Waits for something else', bare: 'No day in the words', always: 'Holds always' },
    changed: 'Its clause changed in the latest reading.',
    unsettled: 'What it counts from has no date yet.',
    done: 'Done {date}',
    owes: { client: 'They owe it', supplier: 'We owe it', both: 'Both owe it', other: 'Another party owes it' },
    use: 'Use this day',
    useAll: { two: 'Use both', three: 'Use all three', more: 'Use all {count}' },
    used: 'Dated',
    choose: 'Choose which',
    seeAll: plural({ one: 'See it', other: 'See all {count}' }),
    waits: {
      twice: 'Waits for the date above',
      rhythm: 'Waits for the rhythm above',
      firstDay: 'Its first day to choose',
      event: 'Counts from an event',
    },
    before: { working_days: plural({ one: '1 working day before {from}', other: '{count} working days before {from}' }), calendar_days: plural({ one: '1 day before {from}', other: '{count} days before {from}' }) },
    after: { working_days: plural({ one: '1 working day after {from}', other: '{count} working days after {from}' }), calendar_days: plural({ one: '1 day after {from}', other: '{count} days after {from}' }) },
    /** What a contract calls its start date, in the reader's words. */
    start: 'the start',
    delivery: { working_days: plural({ one: '1 working day from each delivery', other: '{count} working days from each delivery' }), calendar_days: plural({ one: '1 day from each delivery', other: '{count} days from each delivery' }) },
    within: { hours: plural({ one: 'Always, within 1 hour', other: 'Always, within {count} hours' }), working_days: plural({ one: 'Always, within 1 working day', other: 'Always, within {count} working days' }), calendar_days: plural({ one: 'Always, within 1 day', other: 'Always, within {count} days' }) },
    throughout: 'Always',
  },

  /** A date's own panel. */
  day: {
    inContract: 'In the contract',
    dueOn: 'Due',
    reminder: 'Reminder',
    from: 'from {date}',
    began: 'has begun',
    owes: 'Who owes it',
    rule: 'Its rule',
    plan: 'In the Schedule',
    request: 'Payment request',
    note: 'Note',
    openTask: 'Open it in the Schedule',
    openRequest: 'Open the payment request',
    prepare: 'Prepare the payment request',
    onceAccepted: 'Drafted once the delivery is accepted',
    needsSetup: 'Confirm the four facts first. A payment request rests on them.',
    stopHint: 'Its dates leave the calendar and its reminder stops. What was marked stays in its history.',
    keepOff: 'Keep it off the calendar',
    keepOffHint: 'Nobody is reminded of it. It stays in the list with your reason.',
    reason: 'Why it stays off',
  },
};
