/** What a manager changes of a file that is kept. Each change is kept by the server before the page shows it, and can be taken back. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useArchiveRefresh, type ArchiveFile } from '../../archive/data';
import { useLook } from '../../kit';
import { asItStood } from '../../lib/asItStood';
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
  const qc = useQueryClient();
  const put = (over: ArchiveFile, version: number, to: FileChange): Promise<{ version: number }> => {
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
  /**
   * Turns a change back, and makes it again, from the words that say what was done: on the file as it is then, and only while it still
   * says what that `left`. It stands on the page so at once (`stands`), where nothing else of the file was changed since.
   */
  const turning = (at: number, stands: ReturnType<typeof asItStood>) => async (to: FileChange, left: FileChange) => {
    const now = await archive.file.query({ id: f.id });
    if (!says(now, left)) throw new UndoRefused();
    const { version } = await put(now, now.version, to);
    if (now.version === at) stands([{ id: f.id, version: (at = version) }]);
    await refresh();
  };
  return useMutation({
    /** `was`: the same as it stood, which takes it back. `version`: the one it is written over. */
    mutationFn: ({ to, version }: { to: FileChange; was: FileChange | null; version: number; said: string }) => {
      const stands = asItStood(qc, [f.id]);
      return put(f, version, to).then((kept) => turning(kept.version, stands));
    },
    onSuccess: async (later, { to, was, said }) => {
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
