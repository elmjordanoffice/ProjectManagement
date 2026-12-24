/**
 * Starting a project (docs/delivery-and-agile.md section 4.2): whether the person may, what the page offers, reading the
 * contract for its details, and starting it (`project.ts`).
 */
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PickedFile } from '../lib/files';
import { sendForm } from '../lib/send';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import type { ContractClause, ContractDetails, FileRow } from './form';
import { projectIn, type Made } from './project';

export type NewProjectSetup = AppRouterOutputs['newProject']['setup'];

/** Whether the person may create a project here, for the places that offer "New project" (section 4.1). */
export function useCreateAccess() {
  const trpc = useTRPC();
  return useQuery(trpc.newProject.access.queryOptions(undefined, { staleTime: 60_000 }));
}

/** What the page offers: the templates, our side's name, the members an owner or administrator may name, whether Deputy is on. */
export function useNewProjectSetup() {
  const trpc = useTRPC();
  return useQuery(trpc.newProject.setup.queryOptions());
}

/** Why a file can't be read, as the server names it. */
export type Unreadable = 'scanned' | 'password' | 'too_large' | 'too_many_pages' | 'unsupported' | 'unreadable' | 'empty';

export interface ReadContract {
  details: ContractDetails;
  /** The clauses that speak of how the work is to run. */
  ways: ContractClause[];
  refused: { name: string; reason: Unreadable }[];
}

/**
 * Reads the contract for the project's details (section 4.2), when Deputy is on: the server reads the files as they are and
 * keeps nothing; once the project exists they are uploaded and read again there. Null when it couldn't read them now.
 */
export async function readContract(files: readonly FileRow<PickedFile>[], signal: AbortSignal): Promise<ReadContract | null> {
  const form = new FormData();
  for (const { file, kind } of files) {
    if (Platform.OS === 'web' && file.file) form.append('file', file.file, file.name);
    else form.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' } as unknown as Blob);
    form.append('kind', kind);
  }
  try {
    const { ok, body } = await sendForm<ReadContract>('/api/new-project/details', form, { signal });
    return ok ? (body as ReadContract) : null;
  } catch {
    return null;
  }
}

/** Starts the project, and tries again what didn't follow it. */
export function useStartProject() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const org = useSession().org.id;
  return useMemo(() => {
    const { start, invite, upload } = projectIn(org);
    return {
      invite,
      upload,
      start: async (...asked: Parameters<typeof start>): Promise<Made> => {
        const made = await start(...asked);
        await Promise.all([qc.invalidateQueries(trpc.projects.list.queryFilter()), qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.portfolio.pathFilter())]);
        // The new one can be opened only once the person's own projects hold it.
        await qc.refetchQueries(trpc.projects.list.queryFilter());
        return made;
      },
    };
  }, [org, qc, trpc]);
}

/** How the reading of the new project's contract stands, and how many of its facts wait to be reviewed. */
export type ReadingStands = { kind: 'off' | 'unread' | 'reading' } | { kind: 'found'; count: number };

function standsOf(state: AppRouterOutputs['reading']['state'] | undefined): ReadingStands {
  if (!state) return { kind: 'reading' };
  const { ai, run, counts, documents } = state;
  if (!ai.available) return { kind: 'off' };
  if (run?.status === 'succeeded') return { kind: 'found', count: counts?.proposed ?? 0 };
  // Nothing is left to read when none of its files could be.
  return run?.status === 'failed' || (!run && documents.pending === 0 && documents.parsed === 0) ? { kind: 'unread' } : { kind: 'reading' };
}

/** The same, asked again until the reading is over. */
export function useReadingOf(made: Made): ReadingStands {
  const trpc = useTRPC();
  const { data } = useQuery(
    trpc.reading.state.queryOptions(
      { projectId: made.id },
      { enabled: made.joined && made.uploaded > 0, refetchInterval: ({ state }) => (standsOf(state.data).kind === 'reading' ? 2500 : false) },
    ),
  );
  return standsOf(data);
}
