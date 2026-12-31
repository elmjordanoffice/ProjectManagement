/**
 * The benefits block of a report (docs/closure-and-portfolio.md section 5.10): the closure report's, and
 * any report's that holds the benefits. Each benefit carries its latest value with its period and what
 * its values show, in the words of the Benefits page (packages/i18n benefitWords.ts). A report for a
 * client holds only the benefits marked safe to share outside; another the manager adds is flagged, as
 * a risk or an issue is.
 *
 * The content is written once for every language, so a row keeps the numbers and dates as figures (each
 * with its source, editable and bound to the approval as every figure is) and what code read of them as
 * tags; the layout words them in the report's language. A value is kept to the benefit's decimals ("2350",
 * "2.0"), as it is shown, and each figure's role is named apart from any other block's, so its label
 * reads "starting value", never a milestone's "baseline date".
 */
import {
  benefitStateLine,
  benefitStateWord,
  isolate,
  type BenefitStateForWords,
  type Locale,
  type MeasureForWords,
  type ReadingForWords,
  type StartForWords,
} from '@almodeer/i18n';
import { BENEFIT_STATES, type BenefitStateKey } from '@almodeer/domain';
import type { BenefitReading } from './load';

/** What the composer adds a figure with: its key, its label, its unit, its source and its value. */
type AddFigure = (key: string, label: string, unit: 'date' | 'text', source: { measure: 'register_entry'; entryId: string }, value: string) => string;

interface Row {
  id: string;
  name: string;
  figures: Record<string, string>;
  tags: string[];
  source: string | null;
  internal: boolean;
}

const keyPart = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, '_');

/**
 * The block's rows: every confirmed benefit the composer reads, or, for an audience outside the
 * organisation, those safe to share outside and those a manager added on purpose.
 */
export function benefitRows(benefits: readonly BenefitReading[], flagged: boolean, added: readonly string[], add: AddFigure): Row[] {
  const chosen = flagged ? benefits.filter((b) => b.sharing === 'external_safe' || added.includes(b.id)) : benefits;
  return chosen.map((b) => {
    const source = { measure: 'register_entry' as const, entryId: b.id };
    const k = (role: string) => `benefits.${keyPart(b.id)}.${role}`;
    const figures: Record<string, string> = {};
    const fig = (role: string, label: string, unit: 'date' | 'text', value: string | number | null | undefined) => {
      if (value === null || value === undefined) return;
      figures[role] = add(k(role), `${b.title}: ${label}`, unit, source, String(value));
    };
    // A number as the benefit keeps it, to its decimals: "2350.00" as "2350", a target of 2 as "2.0".
    const kept = (v: string | number | null | undefined) => (v === null || v === undefined ? v : Number(v).toFixed(b.measure.decimals ?? 0));
    const r = b.reading;
    fig('latest', 'latest value', 'text', kept(b.latest?.value));
    fig('period', 'latest value’s period', 'date', b.latest?.for);
    fig('starting', 'starting value', 'text', kept(b.baseline?.value));
    fig('target', 'target value', 'text', kept(b.measure.targetValue));
    fig('target_date', 'target date', 'date', b.targetDate);
    fig('unit', 'unit', 'text', b.measure.unit);
    if (r.key === 'met') {
      fig('met_on', 'reached its target on', 'date', r.on);
      fig('met_value', 'value that reached its target', 'text', kept(r.value));
    }
    if (r.key === 'awaited') fig('awaits', 'the value waited for, for', 'date', r.awaits);
    if (r.key === 'no_value') fig('first_for', 'first value due for', 'date', r.firstFor);
    if (r.key === 'no_value' || r.key === 'too_early') fig('started_on', 'measuring started on', 'date', r.startedOn);
    if (b.start?.kind === 'milestone') fig('start', 'measuring starts when done', 'text', b.start.name);
    if (b.start?.kind === 'date') fig('start_on', 'measuring starts on', 'date', b.start.date);
    const tags = [
      `state_${b.state}`,
      `reading_${r.key}`,
      `decimals_${b.measure.decimals ?? 0}`,
      ...(b.measure.every ? [`every_${b.measure.every}`] : []),
      ...(b.start ? [`start_${b.start.kind}`] : []),
      ...(r.key === 'too_early' ? [`count_${r.count}`] : []),
    ];
    return { id: b.id, name: b.title, figures, tags, source: b.number === null ? null : String(b.number), internal: b.sharing !== 'external_safe' };
  });
}

