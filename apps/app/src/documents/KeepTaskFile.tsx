/** A task's file, kept with the project as well. It stays on its task. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { documentsPageWords, interpolate, isolate } from '@almodeer/i18n';
import { useArchiveRefresh } from '../archive/data';
import { useLook, useTell } from '../kit';
import { useTRPC } from '../lib/trpc';
import { KeepFile } from './KeepFile';
import type { Held } from './held';

export function KeepTaskFile({ file, tags, onTask, onClose }: { file: Held; tags: { project: string[]; organisation: string[] }; onTask: () => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale).keep;
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useArchiveRefresh();
  const name = file.item.fileName ?? file.name;
  // A PDF can be a scan. Its bytes say so before it is kept.
  const bytes = useQuery(trpc.archive.taskFileKind.queryOptions({ attachmentId: file.id }, { enabled: /\.pdf$/i.test(name) }));
  const keep = useMutation(
    trpc.archive.keepTaskFile.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(w.done);
        onClose();
      },
    }),
  );
  return (
    <KeepFile
      title={w.title}
      record={`task ${file.id}`}
      file={{ name, kind: 'deliverable' }}
      bytes={bytes.data?.textState}
      note={interpolate(w.note, { task: isolate(file.item.taskName ?? '') })}
      tags={tags}
      keep={(said) => keep.mutateAsync({ attachmentId: file.id, ...said })}
      busy={keep.isPending}
      error={keep.error}
      way={{ words: w.task, onPress: onTask }}
      onClose={onClose}
    />
  );
}
