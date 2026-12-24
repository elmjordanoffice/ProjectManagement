import { ar, en, type Locale } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { Cover, type CoverLine } from '../../kit/sheet';
import { useSession } from '../../state/session';
import type { ReportListRow } from '../data';
import { forWhom, reportNamed, reportSpan } from './words';

/** The parts that a report of each kind opens with, as its page heads them. */
const PARTS = {
  weekly_status: ['status', 'milestones', 'work', 'risks'],
  monthly: ['status', 'milestones', 'budget', 'risks'],
  steering_pack: ['status', 'milestones', 'decisions', 'budget'],
  sponsor_summary: ['status', 'milestones', 'budget', 'decisions'],
  client_progress: ['you_owe', 'we_owe', 'milestones', 'deliveries'],
  milestone_closure: ['milestone', 'deliveries', 'final_payments'],
} as const satisfies Record<ReportListRow['kind'], readonly (keyof typeof en.reports.blocks)[]>;

/** A report as its own first page: whose it is, its title, for whom, and the parts it holds. Its page has the words. */
export function ReportCover({ of, today, width }: { of: ReportListRow; today: string; width: number }) {
  const { locale } = useLook();
  const { project } = useSession();
  const language: Locale = locale;
  const { blocks } = (language === 'ar' ? ar : en).reports;
  const { name } = reportNamed(language, of);
  const lines: CoverLine[] = [
    { as: 'title', text: name },
    { as: 'note', text: reportSpan({ locale: language, today }, of.period) },
    { as: 'note', text: forWhom(language, of) ?? '' },
    ...PARTS[of.kind].flatMap((part): CoverLine[] => [{ as: 'lead', text: blocks[part] }]),
  ];
  return <Cover width={width} of={{ language, head: project ? { from: project.name, kind: '' } : null, lines }} />;
}
