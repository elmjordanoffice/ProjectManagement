import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Benefits after go-live (docs/closure-and-portfolio.md sections 5, 3.2 and 14.1), in English.
 * `benefitsAr.ts` has exactly the same shape. Code fills every number, date, period and name; a line
 * about a person puts the name after a colon or a passive verb. The composed sentences are in
 * benefitWords.ts.
 */
export const benefitsEn = {
  /** The Benefits page's sentence, once a benefit's measuring has started: the states in a fixed order (section 5.6). */
  sentence: plural({ one: '1 benefit: {states}.', other: '{count} benefits: {states}.' }),
  /** Each state's part of the sentence, with its count. */
  states: {
    realised: plural({ one: '1 realised', other: '{count} realised' }),
    met: plural({ one: '1 met its target', other: '{count} met their target' }),
    short: plural({ one: '1 short of its target', other: '{count} short of their target' }),
    missed: plural({ one: '1 missed its target date', other: '{count} missed their target date' }),
    too_early: plural({ one: '1 too early to say', other: '{count} too early to say' }),
    no_value: plural({ one: '1 with no value yet', other: '{count} with no value yet' }),
    not_realised: plural({ one: '1 not realised', other: '{count} not realised' }),
    stopped: plural({ one: '1 no longer measured', other: '{count} no longer measured' }),
    not_started: plural({ one: '1 not measured yet', other: '{count} not measured yet' }),
  },
  /** A state as one short word, on a row and in a tag. */
  stateWords: {
    realised: 'Realised',
    met: 'Met its target',
    short: 'Short of its target',
    missed: 'Missed its target date',
    too_early: 'Too early to say',
    no_value: 'No value yet',
    not_realised: 'Not realised',
    stopped: 'No longer measured',
    not_started: 'Not measured yet',
  },
  separator: ', ',
  /** What the values show (section 5.4). */
  lines: {
    notStarted: 'Measuring starts after go-live.',
    notStartedMilestone: 'Measuring starts once {milestone} is done.',
    notStartedDate: 'Measuring starts on {date}.',
    /** The start milestone done with no day recorded (a go-live before the progress history): no day is made up. */
    notStartedUndated: 'Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date.',
    notStartedUndatedMilestone: '{milestone} is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date.',
    notStartedNoMeasure: 'Measuring starts after go-live, once how it is measured is set.',
    noValue: 'No value recorded since measuring started on {date}. The first is due for {period}.',
    noValueRecorded: 'No value recorded since measuring started on {date}.',
    met: 'Met its target on {date}: {value} against {target}.',
    tooEarly: plural({
      one: 'Too early to say which way it is moving: 1 value since measuring started on {date}; 3 are needed.',
      other: 'Too early to say which way it is moving: {count} values since measuring started on {date}; 3 are needed.',
    }),
    down: 'Down from {baseline} to {latest} {since}',
    up: 'Up from {baseline} to {latest} {since}',
    same: 'At {latest}, as before {start}',
    noBaseline: '{latest} for {period}',
    targetBy: 'the target is {target} by {date}',
    target: 'the target is {target}',
    shortJoin: '{movement}; {target}.',
    shortAlone: '{movement}.',
    missed: 'Short of its target at its date, {date}: {latest} against {target}.',
    missedNoTarget: 'Its target date, {date}, has passed: {latest} for {period}.',
    sinceGoLive: 'since go-live',
    sinceMilestone: 'since {milestone}',
    sinceDate: 'since {date}',
    startGoLive: 'go-live',
    startDate: '{date}',
  },
  /** A benefit's sentence (section 3.2). */
  benefitSentence: {
    full: '{measure}: {parts}; {target}.',
    noTarget: '{measure}: {parts}.',
    baselineGoLive: '{value} before go-live',
    baselineMilestone: '{value} before {milestone}',
    baselineDate: '{value} before {date}',
    latest: '{value} for {period}',
    nothing: 'no value recorded yet',
    partsJoin: ', ',
  },
  /** "2.0 days", "45%": a value with its unit. */
  withUnit: '{value} {unit}',
  periods: { quarter: 'Q{q} {year}' },
  page: {
    /** Under the refusal: who reads a benefit (section 5.9). */
    refusedBody: 'A benefit is read by the project’s managers, the sponsor, its owner and the people named in it.',
  },
  record: {
    refusals: {
      periodNotEnded: 'A value can only be recorded for a period that has ended.',
      beforeStart: 'Values count from when measuring starts. Record it as the starting value instead.',
      startingAfterStart: 'The starting value is for a period before measuring starts.',
      notMeasuringYet: 'Measuring has not started yet: record the starting value for now.',
      measureNotSet: 'Set how it is measured first.',
      tooPrecise: 'This value has more decimals than the benefit keeps.',
      periodHasValue: 'A value is already recorded for this period. Correct it instead.',
      reasonRequired: 'Say why it is corrected.',
      notPeriodEnd: 'Choose the period it is for.',
      notOwner: 'Only the benefit’s owner and the project’s managers record its values.',
      invalid: 'Type the value as a number.',
      failed: 'The value wasn’t recorded. Try again.',
    },
  },
  verdict: {
    refusals: {
      reasonRequired: 'Say why.',
      notMet: 'It can be marked realised once its latest value meets its target.',
      verdictNotOffered: 'This verdict isn’t offered now. Open the benefit again.',
      failed: 'The verdict wasn’t recorded. Try again.',
    },
  },
  due: {
    todayTitle: 'Benefit values due',
    line: '{benefit}: the value for {period} is due.',
    caption: 'Record a value · Due since {date}',
    archived: plural({
      one: 'This project was archived on {date}. 1 benefit value is due.',
      other: 'This project was archived on {date}. {count} benefit values are due.',
    }),
    record: 'Record a value',
  },
  import: {
    /** Why a row is left out. */
    outcomes: {
      unknownBenefit: 'No benefit of this project',
      notMeasured: 'Not measured yet',
      badPeriod: 'Not a month or a date',
      notEnded: 'A period that has not ended',
      beforeStart: 'Before measuring started',
      notNumber: 'Not a number',
      tooLarge: 'Too large: a value stays below a million million',
      tooPrecise: 'More decimals than the benefit keeps',
      repeated: 'This period is already in the file',
    },
    errors: {
      unreadable: 'This isn’t a file Almodeer can read. Choose an Excel file (.xlsx) or a CSV file.',
      noRows: 'This file has no rows.',
      noColumns: 'This file has no Benefit, For and Value columns.',
      tooMany: 'This file has more than 2,000 rows. Split it, then import each part.',
      tooLarge: 'This file is larger than 5 MB.',
      failed: 'The values weren’t imported. Try again.',
      changed: 'A value changed since the preview. Choose the file again.',
    },
  },
  view: {
    archived: 'Archived: values and verdicts are still recorded here.',
  },
  /** The closure report's benefits block and any report holding the benefits (section 5.10). */
  /** "Since you last looked": a benefit's verdict, for those who read the benefit (section 5.10). */
  since: {
    realised: 'Benefit realised: {benefit}',
    not_realised: 'Benefit not realised: {benefit}',
    stopped: 'Benefit no longer measured: {benefit}',
    measuring: 'Benefit measured again: {benefit}',
  },
  report: {
    line: '{name}: {state}',
  },
};
