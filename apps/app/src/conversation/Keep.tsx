import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { documentsPageWords } from '@almodeer/i18n';
import { useArchiveItems } from '../archive/data';
import { KeepFile } from '../documents/KeepFile';
import { Act, Acts, Loading, Panel, PickField, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import type { Said } from './hold';
import { useTalk } from './talk';

/** "Keep in the archive": a file that was sent here, as a file of the project too, which stays if the message goes. One that is there already is opened from here instead. */
export function Keep({ files, onClose }: { files: Said['files']; onClose: () => void }) {
  const { locale } = useLook();
  const { w, acts } = useTalk();
  const trpc = useTRPC();
  const [chosen, setChosen] = useState(files[0]!.id);
  const file = files.find((f) => f.id === chosen) ?? files[0]!;
  const read = useQuery(trpc.conversation.fileText.queryOptions({ fileId: file.id }));
  const all = useArchiveItems().data;
  const keep = useMutation(
    trpc.conversation.keepFile.mutationOptions({
      onSuccess: async () => {
        await acts.reread();
        onClose();
        acts.said(w.conversation.files.kept);
      },
    }),
  );
  const { keep: title, keepHelp, alreadyKept } = w.conversation.files;
  const which =
    files.length > 1 ? (
      <PickField
        label={w.files.which}
        groups={[files.map((f) => ({ id: f.id, words: f.name, record: true }))]}
        chosen={file.id}
        onChoose={(id) => {
          setChosen(id);
          keep.reset();
        }}
      />
    ) : null;
  const there = read.data?.keptAs;
  // It is asked first whether it is there already: nobody fills in what is refused in the end.
  if (there || read.isPending) {
    return (
      <Panel open fills onClose={onClose} title={title}>
        <View style={{ gap: 24 }}>
          {which}
          {there ? (
            <View>
              <Words>{alreadyKept}</Words>
              <Acts>
                <Act href={`/plan/documents/${there}`} before={onClose}>
                  {documentsPageWords(locale).add.open}
                </Act>
              </Acts>
            </View>
          ) : (
            <Loading blocks={[{ kind: 'rows', count: 4 }]} />
          )}
        </View>
      </Panel>
    );
  }
  return (
    <KeepFile
      title={title}
      record={`talk ${file.id}`}
      file={{ name: file.name, kind: 'other' }}
      bytes={read.data?.textState}
      note={keepHelp}
      tags={{ project: [...new Set(all?.items.flatMap((i) => i.tags))], organisation: all?.orgTags ?? [] }}
      keep={(said) => keep.mutateAsync({ fileId: file.id, ...said })}
      busy={keep.isPending}
      error={keep.error}
      why={acts.refusal(keep.error).why}
      over={which}
      onClose={onClose}
    />
  );
}
