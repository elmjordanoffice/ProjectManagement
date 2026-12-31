import type { PaperPart, ReportPaper } from '@almodeer/domain';
import { useLook } from '../../kit';
import { Cover, type CoverLine } from '../../kit/sheet';
import { useSession } from '../../state/session';
import { useReport, type ReportListRow } from '../data';
import { forWhom, reportNamed, reportSpan } from './words';

/** How many of a report's parts its first page has room for, and how many lines of each. */
const PARTS = 4;
const LINES = 2;

const heading = (text: string): CoverLine => ({ as: 'heading', text });
const line = (text: string): CoverLine => ({ as: 'text', text });

/** The first lines of a part, as they stand on the paper. */
function linesOf(part: PaperPart): CoverLine[] {
  switch (part.kind) {
    case 'dates':
    case 'rows':
      return [heading(part.heading), ...part.rows.slice(0, LINES).map((r) => line([r.day.text, r.name].filter(Boolean).join('\u2002')))];
    case 'facts':
      return part.facts.slice(0, LINES).flatMap((f) => [heading(f.label), line(f.value.text)]);
    case 'pieces':
      return [heading(part.heading), ...part.pieces.flatMap((p) => (p.kind === 'line' ? [line(`${p.lead}${p.words.text}`)] : [])).slice(0, LINES)];
  }
}

const firstPage = (paper: ReportPaper): CoverLine[] => [
  { as: 'title', text: paper.title },
  { as: 'note', text: paper.period },
  ...(paper.to ? [{ as: 'note' as const, text: paper.to }] : []),
  ...(paper.head ? [{ as: 'lead' as const, text: paper.head }] : []),
  ...paper.parts.slice(0, PARTS).flatMap(linesOf),
];

/**
 * A report as its own first page: whose it is, its title, for whom, what it says first and the first parts that it holds, in its
 * own language. Until it is read, it is what the list knows of it.
 */
export function ReportCover({ of, today, width }: { of: ReportListRow; today: string; width: number }) {
  const { locale } = useLook();
  const { project } = useSession();
  const { data } = useReport(of.id, locale);
  const paper = data?.id === of.id ? (data.papers.find((p) => p.language === locale) ?? data.papers[0]) : undefined;
  const known: CoverLine[] = [
    { as: 'title', text: reportNamed(locale, of).name },
    { as: 'note', text: reportSpan({ locale, today }, of.period) },
    { as: 'note', text: forWhom(locale, of) ?? '' },
  ];
  return <Cover width={width} of={{ language: paper?.language ?? locale, head: project ? { from: project.name, kind: '' } : null, lines: paper ? firstPage(paper) : known }} />;
}
