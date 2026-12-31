import { paperCover } from '@almodeer/domain';
import { useLook } from '../../kit';
import { Cover, type CoverLine } from '../../kit/sheet';
import { useSession } from '../../state/session';
import { useReport, type ReportListRow } from '../data';
import { forWhom, reportNamed, reportSpan } from './words';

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
  return <Cover width={width} of={{ language: paper?.language ?? locale, head: project ? { from: project.name, kind: '' } : null, lines: paper ? paperCover(paper) : known }} />;
}
