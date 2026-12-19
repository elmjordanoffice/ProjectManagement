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
    projects: plural({ one: '1 finished {approach} project', other: '{count} finished {approach} projects' }),
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    daysOfWork: plural({ one: '1 day of work', other: '{count} days of work' }),
  },
  approach: { step_by_step: 'step-by-step', sprints: 'sprints', mixed: 'mixed', flow: 'continuous flow' },
  chances: {
    some: 'If the rest went like each of the {stretches} so far, {m} would finish by the contract date, {contract}, and the slowest on {slowest}.',
    none: 'If the rest went like each of the {stretches} so far, none would finish by the contract date, {contract}; the slowest would finish on {slowest}.',
    all: 'If the rest went like each of the {stretches} so far, all would finish by the contract date, {contract}; the slowest on {slowest}.',
    noContract: 'If the rest went like each of the {stretches} so far, the fastest would finish on {fastest} and the slowest on {slowest}.',
    percent: { about: '(about {p}% of them)', fewer_than: '(fewer than {p}% of them)', more_than: '(more than {p}% of them)' },
    beyond: {
      some: 'If the rest went like each of the {stretches} so far, {m} would finish by the contract date, {contract}, and the slowest would take more than five times as long as planned.',
      none: 'If the rest went like each of the {stretches} so far, none would finish by the contract date, {contract}, and the slowest would take more than five times as long as planned.',
      noContract: 'If the rest went like each of the {stretches} so far, the fastest would finish on {fastest}, and the slowest would take more than five times as long as planned.',
    },
    tooEarly: 'Too early for chances: they need eight four-week stretches of work, and this project has {k}.',
    tooEarlySince: 'Too early for chances: they need eight four-week stretches of work, and this project has {k} since its progress began to be kept on {date}.',
  },
  releases: {
    sprints: 'If every sprint from now went like each of {last}, {release} would be done by its due date, {due}, in {m} of them, and at the slowest by {slowest}.',
    sprintsNoDue: 'If every sprint from now went like each of {last}, {release} would be done at the slowest by {slowest}.',
    sprintsBeyond: 'If every sprint from now went like each of {last}, {release} would be done by its due date, {due}, in {m} of them, and at the slowest would take more than five times as many sprints as their average.',
    sprintsNoDueBeyond: 'If every sprint from now went like each of {last}, {release} would at the slowest take more than five times as many sprints as their average.',
    flow: 'If every week from now went like each of the {stretches} of finished items so far, {release} would be done by its due date, {due}, in {m} of them, and at the slowest by {slowest}.',
    flowNoDue: 'If every week from now went like each of the {stretches} of finished items so far, {release} would be done at the slowest by {slowest}.',
    nothing: plural({ one: 'In 1 of them nothing was finished, so it would never be done.', other: 'In {count} of them nothing was finished, so they would never be done.' }),
    tooEarlySprints: 'Too early for chances: they need five closed sprints, and {closed}.',
    tooEarlySprintsNone: 'Too early for chances: they need five closed sprints, and none has closed.',
    tooEarlyFlow: 'Too early for chances: they need eight four-week stretches that each hold a finished item, and this project has {k}.',
  },
  method: {
    title: 'How the chances are worked out',
    stretchesTitle: '{stretches}.',
    stretchesBody: 'Since the baseline\'s first task started on {date}, a four-week stretch of work has ended every week. In each, the work free to go ahead got a share of the work it owed: its pace. The paces ran from {lowest} to {highest}; the last four weeks ran at {last}.',
    replayTitle: 'Each stretch, replayed.',
    replayBody: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish. {m} of the {k} finish by the contract date.',
    replayBodyNoContract: 'For each stretch, Almodeer plays the rest of the Schedule at that stretch\'s pace, keeping the links and the project\'s working days, and reads when {key} would finish.',
    theFinish: 'the work',
    limits:
      'Owners\' check-ins are not used, so saying "at risk" never moves these dates. A stretch in which less than 5 days of work were owed is left out. The chances say how the rest goes if it goes like the weeks so far; they cannot see what has not happened yet, such as a change request, holidays missing from the calendar, or someone leaving the team.',
    criticalTitle: 'The critical path\'s own pace',
    critical: 'since the baseline: {cp}, against {pace} for all work free to go ahead.',
    criticalTooLittle: 'The critical path has had too little planned work to measure yet.',
  },
  list: {
    show: 'Show the {k} stretches',
    hide: 'Hide the stretches',
    asList: 'Show as a list',
    asChart: 'Show as a chart',
    caption: 'Each four-week stretch, newest first',
    columns: { dates: 'Dates', done: 'Work done', planned: 'Work owed', pace: 'Pace', date: 'Date it gives' },
    row: '{from} to {to}: {done} of {planned}, a pace of {pace}; {date}.',
    dates: '{from} to {to}',
    beyond: 'Beyond {date}',
    more: 'and {n} more',
    dot: 'A stretch from {from} to {to}: {date}',
  },
  outside: {
    line: 'Of our {projects}, {late} finished after their first baseline\'s date, by {min} to {max} working days.',
    lineOne: 'Of our {projects}, {late} finished after their first baseline\'s date, by {days}.',
    noneLate: 'Of our {projects}, none finished after their first baseline\'s date.',
    tooFew: 'Too few finished projects to compare with: 3 are needed, and the organisation has {n}.',
    title: 'The outside view',
  },
  actual: {
    title: 'Actual',
    started: 'Started {date}',
    finished: 'Finished {date}',
    notStarted: 'Not started yet',
    keptFrom: 'Actual dates are kept from {date}; this one shows its Schedule dates.',
  },
};
