/** One paper that goes out: what the server says of it for this person, and what may be done with it now. */
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import type { Locale } from '@almodeer/i18n';
import { useRefusal } from '../../contract/RulePanel';
import { useArchiveItems } from '../../archive/data';
import { useLook } from '../../kit';
import { errorCode, useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { lostOf } from '../../ui/untilHere';
import { useRefreshLiving, type ManagerPage } from '../data';

export function usePaperOut(id: string) {
  const trpc = useTRPC();
  const { project } = useSession();
  const [language, setLanguage] = useState<Locale | null>(null);
  const read = useQuery(trpc.outgoing.get.queryOptions({ projectId: project?.id ?? '', id, language: language ?? undefined }, { enabled: !!project && !!id, placeholderData: (was) => was }));
  return { read, language: language ?? read.data?.language ?? null, setLanguage };
}

export interface SignedCopy {
  /** Where one was added. */
  id: string | null;
  /** Whether there is one couldn't be asked. */
  lost: ReactNode;
}

export function useSignedCopy(id: string): SignedCopy {
  const files = useArchiveItems();
  const copy = files.data?.items.find((i) => i.type === 'file' && i.subKind === 'signed_copy' && i.linkedId === id);
  return { id: copy?.id ?? null, lost: lostOf(files) };
}

/** Who approves and marks as sent: the project manager, by name where the page may say it. */
export function useProjectManager(): string | null {
  const people = usePeople().data;
  return people?.parties.flatMap((p) => p.people).find((p) => p.projectRole === 'manager')?.name ?? null;
}

type Client = ReturnType<typeof useTRPCClient>;
type Edit = Parameters<Client['outgoing']['edit']['mutate']>[0]['patch'];
export type Shared = Parameters<Client['outgoing']['markSent']['mutate']>[0]['share'][number];

/** What can be done with the paper. Each step is read back from the server before it is done. */
export function useSteps(page: ManagerPage) {
  const { m } = useLook();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const living = useRefreshLiving();
  const refusal = useRefusal();
  const at = { id: page.id, version: page.version };
  // Documents shows the same paper with its state, and its first page.
  const refresh = () => Promise.all([living(), qc.invalidateQueries(trpc.shelf.pathFilter()), qc.invalidateQueries(trpc.archive.pathFilter())]);
  const [problem, setProblem] = useState<string | null>(null);
  const composed = async (r: { ok: true } | { ok: false; problem: keyof typeof m.payment.problems }) => {
    setProblem(r.ok ? null : m.payment.problems[r.problem]);
    if (r.ok) await refresh();
    return r.ok;
  };
  return {
    approve: useMutation({ mutationFn: () => client.outgoing.approve.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    reopen: useMutation({ mutationFn: () => client.outgoing.reopen.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    cancel: useMutation({ mutationFn: () => client.outgoing.cancel.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    again: useMutation({ mutationFn: async () => composed(await client.outgoing.composeAgain.mutate(at)), meta: { saysWhy: true } }),
    edit: useMutation({ mutationFn: async (patch: Edit) => composed(await client.outgoing.edit.mutate({ ...at, patch })), meta: { saysWhy: true } }),
    markSent: useMutation({ mutationFn: (of: { sentOn: string; share: Shared[] }) => client.outgoing.markSent.mutate({ ...at, ...of }), onSuccess: refresh, meta: { saysWhy: true } }),
    invoice: useMutation({ mutationFn: (on: string) => client.outgoing.invoiceReceived.mutate({ ...at, on }), onSuccess: refresh, meta: { saysWhy: true } }),
    paid: useMutation({ mutationFn: (on: string) => client.outgoing.outcome.mutate({ ...at, outcome: 'paid', on }), onSuccess: refresh, meta: { saysWhy: true } }),
    copy: useMutation({
      mutationFn: async (language: Locale) => {
        await Clipboard.setStringAsync((await client.outgoing.text.mutate({ id: page.id, language })).text);
      },
      meta: { saysWhy: true },
    }),
    link: (of: { format: 'docx' | 'pdf'; language: Locale }) => client.outgoing.exportLink.mutate({ id: page.id, ...of }),
    /** Why the contract doesn't give a request any more. */
    problem,
    why: (error: unknown) => refusal(error),
    copyWhy: (error: unknown) => (errorCode(error) ? refusal(error) : m.outgoing.copyFailed),
  };
}
export type Steps = ReturnType<typeof useSteps>;
