/**
 * The agile charts in a report's files (docs/delivery-and-agile.md sections 12 and 17.5; section 1.1,
 * item 10): Sprint 4's burndown, done per sprint and Release 1's progress on the hand-written Wadi
 * Ghaim fixture, put in a report as the composer puts them, exported to Word, PowerPoint and PDF, in
 * English and Arabic. Each file's picture is the very SVG packages/charts draws from the same data,
 * which is the drawing the app makes, through the same mapping from the domain's figures.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { burndownSvg, burnupSvg, drawingFor, velocitySvg } from '@almodeer/charts';
import { readDocxLayout, readPptx } from '@almodeer/documents';
import { burndown, releaseAxis, releaseForecasts, releaseProgress, velocity } from '@almodeer/domain';
import {
  burndownMarkWords,
  burndownTextEquivalent,
  burndownTitle,
  burndownWordsOf,
  burnupMarkWords,
  releaseTitle,
  releaseUnderLine,
  velocityMarkWords,
  velocityTitle,
  velocityWordsOf,
  type Locale,
} from '@almodeer/i18n';
import { RELEASES, wadiGhaim, wgCalendar, WG_TODAY } from '../../../../packages/domain/src/test/wadiGhaim';
import { burndownInput, burnupInput, velocityInput } from '../sprintRecords/chartInputs';
import { readBackReport } from './readBack';
import { PdfRenderer } from './render';
import { renderReport, type ReportDocument } from './report';
import { CHART_WIDTH, type ReportChart } from './reportCharts';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const demo = wadiGhaim('demo');
const sprint4 = demo.sprints[3]!;
const figures = {
  burndown: burndown({ ...sprint4, state: 'active' }, demo.rows, WG_TODAY, 'points', wgCalendar),
  velocity: velocity(demo.sprintsOn(WG_TODAY), 'points'),
  release: releaseForecasts({ today: WG_TODAY, releases: RELEASES, items: demo.evidenceOn(WG_TODAY).agile!.items.filter((i) => i.kind !== 'epic'), sprints: demo.sprintsOn(WG_TODAY), estimates: 'points', sprintWeeks: 2, calendar: wgCalendar })[0]!,
};
const progress = releaseProgress('r1', demo.rows, demo.sprintsOn(WG_TODAY), WG_TODAY, 'points', wgCalendar);
const axis = releaseAxis(demo.sprintsOn(WG_TODAY), figures.release, 2, WG_TODAY, wgCalendar);
const DUE = '2027-04-29';

/** The three charts as the composer and agileLayout put them in a report, in a language. */
function charts(language: Locale): ReportChart[] {
  const b = burndownInput(figures.burndown, WG_TODAY, wgCalendar);
  const v = velocityInput(figures.velocity);
  const r = burnupInput(figures.release, progress, DUE, axis);
  const release = { ...figures.release, name: 'Release 1' };
  return [
    {
      kind: 'burndown',
      title: burndownTitle(language, figures.burndown, sprint4.endsOn),
      alt: burndownTextEquivalent(language, figures.burndown, WG_TODAY),
      days: [...b.days],
      after: [...(b.after ?? [])],
      start: b.start,
      left: b.left.map((x) => ({ ...x })),
      now: b.now,
      today: b.today,
      added: b.added.map((x) => ({ ...x })),
      late: b.late,
      words: burndownMarkWords(language, b),
    },
    { kind: 'velocity', title: velocityTitle(language, figures.velocity), alt: velocityTitle(language, figures.velocity), sprints: v.sprints.map((x) => ({ ...x })), average: v.average, words: velocityMarkWords(language, figures.velocity) },
    {
      kind: 'burnup',
      title: releaseTitle(language, release, DUE),
      alt: releaseUnderLine(language, release),
      points: r.points.map((x) => ({ ...x })),
      likely: r.likely,
      planned: r.planned,
      due: r.due,
      sprints: (r.sprints ?? []).map((x) => ({ ...x })),
      words: burnupMarkWords(language, release, { date: DUE, source: 'Clause 3.2' }, (r.sprints ?? []).map((x) => x.number)),
    },
  ];
}

