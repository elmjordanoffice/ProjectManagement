/**
 * The managers' three things on Plan's home (docs/spaces-and-registers.md section 3.1): with no
 * register started yet, "Start the registers"; then the open gap checks, those about a passed date
 * first; the drafts and proposed changes waiting to be confirmed, with how much of Deputy's drafting
 * was kept and dropped; and the contract dates whose reminder has started. Anyone else gets nothing
 * here: Plan's home shows them their own things.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatNumber, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { ComingUp } from '../living/ComingUp';
import { usePlanLive } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Divider, Press, Skeleton, Text, useToast } from '../ui';
import { CaretRightIcon } from '../ui/icons';
import { Notice } from '../plans/Bits';
import { GapCheckList, openGroups } from './GapCheckList';
import { KeptDropped } from './KeptDropped';
import { useDraftingState, useGaps, useManagesRegisters, useStartRegisters, type DraftKind, type VisibleDraftingState } from './data';
import { ENTRY_PLACE, registerHref } from './registerHref';

type Waiting = keyof VisibleDraftingState['drafts'];

/** Where each kind of draft is confirmed, and the count of Deputy's drafting it is told with. */
const WAITING: { kind: Waiting; href: string; counted: DraftKind | null }[] = [
  { kind: 'risk', href: registerHref(ENTRY_PLACE.risk), counted: 'risk' },
  { kind: 'assumption', href: registerHref(ENTRY_PLACE.assumption), counted: 'assumption' },
  { kind: 'issue', href: registerHref(ENTRY_PLACE.issue), counted: 'issue' },
  { kind: 'dependency', href: registerHref(ENTRY_PLACE.dependency), counted: 'dependency' },
  { kind: 'lesson', href: registerHref(ENTRY_PLACE.lesson), counted: null },
  { kind: 'benefit', href: registerHref(ENTRY_PLACE.benefit), counted: 'benefit' },
  { kind: 'stakeholder', href: registerHref('stakeholders'), counted: 'stakeholder' },
  { kind: 'letter', href: registerHref('responsibilities'), counted: 'matrix' },
  { kind: 'message', href: registerHref('communication'), counted: 'message' },
  { kind: 'check', href: registerHref('deliverables'), counted: null },
];

function Heading({ title }: { title: string }) {
  return (
    <Text variant="title2" level={2}>
      {title}
    </Text>
  );
}

function StartRegisters({ deputy }: { deputy: boolean }) {
  const t = useTheme();
  const toast = useToast();
  const { project } = useSession();
  const d = t.m.drafting;
  const start = useStartRegisters(
    (result) => toast.success(result.deputy ? d.startedDeputy : d.started),
    () => toast.error(d.startFailed),
  );
  return (
    <Card>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {d.startTitle}
        </Text>
        <Text variant="body" tone="muted">
          {deputy ? d.startBody : d.startBodyNoDeputy}
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <Button
            label={d.start}
            variant="primary"
            block={t.layout === 'phone'}
            loading={start.isPending}
            onPress={() => project && start.mutate({ projectId: project.id, language: t.locale })}
          />
        </View>
      </View>
    </Card>
  );
}

function DraftsWaiting({ state }: { state: VisibleDraftingState }) {
  const t = useTheme();
  const router = useRouter();
  const d = t.m.drafting;
  const rows = WAITING.filter((w) => state.drafts[w.kind] > 0);
  const total = rows.reduce((n, w) => n + state.drafts[w.kind], 0);
  return (
    <View style={{ gap: space[3] }}>
      <Heading title={d.waitingTitle} />
      {state.deputy.running ? <Notice tone="deputy" busy>{d.drafting}</Notice> : null}
      {state.deputy.failed && !state.deputy.running ? <Notice tone="warning">{d.failed}</Notice> : null}
      <Card padding={space[2]}>
        {total === 0 && state.proposals === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {d.nothingWaiting}
          </Text>
        ) : (
          <View role="list" aria-label={pluralise(t.locale, d.drafts, total)}>
            {rows.map((w, i) => (
              <View role="listitem" key={w.kind}>
                {i > 0 ? <Divider /> : null}
                <Press
                  role="link"
                  onPress={() => router.push(w.href as never)}
                  style={({ hovered }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    minHeight: 44,
                    paddingHorizontal: space[3],
                    paddingVertical: space[2],
                    borderRadius: 10,
                    backgroundColor: hovered ? t.c.surface : 'transparent',
                  })}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" weight="500">
                      {d.kinds[w.kind]}
                    </Text>
                    {w.counted ? <KeptDropped kind={w.counted} /> : null}
                  </View>
                  <Text variant="footnote" tone="muted" tabular>
                    {pluralise(t.locale, d.drafts, state.drafts[w.kind])}
                  </Text>
                  <CaretRightIcon size={16} color={t.c.inkMuted} style={{ transform: [{ scaleX: t.isRTL ? -1 : 1 }] }} />
                </Press>
              </View>
            ))}
            {state.proposals > 0 ? (
              <View role="listitem">
                {rows.length > 0 ? <Divider /> : null}
                <Text variant="body" style={{ padding: space[3] }}>
                  {pluralise(t.locale, d.proposals, state.proposals)}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </Card>
    </View>
  );
}

function Gaps() {
  const t = useTheme();
  const gaps = useGaps();
  const findings = openGroups(gaps.data).reduce((n, g) => n + g.items.length, 0);
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2] }}>
        <Heading title={t.m.gapChecks.title} />
        {gaps.data && findings > 0 ? (
          <Text variant="footnote" tone="muted" tabular>
            {formatNumber(t.locale, findings)}
          </Text>
        ) : null}
      </View>
      <Card padding={space[4]}>
        <GapCheckList limit={3} />
      </Card>
    </View>
  );
}

export function PlanThings() {
  const manages = useManagesRegisters();
  const state = useDraftingState();
  // A change to the registers, by this manager elsewhere or by the other, shows here without a reload.
  usePlanLive();
  if (!manages) return null;
  if (state.isPending) {
    return (
      <View aria-busy style={{ gap: space[2] }}>
        <Skeleton width="40%" height={22} />
        <Skeleton height={64} />
      </View>
    );
  }
  const data = state.data?.visible ? state.data : null;
  if (!data) return null;
  return (
    <View testID="plan-things" style={{ gap: space[6] }}>
      {data.started ? (
        <>
          <Gaps />
          <DraftsWaiting state={data} />
        </>
      ) : (
        <StartRegisters deputy={data.deputy.available} />
      )}
      <ComingUp />
    </View>
  );
}
