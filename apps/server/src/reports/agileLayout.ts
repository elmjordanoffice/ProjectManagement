/**
 * The blocks of work in sprints in words, in one language (docs/delivery-and-agile.md section 17.5):
 * the sprint ended in the period or the current one, each release not yet delivered, and done per
 * sprint, each with its chart drawn from the same data the app draws it from. Every figure is read
 * from the content as shown, so a hand edit shows wherever it is used; the likely dates and the
 * sentences are the chart's own words, from packages/i18n.
 */
import {
  burndownMarkWords,
  burndownTextEquivalent,
  burndownTitle,
  onTheWayText,
  burnupMarkWords,
  formatDate,
  interpolate,
  isolate,
  messages,
  pluralise,
  releaseNameOf,
  releaseTitle,
  releaseUnderLine,
  reviewSentenceText,
  sprintName,
  velocityMarkWords,
  velocityTitle,
  workPhrase,
  type Locale,
} from '@almodeer/i18n';
import type { BurnupInput } from '@almodeer/charts';
import type { ReportChart } from '../exports/reportCharts';
import type { FigureSource, ReleasesBlock, SprintsBlock, VelocityBlock } from './content';

/** The figures as the content shows them, as the agile blocks read them. */
export interface ShownFigures {
  raw(key: string | undefined): string | number | null;
  text(key: string | undefined): string;
}

interface Line {
  text: string;
  recordId: string | null;
  source: FigureSource | null;
  flagged: boolean;
}

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const num = (v: string | number | null) => (v === null ? 0 : Number(v));

/** The name a sprint is read by: its own, or "Sprint {n}". */
const sprintOf = (locale: Locale, s: { number: number; name: string | null }) => (s.name ? own(locale, s.name) : sprintName(locale, s.number));

/** The sprints block's lines and its burndown. */
export function sprintsLines(locale: Locale, block: SprintsBlock, shown: ShownFigures): { lines: Line[]; chart: ReportChart | null } {
  const w = messages(locale).rituals.reports;
  const source: FigureSource = { measure: 'sprint', sprintId: block.sprint.id };
  const line = (text: string, recordId: string | null = null): Line => ({ text, recordId, source, flagged: false });
  const done = num(shown.raw(block.figures.done));
  const scope = num(shown.raw(block.figures.scope));
  const sprint = sprintOf(locale, block.sprint);
  const head = interpolate(block.sprint.state === 'closed' ? w.sprintClosed : w.sprintRunning, {
    sprint,
    from: formatDate(locale, block.sprint.startsOn, 'short'),
    to: formatDate(locale, block.sprint.endsOn, 'medium'),
    done: shown.text(block.figures.done),
    // A report names clauses, so an item of the backlog has its full name in it.
    scope: workPhrase(locale, block.unit, scope, 'of'),
  });
  // A figure of a sprint that closed, where something came in after its start.
  const added = block.figures.added ? onTheWayText(locale, block.unit, num(shown.raw(block.figures.added)), workPhrase) : null;
  const lines: Line[] = [line(added ? `${head} ${added}.` : head)];
  if (block.sprint.goal) lines.push(line(interpolate(w.goal, { goal: own(locale, block.sprint.goal) })));
  const carried = num(shown.raw(block.figures.carried));
  if (carried > 0) lines.push(line(pluralise(locale, block.sprint.state === 'closed' ? w.carriedOn : w.carriedIn, carried)));
  const accepted = num(shown.raw(block.figures.accepted));
  const returned = num(shown.raw(block.figures.returned));
  lines.push(line(reviewSentenceText(locale, { number: block.sprint.number, unit: block.unit, done, scope, accepted, returned, case: accepted + returned === 0 ? 'none_answered' : 'answered' }, workPhrase)));
  for (const r of block.rows) {
    const states = [r.tags.includes('done') ? 'done' : 'not_done', ...r.tags.filter((t) => t !== 'done')] as (keyof typeof w.states)[];
    lines.push(line(interpolate(w.item, { name: own(locale, r.name), states: states.map((s) => w.states[s]).join(w.statesJoin) }), r.id));
  }
  if (!block.burndown) return { lines, chart: null };
  const b = block.burndown;
  const forWords = { ...b.figures, unit: b.figures.unit };
  return {
    lines,
    chart: {
      kind: 'burndown',
      title: burndownTitle(locale, forWords, block.sprint.endsOn, workPhrase),
      alt: burndownTextEquivalent(locale, forWords, b.today, workPhrase),
      days: [...b.chart.days],
      after: [...(b.chart.after ?? [])],
      start: b.chart.start,
      left: b.chart.left.map((l) => ({ ...l })),
      now: b.chart.now,
      today: b.chart.today,
      added: b.chart.added.map((a) => ({ ...a })),
      late: b.chart.late,
      // Read on many days, a report's drawing names the day it was composed, never "Today".
      words: { ...burndownMarkWords(locale, b.chart), today: formatDate(locale, b.today, 'short') },
    },
  };
}

