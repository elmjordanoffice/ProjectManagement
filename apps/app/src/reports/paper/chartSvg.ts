/**
 * A report's chart drawn for the live link page by packages/charts, the one chart set every export
 * uses (docs/reports-and-sponsor.md section 2), from the data the approved report holds and at the
 * width the page gives it. It is the very drawing the report's files carry at that width, in their
 * colours unless the page it stands on is dark.
 */
import { riskMapSvg, type SvgVisual } from '@almodeer/charts/svg';
import { burndownSvg, burnupSvg, velocitySvg } from '@almodeer/charts/svgAgile';
import { budgetForecastSvg, finishForecastSvg, milestoneTrackSvg } from '@almodeer/charts/svgReport';
import { isoOfDay } from '@almodeer/charts/time';
import type { ReportChartData } from '@almodeer/domain';
import { burndownWordsOf, formatDate, velocityWordsOf, type Locale } from '@almodeer/i18n';
import { light, type ColorRoles } from '@almodeer/tokens';

export function reportChartSvg(chart: ReportChartData, width: number, language: Locale, c: ColorRoles = light): SvgVisual {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const month = (day: number) => formatDate(language, isoOfDay(day), 'month');
  switch (chart.kind) {
    case 'forecast':
      return finishForecastSvg({ today: chart.today, earliest: chart.earliest, likely: chart.likely, latest: chart.latest ?? null, contract: chart.contract, width, words: chart.words, month, title: chart.title, dir, c });
    case 'budget':
      return budgetForecastSvg({ plannedMinor: chart.plannedMinor, spentMinor: chart.spentMinor, earnedMinor: chart.earnedMinor, forecastMinor: chart.forecastMinor, width, words: chart.words, title: chart.title, dir, c });
    case 'milestones':
      return milestoneTrackSvg({ milestones: chart.milestones, today: chart.today, contractDate: chart.contractDate, width, words: chart.words, month, title: chart.title, dir, c });
    case 'risk_map':
      return riskMapSvg({ risks: chart.risks, scale: chart.scale, width, likelihoodSteps: chart.likelihoodSteps, impactSteps: chart.impactSteps, words: chart.words, title: chart.title, dir, c });
    case 'burndown': {
      // The chart's own figures as packages/charts reads them, with its words.
      const { kind: _kind, alt: _alt, title, words, ...figures } = chart;
      return burndownSvg({ ...figures, width, words: burndownWordsOf(words), title, dir, c });
    }
    case 'velocity':
      return velocitySvg({ sprints: chart.sprints, average: chart.average, width, words: velocityWordsOf(chart.words), title: chart.title, dir, c });
    case 'burnup':
      return burnupSvg({ points: chart.points, likely: chart.likely, planned: chart.planned, due: chart.due, sprints: chart.sprints, width, words: chart.words, title: chart.title, dir, c });
  }
}
