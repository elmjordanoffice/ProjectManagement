import type { ArchiveFileKind, SettableLifecycle, Stage } from '@almodeer/domain';
import type { ArchiveFile } from '../../archive/data';
import type { Role } from '../FileFields';

/** What the file is called and where it belongs. */
export type FileDetails = { title: string; kind: ArchiveFileKind; datedOn: string | null; description: string | null; stage: Stage };

/** One change of a file. Of its details, only those that change. */
export type FileChange =
  | { is: 'state'; lifecycle: SettableLifecycle }
  | { is: 'tags'; tags: readonly string[] }
  | { is: 'sharing'; roles: readonly Role[]; parties: readonly string[] }
  | ({ is: 'details' } & Partial<FileDetails>);

export type Said = Pick<ArchiveFile, 'title' | 'kind' | 'datedOn' | 'description' | 'stage' | 'lifecycle' | 'tags' | 'sharing'>;

export const detailsOf = (f: Said): FileDetails => ({ title: f.title, kind: f.kind as ArchiveFileKind, datedOn: f.datedOn, description: f.description, stage: f.stage ?? 'initiating' });

/** The same of them, in whatever order. */
export const alike = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Whether the file still says what this change made it say: what somebody changed since isn't taken back with it. */
export function says(f: Said, change: FileChange): boolean {
  switch (change.is) {
    case 'state':
      return f.lifecycle === change.lifecycle;
    case 'tags':
      return alike(f.tags, change.tags);
    case 'sharing':
      return !!f.sharing && alike(f.sharing.roles, change.roles) && alike(f.sharing.parties, change.parties);
    case 'details': {
      const { is: _is, ...some } = change;
      const now = detailsOf(f);
      return (Object.keys(some) as (keyof FileDetails)[]).every((key) => now[key] === some[key]);
    }
  }
}
