/**
 * Starting a project (docs/delivery-and-agile.md section 4.2): whether the person may, what the page offers, reading the
 * contract for its details, and the requests that follow the creation. The project and its people are made in one request; each
 * invitation and each upload is then its own, so a refused file or invitation never undoes the project and is tried again alone.
 */
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orgRoleForProjectInvite } from '@almodeer/domain';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import { uploadDocument, type PickedFile } from '../lib/files';
import { orgHeaders, useTRPC, useTRPCClient } from '../lib/trpc';
import type { ContractClause, ContractDetails, FileRow } from './form';

export type NewProjectSetup = AppRouterOutputs['newProject']['setup'];
type Created = AppRouterOutputs['newProject']['create'];
type Invited = Created['people'][number] & { name: string };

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
    const response = await fetch(`${API_URL}/api/new-project/details`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders(), signal });
    return response.ok ? ((await response.json()) as ReadContract) : null;
  } catch {
    return null;
  }
}

/** The project that was started, and what followed it: who has an invitation, and what is still to be tried again. */
export interface Made {
  id: string;
  name: string;
  /** The person who started it manages it, so its people and its files went with it. */
  joined: boolean;
  invited: string[];
  notInvited: Invited[];
  uploaded: number;
  notUploaded: FileRow<PickedFile>[];
}

/** Starts the project, and tries again what didn't follow it. */
export function useStartProject() {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  return useMemo(() => {
    const invites = (projectId: string, { email, role, partyId }: Invited) =>
      client.invitations.create
        .mutate({ email: email!, orgRole: orgRoleForProjectInvite(role, false), projectId, projectRole: role, partyId: role === 'client_rep' ? partyId : undefined })
        .then(() => true, () => false);
    const uploads = async (projectId: string, { file, kind }: FileRow<PickedFile>) => (await uploadDocument(projectId, file, kind, '', { read: true })).ok;
    return {
      /** `onExists`: the project is there, whatever comes of its invitations and files. */
      start: async (input: AppRouterInputs['newProject']['create'], files: readonly FileRow<PickedFile>[], onExists: () => void): Promise<Made> => {
        const { projectId, people, joined } = await client.newProject.create.mutate(input);
        onExists();
        const made: Made = { id: projectId, name: input.name, joined, invited: [], notInvited: [], uploaded: 0, notUploaded: [] };
        for (const [i, person] of people.entries()) {
          if (!person.email) continue;
          const one = { ...person, name: input.people[i]!.name };
          if (await invites(projectId, one)) made.invited.push(one.name);
          else made.notInvited.push(one);
        }
        // Only the project's managers add its documents: someone who named another member adds none.
        for (const file of joined ? files : []) {
          if (await uploads(projectId, file)) made.uploaded += 1;
          else made.notUploaded.push(file);
        }
        await Promise.all([qc.invalidateQueries(trpc.projects.list.queryFilter()), qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.portfolio.pathFilter())]);
        // The new one can be opened only once the person's own projects hold it.
        await qc.refetchQueries(trpc.projects.list.queryFilter());
        return made;
      },
      invite: async (made: Made, person: Invited): Promise<Made> =>
        (await invites(made.id, person)) ? { ...made, invited: [...made.invited, person.name], notInvited: made.notInvited.filter((p) => p !== person) } : made,
      upload: async (made: Made, file: FileRow<PickedFile>): Promise<Made> =>
        (await uploads(made.id, file)) ? { ...made, uploaded: made.uploaded + 1, notUploaded: made.notUploaded.filter((f) => f !== file) } : made,
    };
  }, [client, qc, trpc]);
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
