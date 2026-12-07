/**
 * A space's home on a phone (docs/redesign.md section 4, as the owner revised it): the space's large
 * title, where it stands in a line or two, then its pages as an inset grouped list, each with its
 * icon, its line and anything there that needs the person, and a chevron to push it. Until step 3b
 * gives each space its sentence and visual (docs/spaces-and-registers.md section 3.1), the lines
 * where it stands are those of the Overview's status strip.
 */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { isAtRisk } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useCommitments } from '../commitments/data';
import { useTRPC } from '../lib/trpc';
import { usePlan, useSeesPlan } from '../plan/data';
import { day } from '../plan/format';
import { useProject } from '../screens/hooks';
import { useNavBadges } from '../shell/badges';
import { LANDING, useNav, type SpaceItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Group, GroupRow, ICON_INSET, PageHeader, RowIcon } from '../ui';

type Tone = 'red' | 'amber' | 'green';
interface Line {
  key: string;
  label: string;
  tone?: Tone;
  href?: Href;
}

/** Where Plan stands: the key date due against planned, or the contract's date for those who do not see the plan. */
function usePlanLines(): Line[] {
  const t = useTheme();
  const trpc = useTRPC();
  const sees = useSeesPlan();
  const { project } = useSession();
  const details = useProject();
  const key = useQuery(trpc.plan.keyDate.queryOptions({ projectId: project?.id ?? '' }, { enabled: sees && !!project })).data ?? null;
  const o = t.m.overview;
  if (key) return [{ key: 'key', label: interpolate(o.stripKey, { name: key.name, due: day(t.locale, key.deadline), planned: day(t.locale, key.planned) }), tone: key.late ? 'red' : 'green', href: '/plan' }];
  const finishesOn = details.data?.finishesOn;
  return finishesOn ? [{ key: 'contract', label: interpolate(o.stripContract, { date: day(t.locale, finishesOn) }) }] : [];
}

/** Where Run stands: late tasks and commitments at risk, each opening the list it counts. */
function useRunLines(): Line[] {
  const t = useTheme();
  const sees = useSeesPlan();
  const plan = usePlan();
  const commitments = useCommitments();
  const o = t.m.overview;
  if (!sees) return [];
  const late = plan.data?.counts.late;
  const atRisk = commitments.data ? commitments.data.commitments.filter(isAtRisk).length : undefined;
  const lines: Line[] = [];
  if (late !== undefined) lines.push(late > 0 ? { key: 'late', label: pluralise(t.locale, o.stripLate, late), tone: 'red', href: '/plan?filter=late' } : { key: 'late', label: o.stripNoLate, tone: 'green' });
  if (atRisk !== undefined)
    lines.push(atRisk > 0 ? { key: 'risk', label: pluralise(t.locale, o.stripAtRisk, atRisk), tone: 'amber', href: '/commitments?view=list&filter=risk' } : { key: 'risk', label: o.stripNoRisk, tone: 'green' });
  return lines;
}

/** A status stone at a line's start; the line's words say what it means. */
function Stone({ tone }: { tone: Tone }) {
  const t = useTheme();
  const fill = { red: t.c.red, amber: t.c.amber, green: t.c.green }[tone];
  return <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: fill, borderWidth: tone === 'amber' ? 1 : 0, borderColor: t.c.amberEdge }} />;
}

function Home({ item }: { item: SpaceItem }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const badges = useNavBadges();
  const planLines = usePlanLines();
  const runLines = useRunLines();
  const lines = item.key === 'plan' ? planLines : item.key === 'run' ? runLines : [];
  const label = item.label(t.m);
  return (
    <View style={{ gap: space[6] }}>
      <PageHeader title={label} />
      {lines.length ? (
        <Group label={t.m.overview.statusLabel}>
          {lines.map((line) => (
            <GroupRow key={line.key} title={line.label} leading={line.tone ? <Stone tone={line.tone} /> : undefined} href={line.href as string | undefined} />
          ))}
        </Group>
      ) : null}
      <Group label={interpolate(t.m.nav.pagesIn, { space: label })} inset={ICON_INSET}>
        {item.pages.map((page) => {
          const badge = badges[page.key];
          return (
            <GroupRow
              key={page.key}
              title={page.label(t.m)}
              subtitle={page.line?.(t.m, t.locale, { approves: projectRole === 'manager' })}
              leading={<RowIcon icon={page.icon} />}
              trailing={badge ? <Badge count={badge.count} strong={badge.strong} /> : undefined}
              description={badge?.label}
              href={page.href}
            />
          );
        })}
      </Group>
    </View>
  );
}

/** /space/plan and /space/run. A space the person does not have, or one with a single page, opens where its tab would. */
export default function SpaceHome() {
  const params = useLocalSearchParams<{ space: string }>();
  const { spaces } = useNav();
  const item = spaces.find((s) => s.key === params.space);
  if (!item) return <Redirect href={LANDING} />;
  if (item.pages.length < 2) return <Redirect href={item.phoneHref as Href} />;
  return <Home item={item} />;
}
