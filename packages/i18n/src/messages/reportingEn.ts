import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The status rule, Today's warning, the finish forecast, the forecast to completion, the health
 * rings, the confidence trend, the report kinds and the custom reports' refusals
 * (docs/reports-and-sponsor.md sections 5 to 7, 9, 10 and 12), in English. `reportingAr.ts` has
 * exactly the same shape. Every figure and date in them is filled by code (packages/domain).
 */
export const reportingEn = {
  /** The status (sections 9.1 and 9.6). Its words differ on purpose from a check-in's confidence levels. */
  status: {
    /** `finished`: the key date's milestone is done and nothing counts against the project; never "On track". */
    words: { on_track: 'On track', at_risk: 'At risk', off_track: 'Off track', finished: 'Finished' },
    since: 'Since {date}',
    updated: 'Last changed {date}, {time}',
    why: 'Why',
    notCountingYet: 'Not counting yet',
    countsFrom: 'Counts from {date} if it still holds.',
    howSet: 'How this status is set',
    /** The line in the project at a glance on the managers' Today (section 10). */
    atAGlance: 'What the sponsor sees: {status}, since {date}.',
    atAGlanceFinished: 'What the sponsor sees: {finished}',
  },
  /** A date as a reason names it: with where the contract sets it, or alone. */
  due: { withSource: '{date} ({source})', plain: '{date}', clause: '{date} (Clause {clause})', comma: '{date}, {source}', either: '{first} or {second}' },
  /** The reasons, as the managers read them (section 9.2). */
  reasons: {
    key_date_missed: '{key} was due on {due} and is not done.',
    spent_over_budget: 'Costs entered, {spent}, are more than the whole budget, {budget}.',
    likely_after_contract: 'The likely finish at the pace so far, {likely}, has been after the contract date, {contract}, since {date}.',
    /** A pace below 0.2 gives no likely date, and counts as a likely finish after the contract date. */
    likely_too_slow: 'At the pace so far the work would take more than five times as long as planned, so the likely finish has been after the contract date, {contract}, since {date}.',
    contract_date_missed: '{task} was due on {due} and is not done.',
    contract_date_missed_owed: '{task} was due on {due} and is not done or accepted.',
    /** After a missed date the contract gives two of, while neither is settled. */
    two_dates: 'The contract gives two dates for it, and the earlier counts until one is kept.',
    duty_missed: '{duty} was due on {due} and is not marked done.',
    payment_overdue: '{payment}, {amount}, was due on {date} and is not marked paid.',
    cost_forecast_over: 'At the rate so far the work would cost {forecast}, above the budget of {budget}, since {date}.',
    owed_work_at_risk: plural({
      one: '1 commitment owed to another party or carrying a contract date has its owner’s latest answer at risk or will miss: {names}.',
      other: '{count} commitments owed to another party or carrying a contract date have their owner’s latest answer at risk or will miss: {names}.',
    }),
    /** A commitment and its owners, in the list above. */
    named: '{task} ({owners})',
    /** A reason that had to hold, still counting on days it no longer holds (section 9.4). */
    likelyBack: 'The likely finish was after the contract date, {contract}, from {date}. It has been on or before it since {back}, and this stops counting from {clears} if that lasts.',
    costBack: 'At the rate so far the work would have cost more than the budget from {date}. It has been within the budget since {back}, and this stops counting from {clears} if that lasts.',
    owedBack: 'Commitments owed to another party or carrying a contract date were reported at risk from {date}. None has been since {back}, and this stops counting from {clears} if that lasts.',
  },
  /** Where the sponsor's, the team's and observers' words differ from the managers' (section 9.2). */
  readerReasons: {
    payment_overdue: 'A payment the client owes has been overdue since {date}.',
    owed_work_at_risk: plural({
      one: '1 commitment owed to another party or carrying a contract date has been reported at risk for 5 working days or more.',
      other: '{count} commitments owed to another party or carrying a contract date have been reported at risk for 5 working days or more.',
    }),
    /** For readers outside app.budget_summary (team members, observers): no amount. */
    spent_over_budget: 'The costs entered are more than the whole budget.',
    cost_forecast_over: 'At the rate so far the work would cost more than the budget, since {date}.',
  },
  /** "How this status is set", the same on every screen (section 9.3). */
  rule: {
    title: 'How this status is set',
    intro: 'The status is set from the project’s records by the rule below. Nobody chooses it. The project manager can add a note beside it, but cannot change, hide or delay it. The sponsor and the project manager see the same status.',
    offTrack: {
      keyDate: 'at once, when the contract’s finish date for {key} ({due}) has passed and {key} is not done;',
      noKeyDate: 'at once, when the contract’s finish date has passed and the milestone due on it is not done (no milestone of the Schedule carries that date yet);',
      spent: 'at once, when the costs entered are more than the whole budget;',
      likely: 'after 10 working days in a row in which the likely finish is after that date.',
    },
    atRisk: {
      contractDate: 'at once, when another date the contract sets has passed and its work is not done (for a milestone owed to a party: neither done nor accepted);',
      duty: 'at once, when a duty the contract gives us has passed without being done;',
      payment: 'at once, when a payment the client owes is past its due date;',
      cost: 'after 10 working days in a row in which the cost forecast is above the budget;',
      confidence: 'after 5 working days in a row in which a commitment owed to another party, or carrying a date the contract sets, has its owner’s latest answer at risk or will miss.',
    },
    onTrack: '{status} when none of these applies.',
    closing:
      'The worst status that applies is shown. A milestone delivered and waiting to be accepted counts for none of these reasons unless it is sent back. A reason that comes from a date counts from the day after it. A reason that must hold for some days stops counting once it has not held for 5 working days in a row. Days are working days on the project’s calendar, in {zone}.',
    version: 'Rule version {version}, in use since {date}.',
    /** The project's time zone as the closing paragraph names it. */
    zone: '{city} time',
    cities: { 'Asia/Riyadh': 'Riyadh', 'Asia/Dubai': 'Dubai', 'Asia/Kuwait': 'Kuwait', 'Asia/Qatar': 'Qatar', 'Asia/Bahrain': 'Bahrain', 'Asia/Muscat': 'Muscat', 'Africa/Cairo': 'Cairo', 'Asia/Amman': 'Amman' },
  },
  /** Today's warning, for the project manager and the co-manager (section 10). */
  warning: {
    worse: 'From {date}, {sponsor} will see {status} unless {conditions}.',
    worseNoSponsor: 'From {date}, the project will be {status} unless {conditions}.',
    better: 'From {date}, {sponsor} will see {status}.',
    betterNoSponsor: 'From {date}, the project will be {status}.',
    /** Conditions are joined with "and". */
    join: ', ',
    joinLast: ' and ',
    conditions: {
      key_date_missed: '{key} is done',
      contract_date_missed_owed: '{task} is done or accepted',
      contract_date_missed: '{task} is done',
      /** Beside a condition whose date the contract gives twice. */
      two_dates: '{condition} (the contract gives two dates for it, {dates})',
      duty_missed: '{duty} is marked done',
      payment_overdue: '{payment} is marked paid',
      likely_after_contract: 'the likely finish comes back to {contract} or earlier',
      cost_forecast_over: 'the cost forecast comes back within the budget',
      owed_work_at_risk: '{names} update their answer, or the work is done',
    },
    seeWhy: 'See why',
    addNote: 'Add a note for {sponsor}',
  },
  /** The finish forecast (section 6). `{likely}` and `{earliest}` are dates with what they rest on, from finishWords: "8 December 2027 at the pace so far". */
  forecast: {
    title: {
      after: 'Likely to finish on {likely}, after the contract date.',
      on: 'Likely to finish on {likely}, the contract date.',
      before: 'Likely to finish on {likely}, before the contract date.',
      noContract: 'Likely to finish on {likely}.',
    },
    sentence: {
      range: 'Likely to finish on {likely}; {earliest}. The contract date is {contract}.',
      rangeNoContract: 'Likely to finish on {likely}; {earliest}.',
      before: 'Likely to finish on {likely}, {days} before the contract date, {contract}.',
      on: 'Likely to finish on {likely}, the contract date ({source}).',
      onPlain: 'Likely to finish on {likely}, the contract date.',
      after: 'Likely to finish on {likely}, {days} after the contract date, {contract}.',
    },
    /** Once the key date's milestone is done: the day it was done against the contract date, never a planned date. */
    finished: {
      title: {
        after: 'Finished on {done}, after its contract date.',
        on: 'Finished on {done}, its contract date.',
        before: 'Finished on {done}, before its contract date.',
        noContract: 'Finished on {done}.',
      },
      noDay: '{key} is done; the day it was done is not recorded.',
    },
    likelyToMiss: 'Likely to miss the contract date',
    noBaselineManagers: 'The Schedule shows {key} on {date} if the rest goes to plan. Save a baseline to see the pace.',
    noBaselineOthers: 'The Schedule shows {key} on {date} if the rest goes to plan. No baseline is saved yet, so the pace cannot be measured.',
    /** What the Schedule's finish is called when no milestone carries the contract's finish date. */
    theFinish: 'the finish',
    tooEarly: 'The pace is measured only after four weeks of work, once the baseline has planned 5% of the work by today.',
    tooSlow: 'At the pace so far the work would take more than five times as long as planned, so no date is given.',
    noContract: 'There is no contract date to measure against.',
    noScheduleManagers: 'Add the Schedule to see when the project will finish.',
    noScheduleOthers: 'The project has no Schedule yet, so no finish can be forecast.',
    method: {
      title: 'How this forecast is worked out',
      earliest: 'If the rest goes to plan: {earliest}.',
      earliestBody: 'This is the Schedule with the unfinished work moved to start from today, as “Move unfinished work to after today” would show it.',
      likely: 'At the pace so far: {likely}.',
      likelyBody:
        'Since the baseline was saved on {baselineDate}, the work free to go ahead got {done} done, of the {planned} the baseline planned by today: a pace of {pace}. At that pace, the {remaining} working days left take {needed}.',
      closing:
        'The likely finish is the date at the pace so far, because nothing yet shows that the pace will change. Neither date says how likely it is. Work that waits for something unfinished is left out of the pace, because the first date already counts its delay.',
      basis: 'Worked out from the baseline saved on {baselineDate}, the Schedule as it is today, the progress recorded on each task, and the project calendar: {week}, {holidays}.',
      noHolidays: 'with no holidays entered',
      holidays: plural({ one: 'with 1 holiday entered', other: 'with {count} holidays entered' }),
      week: '{first} to {last}',
    },
  },
  /** Budget spent against work done, and the forecast to completion (section 7). */
  budget: {
    sentence: '{spent} spent for work worth {earned}. At the rate so far the work will cost {forecast}, against a budget of {budget}.',
    sentenceAsBudgeted: '{spent} spent for work worth {earned}, against a budget of {budget}.',
    /** A forecast above the budget: likely, and not spent. Money spent past it reads the Budget page's own "Over budget by". */
    overBy: 'Likely to go over by {amount} at the pace so far',
    /** The forecast's answer alone, under the bars of Plan → Budget, whose title already gives what is spent and what the work done is worth. */
    forecastOver: 'At the rate so far the work will cost {forecast}, {over} over the budget.',
    forecastWithin: 'At the rate so far the work will cost {forecast}, within the budget of {budget}.',
    asBudgeted: '{amount} if the rest goes as budgeted',
    /** {one} is one whole unit of the currency as an amount ("SAR 1.00"); in Arabic, the currency's word ("ريال"). */
    rate: '{one} of work has cost {rate}',
    costsTo: 'Costs entered up to {date}',
    noLinesManagers: 'Add budget lines, or import them from finance’s spreadsheet, to compare spending with work done.',
    noLinesSponsor: 'No budget has been entered yet.',
    noCosts: 'No costs entered yet.',
    tooEarly: 'Too early to forecast at the rate so far: work done is below 5% of the budget.',
  },
  /** The seven health rings, for the managers only (section 5). */
  rings: {
    title: 'Health rings',
    page: 'Project health',
    domains: { governance: 'Governance', scope: 'Scope', schedule: 'Schedule', finance: 'Finance', stakeholders: 'Stakeholders', resources: 'Resources', risk: 'Risk' },
    /** Only when every check has data. */
    allFine: 'All fine',
    nothingNeedsAttention: 'Nothing needs attention',
    needAttention: plural({ one: '1 needs attention', other: '{count} need attention' }),
    withoutData: plural({ one: '1 without data', other: '{count} without data' }),
    tooLittleData: 'Too little data',
    feeds: {
      decision_log: 'Record a decision in the decision log to see this.',
      quality_checklist: 'Confirm the quality and acceptance checklist to see this.',
      contract_dates: 'Put the contract’s dates on the Schedule to see this.',
      budget: 'Add budget lines to see this.',
      communication: 'Confirm the communication plan to see this.',
      responsibilities: 'Confirm the responsibility matrix to see this.',
      risk_register: 'Confirm the risk register to see this.',
    },
    /** Report's "Show more" line for Health (section 4.3). */
    showMore: plural({ one: '1 of 7 rings needs attention.', other: '{count} of 7 rings need attention.' }),
    noneNeedAttention: 'No ring needs attention.',
    /** A reason: what the check counts, then the items it names. */
    line: '{heading}: {items}.',
    itemJoin: '; ',
    checks: {
      decisions_late: {
        heading: plural({ one: '1 decision past its “decide by” date', other: '{count} decisions past their “decide by” date' }),
        item: '{name}, to decide by {date}',
        waiting: '{name}, to decide by {date}: waiting for {who} since {since}',
      },
      changes_unsent: { heading: plural({ one: '1 request decided as a change with no change request sent', other: '{count} requests decided as changes with no change request sent' }), item: '{name}' },
      no_criteria: { heading: plural({ one: '1 deliverable with no acceptance criteria', other: '{count} deliverables with no acceptance criteria' }), item: '{name}' },
      checks_not_passed: { heading: plural({ one: '1 quality check not passed', other: '{count} quality checks not passed' }), item: '{name}' },
      requests_late: { heading: plural({ one: '1 client request past its assessment date', other: '{count} client requests past their assessment date' }), item: '{name}, to assess by {date}' },
      /** Their counts are finishWords' two, already missed and expected to be; {due} is its contract date, with both dates while neither is settled. */
      dates_missed: { item: '{name}, {due}' },
      dates_expected_missed: { item: '{name} is expected on {expected}, {due}' },
      critical_at_risk: {
        /** Late and at risk are counted apart, as on every page: past its date, and not late but its owner says it may be. */
        heading: plural({ one: '1 piece of critical-path work whose owner says it is at risk', other: '{count} pieces of critical-path work whose owners say they are at risk' }),
        late: plural({ one: '1 piece of critical-path work late', other: '{count} pieces of critical-path work late' }),
        lateAndAtRisk: plural({ one: '{late}, and 1 whose owner says it is at risk', other: '{late}, and {count} whose owners say they are at risk' }),
        past: '{name}, {due}',
        at_risk: '{name}, which {owners} said was at risk on {date}',
        will_miss: '{name}, which {owners} said will miss its date, on {date}',
        past_at_risk: '{name}, {due}, which {owners} said was at risk on {date}',
        past_will_miss: '{name}, {due}, which {owners} said will miss its date, on {date}',
      },
      finish_after_contract: { likely: 'The likely finish at the pace so far, {likely}, is after the contract date, {contract}.', tooSlow: 'At the pace so far no likely finish can be given: the work would take more than five times as long as planned.' },
      dependencies_late: { heading: plural({ one: '1 dependency past its needed-by date', other: '{count} dependencies past their needed-by date' }), item: '{name}, needed by {date}' },
      duties_late: { heading: plural({ one: '1 duty of ours past its date and not marked done', other: '{count} duties of ours past their date and not marked done' }), item: '{name}, due {due}' },
      lines_over: { heading: plural({ one: '1 budget line over its budget', other: '{count} budget lines over their budget' }), item: '{name}, over by {amount}' },
      forecast_over: { sentence: 'At the rate so far the work would cost {amount} more than the budget.' },
      acceptances_unbilled: { heading: plural({ one: '1 acceptance with no payment request sent', other: '{count} acceptances with no payment request sent' }), item: '{name}, accepted on {date}' },
      payments_overdue: { heading: plural({ one: '1 client payment past its due date', other: '{count} client payments past their due date' }), item: '{name}, {amount}, due {date}' },
      reports_late: { heading: plural({ one: '1 report due and not sent', other: '{count} reports due and not sent' }), item: '{name}, due {date}' },
      owed_to_client_at_risk: {
        heading: plural({ one: '1 commitment owed to the client at risk', other: '{count} commitments owed to the client at risk' }),
        late: plural({ one: '1 commitment owed to the client late', other: '{count} commitments owed to the client late' }),
        lateAndAtRisk: plural({ one: '{late}, and 1 at risk', other: '{late}, and {count} at risk' }),
        item: '{name}: {why}',
      },
      parties_unreached: { heading: plural({ one: '1 party that no message in the communication plan reaches', other: '{count} parties that no message in the communication plan reaches' }), item: '{name}' },
      parties_quiet: {
        heading: plural({ one: '1 party gone quiet while it owes work soon', other: '{count} parties gone quiet while they owe work soon' }),
        item: '{name}, nothing recorded since {date}',
        never: '{name}, nothing recorded yet',
      },
      engagement_gaps: { sentence: plural({ one: '1 person to manage closely is less engaged than wanted.', other: '{count} people to manage closely are less engaged than wanted.' }) },
      over_capacity: { sentence: plural({ one: '1 person is over capacity this week or next.', other: '{count} people are over capacity this week or next.' }) },
      unassigned: { heading: plural({ one: '1 unfinished task with no one assigned', other: '{count} unfinished tasks with no one assigned' }), item: '{name}' },
      accountability: {
        heading: plural({ one: '1 deliverable with no one, or two people, accountable', other: '{count} deliverables with no one, or two people, accountable' }),
        none: '{name}: no one accountable',
        two: '{name}: two people accountable',
      },
      risks_incomplete: {
        heading: plural({ one: '1 open risk lacks an owner, a response or a review date', other: '{count} open risks lack an owner, a response or a review date' }),
        item: '{name}: {lacks}',
        lacks: { owner: 'no owner', response: 'no response', review_date: 'no review date' },
        lacksJoin: ', ',
      },
      risks_past_review: { heading: plural({ one: '1 risk past its review date', other: '{count} risks past their review date' }), item: '{name}, to review by {date}' },
      assumptions_unverified: {
        heading: plural({ one: '1 assumption past its verify-by date, or with none', other: '{count} assumptions past their verify-by date, or with none' }),
        item: '{name}, to verify by {date}',
        none: '{name}, with no verify-by date',
      },
      issues: {
        heading: plural({ one: '1 issue with no owner, or past its review date', other: '{count} issues with no owner, or past their review date' }),
        noOwner: '{name}: no owner',
        pastReview: '{name}, to review by {date}',
      },
    },
  },
  /** The project's confidence trend on Run → Commitments, for the managers only (section 5.5). */
  trend: {
    title: 'Commitments their owners say are at risk or will miss, week by week',
    tooFew: 'Not enough check-ins yet to show a trend: {checkins} over {weeks}.',
    checkins: plural({ one: '1 check-in', other: '{count} check-ins' }),
    weeks: plural({ one: '1 week', other: '{count} weeks' }),
  },
  /** Counted phrases the sentences above use. */
  phrases: {
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    /** How far a day falls from another: calendar days. */
    days: plural({ one: '1 day', other: '{count} days' }),
    daysOfWork: plural({ one: '1 day of work', other: '{count} days of work' }),
  },
  /** The six ready-made reports and their audiences (section 12.2). */
  reportKinds: {
    weekly_status: 'Weekly status',
    monthly: 'Monthly report',
    steering_pack: 'Steering committee pack',
    sponsor_summary: 'Sponsor one-page summary',
    client_progress: 'Client progress report',
    milestone_closure: 'Milestone and closure report',
  },
  audiences: { client: 'Client', sponsor: 'Sponsor', team: 'Team' },
  /** Why a block or entry added by hand is flagged for its audience (section 12.5). */
  flags: {
    internal: 'Internal: not marked safe to share outside.',
    not_whole_team: 'Not for the whole team: in the register, a team member reads only the entries they own or are named in.',
    includeOnPurpose: 'Include these on purpose',
  },
  /** Why a role cannot be ticked to read a sent report in the app (section 12.5). */
  shareRefusals: {
    team: {
      budget: 'Holds budget figures, which the team does not see.',
      internal_entries: 'Holds register entries not marked safe to share outside, which the whole team does not read.',
      decisions: 'Holds decisions, which the whole team does not read.',
      payments: 'Holds payments, which the team does not see.',
      changes: 'Holds change requests, which the team does not see.',
      pm_needs: 'Holds what the project manager needs from the sponsor, which is for the sponsor.',
    },
    observer: {
      budget: 'Holds budget figures, which observers do not see.',
      internal_entries: 'Holds register entries not marked safe to share outside, which observers do not read.',
      decisions: 'Holds decisions, which observers do not read.',
      payments: 'Holds payments, which observers do not see.',
      changes: 'Holds change requests, which observers do not see.',
      pm_needs: 'Holds what the project manager needs from the sponsor, which is for the sponsor.',
    },
  },
  /** Custom reports in words (section 12.11). */
  custom: {
    cannotBeMade: 'This report cannot be made',
    nothingToShow: 'Nothing to show for this period.',
    refusals: {
      person: 'Almodeer does not report on individual people.',
      personAndNotHeld: 'Almodeer does not report on individual people, and holds no {thing}.',
      not_held: 'Almodeer holds no {thing}.',
      free_text: 'Use search to find words in the project.',
      no_period: 'Say which period, such as “this quarter” or “March 2027”.',
      pair: '{measure} cannot be grouped by {dimension}.',
      no_baseline: 'No baseline is saved, so lateness cannot be measured.',
      unknown: 'Almodeer cannot report on “{name}”.',
      too_many: 'A report holds up to three measures, two groupings and five filters.',
      no_sprints: 'This project’s work does not run in sprints, so it has no items, sprints or releases to count.',
    },
    notHeld: { hours: 'hours worked', overtime: 'overtime', salaries: 'salaries', margins: 'margins' },
    /** Measures as a sentence names them, at its start. */
    measures: {
      tasks: 'Tasks',
      /** Past the due date and not done, as every page counts late. */
      tasks_overdue: 'Late tasks',
      /** Finished after the due date, or expected to: wider than late, so it never says late alone. */
      tasks_late: 'Tasks finished late or expected to',
      working_days_late: 'Days late at the finish',
      milestones_due: 'Milestones with a contract deadline',
      milestones_overdue: 'Late milestones',
      milestones_missed: 'Milestones finished late or expected to',
      work_done_days: 'Days of work done',
      commitments: 'Commitments',
      commitments_overdue: 'Late commitments',
      commitments_at_risk: 'Commitments at risk',
      risks_open: 'Open risks',
      risks_attention: 'Risks that need attention',
      risks_past_review: 'Risks past their review date',
      issues_open: 'Open issues',
      decisions: 'Decisions',
      decisions_overdue: 'Decisions past their “decide by” date',
      change_requests: 'Change requests',
      client_requests: 'Client requests',
      deliveries: 'Deliveries',
      amount_requested: 'Amounts requested',
      amount_paid: 'Amounts paid',
      amount_overdue: 'Amounts overdue',
      budget: 'The budget',
      spent: 'Costs entered',
      work_done_value: 'Work done',
      documents_sent: 'Documents sent',
      items_done: 'Items done',
      points_done: 'Points done',
    },
    /** Dimensions and filters as a sentence names them. */
    dimensions: {
      week: 'week',
      month: 'month',
      quarter: 'quarter',
      party: 'party',
      party_kind: 'kind of party',
      phase: 'phase',
      budget_line: 'budget line',
      state: 'state',
      attention: 'attention',
      document_kind: 'kind of document',
      sprint: 'sprint',
      release: 'release',
      epic: 'epic',
      item_kind: 'kind of item',
    },
  },
};
