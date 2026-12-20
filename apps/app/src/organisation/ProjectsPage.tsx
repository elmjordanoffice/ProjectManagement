/**
 * Organisation → Projects «المشاريع», which is the portfolio (docs/closure-and-portfolio.md section 6;
 * decision E125), for the organisation's owners, admins and portfolio leads: every active project worst
 * first, with its status, its finish against its contract date and its counts (src/portfolio), and the
 * Archived view as step 3h made it (docs/knowledge-and-archive.md section 10.4). "New project" is its
 * main action for those who may create one.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { space } from '@almodeer/tokens';
import { useCreateAccess } from '../newProject/data';
import { Portfolio, portfolioSentenceOf } from '../portfolio/Portfolio';
import { usePortfolio, usePortfolioFilters } from '../portfolio/data';
import { useShell } from '../shell/ShellContext';
import { useTheme } from '../theme/ThemeProvider';
import { Segmented } from '../ui';
import { ArchivedProjects } from '../archive/ArchivedProjects';
import { PlusIcon } from '../ui/icons';
import { useSession } from '../state/session';
import { OrganisationPage } from './OrganisationArea';
import { organisationPages } from './pages';

function ActivePortfolio({ views }: { views: ReactNode }) {
  const t = useTheme();
  const shell = useShell();
  const access = useCreateAccess();
  const session = useSession();
  const filters = usePortfolioFilters();
  const list = usePortfolio(filters, organisationPages(session.orgRole).includes('projects'));
  const w = t.m.projects.organisation;
  return (
    <OrganisationPage
      page="projects"
      sentence={list.data && list.data.total > 0 ? portfolioSentenceOf(t.locale, list.data) : null}
      main={access.data?.canCreate ? { label: w.projectList.newProject, icon: PlusIcon, onPress: shell.openNewProject } : undefined}
    >
      {views}
      <Portfolio filters={filters} list={list} />
    </OrganisationPage>
  );
}

export function ProjectsPage() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  // Archived projects have a view of their own (docs/knowledge-and-archive.md section 10.4).
  const archived = params.view === 'archived';
  const views = (
    <View style={{ marginBottom: space[1] }}>
      <Segmented
        label={t.m.archive.retention.viewsLabel}
        value={archived ? 'archived' : 'active'}
        segments={[
          { value: 'active' as const, label: t.m.archive.retention.activeView },
          { value: 'archived' as const, label: t.m.archive.retention.archivedView },
        ]}
        onChange={(v) => router.setParams({ view: v === 'archived' ? 'archived' : undefined })}
        views
      />
    </View>
  );
  if (archived) {
    return (
      <OrganisationPage page="projects">
        {views}
        <ArchivedProjects />
      </OrganisationPage>
    );
  }
  return <ActivePortfolio views={views} />;
}
