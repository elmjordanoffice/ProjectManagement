/**
 * Starting a project (docs/delivery-and-agile.md section 4.2): whether the person may, what the page offers, sending its
 * contract, and starting it (`project.ts`).
 */
import { Platform } from 'react-native';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { answerOf, inItsList, saysOf, useAnswered, type SaysDate } from '../contract/OpenDates';
import { ways } from '../kit/ways';
import { dropFetch } from '../lib/freshen';
import { sendForm } from '../lib/send';
import { errorCode, openOrg, useTRPC } from '../lib/trpc';
import { NEW_PROJECT } from '../shell/navOrder';
import { useSession } from '../state/session';
import { dayNow } from './dayNow';
import type { KeptContract } from './kept';
import { startIn, type Made } from './project';
import type { Sends } from './rising';

export type NewProjectSetup = AppRouterOutputs['newProject']['setup'];

/** An answer about starting a project with the day it is for the person, which is the one that all of its pages say. */
function useWithItsDay(): <T extends { today: string }>(said: T, key: QueryKey) => T {
  const qc = useQueryClient();
  return (said, key) => ({ ...said, today: dayNow(said.today, qc.getQueryState(key)?.dataUpdatedAt ?? Date.now()) });
}

/** Whether the person may create a project here, for the places that offer "New project" (section 4.1). */
export function useCreateAccess() {
  const trpc = useTRPC();
  const withItsDay = useWithItsDay();
  return useQuery(trpc.newProject.access.queryOptions(undefined, { staleTime: 60_000, select: (said) => withItsDay(said, trpc.newProject.access.queryKey()) }));
}

/** The page that starts a project, and what it offers, are there before anybody goes on to it from a page whose one action leads there. */
export function useNewProjectAhead(): void {
  const trpc = useTRPC();
  const qc = useQueryClient();
  useEffect(() => {
    ways.near(NEW_PROJECT, 'rests');
    void qc.prefetchQuery(trpc.newProject.setup.queryOptions());
  }, [trpc, qc]);
}

/** What the page offers: the templates, our side's name, the members an owner or administrator may name, whether Deputy is on. */
export function useNewProjectSetup() {
  const trpc = useTRPC();
  const withItsDay = useWithItsDay();
  return useQuery(trpc.newProject.setup.queryOptions(undefined, { select: (said) => withItsDay(said, trpc.newProject.setup.queryKey()) }));
}

/** Why a file can't be read, as the server names it. */
export type Unreadable = 'scanned' | 'password' | 'too_large' | 'too_many_pages' | 'unsupported' | 'unreadable' | 'empty';

/** Why the server couldn't take a file that has arrived. */
const NOT_READ: ReadonlySet<string> = new Set<Unreadable>(['scanned', 'password', 'too_large', 'too_many_pages', 'unsupported', 'unreadable', 'empty']);

/**
 * Sends a file of the contract to where the server keeps it for the person who chose it, and nobody else (`newProject/kept.ts`). It is read
 * there at once, by code, so the answer holds its dates. All of it belongs to the organisation it was chosen in. Where another
 * window was first the file isn't added, and the answer holds what is there.
 */
export const sendsTo =
  (org: string): Sends =>
  async ({ file, kind }, onSent, signal) => {
    const form = new FormData();
    if (Platform.OS === 'web' && file.file) form.append('file', file.file, file.name);
    // React Native's FormData reads a file part from a URI.
    else form.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' } as unknown as Blob);
    form.append('kind', kind);
    const { ok, body } = await sendForm<KeptContract & { kept: KeptContract | null }>('/api/new-project/files', form, { org, signal, onSent });
    if (ok) return { kept: body as KeptContract, added: true };
    if (body.error === 'another') return { kept: body.kept ?? null, added: false };
    return body.error && NOT_READ.has(body.error) ? { refused: body.error as Unreadable } : { failed: true };
  };

/** The kept contract as the server has just said it is, where the organisation it belongs to is still the one open. */
export function useKeeps(): (kept: KeptContract | null) => void {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const org = useSession().org.id;
  return (kept) => {
    if (openOrg() !== org) return;
    // The page opens as its first file goes up, so its own question may still be on its way: "nothing yet" would come after this.
    dropFetch(qc, trpc.newProject.kept.queryKey());
    qc.setQueryData(trpc.newProject.kept.queryKey(), kept);
    // What else it says, its day among it, is as old as it was.
    const access = trpc.newProject.access.queryKey();
    qc.setQueryData(access, (was) => was && { ...was, contractWaits: !!kept }, { updatedAt: qc.getQueryState(access)?.dataUpdatedAt });
  };
}

/** Says what a date of the kept contract is that its words leave open. The server answers with all that it says then. */
export function useSaysKeptDate(): SaysDate {
  const trpc = useTRPC();
  const keeps = useKeeps();
  const qc = useQueryClient();
  const answered = useAnswered();
  const [asked, setAsked] = useState<SaysDate['busy']>(null);
  const say = useMutation(trpc.newProject.sayDate.mutationOptions({ onSuccess: keeps }));
  return saysOf(
    (date, on, at = inItsList(on)) => {
      const was = qc.getQueryData(trpc.newProject.kept.queryKey());
      setAsked({ written: date.written, on });
      say.mutate(answerOf(date, on), { onSuccess: (now) => now && answered(was, now, at) });
    },
    asked,
    say.isPending,
    say.error,
  );
}

/** Starts the project, and has it among the person's own before anybody opens it. */
export function useStartProject(): (input: Parameters<typeof startIn>[1]) => Promise<Made> {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const org = useSession().org.id;
  const keeps = useKeeps();
  return async (input) => {
    try {
      const made = await startIn(org, input);
      keeps(null);
      await Promise.all([qc.invalidateQueries(trpc.projects.list.queryFilter()), qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.portfolio.pathFilter())]);
      // The new one can be opened only once the person's own projects hold it.
      await qc.refetchQueries(trpc.projects.list.queryFilter());
      return made;
    } catch (error) {
      // What the page shows is no longer what the server has.
      if (errorCode(error) === 'filesChanged' && openOrg() === org) await qc.refetchQueries(trpc.newProject.kept.queryFilter());
      throw error;
    }
  };
}