/** The charts drawn straight by packages/charts, as the app draws them, without the export module in between. */
function byHand(language: Locale, width: number): string[] {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return charts(language).map((c) => {
    switch (c.kind) {
      case 'burndown':
        return burndownSvg({ days: c.days, after: c.after, start: c.start, left: c.left, now: c.now, today: c.today, added: c.added, late: c.late, width, words: burndownWordsOf(c.words), title: c.title, dir }).svg;
      case 'velocity':
        return velocitySvg({ sprints: c.sprints, average: c.average, width, words: velocityWordsOf(c.words), title: c.title, dir }).svg;
      case 'burnup':
        return burnupSvg({ points: c.points, likely: c.likely, planned: c.planned, due: c.due, sprints: c.sprints, width, words: c.words, title: c.title, dir }).svg;
      default:
        throw new Error('not an agile chart');
    }
  });
}

function report(language: Locale): ReportDocument {
  return {
    audience: 'sponsor',
    versions: [{ language, title: language === 'ar' ? 'التقرير الشهري' : 'Monthly report', period: '1 to 10 March 2027', meta: [], corrected: null, blocks: charts(language).map((chart) => ({ type: 'chart', chart })), footer: 'Almodeer', fields: {} }],
    logo: null,
  };
}

describe('the agile charts in a report’s files', { timeout: 180_000 }, () => {
  it('state their answers in their titles, from the fixture’s figures', () => {
    expect(charts('en').map((c) => c.title)).toEqual([
      '9 points left with 2 working days to go.',
      'The last three sprints finished 13, 18 and 17 points: 16 on average.',
      'Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.',
    ]);
    expect(charts('ar')[0]!.title).toBe('المتبقي 9 نقاط، وأمام الدورة يوما عمل.');
  });

  it('puts in Word the very SVG packages/charts draws from the same data', async () => {
    const file = await renderReport(report('en'), 'docx', pdf);
    expect(readDocxLayout(file.bytes).pictures.map((p) => p.svg)).toEqual(byHand('en', CHART_WIDTH.page));
  });

  it('puts in Word the picture alone of each drawing in Arabic', async () => {
    const file = await renderReport(report('ar'), 'docx', pdf);
    expect(readDocxLayout(file.bytes).pictures.map((p) => p.svg)).toEqual(byHand('ar', CHART_WIDTH.page).map(() => null));
    expect(await readBackReport({ format: 'docx', ...file }, report('ar'), pdf)).toEqual([]);
  });

  it('puts in PowerPoint the same drawings at the slide’s width', async () => {
    const file = await renderReport(report('en'), 'pptx', pdf);
    expect(readPptx(file.bytes).flatMap((s) => s.pictures.map((p) => p.svg))).toEqual(byHand('en', CHART_WIDTH.slide));
  });

  it('prints in the PDF the same SVG, and reads back with every chart', async () => {
    const file = await renderReport(report('ar'), 'pdf', pdf);
    for (const svg of byHand('ar', CHART_WIDTH.page)) expect(file.html).toContain(svg);
    expect(await readBackReport({ format: 'pdf', ...file }, report('ar'), pdf)).toEqual([]);
  });

  it('draws the phone’s, the tablet’s and the desktop’s burndown at their widths, naming days by their date or its number', () => {
    expect(drawingFor(CHART_WIDTH.page)).toBe('tablet');
    for (const language of ['en', 'ar'] as const) {
      const words = burndownWordsOf(burndownMarkWords(language, burndownInput(figures.burndown, WG_TODAY, wgCalendar)));
      expect(words.day('2027-02-28', true)).toBe(language === 'en' ? '28 Feb' : '28 فبراير');
      expect(words.day('2027-03-01', false)).toBe('1');
    }
    // A page's burndown (the tablet's drawing) names every day by its date's number, with the month on the first day and on today.
    const svg = byHand('en', CHART_WIDTH.page)[0]!;
    for (const day of ['28 Feb', '>1<', '>2<', '>3<', '>4<', '>7<', '>8<', '>9<', '10 Mar', '>11<', '>Today<']) expect(svg).toContain(day);
  });
});
