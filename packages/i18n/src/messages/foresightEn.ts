import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Phase 4a's finish forecast chances, the outside view and the progress history (docs/foresight.md
 * sections 4, 5 and 16), in English. `foresightAr.ts` has exactly the same shape. Code fills every
 * count and date; a count that can be nought has a sentence of its own.
 */
export const foresightEn = {
  phrases: {
    stretches: plural({ one: '1 four-week stretch', other: '{count} four-week stretches' }),
    stretchesShort: plural({ one: '1 stretch', other: '{count} stretches' }),
    sprintsClosed: plural({ one: '1 has closed', other: '{count} have closed' }),
    lastSprints: plural({ one: 'the last sprint', other: 'the last {count}' }),
    /** The project the line is read on is not among them, so each says "other". */
    projects: plural({ one: '1 other finished {approach} project', other: '{count} other finished {approach} projects' }),
    days: plural({ one: '1 day', other: '{count} days' }),
    daysOwed: plural({ one: '1 day of work owed', other: '{count} days of work owed' }),
  },
  approach: { step_by_step: 'step-by-step', sprints: 'sprints', mixed: 'mixed', flow: 'continuous flow' },
  /** The same, after "run": "no other finished project run in sprints". */
  approachRun: { step_by_step: 'step by step', sprints: 'in sprints', mixed: 'with a mixed approach', flow: 'in continuous flow' },
  /** Chances need eight stretches (section 5.4), so a count here is always plural. */
  chances: {
    some: 'If the rest went like each of the {k} four-week stretches so far, {m} would finish by the contract date, {contract}, and the slowest on {slowest}.',
    none: 'If the rest went like each of the {k} four-week stretches so far, none would finish by the contract date, {contract}; the slowest would finish on {slowest}.',
    all: 'If the rest went like each of the {k} four-week stretches so far, all would finish by the contract date, {contract}; the slowest on {slowest}.',
    noContract: 'If the rest went like each of the {k} four-week stretches so far, the fastest would finish on {fastest} and the slowest on {slowest}.',
    percent: { about: '(about {p}% of them)', fewer_than: '(fewer than {p}% of them)', more_than: '(more than {p}% of them)' },
    beyond: {
      some: 'If the rest went like each of the {k} four-week stretches so far, {m} would finish by the contract date, {contract}, and the slowest would take more than five times as long as planned.',
      none: 'If the rest went like each of the {k} four-week stretches so far, none would finish by the contract date, {contract}, and the slowest would take more than five times as long as planned.',
      noContract: 'If the rest went like each of the {k} four-week stretches so far, the fastest would finish on {fastest}, and the slowest would take more than five times as long as planned.',
    },
    tooEarly: 'Too early for chances: they need eight four-week stretches of work, and this project has {k}.',
    tooEarlySince: 'Too early for chances: they need eight four-week stretches of work, and this project has {k} since its progress began to be kept on {date}.',
  },
  releases: {
    sprints: 'If every sprint from now went like each of {last}, {release} would be done by its due date, {due}, in {m} of them, and at the slowest by {slowest}.',
    sprintsNoDue: 'If every sprint from now went like each of {last}, {release} would be done at the slowest by {slowest}.',
    sprintsBeyond: 'If every sprint from now went like each of {last}, {release} would be done by its due date, {due}, in {m} of them, and at the slowest would take more than five times as many sprints as their average.',
    sprintsNoDueBeyond: 'If every sprint from now went like each of {last}, {release} would at the slowest take more than five times as many sprints as their average.',
    flow: 'If every week from now went like each of the {k} four-week stretches of finished items so far, {release} would be done by its due date, {due}, in {m} of them, and at the slowest by {slowest}.',
    flowNoDue: 'If every week from now went like each of the {k} four-week stretches of finished items so far, {release} would be done at the slowest by {slowest}.',
    nothing: plural({ one: 'In 1 of them nothing was finished, so it would never be done.', other: 'In {count} of them nothing was finished, so they would never be done.' }),
    /** In short, over a drawing of them: how many of the sprints or stretches make the date, the slowest, and once what is assumed. */
    count: plural({ one: '1 of {k} makes {due}.', other: '{count} of {k} make {due}.' }),
    countNone: 'None of {k} makes {due}.',
    slowest: 'Slowest: {date}.',
    slowestBeyond: 'Slowest: more than five times as many sprints as their average.',
    ifSprints: 'Counted as if every sprint from now went like each of {last}.',
    ifFlow: 'Counted as if every week from now went like each of the {k} four-week stretches so far.',
    tooEarlySprints: 'Too early for chances: they need five closed sprints, and {closed}.',
    tooEarlySprintsNone: 'Too early for chances: they need five closed sprints, and none has closed.',
    tooEarlyFlow: 'Too early for chances: they need eight four-week stretches that each hold a finished item, and this project has {k}.',
  },
  method: {
    title: 'How the chances are worked out',
    stretchesTitle: '{stretches}.',
    stretchesBody: 'Since the baseline\'s first task started on {date}, a four-week stretch of work has ended every week. In each, the work free to go ahead got a share of the work it owed done: its pace. It ran from {lowest} to {highest} days done in every 100 owed; in the last four weeks, {last} in every 100.',
    replayTitle: 'Each stretch, replayed.',
    replayBody: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish. {m} of the {k} finish by the contract date.',
    replayBodyNone: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish. None of the {k} finishes by the contract date.',
    replayBodyAll: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish. All {k} finish by the contract date.',
    /** While it is too early (section 5.4): how many stretches there are and how many are needed, and no date from any of them. */
    replayBodyTooEarly: 'Once the project has eight stretches, Almodeer plays the rest of the Schedule at each one\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish. It has {k} so far, so no date is worked out from them yet.',
    replayBodyNoContract: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish.',
    theFinish: 'the work',
    /** For those who read the owners' check-ins; the sponsor's copy says nothing of them. */
    checkIns: 'Owners\' check-ins are not used, so saying "at risk" never moves these dates.',
    limits:
      'A stretch in which less than 5 days of work were owed is left out. The chances say how the rest goes if it goes like the weeks so far; they cannot see what has not happened yet, such as a change request, holidays missing from the calendar, or someone leaving the team.',
    criticalTitle: 'The critical path\'s own pace',
    critical: 'since the baseline: {cp} days done in every 100 planned, against {pace} for all work free to go ahead.',
    criticalTooLittle: 'The critical path has had too little planned work to measure yet.',
  },
  list: {
    show: 'Show the {k} stretches',
    hide: 'Hide the stretches',
    asList: 'Show as a list',
    asChart: 'Show as a chart',
    caption: 'Each four-week stretch, newest first',
    columns: { dates: 'Dates', done: 'Work done', planned: 'Work owed', pace: 'Pace', date: 'Date it gives' },
    /** Under the timeline: how many dots, one a stretch, and the slowest stretch's date at the band's end. */
    dots: plural({ one: '1 stretch', other: '{count} stretches' }),
    slowest: 'Slowest · {date}',
    row: '{from} to {to}: {share}; it gives {date}.',
    rowTooEarly: '{from} to {to}: {share}.',
    /** A stretch's pace in plain words: the work done of the work owed, and how much in every 100. */
    share: '{done} of the {planned} got done, {per100} in every 100',
    dates: '{from} to {to}',
    beyond: 'Beyond {date}',
    more: 'and {n} more',
    dot: 'A stretch from {from} to {to}: {date}',
  },
  outside: {
    line: 'Of our {projects}, {late} finished after their first baseline\'s date, by {min} to {days}.',
    lineOne: 'Of our {projects}, {late} finished after their first baseline\'s date, by {days}.',
    noneLate: 'Of our {projects}, none finished after their first baseline\'s date.',
    title: 'The outside view',
    /** The card's title states its answer (docs/design-system.md section 14.5); its sentence says what is missing. */
    tooFewTitle: 'Too few finished projects to compare with',
    /** Only projects run the same way are compared, so the approach is always named: another finished project may be there. */
    tooFewBody: plural({ one: '3 are needed, and the organisation has 1 other finished project run {approach}.', other: '3 are needed, and the organisation has {count} other finished projects run {approach}.' }),
    tooFewNone: '3 are needed, and the organisation has no other finished project run {approach}.',
    basis: 'From the organisation’s finished projects, against their first baselines; no project is named.',
  },
  actual: {
    title: 'Actual',
    started: 'Started {date}',
    finished: 'Finished {date}',
    notStarted: 'Not started yet',
    keptFrom: 'Actual dates are kept from {date}; this one shows its Schedule dates.',
  },
};
