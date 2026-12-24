/** Items nobody has yet, given to someone: which of them, and who does them. Each is given only while still nobody has it. */
import { useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Choices, Go, Loading, NotLoaded, NotSaved, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlan } from '../plan/data';
import { useSaid } from '../plan/said';
import { sprintsErrorText, useRefreshSprints, type BacklogItem } from './data';
import { Chooses, PointSquare } from './ItemRows';
import { useSave } from './useWork';

export function GivePanel({ items, projectId, w, onClose }: { items: readonly Pick<BacklogItem, 'id' | 'name' | 'estimate'>[]; projectId: string; w: SprintPageWords; onClose: () => void }) {
  const { c, m } = useLook();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const queries = useQueryClient();
  const refresh = useRefreshSprints();
  const plan = usePlan();
  const say = useSaid();
  const save = useSave();
  const [who, setWho] = useState<string | null>(null);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const g = w.give;
  const given = items.filter((i) => !left.has(i.id));
  const person = plan.data?.people.find((p) => p.id === who);
  const set = async (to: 'them' | 'nobody', personId: string) => {
    const them = [{ personId, allocation: 100 }];
    await client.plan.assignMany.mutate({ projectId, tasks: given.map((i) => ({ taskId: i.id, assignees: to === 'them' ? them : [], expected: to === 'them' ? [] : them })) });
    await queries.invalidateQueries(trpc.commitments.pathFilter());
  };
  const give = () => {
    if (!person) return;
    save.run(
      () => set('them', person.id),
      undefined,
      () => {
        onClose();
        const to = w.first('{name}', person.name);
        say.success(given.length === 1 ? w.named(g.given, given[0]!.name, { person: to }) : w.count(g.givenMany, given.length, { person: to }), {
          label: w.schedule.undo,
          run: () =>
            void set('nobody', person.id)
              .then(refresh)
              .catch((error: unknown) => say.error(sprintsErrorText({ m }, error))),
        });
      },
    );
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.count(g.title, items.length)}
      foot={
        <Go wide waiting={save.busy} notYet={!given.length ? g.which : person ? null : g.needed} onPress={give}>
          {person ? w.first(g.to, person.name) : g.go}
        </Go>
      }
    >
      <View style={{ gap: 26 }}>
        {save.error ? <NotSaved error={save.error} why={save.why} /> : null}
        <View role="list" aria-label={g.items}>
          {items.map((item) => (
            <View key={item.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, borderBottomWidth: 1, borderColor: c.hair }}>
              <PointSquare points={item.estimate} w={w} />
              <Words as="note" weight="500" record="whole" tone={left.has(item.id) ? 'mute' : 'ink'} style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
                {item.name}
              </Words>
              {items.length > 1 ? (
                <Chooses
                  on={!left.has(item.id)}
                  label={w.named(left.has(item.id) ? g.add : g.leave, item.name)}
                  onPress={() => setLeft((was) => new Set(was.has(item.id) ? [...was].filter((id) => id !== item.id) : [...was, item.id]))}
                />
              ) : null}
            </View>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <Words weight="600" heading={3}>
            {g.who}
          </Words>
          {plan.data ? (
            <Choices label={g.who} choices={plan.data.people.map((p) => ({ id: p.id, words: p.name, note: [p.roleTitle, p.partyName].filter(Boolean).join(' · ') }))} chosen={who} onChoose={setWho} />
          ) : plan.isError ? (
            <NotLoaded error={plan.error} onRetry={() => void plan.refetch()} />
          ) : (
            <Loading blocks={[{ kind: 'rows', count: 4 }]} />
          )}
        </View>
      </View>
    </Panel>
  );
}
