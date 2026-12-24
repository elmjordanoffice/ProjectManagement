/** Names the product owner where the page says there is none: whose answer finished work waits for. The project manager's alone. */
import { useState } from 'react';
import { View } from 'react-native';
import type { SprintPageWords } from '@almodeer/i18n';
import { useApproach, useRefreshApproach } from '../approach/data';
import { useLook } from '../kit/look';
import { Choices, Go, Loading, NotLoaded, NotSaved, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { sprintsErrorText, useRefreshSprints } from './data';
import { useSave } from './useWork';

const refused: typeof sprintsErrorText = (t, error) => (errorCode(error) === 'productOwner' ? t.m.projects.settings.refused.productOwner : sprintsErrorText(t, error));

export function OwnerPanel({ projectId, w, onClose }: { projectId: string; w: SprintPageWords; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const approach = useApproach();
  const refresh = useRefreshApproach();
  const refreshSprints = useRefreshSprints();
  const say = useSaid();
  const save = useSave(refused);
  const [who, setWho] = useState<string | null>(null);
  const o = w.owner;
  const setup = approach.data?.setup;
  // Somebody of the client's can be it only while the client takes part (docs/delivery-and-agile.md section 13).
  const people = (approach.data?.candidates?.productOwner ?? []).filter((p) => !p.client || setup?.clientPart === 'with_client');
  const person = people.find((p) => p.id === who);
  const set = async (version: number, productOwnerId: string | null): Promise<number> => {
    const { sprintWeeks, estimates, clientPart, teamLead } = setup!;
    const saved = await client.approach.setup.mutate({ projectId, version, sprintWeeks, estimates, clientPart, productOwnerId, teamLeadId: teamLead?.id ?? null });
    await refresh();
    return saved.version;
  };
  const name = () => {
    if (!setup || !person) return;
    let version = setup.version;
    save.run(
      async () => {
        version = await set(setup.version, person.id);
      },
      undefined,
      () => {
        onClose();
        say.success(w.person(o.named, person.name), {
          label: w.schedule.undo,
          run: () =>
            void set(version, null)
              .then(refreshSprints)
              .catch((error: unknown) => say.error(refused({ m }, error))),
        });
      },
    );
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.waiting.name}
      foot={
        <>
          {save.error ? <NotSaved error={save.error} why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={person ? null : o.needed} onPress={name}>
            {person ? w.first(o.go, person.name) : w.waiting.name}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Words tone="mute">{m.agile.settings.productOwnerLine}</Words>
        {setup ? (
          <Choices label={w.waiting.name} choices={people.map((p) => ({ id: p.id, words: p.name, note: p.client ? o.client : undefined }))} chosen={who} onChoose={setWho} />
        ) : approach.isError ? (
          <NotLoaded error={approach.error} onRetry={() => void approach.refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: 4 }]} />
        )}
      </View>
    </Panel>
  );
}
