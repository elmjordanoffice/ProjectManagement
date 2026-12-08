/**
 * "Risks and issues" on the manager's Overview (UX-51, step 1), under the commitments at risk: the
 * risk map of the approved register's rated risks (docs/redesign.md section 2), titled with the
 * risk it rates highest, then its top three risks, each with its owner and early sign, and the
 * number of contract issues still open from the reading, each opening its page. Read from what
 * already exists: the register is the approved version, never a draft, and nothing about a risk is
 * changed here. A risk's state and review date come later (Phase 4), so no cell is marked overdue.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { usePlanList } from '../plans/data';
import { useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Icon, ListRow, Skeleton, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { RiskMap } from '../visuals';
import { ratedRisks, topRisks } from './risks';

/**
 * The register is written in the plan's language, which may not be the reader's. Each value is set
 * apart (a first-strong isolate) so it keeps its own direction inside the line: an English early
 * sign in an Arabic line ends with its own full stop rather than at the far side of the line.
 */
const apart = (text: string) => `⁨${text}⁩`;

export function RisksCard() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project } = useSession();
  const plans = usePlanList();
  const reading = useReadingState();
  const list = plans.data?.visible ? plans.data : null;
  const item = list?.plans.find((p) => p.kind === 'risks');
  const approvedId = item?.approved?.id;
  const register = useQuery(trpc.plans.get.queryOptions({ projectId: project?.id ?? '', kind: 'risks', versionId: approvedId }, { enabled: !!project && !!approvedId }));
  const content = register.data?.version?.content;
  const top = content ? topRisks(content) : [];
  const rated = content ? ratedRisks(content) : [];
  const issues = reading.data?.counts?.findingsOpen;
  const arrow = <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />;

  const risks = () => {
    if (plans.isError && !plans.data) return <ErrorState onRetry={() => void plans.refetch()} />;
    if (!list || (approvedId && register.isPending)) {
      return (
        <View style={{ gap: space[3], padding: space[3] }} aria-busy>
          <Skeleton width="50%" />
          <Skeleton width="70%" />
        </View>
      );
    }
    if (approvedId && register.isError) return <ErrorState onRetry={() => void register.refetch()} />;
    if (!approvedId) {
      return (
        <Text variant="body" tone="muted" style={{ padding: space[3] }}>
          {item?.current ? t.m.today.risksDraft : t.m.today.risksNoPlan}
        </Text>
      );
    }
    if (top.length === 0) {
      return (
        <Text variant="body" tone="muted" style={{ padding: space[3] }}>
          {t.m.today.risksEmpty}
        </Text>
      );
    }
    return (
      <>
        {/* The map draws the rated risks only; the first of the top risks is the highest rated whenever any is rated. */}
        {rated.length > 0 ? (
          <View style={{ padding: space[3] }}>
            <RiskMap
              risks={rated}
              scale={3}
              title={interpolate(t.m.today.riskMapTitle, { risk: apart(top[0]!.risk) })}
              onCellPress={() => router.push('/plan/plans/risks')}
            />
          </View>
        ) : null}
        <View role="list" aria-label={t.m.today.risksTop}>
          {top.map((r) => (
          <View key={r.id} role="listitem">
            <ListRow
              title={r.risk}
              subtitle={[r.owner ? interpolate(t.m.today.riskOwner, { name: apart(r.owner) }) : t.m.today.riskNoOwner, r.sign ? interpolate(t.m.today.riskSign, { sign: apart(r.sign) }) : null]
                .filter(Boolean)
                .join(' · ')}
                href="/plan/plans/risks"
                trailing={arrow}
              />
            </View>
          ))}
        </View>
      </>
    );
  };

  return (
    <View style={{ gap: space[3] }} testID="overview-risks">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
        <Text variant="title2" level={2} style={{ flex: 1 }}>
          {t.m.today.risksTitle}
        </Text>
        {item?.current || item?.approved ? (
          <Button label={t.m.today.openRegister} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push('/plan/plans/risks')} />
        ) : null}
      </View>
      <Card padding={space[2]}>
        {risks()}
        {issues === undefined ? null : issues > 0 ? (
          <ListRow title={pluralise(t.locale, t.m.today.issuesOpen, issues)} href="/plan/documents/review?tab=issues" trailing={arrow} />
        ) : (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {t.m.today.issuesNone}
          </Text>
        )}
      </Card>
    </View>
  );
}