/** The releases block's lines, and one progress chart for each release once its forecast is in. */
export function releasesLines(locale: Locale, block: ReleasesBlock, shown: ShownFigures, composedOn: string): { lines: Line[]; charts: ReportChart[] } {
  const w = messages(locale).rituals.reports;
  const lines: Line[] = [];
  const charts: ReportChart[] = [];
  for (const r of block.rows) {
    const source: FigureSource = { measure: 'release', releaseId: r.id };
    const name = own(locale, releaseNameOf(locale, r));
    const parts = [interpolate(w.release, { release: name, done: shown.text(r.figures.done), scope: workPhrase(locale, r.unit, num(shown.raw(r.figures.scope)), 'of') })];
    if (r.figures.planned) parts.push(interpolate(w.planned, { date: shown.text(r.figures.planned) }));
    if (r.figures.due) parts.push(interpolate(w.due, { due: shown.text(r.figures.due) }));
    if (r.figures.likely) parts.push(interpolate(w.likely, { date: shown.text(r.figures.likely) }));
    if (r.tags.includes('after_due')) parts.push(w.afterDue);
    lines.push({ text: parts.join(' '), recordId: r.id, source, flagged: false });
    const f = block.forecast?.find((x) => x.releaseId === r.id);
    if (!f) continue;
    const due = typeof shown.raw(r.figures.due) === 'string' ? String(shown.raw(r.figures.due)) : null;
    const likely = typeof shown.raw(r.figures.likely) === 'string' ? String(shown.raw(r.figures.likely)) : null;
    const forWords = {
      name: r.name,
      number: r.number,
      case: f.case,
      unit: r.unit,
      scope: num(shown.raw(r.figures.scope)),
      done: num(shown.raw(r.figures.done)),
      leftWithBefore: f.leftWithBefore,
      perSprint: f.perSprint,
      lastThree: f.lastThree,
      sprintsNeeded: f.sprintsNeeded,
      likely,
      plannedOn: typeof shown.raw(r.figures.planned) === 'string' ? String(shown.raw(r.figures.planned)) : null,
      deliveredOn: null,
    };
    charts.push({
      kind: 'burnup',
      title: releaseTitle(locale, forWords, due),
      alt: releaseUnderLine(locale, forWords),
      points: f.chart.points.map((p) => ({ ...p })),
      likely,
      planned: f.chart.planned,
      due: f.chart.due,
      sprints: (f.chart.sprints ?? []).map((x) => ({ ...x })),
      words: periodWords(locale, block, f.chart, burnupMarkWords(locale, forWords, due ? { date: due, source: r.source ?? null } : null, (f.chart.sprints ?? []).map((x) => x.number)), composedOn),
    });
  }
  return { lines, charts };
}

/**
 * The release chart's marks as a report draws them. In continuous flow, which has no sprints, each period is
 * a week named by the day it ends, as the app names it (section 14.4), never "Sprint {n}".
 */
function periodWords<W extends { sprints: readonly { number: number; name: string }[] }>(locale: Locale, block: ReleasesBlock, chart: BurnupInput, given: W, composedOn: string): W {
  // Read on many days, a report's drawing names the day it was composed, never "Today".
  const words = { ...given, today: formatDate(locale, composedOn, 'short') };
  if (!block.flow) return words;
  return { ...words, sprints: (chart.sprints ?? []).map((s) => ({ number: s.number, name: formatDate(locale, s.endsOn, 'short') })) };
}

/** Done per sprint's line and its chart, the team's and never a person's. */
export function velocityLines(locale: Locale, block: VelocityBlock): { lines: Line[]; chart: ReportChart | null } {
  const forWords = { case: block.closed === 0 ? ('none' as const) : block.closed < 3 ? ('too_few' as const) : ('measured' as const), unit: block.unit, closed: block.closed, lastThree: block.sprints.slice(-3).map((s) => s.done), average: block.average };
  const title = velocityTitle(locale, forWords, workPhrase);
  const lines: Line[] = [{ text: title, recordId: null, source: { measure: 'velocity' }, flagged: false }];
  if (block.sprints.length === 0) return { lines, chart: null };
  return {
    lines,
    chart: { kind: 'velocity', title, alt: title, sprints: block.chart.sprints.map((x) => ({ ...x })), average: block.chart.average, words: velocityMarkWords(locale, { average: block.average, sprints: block.sprints }) },
  };
}

/** The label of an agile block's figure, by its role and the sprint or release it belongs to. */
export function agileFigureLabel(locale: Locale, role: keyof ReturnType<typeof messages>['rituals']['reports']['roles'], name: string): string {
  return interpolate(messages(locale).rituals.reports.roles[role], { name: own(locale, name) });
}

/** The name of a sprint or a release for a figure's label. */
export const agileName = { sprint: sprintOf, release: (locale: Locale, r: { name: string; number: number }) => releaseNameOf(locale, r) };
