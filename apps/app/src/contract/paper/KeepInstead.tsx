/** A scan can't be read, but it can be kept: it is stored and shown in the archive, and found by what someone says it is. */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { MAX_DESCRIPTION } from '@almodeer/domain';
import { contractPaperWords } from '@almodeer/i18n';
import { useArchiveRefresh } from '../../archive/data';
import { Acts, Choices, Field, Go, NotSaved, Panel, useLook, useTell, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';

const KINDS = ['correspondence', 'other'] as const;

export function KeepInstead({ id, version, onClose }: { id: string; version: number; onClose: () => void }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useArchiveRefresh();
  const w = m.archive.keep;
  const add = m.archive.add;
  const [kind, setKind] = useState<(typeof KINDS)[number]>('other');
  const [description, setDescription] = useState('');
  const said = description.trim();
  const keep = useMutation(
    trpc.archive.keepRefusedSource.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(w.keptInstead);
        onClose();
      },
    }),
  );
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.insteadTitle}
      foot={
        <>
          {keep.error ? <NotSaved error={keep.error} /> : null}
          <Acts>
            <Go waiting={keep.isPending} notYet={said ? null : contractPaperWords(locale).refused.needs} onPress={() => keep.mutate({ id, version, kind, description: said })}>
              {w.action}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Words as="note" tone="mute">
          {w.insteadNote}
        </Words>
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600">
            {add.kind}
          </Words>
          <Choices label={add.kind} choices={KINDS.map((k) => ({ id: k, words: m.archive.fileKinds[k] }))} chosen={kind} onChoose={setKind} />
        </View>
        <Field label={add.description} help={add.descriptionHint} kind="lines" value={description} onChange={(text) => setDescription(text.slice(0, MAX_DESCRIPTION))} />
      </View>
    </Panel>
  );
}
