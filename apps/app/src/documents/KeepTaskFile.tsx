/** A task's file, kept with the project as well: the same file, with a name, a state and readers of its own. It stays on its task. */
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { documentsPageWords, interpolate, isolate } from '@almodeer/i18n';
import { useArchiveRefresh } from '../archive/data';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Field, Go, NotSaved, Panel, useLook, useTell, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { KindField, ReaderFields, StateFields, TagsField, useKeptFields, WordsField } from './FileFields';
import type { Held } from './held';
import { tagsOf, tagWaits } from './tags';

export function KeepTaskFile({ file, tags, onTask, onClose }: { file: Held; tags: { project: string[]; organisation: string[] }; onTask: () => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const page = documentsPageWords(locale);
  const w = page.keep;
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useArchiveRefresh();
  const named = file.item.fileName ?? file.name;
  const picture = /\.(png|jpe?g|heic)$/i.test(named);
  const name = named.replace(/\.[a-z0-9]{2,5}$/i, '');
  const form = useKeptFields(`task ${file.id}`, picture ? 'photo' : 'deliverable', { title: name, named: name });
  const { of, put } = form;
  // A PDF can be a scan, which is found by what is said of it alone. Its bytes say so before it is kept.
  const pdf = /\.pdf$/i.test(named);
  const bytes = useQuery(trpc.archive.taskFileKind.queryOptions({ attachmentId: file.id }, { enabled: pdf }));
  const keep = useMutation(
    trpc.archive.keepTaskFile.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(w.done);
        onClose();
      },
    }),
  );
  const refused = keep.error?.message === 'descriptionNeeded';
  const needed = picture || refused || bytes.data?.textState === 'scan' || bytes.data?.textState === 'image';
  const title = of.title.trim();
  const said = of.description.trim();
  const waits = tagWaits(of);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {keep.error && !refused ? <NotSaved error={keep.error} /> : null}
          <Acts>
            <Go
              waiting={keep.isPending}
              notYet={!title ? page.add.named : needed && !said ? page.add.linesFirst : waits ? m.archive.add.errors[waits] : form.day === undefined ? m.dates.rule.errors.anchorDate : null}
              onPress={() => void keep.mutateAsync({ attachmentId: file.id, kind: of.kind, title, lifecycle: of.lifecycle, datedOn: form.day, description: said || null, tags: tagsOf(of), roles: of.roles }).then(form.letGo, () => undefined)}
            >
              {w.go}
            </Go>
            <Act small onPress={onTask}>
              {w.task}
            </Act>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Brought of={form} />
        <Words as="note" tone="mute">
          {interpolate(w.note, { task: isolate(file.item.taskName ?? '') })}
        </Words>
        <Field label={page.add.name} value={of.title} onChange={(v) => put({ title: v.slice(0, 200) })} />
        <KindField form={form} />
        <WordsField form={form} needed={needed} error={refused && !said ? m.archive.add.errors.description_needed : null} />
        <StateFields form={form} />
        <TagsField form={form} tags={tags} />
        <ReaderFields form={form} parties={[]} />
      </View>
    </Panel>
  );
}
