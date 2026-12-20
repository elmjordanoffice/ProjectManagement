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
  const creates = access.data?.canCreate === true;
  // "New project" is the header's main action while the portfolio shows projects; with none it sits under the empty
  // state's sentence, and while the page could not load "Try again" is the one main action (Phase 5's screen review).
  const shows = !!list.data && list.data.total > 0;
  // With filters that keep no project, the page says so in its own card, with no sentence counting none.
  const sentence = shows && list.data!.rows.length > 0 ? portfolioSentenceOf(t.locale, list.data!) : null;
  return (
    <OrganisationPage
      page="projects"
      sentence={sentence}
      main={creates && shows ? { label: w.projectList.newProject, icon: PlusIcon, onPress: shell.openNewProject } : undefined}
    >
      {views}
      <Portfolio filters={filters} list={list} onNew={creates ? shell.openNewProject : undefined} />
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
