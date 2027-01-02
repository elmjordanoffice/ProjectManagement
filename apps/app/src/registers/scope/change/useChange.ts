import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Locale } from '@almodeer/i18n';
import { useArchiveItems } from '../../../archive/data';
import { WORKING_POLL_MS } from '../../../commitments/data';
import { useTRPC, useTRPCClient } from '../../../lib/trpc';
import { useRefreshMoney } from '../../../money/data';
import { useRefreshSprints } from '../../../sprints/data';
import { useSession } from '../../../state/session';
import { useTheme } from '../../../theme/ThemeProvider';
import { useWeighing } from '../useScope';
import type { ChangeActs, ChangeSeen } from './contract';

/** One request with everything its page shows, and what its buttons do. While Deputy is reading it the page asks again. */
export function useChange(id: string, enabled: boolean): { seen: ChangeSeen | null; acts: ChangeActs | null; failed: unknown; retry: () => void } {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const { project } = useSession();
  const { locale } = useTheme();
  const projectId = project?.id ?? '';
  const [asked, setAsked] = useState<Locale | undefined>(undefined);
  const page = useQuery(
    trpc.changes.get.queryOptions(
      { projectId, id, language: asked },
      { enabled: enabled && !!project && !!id, placeholderData: (was) => was, refetchInterval: ({ state }) => (state.data?.deputy.running ? WORKING_POLL_MS : false) },
    ),
  );
  const weighing = useWeighing(enabled);
  const files = useArchiveItems();
  const backlog = useQuery(trpc.backlog.requestState.queryOptions({ projectId, requestId: id }, { enabled: enabled && !!project && !!id }));
  const status = page.data?.request.status;
  const { refetch } = backlog;
  // Whether it can join the backlog follows from the answer it was given, and from its signature.
  useEffect(() => {
    if (status) void refetch();
  }, [status, refetch]);
  const [refreshMoney, refreshSprints] = [useRefreshMoney(), useRefreshSprints()];
  const data = page.data;
  if (!data || weighing.waits) return { seen: null, acts: null, failed: data ? null : page.error, retry: () => void page.refetch() };

  const { request, document } = data;
  const signed = document ? files.data?.items.find((file) => file.type === 'file' && file.subKind === 'signed_copy' && file.linkedId === document.id) : undefined;
  const joined = backlog.data?.offered ? { canAdd: (backlog.data.inScope || (backlog.data.signed && !!data.request.parts)) && !backlog.data.added, added: backlog.data.added } : null;
  // Refused as well: what somebody else changed meanwhile is then on the page.
  const after = (step: Promise<unknown>) => step.finally(refreshMoney).then(() => undefined);
  const paper = () => ({ id: document!.id, version: document!.version });
  const language = asked ?? document?.language ?? locale;
  const decision = data.decisions.find((one) => one.id === data.currentDecisionId);
  const { changes, decisions } = client;
  return {
    failed: null,
    retry: () => {},
    seen: {
      page: data,
      readOnly: !!project?.archivedOn,
      edge: weighing.edge,
      askers: weighing.askers,
      language,
      backlog: joined && (joined.canAdd || joined.added) ? joined : null,
      signed: { fileId: signed?.id ?? null, canAttach: document?.outcome === 'signed' && !!files.data?.manages && !files.data.archived },
    },
    acts: {
      reword: (version, { words, receivedOn, fromPersonId }) => after(changes.edit.mutate({ id: request.id, version, request: words, receivedOn, fromPersonId })),
      setAssessBy: (day) => after(changes.setAssessBy.mutate({ id: request.id, version: request.version, assessBy: day })),
      askDeputy: () => after(changes.askDeputy.mutate({ id: request.id, language: locale })),
      answer: (optionId, reason) => after(decisions.decide.mutate({ id: decision!.id, version: decision!.version, optionId, reason, agreedWith: [], lookBackOn: null, language: locale })),
      answerAgain: () => after(changes.decideAgain.mutate({ id: request.id, language: locale })),
      toBacklog: async () => {
        await client.backlog.requestToBacklog.mutate({ projectId, requestId: request.id });
        await Promise.all([refreshSprints(), refreshMoney(), backlog.refetch()]);
      },
      compose: () => after(changes.composeDocument.mutate({ id: request.id, language: locale })),
      write: (version, input) => after(changes.editDocument.mutate({ id: document!.id, version, ...input })),
      approve: () => after(changes.approve.mutate(paper())),
      reopen: () => after(changes.reopen.mutate(paper())),
      cancel: () => after(changes.cancel.mutate(paper())),
      sent: ({ on, share }) => after(changes.markSent.mutate({ ...paper(), sentOn: on, share: [...share] })),
      ended: ({ outcome, on }) => after(changes.outcome.mutate({ ...paper(), outcome, on })),
      file: ({ format, language: of }) => changes.documentLink.mutate({ id: document!.id, format: format === 'pdf' ? 'pdf' : 'docx', language: of }),
      text: async () => (await changes.documentText.mutate({ id: document!.id, language })).text,
      carry: (part, as) => after(changes.carry.mutate({ projectId, id: request.id, part, as })),
      read: setAsked,
    },
  };
}
