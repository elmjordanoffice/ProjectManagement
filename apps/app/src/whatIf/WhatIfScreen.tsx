/**
 * Plan → Schedule → "What if…", /plan/what-if (docs/foresight.md sections 3 and 6): the scenarios kept
 * on the project, answered first in a sentence with the plan as it is; each with its first sentence,
 * its changes and whether it was applied; up to three chosen to compare; and a new one made. The
 * managers only: everyone else is sent to Plan, and the server refuses them anyway.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { day } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Press, Tag, Text, useToast } from '../ui';
import { CheckIcon, PlusIcon, ArrowsSplitIcon } from '../ui/icons';
import { Icon } from '../ui/Icon';
import { useRefreshWhatIf, useWhatIfList, whatIfErrorText, type ScenarioList } from './data';
import { firstSentence, listSentence } from './words';

type Row = ScenarioList['scenarios'][number];

/** A scenario's state in a line: applied, undone, worked out before the plan changed, or not applied. */
export function stateLine(t: ReturnType<typeof useTheme>, s: Pick<Row, 'state' | 'applied' | 'undone' | 'stale' | 'workedOutOn'>): string {
  const m = t.m.whatIf.states;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  if (s.state === 'applied' && s.applied) return interpolate(m.applied, { date: d(s.applied.on), name: s.applied.by ?? '' });
  if (s.state === 'undone' && s.undone) return interpolate(m.undone, { date: d(s.undone.on), name: s.undone.by ?? '' });
  if (s.stale) return interpolate(m.stale, { date: d(s.workedOutOn) });
  return m.draft;
}

function Choose({ chosen, label, onPress }: { chosen: boolean; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press role="checkbox" aria-checked={chosen} aria-label={label} onPress={onPress} ring="inner" style={{ padding: space[1] }}>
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
  const back = <PageBack label={m.backToSchedule} onPress={() => router.push('/plan/schedule' as Href)} style={{ marginBottom: space[3] }} />;
  if (list.isPending) return <PageSkeleton rows={4} />;
  if (!list.data) {
    return (
      <View>
        {back}
        <ErrorState message={whatIfErrorText(t, list.error)} onRetry={() => void list.refetch()} />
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
  return (
    <View>
      {back}
      <PageHeader
        title={m.title}
        main={full ? undefined : { label: m.list.newScenario, icon: PlusIcon, onPress: () => router.push('/plan/what-if/new' as Href) }}
      />
      <View style={{ gap: space[5] }}>
        <Text variant="title2" level={2} testID="what-if-answer">
          {listSentence(m, t.locale, data.scenarios.length, data.planAsIs)}
        </Text>
        {full && oldest ? (
          <Card tone="plain">
            <View style={{ gap: space[2] }}>
              <Text variant="footnote">{interpolate(m.list.limit, { max: data.limit, name: isolate(oldest.name) })}</Text>
              <View style={{ flexDirection: 'row' }}>
                <Button label={interpolate(m.list.removeNamed, { name: oldest.name })} variant="secondary" size="small" loading={remove.isPending} onPress={() => remove.mutate(oldest.id)} />
              </View>
            </View>
          </Card>
        ) : null}
        {data.scenarios.length === 0 ? (
          // The header carries "New scenario", the one main action; the empty state explains, and offers no second one.
          <EmptyState icon={ArrowsSplitIcon} title={m.list.emptyTitle} body={m.list.emptyBody} />
        ) : (
          <View style={{ gap: space[3] }}>
            {data.scenarios.map((s) => (
              <Card key={s.id} padding={space[4]}>
                <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }} testID="scenario-row">
                  <Choose chosen={chosen.includes(s.id)} label={interpolate(m.list.chooseNamed, { name: s.name })} onPress={() => toggle(s.id)} />
                  <View style={{ flex: 1, gap: space[1] }}>
                    <Press role="link" onPress={() => open(s.id)} aria-label={s.name}>
                      <Text variant="headline" level={3} tone="link" autoDirection>
                        {s.name}
                      </Text>
                    </Press>
                    <Text variant="footnote">{firstSentence(m, t.locale, { key: s.key, headline: s.headline, late: s.late })}</Text>
                    <Text variant="caption" tone="muted" tabular>
                      {interpolate(m.list.changesLine, { changes: pluralise(t.locale, m.phrases.changes, s.changes.length), date: day(t.locale, s.workedOutOn, 'medium') })}
                    </Text>
                  </View>
                  <Tag label={stateLine(t, s)} outline={s.state !== 'applied'} />
                </View>
              </Card>
            ))}
          </View>
        )}
        {data.scenarios.length > 0 ? (
          <View style={{ gap: space[2], alignItems: 'flex-start' }}>
            {over ? (
              <Text variant="footnote" tone="danger" role="alert">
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
