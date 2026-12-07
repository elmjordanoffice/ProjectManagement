/**
 * The Overview's one-line status strip (UX-12), under the greeting for the project's own people:
 * the key date due against planned, the stage, late tasks and commitments at risk, each opening its
 * page. A count of zero is said plainly and opens nothing. People who do not see the plan (an
 * organisation owner or administrator with no role on the project) get the contract's date and the
 * stage alone, as the server gives them nothing more.
 */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import { isAtRisk, type Stage } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useCommitments } from '../commitments/data';
import { useTRPC } from '../lib/trpc';
import { usePlan, useSeesPlan } from '../plan/data';
import { day } from '../plan/format';
import { useNav } from '../shell/nav';
import { useTheme } from '../theme/ThemeProvider';
import { PressLink, Status, Text } from '../ui';

type Tone = 'red' | 'amber' | 'green' | 'grey' | 'ink';

/** One fact in the strip: a link when it opens a page, plain words when there is nothing to open. */
function Fact({ label, tone, href, testID }: { label: string; tone?: Tone; href?: Href; testID?: string }) {
  const t = useTheme();
  const face = tone ? (
    <Status tone={tone} label={label} />
  ) : (
    <Text variant="footnote" weight="500" tabular autoDirection>
      {label}
    </Text>
  );
  if (!href) {
    // The same inset as a link's pill, without its edge, so plain facts stay apart from each other and line up with the links.
    return (
      <View role="listitem" testID={testID} style={{ maxWidth: '100%', minHeight: t.touch ? 44 : 32, justifyContent: 'center', paddingHorizontal: space[3] }}>
        {face}
      </View>
    );
  }
  // Never wider than the strip: the Arabic key date, with its months written out, wraps inside its pill on a phone.
  return (
    <View role="listitem" style={{ maxWidth: '100%' }}>
      <PressLink
        href={href as string}
        testID={testID}
        style={({ hovered, pressed }) => ({
          minHeight: t.touch ? 44 : 32,
          justifyContent: 'center',
          paddingHorizontal: space[3],
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: t.c.line,
          backgroundColor: pressed ? t.c.fill : hovered ? t.c.glassHover : 'transparent',
        })}
      >
        {face}
      </PressLink>
    </View>
  );
}

export function StatusStrip({ projectId, finishesOn, stage }: { projectId: string; finishesOn: string | null; stage: Stage }) {
  const t = useTheme();
  const trpc = useTRPC();
  const o = t.m.overview;
  const sees = useSeesPlan();
  const nav = useNav();
  const key = useQuery(trpc.plan.keyDate.queryOptions({ projectId }, { enabled: sees })).data ?? null;
  const plan = usePlan();
  const commitments = useCommitments();
  const late = plan.data?.counts.late;
  const atRisk = commitments.data ? commitments.data.commitments.filter(isAtRisk).length : undefined;
  const opens = (section: string) => nav.pages.some((n) => n.key === section);

  return (
    <View role="list" aria-label={o.statusLabel} testID="overview-status" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
      {key ? (
        <Fact
          testID="status-key-date"
          label={interpolate(o.stripKey, { name: key.name, due: day(t.locale, key.deadline), planned: day(t.locale, key.planned) })}
          tone={key.late ? 'red' : 'green'}
          href={opens('plan') ? '/plan' : undefined}
        />
      ) : finishesOn ? (
        <Fact testID="status-key-date" label={interpolate(o.stripContract, { date: day(t.locale, finishesOn) })} />
      ) : null}
      <Fact testID="status-stage" label={interpolate(o.stripStage, { stage: t.m.stages[stage] })} href={opens('stages') ? '/stages' : undefined} />
      {sees && late !== undefined ? (
        late > 0 ? (
          <Fact testID="status-late" label={pluralise(t.locale, o.stripLate, late)} tone="red" href="/plan?filter=late" />
        ) : (
          <Fact testID="status-late" label={o.stripNoLate} tone="green" />
        )
      ) : null}
      {sees && atRisk !== undefined ? (
        atRisk > 0 ? (
          <Fact testID="status-at-risk" label={pluralise(t.locale, o.stripAtRisk, atRisk)} tone="amber" href="/commitments?view=list&filter=risk" />
        ) : (
          <Fact testID="status-at-risk" label={o.stripNoRisk} tone="green" />
        )
      ) : null}
    </View>
  );
}
