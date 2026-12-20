/**
 * The Overview's one-line status strip (UX-12), under the greeting for the project's own people:
 * the key date due against planned, the stage, late tasks and the stuck commitments, each opening
 * its page. The commitments are counted and worded as the work bar counts them, late in red and at
 * risk in amber, and open exactly those (docs/design-system.md section 14.2: one word for one thing).
 * A count of zero is said plainly and opens nothing. People who do not see the plan (an
 * organisation owner or administrator with no role on the project) get the contract's date and the
 * stage alone, as the server gives them nothing more.
 */
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import type { Stage } from '@almodeer/domain';
import { formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { corner, radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { usePlan, useSeesPlan } from '../plan/data';
import { day } from '../plan/format';
import { useNav } from '../shell/nav';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, PressLink, Status, Text } from '../ui';
import { CaretRightIcon } from '../ui/icons';
import { partList, useWork } from './TodayVisuals';

type Tone = 'red' | 'amber' | 'green' | 'grey' | 'ink';

/**
 * One fact in the strip: a link when it opens a page, plain words when there is nothing to open. A
 * fact is a sentence the app writes, so it runs in the interface's direction even when it opens with
 * a task's English name on an Arabic page; the name itself is isolated inside it.
 */
function Fact({ label, tone, href, testID }: { label: string; tone?: Tone; href?: Href; testID?: string }) {
  const t = useTheme();
  const face = tone ? (
    <Status tone={tone} label={label} />
  ) : (
    <Text variant="footnote" weight="500" tabular>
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

/** A fact as a row on a phone: its stone, its words and, where it opens a page, a chevron. Its words run as `Fact`'s do. */
function PhoneFact({ label, tone, href, testID }: { label: string; tone?: Tone; href?: Href; testID: string }) {
  const t = useTheme();
  const fill = tone ? { red: t.c.red, amber: t.c.amber, green: t.c.green, grey: t.c.controlLine, ink: t.c.ink }[tone] : null;
  const face = (
    <>
      {fill ? <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: fill, borderWidth: tone === 'amber' ? 1 : 0, borderColor: t.c.amberEdge }} /> : null}
      <Text variant="body" tabular style={{ flex: 1 }}>
        {label}
      </Text>
      {href ? <Icon icon={CaretRightIcon} size={14} weight="bold" directional color={t.c.inkMuted} /> : null}
    </>
  );
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space[3], minHeight: 44, paddingHorizontal: space[4], paddingVertical: space[2] + 2 };
  return href ? (
    <PressLink href={href as string} testID={testID} ring="inner" style={({ pressed }) => [row, { backgroundColor: pressed ? t.c.fill : 'transparent' }]}>
      {face}
    </PressLink>
  ) : (
    <View testID={testID} style={row}>
      {face}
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
  const work = useWork();
  const late = plan.data?.counts.late;
  const stuck = work && work !== 'loading' ? work.state.counts : null;
  const opens = (section: string) => nav.pages.some((n) => n.key === section);

  const facts: { testID: string; label: string; tone?: Tone; href?: Href }[] = [];
  if (key) {
    // Once done, the key date reads the day it was done against its due date, never the day the Schedule planned (E132).
    const done = key.doneOn ?? null;
    facts.push({
      testID: 'status-key-date',
      label: done
        ? interpolate(o.stripKeyDone, { name: key.name, due: day(t.locale, key.deadline), done: day(t.locale, done) })
        : interpolate(o.stripKey, { name: key.name, due: day(t.locale, key.deadline), planned: day(t.locale, key.planned) }),
      tone: (done ? done > key.deadline : key.late) ? 'red' : 'green',
      href: opens('schedule') ? '/plan/schedule' : undefined,
    });
  } else if (finishesOn) facts.push({ testID: 'status-key-date', label: interpolate(o.stripContract, { date: day(t.locale, finishesOn) }) });
  facts.push({ testID: 'status-stage', label: interpolate(o.stripStage, { stage: t.m.stages[stage] }), href: opens('stages') ? '/report/stages' : undefined });
  if (sees && late !== undefined) {
    facts.push(late > 0 ? { testID: 'status-late', label: pluralise(t.locale, o.stripLate, late), tone: 'red', href: '/plan/schedule?filter=late' } : { testID: 'status-late', label: o.stripNoLate, tone: 'green' });
  }
  if (sees && stuck) {
    const { late: lateCount, atRisk } = stuck;
    facts.push(
      lateCount > 0
        ? {
            testID: 'status-commitments',
            label: atRisk > 0 ? pluralise(t.locale, o.stripLateAndRisk, lateCount, { atRisk: formatNumber(t.locale, atRisk) }) : pluralise(t.locale, o.stripLateOnly, lateCount),
            tone: 'red',
            href: atRisk > 0 ? partList('late', 'atRisk') : partList('late'),
          }
        : atRisk > 0
          ? { testID: 'status-commitments', label: pluralise(t.locale, o.stripAtRisk, atRisk), tone: 'amber', href: partList('atRisk') }
          : { testID: 'status-commitments', label: o.stripNoStuck, tone: 'green' },
    );
  }

  // On a phone the facts are the rows of an inset grouped list, as iOS lists them, rather than pills.
  if (t.layout === 'phone') {
    return (
      <View role="list" aria-label={o.statusLabel} testID="overview-status" style={{ borderRadius: radius.m, ...corner, backgroundColor: t.c.card, overflow: 'hidden' }}>
        {facts.map((f, i) => (
          <View key={f.testID} role="listitem">
            {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginStart: space[4], backgroundColor: t.c.line }} /> : null}
            <PhoneFact {...f} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View role="list" aria-label={o.statusLabel} testID="overview-status" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
      {facts.map((f) => (
        <Fact key={f.testID} {...f} />
      ))}
    </View>
  );
}
