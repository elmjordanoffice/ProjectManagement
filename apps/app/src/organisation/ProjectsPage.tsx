/**
 * Organisation → Projects «المشاريع» (docs/delivery-and-agile.md section 4.7), for owners, admins and
 * portfolio leads: every project with its client, how its work runs, its stage, contract date and
 * status word, worst first, as the sponsor's list is. The status word only, as the organisation's
 * leaders read it; a project whose project manager was removed says it needs one. "New project" is
 * its main action for those who may create one.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { approachName, formatDate } from '@almodeer/i18n';
import { identityFor, space } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useCreateAccess } from '../newProject/data';
import { useShell } from '../shell/ShellContext';
import { useSession } from '../state/session';
import { statusTone } from '../status/words';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Dot, EmptyState, ErrorState, PageSkeleton, Press, Segmented, Status, Tag, Text } from '../ui';
import { ArchivedProjects } from '../archive/ArchivedProjects';
import { PlusIcon, StackIcon } from '../ui/icons';
import { OrganisationPage } from './OrganisationArea';
import { projectsSentence } from './words';

type Row = AppRouterOutputs['organisation']['projects'][number];

const FACT_WIDTH = 180;

/** One fact of a project, its label above it; on a wider screen each in a column of its own width, so the cards' facts line up. */
function Fact({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 2, width: t.layout === 'phone' ? undefined : FACT_WIDTH, minWidth: 140, flexShrink: 1 }}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="footnote" weight="500" autoDirection>
        {value}
      </Text>
    </View>
  );
}

function ProjectCard({ row }: { row: Row }) {
  const t = useTheme();
  const w = t.m.projects.organisation.projectList;
  const session = useSession();
  const open = session.projects.some((p) => p.id === row.id);
  const body = (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
        <Dot color={identityFor(row.id)} size={10} />
        <Text variant="headline" level={3} autoDirection style={{ flexShrink: 1 }}>
          {row.name}
        </Text>
        <Tag label={row.code} lang="en" />
        {row.needsManager ? <Tag label={w.needsManager} outline /> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
        <Fact label={w.client} value={row.client ?? w.noClient} />
        <Fact label={w.approach} value={approachName(t.locale, row.approach.choice)} />
        <Fact label={w.stage} value={t.m.stages[row.stage]} />
        <Fact label={w.contractDate} value={row.contractDate ? formatDate(t.locale, row.contractDate, 'long') : w.noDate} />
        <View style={{ gap: 2, width: t.layout === 'phone' ? undefined : FACT_WIDTH, minWidth: 140 }}>
          <Text variant="caption" tone="muted">
            {w.status}
          </Text>
          {row.status ? (
            <Status tone={statusTone(row.status)} label={t.m.reporting.status.words[row.status]} />
          ) : (
            <Text variant="footnote" weight="500">
              {w.noStatus}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
  const padding = t.layout === 'phone' ? space[4] : space[5];
  if (!open) return <Card padding={padding}>{body}</Card>;
  // A project the person can open is opened from its card, on its Today.
  return (
    <Press role="link" onPress={() => session.setProject(row.id)} ring="outer" style={{ borderRadius: 16 }}>
      <Card padding={padding}>{body}</Card>
    </Press>
  );
}

export function ProjectsPage() {
  const t = useTheme();
  const trpc = useTRPC();
  const shell = useShell();
  const w = t.m.projects.organisation;
  const projects = useQuery(trpc.organisation.projects.queryOptions());
  const access = useCreateAccess();
  const rows = projects.data;
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  // Archived projects have a view of their own (docs/knowledge-and-archive.md section 10.4).
  const archived = params.view === 'archived';
  const views = (
    <View style={{ marginBottom: space[5] }}>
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
  return (
    <OrganisationPage
      page="projects"
      sentence={rows ? projectsSentence(t.locale, t.m, rows.map((r) => r.status)) : null}
      main={access.data?.canCreate ? { label: w.projectList.newProject, icon: PlusIcon, onPress: shell.openNewProject } : undefined}
    >
      {views}
      {projects.isPending ? (
        <PageSkeleton rows={3} />
      ) : !rows ? (
        <ErrorState onRetry={() => void projects.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={StackIcon} title={t.m.overview.noProjectsTitle} body={w.projectList.none} />
      ) : (
        <View role="list" aria-label={w.pages.projects} style={{ gap: space[3] }}>
          {rows.map((row) => (
            <View key={row.id} role="listitem">
              <ProjectCard row={row} />
            </View>
          ))}
        </View>
      )}
    </OrganisationPage>
  );
}