/** A figure as the report shows it: its value, edited or as composed. */
type Raw = (key: string | undefined) => string | number | null;

const tag = (tags: readonly string[], prefix: string) => tags.find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? null;

/** A row of the benefits block in the report's language: the benefit, then what is said of it. */
export function benefitLine(locale: Locale, row: { name: string; figures: Record<string, string>; tags: string[] }, raw: Raw): string {
  return `${locale === 'ar' ? isolate(row.name) : row.name} ${benefitSaid(locale, row, raw)}`;
}

/**
 * What a report says of a benefit after its name: what its values show, after its verdict when it has one. A benefit marked as
 * met whose values reached its target says that once, by its values.
 */
export function benefitSaid(locale: Locale, row: { figures: Record<string, string>; tags: string[] }, raw: Raw): string {
  const str = (role: string) => {
    const v = raw(row.figures[role]);
    return v === null ? null : String(v);
  };
  const num = (role: string) => {
    const v = str(role);
    return v !== null && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null;
  };
  const state = (tag(row.tags, 'state_') ?? 'not_started') as BenefitStateKey;
  const readingKey = tag(row.tags, 'reading_') ?? 'not_started';
  const decimals = Number(tag(row.tags, 'decimals_') ?? 0) as 0 | 1 | 2;
  const every = (tag(row.tags, 'every_') ?? undefined) as MeasureForWords['every'];
  const m: MeasureForWords = { decimals, every, unit: str('unit') ?? undefined, targetValue: num('target') ?? undefined };
  const startKind = tag(row.tags, 'start_');
  const start: StartForWords | null =
    startKind === 'go_live' ? { kind: 'go_live' } : startKind === 'milestone' ? { kind: 'milestone', name: str('start') ?? '' } : startKind === 'date' && str('start_on') ? { kind: 'date', date: str('start_on')! } : null;
  const latest = str('latest') !== null && str('period') !== null ? { value: str('latest')!, for: str('period')! } : null;
  const target = num('target');
  let reading: ReadingForWords | null = null;
  if (readingKey === 'not_started') reading = { key: 'not_started' };
  else if (readingKey === 'no_value' && str('started_on')) reading = { key: 'no_value', startedOn: str('started_on')!, firstFor: str('first_for') };
  else if (readingKey === 'met' && str('met_on') && str('met_value') !== null && target !== null) reading = { key: 'met', on: str('met_on')!, value: str('met_value')!, target };
  else if (readingKey === 'too_early' && str('started_on')) reading = { key: 'too_early', count: Number(tag(row.tags, 'count_') ?? 0), startedOn: str('started_on')! };
  else if (readingKey === 'missed' && latest && str('target_date')) reading = { key: 'missed', latest, target, targetDate: str('target_date')! };
  else if (readingKey === 'awaited' && latest && str('target_date') && str('awaits')) reading = { key: 'awaited', latest, target, targetDate: str('target_date')!, awaits: str('awaits')! };
  else if (readingKey === 'short' && latest) reading = { key: 'short', baseline: str('starting') !== null ? { value: str('starting')!, for: '' } : null, latest, target, targetDate: str('target_date') };
  const values = reading ? benefitStateLine(locale, reading, m, start, str('target_date')) : null;
  const verdict = (state === 'realised' && reading?.key !== 'met') || state === 'not_realised' || state === 'stopped' ? `${benefitStateWord(locale, state as BenefitStateForWords)}.` : null;
  // Values a hand edit left unreadable as numbers still say the benefit's state in a word.
  const fallback = !values && !verdict && (BENEFIT_STATES as readonly string[]).includes(state) ? `${benefitStateWord(locale, state as BenefitStateForWords)}.` : null;
  return [verdict, values, fallback].filter((p): p is string => !!p).join(' ');
}
