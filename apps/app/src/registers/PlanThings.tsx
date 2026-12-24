/**
 * The managers' three things on Plan's home (docs/spaces-and-registers.md section 3.1): with no
 * register started yet, "Start the registers"; then the open gap checks, those about a passed date
 * first; the drafts waiting to be confirmed, each register's opening it, with how much of Deputy's
 * drafting was kept and dropped, and the proposed changes themselves, each opening its sheet; and the
 * contract dates whose reminder has started. Anyone else gets nothing here: Plan's home shows them
 * their own things. Today's "drafts to confirm" row and the Deputy panel open Plan's home at the drafts
 * (ALL_DRAFTS_HREF).
 */
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { ComingUp, useComingUp } from '../living/ComingUp';
import { usePlanLive } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Divider, Press, scrollToPart, Skeleton, Text, useToast } from '../ui';
import { CaretRightIcon } from '../ui/icons';
import { Notice } from '../plans/Bits';
import { GapCheckList, openGroups } from './GapCheckList';
import { gapsHeading } from './gapWords';
import { KeptDropped } from './KeptDropped';
import { useDraftingState, useGaps, useManagesRegisters, useProposals, useStartRegisters, type DraftKind, type VisibleDraftingState } from './data';
import { ProposalsGroup } from './Proposals';
import { DRAFT_HREF, DRAFTS_PART, type DraftPlace } from './registerHref';

type Waiting = keyof VisibleDraftingState['drafts'] & DraftPlace;

/** Each kind of draft, where it is confirmed, and the count of Deputy's drafting it is told with. */
const WAITING: { kind: Waiting; href: string; counted: DraftKind | null }[] = (
  [
    ['risk', 'risk'],
    ['assumption', 'assumption'],
    ['issue', 'issue'],
    ['dependency', 'dependency'],
    ['lesson', null],
    ['benefit', 'benefit'],
    ['stakeholder', 'stakeholder'],
    ['letter', 'matrix'],
    ['message', 'message'],
    ['check', null],
  ] as const
).map(([kind, counted]) => ({ kind, href: DRAFT_HREF[kind], counted }));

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
  const proposals = useProposals();
  const gaps = useGaps();
  const rows = WAITING.filter((w) => state.drafts[w.kind] > 0);
  const total = rows.reduce((n, w) => n + state.drafts[w.kind], 0);
  // Arriving from Today's "drafts to confirm" or the Deputy panel: bring the drafts into view once they,
  // and the gap checks above them, have drawn.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const focusedOnce = useRef(false);
  const drawn = gaps.data !== undefined && proposals.data !== undefined;
  useEffect(() => {
    if (focus !== DRAFTS_PART || focusedOnce.current || !drawn) return;
    focusedOnce.current = true;
    const frame = requestAnimationFrame(() => scrollToPart(DRAFTS_PART, t.prefs.reduceMotion));
    return () => cancelAnimationFrame(frame);
  }, [focus, drawn, t.prefs.reduceMotion]);
  return (
    <View nativeID={DRAFTS_PART} style={{ gap: space[3] }}>
      <Heading title={d.waitingTitle} />
      {state.deputy.running ? <Notice tone="deputy" busy>{d.drafting}</Notice> : null}
      {state.deputy.failed && !state.deputy.running ? <Notice tone="warning">{d.failed}</Notice> : null}
      {total === 0 && state.proposals === 0 ? (
        <Card padding={space[2]}>
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {d.nothingWaiting}
          </Text>
        </Card>
      ) : null}
      {total > 0 ? (
        <Card padding={space[2]}>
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
          </View>
        </Card>
      ) : null}
      {/* The changes proposed to confirmed rows of any register, each opening its sheet to apply or set aside. */}
      <ProposalsGroup proposals={proposals.data?.proposals ?? []} />
    </View>
  );
}

function Gaps() {
  const t = useTheme();
  const gaps = useGaps();
  const groups = openGroups(gaps.data);
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space[2] }}>
        <Heading title={t.m.gapChecks.title} />
        {groups.length > 0 ? (
          <Text variant="footnote" tone="muted" tabular>
            {gapsHeading(t.m, t.locale, groups)}
          </Text>
        ) : null}
      </View>
      <Card padding={space[4]}>
        <GapCheckList limit={3} />
      </Card>
    </View>
  );
}

/** Whether any of the managers' things is still on its way: what stands under them waits, so that nothing moves away from a press. */
export function usePlanThingsComing(): boolean {
  return [useDraftingState(), useGaps(), useProposals(), useComingUp()].some((asked) => asked.isLoading);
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
