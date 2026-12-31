/**
 * An approved report as its files and its live link page show it (docs/reports-and-sponsor.md
 * sections 12.4, 12.6 and 12.7): its frozen content, with the names read now, laid out as the export
 * library's ReportDocument in one language or in English and Arabic side by side, with the papers its
 * approval covers.
 *
 * Only the frozen content gives what the report says: its words in each language, every figure as
 * shown, its charts' data and the logo it was approved with. Names (the organisation, the project, the
 * client, who prepared and approved it) are read when it is exported, as for every outgoing document
 * (docs/living-plans.md section 7). Exports to our own side carry a note beside each figure edited by
 * hand and the sources as end notes; a client's carry neither, because the client cannot open our
 * sources (section 12.4).
 */
import { exportLanguages, outsidePaper, type FrozenReportContent, type ReportContentPart, type ReportKind, type ReportLanguage, type ReportWords } from '@almodeer/domain';
import { audienceName, formatDate, interpolate, intlTag, messages, reportKindName, type Locale } from '@almodeer/i18n';
import type { PaperVersion } from '../exports/paper/versions';
import type { ReportBlock, ReportDocument, ReportFigure, ReportLogo, ReportVersion } from '../exports/report';
import { BLOCK_FIELDS, TEXT_FIELDS, type BlockField, type ReportAudience, type TextField } from '../exports/reportFields';
import { own } from '../reports/layout';
import { correctedLine, type Corrected } from './corrected';

/** What a report is shown with besides its content: its document's columns and the names read now. */
export interface ReportFacts {
  kind: ReportKind;
  audience: ReportAudience;
  language: ReportLanguage;
  title: string;
  periodFrom: string | null;
  periodTo: string | null;
  /** The day the report is dated: the rule's date that scheduled it, or the end of its period. */
  dated: string | null;
  preparedBy: string | null;
  approvedBy: string | null;
  /** The day of its latest approval, on the project's calendar. */
  approvedOn: string | null;
  /** The version that it takes the place of, where somebody may have read that one. */
  corrected: Corrected | null;
  names: { organisation: string; project: string; code: string; client: string | null; manager: string | null; sponsor: string | null };
}

/** A report whose content lacks words a language it is shown in needs. */
export class ReportWordsMissing extends Error {
  constructor(readonly language: Locale) {
    super(`The report's content has no words in ${language} for one of its parts`);
  }
}

function wordsIn(words: ReportWords, language: Locale): string {
  const text = words[language];
  if (text === undefined) throw new ReportWordsMissing(language);
  return text;
}

