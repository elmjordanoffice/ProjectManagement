import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The portfolio (docs/closure-and-portfolio.md sections 3.2, 6 and 14; decisions E125 to E131), in
 * English. `portfolioAr.ts` has exactly the same shape. Code fills every count, date and name. The
 * page's sentences count projects only; nothing here names a person but the project manager, once, on
 * a project's own page, as who to ask.
 */
export const portfolioEn = {
  /** The desktop's columns beside each row (section 6.2). */
  columns: {
    none: 'None',
    /** No risk is confirmed, so none can be said to need attention or not to. */
    noRegister: 'No register yet',
    /** Read out where a project's figures could not be worked out and the cell shows a dash. */
    unknown: 'Not known',
  },
  filters: {
    stage: 'Management stage',
    status: 'Status',
    client: 'Client',
    approach: 'How the work runs',
    all: 'All',
    noStatus: 'No status yet',
  },
  workedOut: 'Worked out on {date}, {time}.',
  /** A project's own page. */
  project: {
    commitments: {
      summary: '{done} done, {onTime} on time, {atRisk} at risk and {late} late, counted by their dates only.',
    },
    registers: {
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
      open: plural({ one: '1 open decision', other: '{count} open decisions' }),
    },
    /** Closure (Phase 5's join): closure work, Closing's readiness items, and the closure packs given, as counts. */
    closure: {
      title: 'Closure',
      work: 'Closure work',
      workLine: '{done} of {total} done',
      packs: 'Closure packs',
      sent: plural({ one: '1 given', other: '{count} given' }),
      accepted: plural({ one: '1 accepted', other: '{count} accepted' }),
      returned: plural({ one: '1 returned', other: '{count} returned' }),
      waiting: plural({ one: '1 awaiting an answer', other: '{count} awaiting an answer' }),
      noneSent: 'None given yet',
    },
    /** Benefits (Phase 5's join; section 6.6): the confirmed benefits counted by state, the Benefits page's sentence. */
    benefits: {
      title: 'Benefits',
      none: 'No benefit confirmed yet.',
      notStarted: plural({ one: '1 benefit; measuring has not started yet.', other: '{count} benefits; measuring has not started yet.' }),
    },
    ask: {
      manager: 'Project manager: {name}',
    },
  },
  export: {
    title: 'Export the projects',
    body: 'One row per project with its status, finish and counts, headed “Internal”. It holds no person’s name, no entry’s title and no amount of money.',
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
      packsSent: 'Closure packs given',
      packsAnswered: 'Closure packs answered',
      packsAccepted: 'Closure packs accepted',
      benefits: 'Benefits',
      realised: 'Met',
      met: 'Reached their target',
      short: 'Short of their target',
      missed: 'Missed their target date',
      awaited: 'Waiting for their value',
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
