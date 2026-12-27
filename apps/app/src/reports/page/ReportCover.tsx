import { useLook } from '../../kit';
import { Cover, type CoverLine } from '../../kit/sheet';
import { useSession } from '../../state/session';
import { useReport, type ReportListRow } from '../data';
import { arranged, partName, sheetOfLaid } from '../paper/parts';
import { forWhom, reportNamed, reportSpan } from './words';

/** How many of a report's parts its first page has room for. */
const PARTS = 4;

/**
 * A report as its own first page: whose it is, its title, for whom, and the first parts that it holds. Which they are is read
 * from the report itself, since two of a kind can hold different ones; until it is read, no part is named.
 */
export function ReportCover({ of, today, width }: { of: ReportListRow; today: string; width: number }) {
  const { locale, m } = useLook();
  const { project } = useSession();
  const { data } = useReport(of.id, locale);
  const laid = data?.id === of.id ? data.laid[0] : undefined;
  const parts = laid ? Object.values(arranged(sheetOfLaid(laid, null))).flat() : [];
  const own: Record<string, string> = of.audience === 'client' ? {} : m.reports.ownSide;
  const lines: CoverLine[] = [
    { as: 'title', text: reportNamed(locale, of).name },
    { as: 'note', text: reportSpan({ locale, today }, of.period) },
    { as: 'note', text: forWhom(locale, of) ?? '' },
    ...parts.slice(0, PARTS).map(({ key }): CoverLine => ({ as: 'lead', text: own[key] ?? partName(m, key) })),
  ];
  return <Cover width={width} of={{ language: locale, head: project ? { from: project.name, kind: '' } : null, lines }} />;
}
