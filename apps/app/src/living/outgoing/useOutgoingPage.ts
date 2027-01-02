/** One paper that goes out: what the server says of it for this person, and what may be done with it now. */
import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Locale } from '@almodeer/i18n';
import { useRefusal } from '../../contract/RulePanel';
import { useArchiveItems } from '../../archive/data';
import { useLook } from '../../kit';
import { useChangeOf } from '../../lib/changeOf';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { lostOf } from '../../ui/untilHere';
import { useRefreshLiving, type ManagerPage, type PaymentProblem } from '../data';

export function usePaperOut(id: string) {
  const trpc = useTRPC();
  const { project } = useSession();
  const [language, setLanguage] = useState<Locale | null>(null);
  const read = useQuery(trpc.outgoing.get.queryOptions({ projectId: project?.id ?? '', id, language: language ?? undefined }, { enabled: !!project && !!id, placeholderData: (was) => was }));
  return { read, language: language ?? read.data?.language ?? null, setLanguage };
}

/** Whoever a paper was given to has opened it: from then on it waits for them nowhere. */
export function useOpenedPaper(id: string): void {
  const trpc = useTRPC();
  const { project } = useSession();
  const projectId = project?.id;
  const { mutate } = useMutation(trpc.matters.opened.mutationOptions({ meta: { saysWhy: true, savesNothing: true } }));
  useEffect(() => {
    if (projectId) mutate({ projectId, id });
  }, [projectId, id, mutate]);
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
/** What is changed of a paper by hand, each in a place of its own: its name, the note as it is written, the note as it is taken out, and which of two sums it asks for. */
type Part = 'name' | 'note' | 'noteOut' | 'method';
export type Shared = Parameters<Client['outgoing']['markSent']['mutate']>[0]['share'][number];

/** The two days that are recorded after a request was sent. */
export type RecordedDay = 'invoice' | 'paid';

/** The contract doesn't give such a request any more. The message is the name of why. */
export class NotGiven extends Error {}

/** Why a request couldn't be drafted or changed, in a person's words. */
export function useWhyNot() {
  const { m } = useLook();
  const refusal = useRefusal();
  return (error: unknown) => (error instanceof NotGiven ? m.payment.problems[error.message as keyof typeof m.payment.problems] : refusal(error));
}

/** What can be done with the paper. Each step is read back from the server before it is done. */
export function useSteps(page: ManagerPage) {
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const living = useRefreshLiving();
  const why = useWhyNot();
  const at = { id: page.id, version: page.version };
  // Documents shows the same paper with its state, and its first page.
  const refresh = () => Promise.all([living(), qc.invalidateQueries(trpc.shelf.pathFilter()), qc.invalidateQueries(trpc.archive.pathFilter())]);
  const composed = async (r: { ok: true } | { ok: false; problem: PaymentProblem }) => {
    if (!r.ok) throw new NotGiven(r.problem);
    await refresh();
  };
  return {
    approve: useMutation({ mutationFn: () => client.outgoing.approve.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    reopen: useMutation({ mutationFn: () => client.outgoing.reopen.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    cancel: useMutation({ mutationFn: () => client.outgoing.cancel.mutate(at), onSuccess: refresh, meta: { saysWhy: true } }),
    again: useMutation({ mutationFn: async () => composed(await client.outgoing.composeAgain.mutate(at)), meta: { saysWhy: true } }),
    /** `version` is the one its words were written over; without it, the one on the page. What became of it is kept by its part. */
    edit: useChangeOf({ mutationFn: async ({ version = page.version, set }: { part: Part; set: Edit; version?: number }) => composed(await client.outgoing.edit.mutate({ id: page.id, version, patch: set })), meta: { saysWhy: true } }, ({ part }) => part),
    markSent: useMutation({ mutationFn: (of: { sentOn: string; share: Shared[] }) => client.outgoing.markSent.mutate({ ...at, ...of }), onSuccess: refresh, meta: { saysWhy: true } }),
    invoice: useMutation({ mutationFn: (on: string) => client.outgoing.invoiceReceived.mutate({ ...at, on }), onSuccess: refresh, meta: { saysWhy: true } }),
    paid: useMutation({ mutationFn: (on: string) => client.outgoing.outcome.mutate({ ...at, outcome: 'paid', on }), onSuccess: refresh, meta: { saysWhy: true } }),
    /** Another day for one of the two, or none: it hadn't come after all. */
    correct: useChangeOf({ mutationFn: (of: { which: RecordedDay; on: string | null }) => client.outgoing.correctDay.mutate({ ...at, ...of }), onSuccess: refresh, meta: { saysWhy: true } }, (of) => of.which),
    /** Its words, to copy. */
    text: useMutation({ mutationFn: async (language: Locale) => (await client.outgoing.text.mutate({ id: page.id, language })).text, meta: { saysWhy: true } }),
    link: (of: { format: 'docx' | 'pdf'; language: Locale }) => client.outgoing.exportLink.mutate({ id: page.id, ...of }),
    why,
  };
}
export type Steps = ReturnType<typeof useSteps>;
