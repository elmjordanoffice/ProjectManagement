/**
 * Plan → "What if…", /plan/what-if (docs/foresight.md sections 3 and 6): the scenarios kept on the
 * project, answered first in a sentence with the plan as it is, its basis named beside the Schedule's
 * own key date; each with its first sentence, its changes and when it was worked out, the applied one
 * marked; up to three chosen to compare; and a new one made. With none kept, the empty state teaches
 * and offers "New scenario" under its words. The managers only: everyone else is sent to Plan, and the
 * server refuses them anyway. It is a sub-page of Plan, as the phone's back button says, so it carries
 * no back link of its own.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { detailLine, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { day, personName } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, PageHeader, Press, Tag, Text, useToast } from '../ui';
import { CheckIcon, PlusIcon, ArrowsSplitIcon } from '../ui/icons';
import { Icon } from '../ui/Icon';
import { useRefreshWhatIf, useWhatIfList, whatIfErrorText, type ScenarioList } from './data';
import { ListSkeleton } from './Skeletons';
import { firstSentence, listSentence } from './words';

type Row = ScenarioList['scenarios'][number];

/** A scenario's state in a line: applied, undone, worked out before the plan changed, or not applied. */
export function stateLine(t: ReturnType<typeof useTheme>, s: Pick<Row, 'state' | 'applied' | 'undone' | 'stale' | 'workedOutOn'>): string {
  const m = t.m.whatIf.states;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  // A person's name stays on one line, so an Arabic phone never splits "Layla Haddad" across two.
  const who = (name: string | null) => (name ? personName(t.locale, name) : '');
  if (s.state === 'applied' && s.applied) return interpolate(m.applied, { date: d(s.applied.on), name: who(s.applied.by) });
  if (s.state === 'undone' && s.undone) return interpolate(m.undone, { date: d(s.undone.on), name: who(s.undone.by) });
  if (s.stale) return interpolate(m.stale, { date: d(s.workedOutOn) });
  return m.draft;
}

/** The facts under a scenario's sentence: its changes, when it was worked out, and when it was applied or undone, and by whom. */
function factsLine(t: ReturnType<typeof useTheme>, s: Row): string {
  const m = t.m.whatIf;
  const changes = pluralise(t.locale, m.phrases.changes, s.changes.length);
  const date = day(t.locale, s.workedOutOn, 'medium');
  const worked = interpolate(s.stale && s.state !== 'applied' ? m.list.changesStale : m.list.changesLine, { changes, date });
  const state = s.state === 'applied' || s.state === 'undone' ? stateLine(t, s) : null;
  return detailLine(t.locale, [worked, state]);
}

