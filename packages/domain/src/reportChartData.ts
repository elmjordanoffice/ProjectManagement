/** The drawings of a report as data with their words in one language, for whatever draws them: the page, the link and every file. */
import { z } from 'zod';
import { isIsoDate } from './contract';

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const line = z.string().max(2000);
const minor = z.string().regex(/^-?\d{1,18}$/);

/**
 * The visuals a report may carry, as data with their words in one language. No health ring: the
 * rings count data only the managers read, and appear in no report (decision E30).
 */
export const ReportChartData = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('forecast'),
    title: line,
    alt: line,
    today: isoDate,
    earliest: isoDate,
    likely: isoDate.nullable(),
    latest: isoDate.nullable().optional(),
    contract: isoDate.nullable(),
    words: z.strictObject({ today: line, contract: line.nullable(), likely: line.nullable(), earliest: line, miss: line }),
  }),
  z.strictObject({
    kind: z.literal('budget'),
    title: line,
    alt: line,
    plannedMinor: minor,
    spentMinor: minor,
    earnedMinor: minor,
    forecastMinor: minor.nullable(),
    words: z.strictObject({ spent: line, earned: line, budget: line, forecast: line.nullable(), over: line.nullable() }),
  }),
  z.strictObject({
    kind: z.literal('milestones'),
    title: line,
    alt: line,
    today: isoDate,
    contractDate: isoDate.nullable(),
    milestones: z
      .array(z.strictObject({ id: z.string().max(80), name: line, date: isoDate, done: z.boolean(), late: z.boolean().optional(), key: z.boolean().optional(), dateText: line }))
      .max(60),
    words: z.strictObject({ today: line, contract: line.nullable() }),
  }),
  z.strictObject({
    kind: z.literal('risk_map'),
    title: line,
    alt: line,
    risks: z
      .array(z.strictObject({ id: z.string().max(80), likelihood: z.number().int().min(1).max(5), impact: z.number().int().min(1).max(5), incomplete: z.boolean().optional(), overdue: z.boolean().optional() }))
      .max(200),
    scale: z.union([z.literal(3), z.literal(5)]),
    likelihoodSteps: z.array(line).max(5),
    impactSteps: z.array(line).max(5),
    words: z.strictObject({ likelihood: line, impact: line, incomplete: line, overdue: line }),
  }),
  // The charts of work in sprints (docs/delivery-and-agile.md sections 12 and 17.5), each with its words as plain data.
  z.strictObject({
    kind: z.literal('burndown'),
    title: line,
    alt: line,
    days: z.array(isoDate).max(40),
    after: z.array(isoDate).max(60),
    start: z.number().min(0),
    left: z.array(z.strictObject({ day: isoDate, left: z.number().min(0) })).max(40),
    now: z.number().min(0).nullable(),
    today: isoDate.nullable(),
    added: z.array(z.strictObject({ day: isoDate, amount: z.number().min(0) })).max(40),
    late: z.boolean(),
    words: z.strictObject({
      added: z.array(z.strictObject({ day: isoDate, amount: z.number(), text: line })).max(40),
      values: z.array(z.strictObject({ value: z.number(), text: line })).max(4),
      today: line,
      late: line,
      // The number of each date ("1"), drawn on a tablet; a report made before holds the weekday's initial instead.
      days: z.array(z.strictObject({ day: isoDate, date: line, number: line.optional(), initial: line.optional() })).max(100),
    }),
  }),
  z.strictObject({
    kind: z.literal('velocity'),
    title: line,
    alt: line,
    sprints: z.array(z.strictObject({ number: z.number().int().min(1), planned: z.number().min(0).nullable(), done: z.number().min(0) })).max(6),
    average: z.number().min(0).nullable(),
    words: z.strictObject({
      average: line.nullable(),
      values: z.array(z.strictObject({ value: z.number(), text: line })).max(12),
      sprints: z.array(z.strictObject({ number: z.number().int().min(1), name: line, dates: line })).max(6),
      // "Planned 16" and "Done 13" over the first sprint's bars, and "Planned · Done" under them on a phone.
      named: z
        .strictObject({
          planned: z.array(z.strictObject({ value: z.number(), text: line })).max(6),
          done: z.array(z.strictObject({ value: z.number(), text: line })).max(6),
          key: line,
        })
        .optional(),
    }),
  }),
  z.strictObject({
    kind: z.literal('burnup'),
    title: line,
    alt: line,
    points: z.array(z.strictObject({ day: isoDate, scope: z.number().min(0), done: z.number().min(0), today: z.boolean() })).max(60),
    likely: isoDate.nullable(),
    planned: isoDate.nullable(),
    due: isoDate.nullable(),
    // The sprints' last days on the axis, and their names, the scope at the scope line's end and what was done by today.
    sprints: z.array(z.strictObject({ number: z.number().int().min(1), endsOn: isoDate })).max(60).optional(),
    words: z.strictObject({
      likely: line.nullable(),
      planned: line.nullable(),
      due: line.nullable(),
      late: line,
      today: line,
      scope: line.nullable().optional(),
      done: line.nullable().optional(),
      sprints: z.array(z.strictObject({ number: z.number().int().min(1), name: line })).max(60).optional(),
    }),
  }),
]);
export type ReportChartData = z.infer<typeof ReportChartData>;
