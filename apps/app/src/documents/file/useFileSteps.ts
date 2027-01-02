/** What a manager changes of a file that is kept. Each change is kept by the server before the page shows it, and can be taken back. */
import { useMutation } from '@tanstack/react-query';
import { useArchiveRefresh, type ArchiveFile } from '../../archive/data';
import { useLook } from '../../kit';
import { UndoRefused } from '../../lib/instant/turn';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import { detailsOf, says, type FileChange } from './change';

export function useFileSteps(f: ArchiveFile) {
  const { m } = useLook();
  const archive = useTRPCClient().archive;
  const refresh = useArchiveRefresh();
  const say = useSaid();
  const did = useDid();
  const put = (over: ArchiveFile, version: number, to: FileChange): Promise<unknown> => {
    const at = { id: f.id, version };
    switch (to.is) {
      case 'state':
        return archive.setLifecycle.mutate({ ...at, lifecycle: to.lifecycle });
      case 'tags':
        return archive.setTags.mutate({ ...at, tags: [...to.tags] });
      case 'sharing':
        return archive.setSharing.mutate({ ...at, roles: [...to.roles], parties: [...to.parties] });
      case 'details': {
        const { is: _is, ...some } = to;
        return archive.setDetails.mutate({ ...at, ...detailsOf(over), ...some });
      }
    }
  };
  /** Made again later from the words that say what was done, on the file as it is then: only while it still says what it `left`. */
  const later = async (to: FileChange, left: FileChange) => {
    const now = await archive.file.query({ id: f.id });
    if (!says(now, left)) throw new UndoRefused();
    await put(now, now.version, to);
    await refresh();
  };
  return useMutation({
    /** `was`: the same as it stood, which takes it back. `version`: the one it is written over. */
    mutationFn: ({ to, version }: { to: FileChange; was: FileChange | null; version: number; said: string }) => put(f, version, to),
    onSuccess: async (_kept, { to, was, said }) => {
      await refresh();
      if (was) say.success(said, { label: m.plan.undo, run: did(said, () => later(was, to), () => later(to, was)) });
      else say.success(said);
    },
    // Where another change came first, the page reads what it is now, for the reader to look at before they try again.
    onError: () => void refresh(),
    meta: { saysWhy: true },
  });
}
export type FileSteps = ReturnType<typeof useFileSteps>;
