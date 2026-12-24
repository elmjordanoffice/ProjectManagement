/**
 * Organisation, Projects as it is opened: the projects in progress, what stands open in each, or the archived ones, by the
 * page's address, which also holds the filter. For the organisation's owners, admins and portfolio leads.
 */
import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { portfolioPageWords } from '@almodeer/i18n';
import { Coming, useLook, useTilesInFrame } from '../kit';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useCreateAccess } from '../newProject/data';
import { organisationPages } from '../organisation/pages';
import { ExportPanel } from '../registers/ExportPanel';
import { NoPage } from '../shell/NoPage';
import { useShell } from '../shell/ShellContext';
import { useSession } from '../state/session';
import { Archived } from './Archived';
import { FILTER_KEYS, usePortfolio, usePortfolioFilters } from './data';
import { NoProjects } from './NoProjects';
import { OpenTable } from './OpenTable';
import { PortfolioView, type PortfolioActs } from './PortfolioView';
import { Which } from './Which';

export function Portfolio() {
  const { locale, m } = useLook();
  const { orgRole } = useSession();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const title = portfolioPageWords(locale).title;
  if (!organisationPages(orgRole).includes('projects')) return <NoPage name={title} back={{ words: m.nav.spaces.today, href: '/today' }} />;
  return view === 'archived' ? <Archived /> : <Current table={view === 'open'} />;
}

/** The projects in progress, as tiles or as the table behind them. */
function Current({ table }: { table: boolean }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const router = useRouter();
  const { openNewProject } = useShell();
  const creates = useCreateAccess().data?.canCreate === true;
  const [exporting, setExporting] = useState(false);
  const filters = usePortfolioFilters();
  const { data, error, refetch, isPlaceholderData } = usePortfolio(filters);
  const link = useMutation(trpc.portfolio.exportLink.mutationOptions({ meta: asksForFile }));
  const again = () => void refetch();
  const acts: PortfolioActs = {
    onNew: creates ? openNewProject : null,
    onExport: () => setExporting(true),
    onAgain: again,
    onView: (view) => router.setParams({ view: view === 'archived' ? view : undefined }),
    onFilter: (key, value) => router.setParams({ [key]: value ?? undefined }),
    onAll: () => router.setParams(Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined]))),
  };
  if (!data) return <Waiting views={<Which view="current" acts={acts} />} failed={error} onRetry={again} />;
  return (
    <>
      {data.total === 0 ? <NoProjects acts={acts} /> : table ? <OpenTable list={data} onExport={acts.onExport} /> : <PortfolioView list={data} filters={filters} reading={isPlaceholderData} acts={acts} />}
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={m.portfolio.export.title} holds={m.portfolio.export.body} formats={FORMATS} link={({ format, language }) => link.mutateAsync({ format: format === 'pdf' ? format : 'xlsx', language })} />
    </>
  );
}

function Waiting(props: { views: ReactNode; failed: unknown; onRetry: () => void }) {
  const { title } = portfolioPageWords(useLook().locale);
  useTilesInFrame({ name: title });
  return <Coming title={title} {...props} />;
}

const FORMATS = ['xlsx', 'pdf'] as const;
