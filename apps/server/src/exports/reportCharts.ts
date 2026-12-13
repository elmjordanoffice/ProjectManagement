/**
 * The visuals a report can carry, as plain data a report's content holds, and the one function that
 * draws them (docs/reports-and-sponsor.md section 2, "One chart set"). Every export draws a chart
 * through `drawReportChart`, which hands the data to packages/charts at the width the page, slide or
 * column gives, so a chart in a file is the drawing the app makes from the same data, and a file's
 * SVG can be checked against a fresh drawing. Words come in the version's language; dates are ISO and
 * months are named here in that language. No ring is offered: the health rings stay with the
 * managers and appear in no report (E30).
 */
import {
  budgetForecastSvg,
  burndownSvg,
  burnupSvg,
  drawingFor,
  finishForecastSvg,
  milestoneTrackSvg,
  riskMapSvg,
  isoOfDay,
  velocitySvg,
  type BudgetForecastWords,
  type FinishForecastWords,
  type RiskInput,
  type SvgVisual,
  type TrackMilestoneInput,
} from '@almodeer/charts';
import type { ReportChartData } from '@almodeer/domain';
import { columnWidth } from '@almodeer/documents';
import { burndownWordsOf, formatDate, velocityWordsOf, type Locale } from '@almodeer/i18n';
import { PAIR_COLUMN_WIDTH } from './render';

interface ChartBase {
  /** The visual's title, which states its answer (docs/design-system.md section 14.5). */
  title: string;
  /** Its text equivalent: the alternative text of the picture in Word and PowerPoint. */
  alt: string;
}

export type ReportChart =
  | (ChartBase & { kind: 'forecast'; today: string; earliest: string; likely: string | null; latest?: string | null; contract: string | null; words: FinishForecastWords })
  /** Amounts in whole minor units, as decimal strings. */
  | (ChartBase & { kind: 'budget'; plannedMinor: string; spentMinor: string; earnedMinor: string; forecastMinor: string | null; words: BudgetForecastWords })
  | (ChartBase & { kind: 'milestones'; today: string; contractDate: string | null; milestones: TrackMilestoneInput[]; words: { today: string; contract: string | null } })
  | (ChartBase & {
      kind: 'risk_map';
      risks: RiskInput[];
      scale: 3 | 5;
      likelihoodSteps: string[];
      impactSteps: string[];
      words: { likelihood: string; impact: string; incomplete: string; overdue: string };
    })
  /** The charts of work in sprints (docs/delivery-and-agile.md section 12), with their words as plain data, as a report's content holds them. */
  | Extract<ReportChartData, { kind: 'burndown' | 'velocity' | 'burnup' }>;

export type ReportChartKind = ReportChart['kind'];

/** The template field each visual fills (section 12.6). */
export const CHART_FIELD: Record<ReportChartKind, `chart.${string}`> = {
  forecast: 'chart.forecast',
  budget: 'chart.budget',
  milestones: 'chart.milestones',
  risk_map: 'chart.risk_map',
  burndown: 'chart.burndown',
  velocity: 'chart.velocity',
  burnup: 'chart.burnup',
};

/**
 * The widths a chart is drawn at, in pixels at 96 to the inch (docs/design-system.md section 14.3):
 * an A4 page upright gets the tablet drawing, a language's column on A4 across or on a slide the
 * phone drawing, a full slide the desktop drawing.
 */
export const CHART_WIDTH = { page: 640, pageColumn: PAIR_COLUMN_WIDTH, slide: columnWidth(1), slideColumn: columnWidth(2) } as const;

/** Draws a report's visual at a width, in the version's language. */
export function drawReportChart(chart: ReportChart, width: number, language: Locale): SvgVisual {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const month = (day: number) => formatDate(language, isoOfDay(day), 'month');
  switch (chart.kind) {
    case 'forecast':
      return finishForecastSvg({ today: chart.today, earliest: chart.earliest, likely: chart.likely, latest: chart.latest ?? null, contract: chart.contract, width, words: chart.words, month, title: chart.title, dir });
    case 'budget':
      return budgetForecastSvg({ plannedMinor: chart.plannedMinor, spentMinor: chart.spentMinor, earnedMinor: chart.earnedMinor, forecastMinor: chart.forecastMinor, width, words: chart.words, title: chart.title, dir });
    case 'milestones':
      return milestoneTrackSvg({ milestones: chart.milestones, today: chart.today, contractDate: chart.contractDate, width, words: chart.words, month, title: chart.title, dir });
    case 'risk_map':
      return riskMapSvg({ risks: chart.risks, scale: chart.scale, width, likelihoodSteps: chart.likelihoodSteps, impactSteps: chart.impactSteps, words: chart.words, title: chart.title, dir });
    case 'burndown':
      return burndownSvg({ days: chart.days, after: chart.after, start: chart.start, left: chart.left, now: chart.now, today: chart.today, added: chart.added, late: chart.late, width, words: burndownWordsOf(chart.words, drawingFor(width)), title: chart.title, dir });
    case 'velocity':
      return velocitySvg({ sprints: chart.sprints, average: chart.average, width, words: velocityWordsOf(chart.words), title: chart.title, dir });
    case 'burnup':
      return burnupSvg({ points: chart.points, likely: chart.likely, planned: chart.planned, due: chart.due, width, words: chart.words, title: chart.title, dir });
  }
}