/** "1 to 10 March 2027", "25 February to 10 March 2027", or one day; each part of the first date only as far as it differs. */
export function periodWords(language: Locale, from: string, to: string): string {
  if (from === to) return formatDate(language, to, 'long');
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const sameMonth = sameYear && from.slice(5, 7) === to.slice(5, 7);
  const start = sameMonth
    ? new Intl.DateTimeFormat(intlTag(language), { day: 'numeric', timeZone: 'UTC' }).format(new Date(from))
    : sameYear
      ? new Intl.DateTimeFormat(intlTag(language), { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(from))
      : formatDate(language, from, 'long');
  return interpolate(messages(language).reportDelivery.period, { from: start, to: formatDate(language, to, 'long') });
}

const blockField = (field: string | undefined): BlockField | undefined => (field && (BLOCK_FIELDS as readonly string[]).includes(field) ? (field as BlockField) : undefined);

/** One language's version of the report. */
function versionOf(content: FrozenReportContent, facts: ReportFacts, language: Locale): ReportVersion {
  const m = messages(language);
  const ours = facts.audience !== 'client';
  const title = content.title ? wordsIn(content.title, language) : facts.title;
  const figure = (key: string): ReportFigure => {
    const f = content.figures[key];
    if (!f) throw new Error(`The report's content shows a figure it does not hold: ${key}`);
    const edited = ours && f.edited && f.computed && f.editedBy ? { computed: wordsIn(f.computed, language), by: f.editedBy } : null;
    return { label: wordsIn(f.label, language), value: wordsIn(f.shown, language), edited, source: ours && f.source ? wordsIn(f.source, language) : null };
  };
  const part = (p: ReportContentPart): ReportBlock | null => {
    switch (p.type) {
      case 'paragraph':
        return { type: 'paragraph', text: wordsIn(p.text, language), ...(p.field ? { field: p.field } : {}) };
      case 'figures':
        return { type: 'figures', figures: p.keys.map(figure), field: blockField(p.field) };
      case 'list': {
        // Deputy's points are drafted in each language on its own, so one language's list can hold a
        // point the other's does not: each language shows the points it has, and no list when it has none.
        const items = p.items.flatMap((i) => (i[language] === undefined ? [] : [i[language]!]));
        return items.length === 0 ? null : { type: 'list', items, field: blockField(p.field) };
      }
      case 'table':
        return { type: 'table', header: p.header.map((h) => wordsIn(h, language)), rows: p.rows.map((r) => r.map((c) => wordsIn(c, language))), field: blockField(p.field) };
      case 'chart': {
        const chart = p.chart[language];
        if (!chart) throw new ReportWordsMissing(language);
        return { type: 'chart', chart };
      }
    }
  };
  const blocks: ReportBlock[] = [];
  for (const b of content.blocks) {
    if (b.heading) blocks.push({ type: 'heading', text: wordsIn(b.heading, language) });
    for (const p of b.parts) {
      const shown = part(p);
      if (shown) blocks.push(shown);
    }
  }
  const long = (day: string | null) => (day ? formatDate(language, day, 'long') : '');
  const corrected = facts.corrected ? correctedLine(language, facts.corrected) : null;
  const period = facts.periodFrom && facts.periodTo ? periodWords(language, facts.periodFrom, facts.periodTo) : long(facts.dated);
  const names: Partial<Record<TextField, string>> = {
    'org.name': facts.names.organisation,
    'project.name': facts.names.project,
    ...(facts.names.code ? { 'project.code': facts.names.code } : {}),
    ...(facts.names.client ? { 'project.client': facts.names.client } : {}),
    ...(facts.names.manager ? { 'project.manager': facts.names.manager } : {}),
    ...(facts.names.sponsor ? { 'project.sponsor': facts.names.sponsor } : {}),
    'report.title': title,
    'report.kind': reportKindName(language, facts.kind),
    'report.audience': audienceName(language, facts.audience),
    // An organisation's own template has no other place that every paper fills under its title.
    ...(period || corrected ? { 'report.period': [period, corrected].filter(Boolean).join('. ') } : {}),
    ...(facts.dated ? { 'report.date': long(facts.dated) } : {}),
    ...(facts.preparedBy ? { 'report.prepared_by': facts.preparedBy } : {}),
    ...(facts.approvedBy ? { 'report.approved_by': facts.approvedBy } : {}),
    ...(facts.approvedOn ? { 'report.approved_on': long(facts.approvedOn) } : {}),
  };
  // The status, forecast, budget and milestone fields are figures of the content, as shown, or its words for the status's sentences.
  const shown: Partial<Record<TextField, string>> = {};
  for (const f of TEXT_FIELDS) {
    if (f in names) continue;
    const held = content.figures[f]?.shown ?? content.fields?.[f];
    if (held) shown[f] = wordsIn(held, language);
  }
  const meta = [
    ...(facts.dated ? [interpolate(m.reportFiles.preparedOn, { date: long(facts.dated) })] : []),
    ...(facts.preparedBy ? [interpolate(m.reportFiles.preparedBy, { name: facts.preparedBy })] : []),
    ...(facts.approvedBy && facts.approvedOn ? [interpolate(m.reportFiles.approvedBy, { name: facts.approvedBy, date: long(facts.approvedOn) })] : []),
  ];
  return { language, title, period, meta, corrected, blocks, footer: m.exports.preparedWith, fields: { ...names, ...shown } };
}

/** Who approved it and when; on our own side's papers also who prepared it, where that was somebody else. */
function approvedLine(facts: ReportFacts, language: Locale): string | null {
  const m = messages(language).reportFiles;
  const approved = facts.approvedBy && facts.approvedOn ? interpolate(m.approvedBy, { name: own(language, facts.approvedBy), date: formatDate(language, facts.approvedOn, 'long') }) : null;
  const prepared = facts.audience !== 'client' && facts.preparedBy && facts.preparedBy !== facts.approvedBy ? interpolate(m.preparedBy, { name: own(language, facts.preparedBy) }) : null;
  return [approved, prepared].filter((x) => x !== null).join(' · ') || null;
}

/** The papers its approval covers. Side by side, the two that share a sheet, where that sheet had less room. */
function papersOf(content: FrozenReportContent, facts: ReportFacts, languages: readonly Locale[]): PaperVersion[] | undefined {
  const { paper } = content;
  if (!paper) return undefined;
  return languages.map((language) => {
    const kept = (languages.length > 1 ? paper.both?.[language] : undefined) ?? paper[language];
    if (!kept) throw new ReportWordsMissing(language);
    return { paper: facts.audience === 'client' ? outsidePaper(kept) : kept, approved: approvedLine(facts, language) };
  });
}

/**
 * The report in one language or both side by side, from its frozen content. A language the report is
 * not in is refused: a report in English alone has no Arabic words to show.
 */
export function reportDocument(content: FrozenReportContent, facts: ReportFacts, language: ReportLanguage, logo: ReportLogo | null): ReportDocument {
  if (!exportLanguages(facts.language).includes(language)) throw new ReportWordsMissing(language === 'both' ? 'ar' : language);
  const versions: ReportDocument['versions'] = language === 'both' ? [versionOf(content, facts, 'en'), versionOf(content, facts, 'ar')] : [versionOf(content, facts, language)];
  const papers = papersOf(content, facts, versions.map((v) => v.language));
  return { audience: facts.audience, versions, logo, ...(papers ? { papers, onePage: facts.kind === 'sponsor_summary' } : {}) };
}
