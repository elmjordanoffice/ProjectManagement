import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The portfolio (docs/closure-and-portfolio.md sections 3.2, 6 and 14; decisions E125 to E131), in
 * English. `portfolioAr.ts` has exactly the same shape. Code fills every count, date and name. The
 * page's sentences count projects only; nothing here names a person but the project manager, once, on
 * a project's own page, as who to ask.
 */
export const portfolioEn = {
  /** "3 projects: 1 at risk; 1 likely to finish after its contract date; 1 finished after it." A part with none is left out. */
  sentence: {
    parts: '{projects}: {parts}.',
    /** Two parts of a sentence, each a fact of its own; the visual's title joins its parts the same way. */
    next: '{before}; {part}',
    allOnTrack: plural({ one: '{projects}, on track.', other: '{projects}, all on track.' }),
    /** Every project shown finished (E144): never "on track" for a project nothing is left to be on track for. */
    allFinished: plural({ one: '{projects}, finished.', other: '{projects}, all finished.' }),
    noneFlagged: '{projects}: none off track or at risk.',
    /** None flagged, while some have no status yet: only those with one are spoken for. */
    noneFlaggedOf: plural({ one: 'the one with a status is not off track or at risk', other: 'none of the {count} with a status is off track or at risk' }),
    noStatus: plural({ one: '1 has no status yet', other: '{count} have no status yet' }),
    projects: plural({ one: '1 project', other: '{count} projects' }),
    offTrack: plural({ one: '1 off track', other: '{count} off track' }),
    atRisk: plural({ one: '1 at risk', other: '{count} at risk' }),
    both: '{off} and {risk}',
    likelyAfter: plural({ one: '1 likely to finish after its contract date', other: '{count} likely to finish after their contract dates' }),
    finishedAfter: plural({ one: '1 finished after its contract date', other: '{count} finished after their contract dates' }),
    /** Its key date's milestone delivered, waiting for its party: neither likely nor finished. */
    deliveredAfter: plural({ one: '1 delivered after its contract date', other: '{count} delivered after their contract dates' }),
    /** The same, said straight after one that named the contract date. */
    deliveredAfterIt: plural({ one: '1 delivered after it', other: '{count} delivered after theirs' }),
    finishedAfterIt: plural({ one: '1 finished after it', other: '{count} finished after theirs' }),
    filtered: plural({ one: 'Showing 1 of {total} projects.', other: 'Showing {count} of {total} projects.' }),
  },
  /** The visual, finish against the contract date. */
  finish: {
    name: 'Finish against the contract date',
    /** Its title: the sentence's own counts after the contract date, then what is not known. */
    title: '{parts}.',
    /** Said only when every project drawn has a finish to compare with its contract date. */
    allBy: 'Every project is likely to finish by its contract date.',
    allFinishedBy: 'Every project finished by its contract date.',
    allEitherBy: 'Every project finished, or is likely to finish, by its contract date.',
    /** With some not known, only those with a forecast, and those finished, are spoken for. */
    likelyBy: plural({ one: 'The one with a forecast is likely to finish by its contract date', other: 'None of the {count} with a forecast is likely to finish late' }),
    deliveredBy: plural({ one: '1 delivered by its contract date', other: '{count} delivered by their contract dates' }),
    finishedBy: plural({ one: '1 finished by its contract date', other: '{count} finished by their contract dates' }),
    unknownEarly: plural({ one: '1 is too early to forecast', other: '{count} are too early to forecast' }),
    unknownContract: plural({ one: '1 has no contract date', other: '{count} have no contract date' }),
    unknownManager: plural({ one: '1 waits for a project manager', other: '{count} wait for a project manager' }),
    /** With what it rests on, as every page gives a likely date (packages/i18n/src/finishWords.ts). */
    likely: 'Likely {date} at the pace so far',
    done: 'Finished {date}',
    contract: 'contract {date}',
    noContract: 'No contract date',
    after: 'After its contract date',
    tooEarly: 'Too early to forecast.',
    waits: 'Figures wait for a project manager.',
    failed: 'Figures could not be worked out. They are worked out again at the next read.',
    noStatus: 'No status yet',
    today: 'Today',
  },
  /** The desktop's columns beside each row (section 6.2). */
  columns: {
    late: 'Late by their dates',
    attention: 'Risks needing attention',
    decisions: 'Open decisions',
    none: 'None',
    /** No risk is confirmed, so none can be said to need attention or not to. */
    noRegister: 'No register yet',
    /** Read out where a project's figures could not be worked out and the cell shows a dash. */
    unknown: 'Not known',
  },
  filters: {
    label: 'Filter the projects',
    stage: 'Management stage',
    status: 'Status',
    client: 'Client',
    approach: 'How the work runs',
    all: 'All',
    noStatus: 'No status yet',
    clear: 'Clear the filters',
    noneMatch: 'No project matches these filters.',
  },
  empty: {
    title: 'No project yet',
    body: 'Projects show here once someone creates one.',
  },
  error: 'The projects couldn’t load.',
  /** Said to anyone else who opens it, a project manager included: they read their own project in the project. */
  leadersOnly: 'Only the organisation’s owners, admins and portfolio leads open this page.',
  workedOut: 'Worked out on {date}, {time}.',
  /** A project's own page. */
  project: {
    notFoundTitle: 'Not in progress',
    notFound: 'This project is not among the projects in progress. It may have been archived.',
    error: 'This project couldn’t load.',
    sentence: {
      likely: '{status} since {since}. Likely to finish on {likely} at the pace so far, {side} its contract date, {contract}.',
      on: '{status} since {since}. Likely to finish on its contract date, {contract}, at the pace so far.',
      /** Before a finished project's finish (reporting.forecast.finished), while a reason still counts. */
      statusOnly: '{status} since {since}.',
      tooEarly: '{status} since {since}. Too early to forecast its finish; its contract date is {contract}.',
      noContract: '{status} since {since}. No contract date is set.',
      noStatus: 'No status yet.',
      before: 'before',
      after: 'after',
    },
    commitments: {
      name: 'Commitments by their dates',
      /** "{late} of {open} open commitments are late by their dates; {atRisk}.", the count of late choosing the form. */
      title: plural({
        one: '1 of {openNoun} is late by its dates; {atRisk}.',
        other: '{count} of {openNoun} are late by their dates; {atRisk}.',
      }),
      titleNone: 'None of the {openNoun} is late by its dates; {atRisk}.',
      /** The open commitments counted after "of". */
      openNoun: plural({ one: '1 open commitment', other: '{count} open commitments' }),
      atRiskCount: plural({ one: '1 at risk', other: '{count} at risk' }),
      atRiskNone: 'none at risk',
      noneOpen: 'No open commitment.',
      noneYet: 'No commitment yet.',
      done: 'Done',
      onTime: 'On time',
      atRisk: 'At risk',
      late: 'Late',
      part: '{word} {count}',
      summary: '{done} done, {onTime} on time, {atRisk} at risk and {late} late, counted by their dates only.',
      basis: 'Late is past the due date; at risk is planned to finish after it, held up by late work, or behind the plan. Counted from the dates only, never from anyone’s check-in.',
    },
    registers: {
      title: 'Register entries',
      none: 'No register entry confirmed yet.',
      risks: 'Risks',
      issues: 'Issues',
      assumptions: 'Assumptions',
      dependencies: 'Dependencies',
      lessons: 'Lessons',
      open: plural({ one: '1 open', other: '{count} open' }),
      attention: plural({ one: '1 needing attention', other: '{count} needing attention' }),
      pastReview: plural({ one: '1 past its review date', other: '{count} past their review date' }),
      pastVerify: plural({ one: '1 past its verify-by date', other: '{count} past their verify-by date' }),
      pastNeeded: plural({ one: '1 past its needed-by date', other: '{count} past their needed-by date' }),
      /** Of lessons: every one confirmed in the project, whether or not it is shared with the organisation. */
      confirmed: plural({ one: '1 confirmed in the project', other: '{count} confirmed in the project' }),
      noneOpen: 'None open',
      noneConfirmed: 'None confirmed',
    },
    decisions: {
      title: 'Decisions',
      open: plural({ one: '1 open decision', other: '{count} open decisions' }),
      past: plural({ one: '1 past its decide-by date', other: '{count} past their decide-by date' }),
      pastNone: plural({ one: 'not past its decide-by date', other: 'none past its decide-by date' }),
      line: '{open}, {past}.',
      none: 'No open decision.',
    },
    budget: {
      title: 'Budget',
      spent: 'Spent',
      workDone: 'Work done',
      forecast: 'Forecast to completion',
      tooEarly: 'Too early',
      basis: 'Totals only.',
      none: 'No budget entered yet.',
    },
    stage: {
      title: 'Stage and readiness',
    },
    /** Closure (Phase 5's join): closure work, Closing's readiness items, and the closure packs sent, as counts. */
    closure: {
      title: 'Closure',
      work: 'Closure work',
      workLine: '{done} of {total} done',
      packs: 'Closure packs',
      sent: plural({ one: '1 sent', other: '{count} sent' }),
      accepted: plural({ one: '1 accepted', other: '{count} accepted' }),
      returned: plural({ one: '1 returned', other: '{count} returned' }),
      waiting: plural({ one: '1 awaiting an answer', other: '{count} awaiting an answer' }),
      noneSent: 'None sent yet',
      basis: 'Closing’s readiness items; the handover is done once the party accepts or signs a pack.',
    },
    /** Benefits (Phase 5's join; section 6.6): the confirmed benefits counted by state, the Benefits page's sentence. */
    benefits: {
      title: 'Benefits',
      none: 'No benefit confirmed yet.',
      notStarted: plural({ one: '1 benefit; measuring has not started yet.', other: '{count} benefits; measuring has not started yet.' }),
      basis: 'Counted by state; never a benefit’s title, value or owner.',
    },
    /** The page shows three blocks under its visual, the rest under "Show more". */
    more: 'Show more',
    less: 'Show less',
    ask: {
      title: 'Who to ask',
      manager: 'Project manager: {name}',
      noManager: 'This project has no project manager.',
      open: 'Open the project',
    },
  },
  export: {
    // The page is "Projects" at every size (Phase 5's screen review), so its export is too.
    action: 'Export the projects',
    title: 'Export the projects',
    body: 'One row per project with its status, finish and counts, headed “Internal”. It holds no person’s name, no entry’s title and no amount of money.',
    format: 'Format',
    excel: 'Excel',
    pdf: 'PDF',
    language: 'Language',
    english: 'English',
    arabic: 'العربية',
    go: 'Download',
    preparing: 'Preparing the file',
    failed: 'The file couldn’t be prepared. Try again.',
    /** The file. */
    fileTitle: 'Projects',
    internal: 'Internal',
    meta: '{organisation} · {date}',
    footer: 'Internal: counts only, for the organisation’s owners, admins and portfolio leads.',
    sheet: 'Projects',
    head: {
      project: 'Project',
      code: 'Code',
      client: 'Client',
      stage: 'Management stage',
      approach: 'How the work runs',
      status: 'Status',
      since: 'Status since',
      likely: 'Likely finish at the pace so far',
      delivered: 'Delivered, not finished yet',
      done: 'Finished',
      contract: 'Contract date',
      open: 'Open commitments',
      late: 'Late by their dates',
      lateWaiting: 'Late, waiting for earlier work',
      atRisk: 'At risk by their dates',
      commitmentsDone: 'Commitments done',
      risksOpen: 'Risks open',
      risksAttention: 'Risks needing attention',
      risksPast: 'Risks past their review date',
      issuesOpen: 'Issues open',
      issuesPast: 'Issues past their review date',
      assumptionsOpen: 'Assumptions open',
      assumptionsPast: 'Assumptions past their verify-by date',
      dependenciesOpen: 'Dependencies open',
      dependenciesPast: 'Dependencies past their needed-by date',
      lessons: 'Lessons confirmed in the project',
      decisionsOpen: 'Open decisions',
      decisionsPast: 'Decisions past their decide-by date',
      ready: 'Readiness ready',
      readyTotal: 'Readiness items',
      closureDone: 'Closure work done',
      closureTotal: 'Closure work items',
      packsSent: 'Closure packs sent',
      packsAnswered: 'Closure packs answered',
      packsAccepted: 'Closure packs accepted',
      benefits: 'Benefits',
      realised: 'Met',
      met: 'Reached their target',
      short: 'Short of their target',
      missed: 'Missed their target date',
      too_early: 'Too early to say',
      no_value: 'No value yet',
      not_realised: 'Not met',
      stopped: 'No longer measured',
      not_started: 'Not measured yet',
    },
    noFigures: 'Figures wait for a project manager.',
    figuresFailed: 'Figures could not be worked out',
    none: 'No project yet.',
    /** The PDF's tables, each one row per project. */
    parts: {
      status: 'Status and finish',
      work: 'Commitments, decisions and readiness',
      risks: 'Risks and issues',
      others: 'Assumptions, dependencies and lessons',
      closure: 'Closure',
      benefits: 'Benefits, by state',
    },
  },
};
