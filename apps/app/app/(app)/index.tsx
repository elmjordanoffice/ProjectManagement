import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { useProject, useReadableContract } from '../../src/screens/hooks';
import { useSession } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Tag, Text } from '../../src/ui';
import { BuildingsIcon } from '../../src/ui/icons';

function Fact({ label, value, lang }: { label: string; value: string; lang?: 'en' | 'ar' }) {
  return (
    <View style={{ gap: 2, minWidth: 140, flexGrow: 1, flexBasis: 140 }}>
      <Text variant="footnote" tone="muted">
        {label}
      </Text>
      <Text variant="body" weight="500" lang={lang} autoDirection={!lang} tabular>
        {value}
      </Text>
    </View>
  );
}

/** Today: where the person's project stands and the one thing to do next. */
export default function Today() {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const project = useProject();
  const contract = useReadableContract();
  const pending = session.me.pending;
  const date = formatDate(t.locale, new Date(), 'long');

  if (!session.projectsLoading && !session.project) {
    return (
      <>
        <PageHeader title={t.m.today.title} subtitle={date} />
        <EmptyState icon={BuildingsIcon} title={t.m.today.noProjectsTitle} body={t.m.today.noProjectsBody} />
      </>
    );
  }
  if (project.isPending) return <PageSkeleton rows={3} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const p = project.data;
  const roleLine = p.myRole
    ? interpolate(t.m.today.yourRole, { role: t.m.projectRoles[p.myRole] })
    : interpolate(t.m.today.yourOrgRole, { role: t.m.orgRoles[session.orgRole] });
  const guest = p.myRole === 'client_rep' || p.myRole === 'vendor_rep';
  const next = contract
    ? { title: t.m.today.readContract, why: t.m.today.readContractWhy, go: () => router.push(`/sources/${contract.id}`) }
    : guest
      ? { title: t.m.today.seeShared, why: t.m.today.seeSharedWhy, go: () => router.push('/sources') }
      : { title: t.m.today.seePath, why: t.m.today.seePathWhy, go: () => router.push('/path') };
  const dash = '—';

  return (
    <View style={{ gap: space[6] }}>
      <PageHeader title={t.m.today.title} subtitle={date} />
      {pending.length > 0 ? (
        <Card>
          <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'center', gap: space[3] }}>
            <Text variant="body" weight="500" style={{ flex: 1 }}>
              {pluralise(t.locale, t.m.today.pendingInvitations, pending.length)}
            </Text>
            <Button label={t.m.today.viewInvitation} onPress={() => router.push(`/invite/${pending[0]!.id}`)} />
          </View>
        </Card>
      ) : null}

      <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
        <View style={{ gap: space[4] }}>
          <View style={{ gap: space[2] }}>
            <Tag label={p.code} lang="en" />
            <Text variant="title2" level={2} autoDirection>
              {p.name}
            </Text>
            <Text variant="body" tone="muted">
              {roleLine}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
            <Fact label={t.m.today.client} value={p.clientName ?? dash} />
            <Fact label={t.m.today.stage} value={t.m.stages[p.phase]} />
            <Fact label={t.m.today.approach} value={t.m.approaches[p.approach]} />
            <Fact label={t.m.today.starts} value={p.startsOn ? formatDate(t.locale, p.startsOn, 'long') : dash} />
            <Fact label={t.m.today.finishes} value={p.finishesOn ? formatDate(t.locale, p.finishesOn, 'long') : dash} />
          </View>
        </View>
      </Card>

      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {t.m.today.nextStep}
        </Text>
        <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
          <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'center', gap: space[4] }}>
            <Text variant="body" style={{ flex: t.layout === 'phone' ? undefined : 1 }}>
              {next.why}
            </Text>
            <Button label={next.title} variant="primary" onPress={next.go} block={t.layout === 'phone'} />
          </View>
        </Card>
      </View>
    </View>
  );
}
