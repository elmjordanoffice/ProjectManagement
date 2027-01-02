import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The page of the project's reports (`reportsPageWords`). */
export const reportsPageEn = {
  /** The one thing the page says. */
  title: {
    late: plural({ one: '1 report is late', other: '{count} reports are late' }),
    approve: plural({ one: '1 report waits for your approval', other: '{count} reports wait for your approval' }),
    approveOther: plural({ one: '1 report waits for approval', other: '{count} reports wait for approval' }),
    give: plural({ one: '1 approved report is still with you', other: '{count} approved reports are still with you' }),
    next: 'The next report is due on {date}',
    today: 'A report is due today',
    none: 'No report is due yet',
    /** For whoever a report is given to. */
    readers: plural({ one: '1 report for you', other: '{count} reports for you' }),
    noneForYou: 'No report for you yet',
    /** A closure pack that whoever reads this answers for the client. */
    answer: plural({ one: 'A closure pack waits for your answer', other: '{count} closure packs wait for your answer' }),
  },
  line: 'Reports. Nothing goes out until you approve it.',
  /** To whoever isn't the one that approves them. */
  lineOther: 'Reports. None goes out until the project manager approves it.',
  lineReader: 'Reports. A report comes here once it has been given to you.',
  /** The report that leads. */
  lead: {
    late: plural({ one: 'day late', other: 'days late' }),
    wasDue: 'It was due on {date}.',
    next: plural({ one: 'day until the next report', other: 'days until the next report' }),
    today: 'The next report is due today',
    /** The next one stands here as a draft some days before. */
    coming: 'It is prepared here before then, for you to read and approve.',
    first: 'Prepare the first report',
    another: 'Prepare the next report',
    firstNote: 'It is written from the plan as it stands today, and you read it before anyone else does.',
    approvedToday: 'Approved today. Nobody has it yet.',
    byLink: 'Someone has opened its link. It isn’t marked as given yet.',
    waitsFor: 'It waits for {name} to approve it.',
    waits: 'It waits for the project manager to approve it.',
  },
  go: {
    approve: 'Read and approve',
    read: 'Read it',
    give: { client: 'Give it to the client', sponsor: 'Give it to the sponsor', team: 'Give it to the team' },
    prepare: 'Prepare a report',
    prepareNow: 'Prepare it now',
    another: 'Another report',
  },
  /** One press makes the client's report from today's facts. */
  now: { to: 'Report to {client}', toClient: 'Report to a client', which: 'Which client the report is for' },
  /** "For Qamar Health Cluster", "from 10 January to 10 March". */
  to: { party: 'For {party}', client: 'For the client', sponsor: 'For the sponsor', team: 'For the team' },
  period: '{from} to {to}',
  /** The other reports that wait. */
  waiting: {
    name: 'Also waiting',
    states: { draft: 'To approve', approved: 'To give' },
    all: 'All that wait',
  },
  /** The question of how often a report is owed, while the contract gives two answers. */
  rhythm: { then: 'The next report gets its day once this is settled.', line: '{clause}: {every}.', twoWeekly: 'every two weeks', monthly: 'monthly' },
  /** The reports that the communication plan promises. */
  owed: {
    name: 'Reports that are owed',
    under: 'From the communication plan',
    next: 'Next on {date}',
    noNext: 'No day left',
    late: 'Missed on {date}',
    noDay: 'No day yet',
    set: 'Set its days',
    change: 'Change its days',
    setSaid: 'Set the days of: {what}',
    changeSaid: 'Change the days of: {what}',
    again: 'Whoever set these days no longer manages the project, so nothing is prepared for them.',
    confirm: 'Keep these days',
    confirmSaid: 'Keep the days of: {what}',
    kept: 'Its reports are prepared again.',
    none: 'No report is in the communication plan yet.',
    plan: 'Open the communication plan',
  },
  /** The days of reports: what went, what is missing, what comes. */
  days: {
    name: 'Their days',
    sent: 'Given',
    late: 'Late',
    waits: 'Waits for approval',
    ready: 'Approved',
    next: 'Next',
    none: 'A report’s day comes here once it has one.',
  },
  sent: {
    name: 'Given',
    count: plural({ one: 'report given', other: 'reports given' }),
    last: 'The last on {date}',
    none: 'No report has been given to anyone yet.',
    /** Nothing is marked as given, and somebody has read one at its link. */
    opened: plural({ one: 'A report was opened by its link. It isn’t marked as given.', other: '{count} reports were opened by their links. They aren’t marked as given.' }),
    all: 'See all of them',
    on: 'Given on {date}',
    onTo: 'Given on {date} to {names}',
    to: 'To {names}',
    by: 'Marked as given by {name}',
    byLink: 'Opened by its link, not marked as given',
  },
  others: {
    name: 'Other papers sent',
    count: plural({ one: 'other paper sent', other: 'other papers sent' }),
    none: 'No other paper has gone out yet.',
  },
  own: {
    name: 'A report of your own',
    ask: 'Ask in your own words, and it becomes a table that you can keep.',
    /** Without Deputy, and while the kept ones couldn't be read. */
    choose: 'Choose what it counts, and it becomes a table that you can keep.',
    go: 'Write it',
    goChoose: 'Make it',
    all: 'See the reports kept',
    reader: 'Tables that the project manager kept for the team.',
    by: 'Kept by {name}',
  },
  reader: {
    earlier: 'Earlier ones',
    empty: 'The project’s reports come here once they have been given to you.',
  },
  /** The pack that the client answers: by which day, and the way to it. */
  answer: { by: 'Answer by {date}', was: 'An answer was asked for by {date}', go: 'Read and answer', reports: 'Reports for you' },
  groups: { out: 'What went out, and what comes', time: 'When you have time' },
  foot: { communication: 'Communication plan', documents: 'Documents' },
  /** The panel that prepares one. */
  create: {
    title: 'A new report',
    kind: 'Which report',
    /** What each is for, under its name. */
    notes: {
      client_progress: 'What was done, what comes, what each side waits for',
      weekly_status: 'The week’s work and what is late',
      monthly: 'The month, with the budget',
      steering_pack: 'Decisions on scope, dates and cost',
      sponsor_summary: 'Where the project stands, on one page',
      milestone_closure: 'One milestone, or the whole project',
    },
    for: 'For whom',
    party: 'Which client',
    milestone: 'About',
    whole: 'The whole project',
    language: 'Language',
    languages: { en: 'English', ar: 'Arabic', both: 'Both' },
    note: 'Written from the plan as it stands on {date}. You read it before anyone else does.',
    noClient: 'The project has no client yet, so this report has nobody to go to.',
    go: 'Prepare the report',
  },
  /** The panel that gives a report of the communication plan its days. */
  schedule: {
    title: 'The days of this report',
    every: 'How often',
    twoWeeks: 'Every two weeks',
    everyWeeks: plural({ one: 'Every week', other: 'Every {count} weeks' }),
    everyMonths: plural({ one: 'Every month', other: 'Every {count} months' }),
    units: { weeks: 'Weeks', months: 'Months' },
    first: 'The first one',
    firstHelp: 'A date, such as 24 March 2027.',
    before: 'Prepared for you',
    beforeDays: plural({ zero: 'On the day itself', one: '1 day before', other: '{count} days before' }),
    template: 'Layout',
    own: 'Almodeer’s own',
    more: 'Which report, for whom, in which language',
    nobody: 'Nobody outside the project',
    needs: 'Say when the first one is due.',
    needsClient: 'A client progress report needs a client to go to.',
    save: 'Set these days',
    saved: 'The first is due on {date}.',
    stop: 'Stop these reports',
    stopped: 'No more reports are prepared for it.',
    gone: 'Someone stopped these reports while you were here. Set these days to start them again.',
    note: 'Each is prepared before its day. Nothing goes out until the project manager approves it.',
  },
};