/** A box that chooses a scenario to compare: 22 drawn, and a 44 target on a touch screen. */
function Choose({ chosen, label, onPress }: { chosen: boolean; label: string; onPress: () => void }) {
  const t = useTheme();
  const target = t.touch ? 44 : 32;
  return (
    <Press
      role="checkbox"
      aria-checked={chosen}
      aria-label={label}
      onPress={onPress}
      ring="inner"
      style={{ minWidth: target, minHeight: target, alignItems: 'center', justifyContent: 'center', marginStart: t.touch ? -space[2] : 0, marginTop: t.touch ? -space[2] : 0 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: chosen ? 0 : 1.5,
          borderColor: t.c.controlLine,
          backgroundColor: chosen ? t.c.selectionFill : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {chosen ? <Icon icon={CheckIcon} size={14} color="#FFFFFF" /> : null}
      </View>
    </Press>
  );
}

export default function WhatIfScreen() {
  const t = useTheme();
  const m = t.m.whatIf;
  const router = useRouter();
  const manages = useManagesProject();
  const list = useWhatIfList();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshWhatIf();
  const { project } = useSession();
  const [chosen, setChosen] = useState<string[]>([]);
  const remove = useMutation({
    mutationFn: (id: string) => client.whatIf.remove.mutate({ projectId: project!.id, id }),
    onSuccess: async () => {
      toast.success(m.list.removed);
      await refresh();
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });
  if (!manages) return <Redirect href={'/plan' as Href} />;
  if (list.isPending) return <ListSkeleton />;
  if (!list.data) {
    return (
      <View testID="what-if-error">
        <PageHeader title={m.title} />
        <ErrorState message={m.errors.list} notFound={t.m.whatIf.page.notFound} notAllowed={t.m.whatIf.errors.notAllowed} onRetry={() => void list.refetch()} detail={list.error?.message} />
      </View>
    );
  }
  const data = list.data;
  // An applied scenario does not count toward the limit; it can be removed from its own page.
  const full = data.kept >= data.limit;
  const oldest = data.scenarios.find((s) => s.state !== 'applied');
  const over = chosen.length > 3;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const open = (id: string) => router.push(`/plan/what-if/${id}` as Href);
  const make = () => router.push('/plan/what-if/new' as Href);
  const empty = data.scenarios.length === 0;
  // A finished project has no work left to move: its scenarios can be read, and none is made.
  const finished = data.planAsIs.finished !== null;
  return (
    <View>
      {/* With none kept, "New scenario" sits under the empty state's words instead. */}
      <PageHeader title={m.title} main={full || empty || finished ? undefined : { label: m.list.newScenario, icon: PlusIcon, onPress: make }} />
      <View style={{ gap: space[5] }}>
        <Text variant="title2" level={2} testID="what-if-answer">
          {listSentence(m, t.locale, data.scenarios.length, data.planAsIs)}
        </Text>
        {full && oldest && !finished ? (
          <Card tone="plain">
            <View style={{ gap: space[2] }}>
              <Text variant="footnote">{interpolate(m.list.limit, { max: data.limit, name: isolate(oldest.name) })}</Text>
              <View style={{ flexDirection: 'row' }}>
                <Button label={interpolate(m.list.removeNamed, { name: oldest.name })} variant="secondary" size="small" loading={remove.isPending} onPress={() => remove.mutate(oldest.id)} />
              </View>
            </View>
          </Card>
        ) : null}
        {empty ? (
          finished ? (
            <EmptyState icon={ArrowsSplitIcon} title={m.list.finishedTitle} body={m.list.finishedBody} />
          ) : (
            <EmptyState icon={ArrowsSplitIcon} title={m.list.emptyTitle} body={m.list.emptyBody} action={{ label: m.list.newScenario, onPress: make }} />
          )
        ) : (
          <View style={{ gap: space[3] }}>
            {data.scenarios.map((s) => (
              <Card key={s.id} padding={space[4]}>
                <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }} testID="scenario-row">
                  <Choose chosen={chosen.includes(s.id)} label={interpolate(m.list.chooseNamed, { name: s.name })} onPress={() => toggle(s.id)} />
                  <View style={{ flex: 1, gap: space[1] }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: space[1] }}>
                      <Press role="link" onPress={() => open(s.id)} aria-label={s.name} style={{ flexShrink: 1, minWidth: 0 }}>
                        <Text variant="headline" level={3} tone="link" autoDirection>
                          {s.name}
                        </Text>
                      </Press>
                      {/* Only an applied scenario carries a mark: it is the one that changed the plan. */}
                      {s.state === 'applied' ? <Tag label={m.states.appliedTag} /> : null}
                    </View>
                    <Text variant="footnote">{firstSentence(m, t.locale, { key: s.key, base: s.base, headline: s.headline, late: s.late })}</Text>
                    <Text variant="caption" tone="muted" tabular>
                      {factsLine(t, s)}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}
        {!empty ? (
          <View style={{ gap: space[2], alignItems: 'flex-start' }}>
            {over ? (
              <Text variant="footnote" tone="danger" role="alert" testID="compare-refused">
                {m.list.compareLimit}
              </Text>
            ) : null}
            <Button
              label={chosen.length > 0 ? interpolate(m.list.compareChosen, { count: chosen.length }) : m.list.compare}
              variant="secondary"
              disabled={chosen.length === 0 || over}
              onPress={() => router.push(`/plan/what-if/compare?ids=${chosen.join(',')}` as Href)}
            />
            {chosen.length === 0 ? (
              <Text variant="caption" tone="muted">
                {m.compare.tooFew}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
