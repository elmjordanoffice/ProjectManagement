/** What a manager changes of a file that is kept. Each change is kept by the server before the page shows it, and can be taken back. */
import { useMutation } from '@tanstack/react-query';
import type { ArchiveFileKind, SettableLifecycle, Stage } from '@almodeer/domain';
import { useArchiveRefresh, type ArchiveFile } from '../../archive/data';
import { useLook } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import type { Role } from '../FileFields';

export type FileChange =
  | { is: 'state'; lifecycle: SettableLifecycle }
  | { is: 'tags'; tags: string[] }
  | { is: 'sharing'; roles: Role[]; parties: string[] }
  | { is: 'details'; title: string; kind: ArchiveFileKind; datedOn: string | null; description: string | null; stage: Stage };

/** What the file is called and where it belongs, as it stands: a change of one of these sends them all. */
export const detailsOf = (f: ArchiveFile): Extract<FileChange, { is: 'details' }> => ({ is: 'details', title: f.title, kind: f.kind as ArchiveFileKind, datedOn: f.datedOn, description: f.description, stage: f.stage ?? 'initiating' });

export function useFileSteps(f: ArchiveFile) {
  const { m } = useLook();
  const archive = useTRPCClient().archive;
  const refresh = useArchiveRefresh();
  const say = useSaid();
  const did = useDid();
  const put = (version: number, to: FileChange): Promise<unknown> => {
    const at = { id: f.id, version };
    switch (to.is) {
      case 'state':
        return archive.setLifecycle.mutate({ ...at, lifecycle: to.lifecycle });
      case 'tags':
        return archive.setTags.mutate({ ...at, tags: to.tags });
      case 'sharing':
        return archive.setSharing.mutate({ ...at, roles: to.roles, parties: to.parties });
      case 'details': {
        const { is: _is, ...details } = to;
        return archive.setDetails.mutate({ ...at, ...details });
      }
    }
  };
  /** The same, made again later from the words that say what was done, on the file as it is then. */
  const later = async (to: FileChange) => {
    await put((await archive.file.query({ id: f.id })).version, to);
    await refresh();
  };
  return useMutation({
    /** `was`: the same as it stood, which takes it back. */
    mutationFn: ({ to }: { to: FileChange; was: FileChange | null; said: string }) => put(f.version, to),
    onSuccess: async (_kept, { to, was, said }) => {
      await refresh();
      if (was) say.success(said, { label: m.plan.undo, run: did(said, () => later(was), () => later(to)) });
      else say.success(said);
    },
    // Where another change came first, the page reads what it is now, for the reader to look at before they try again.
    onError: () => void refresh(),
    meta: { saysWhy: true },
  });
}
export type FileSteps = ReturnType<typeof useFileSteps>;
