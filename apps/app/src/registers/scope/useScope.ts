import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { changeLabel } from '@almodeer/domain';
import { scopePageWords } from '@almodeer/i18n';
import { useByHand } from '../../contract/byHand/useByHand';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { unanswered, waiting } from '../../lib/waiting';
import { useDatesView, useDeliveries } from '../../living/data';
import { useChangeLog, useRefreshMoney } from '../../money/data';
import { refreshFromPlan, usePlan } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useDocuments, usePeople } from '../../screens/hooks';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme/ThemeProvider';
import { useChecks, useDeliverables, useGaps, useLinks, useRefreshRegisters } from '../data';
import { composeEdge, composeScope } from './compose';
import type { Asker, Back, ChangesActs, ChangesSeen, ScopeActs, ScopeEdge, ScopeSeen } from './contract';

/** The contract's facts as they were read, with the words that prove each. For the managers. */
function useReadItems(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reading.items.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

export function useScopeSeen(enabled: boolean): { seen: ScopeSeen | null; failed: unknown; retry: () => void } {
  const { project } = useSession();
  const [deliverables, checks, gaps, items, plan, dates, deliveries, links] = [useDeliverables(), useChecks(), useGaps(), useReadItems(enabled), usePlan(), useDatesView(), useDeliveries(), useLinks()];
  const readOnly = !!project?.archivedOn;
  const seen = useMemo(
    () =>
      enabled && deliverables.data && checks.data && gaps.data && items.data && plan.data && dates.data && deliveries.data && links.data
        ? composeScope({
            readOnly,
            deliverables: deliverables.data,
            checks: checks.data,
            gaps: gaps.data,
            items: items.data,
            tasks: plan.data.tasks,
            dates: dates.data,
            deliveries: deliveries.data.deliveries,
            links: links.data.links,
          })
        : null,
    [enabled, readOnly, deliverables.data, checks.data, gaps.data, items.data, plan.data, dates.data, deliveries.data, links.data],
  );
  return { seen, ...waiting([deliverables, checks, gaps, items, plan, dates, deliveries, links], !!seen) };
}

/** What the deliverables' buttons do on the server. Each is done once the registers have been read again. */
export function useScopeActs(): ScopeActs {
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { project } = useSession();
  const { locale } = useTheme();
  const refresh = useRefreshRegisters();
  const tasks = useTaskSheet();
  const did = useDid();
  const gaps = useGaps();
  const byHand = useByHand();
  const projectId = project?.id ?? '';
  const { quality, registers } = client;
  /** Read again after a refusal too: what was refused may have been changed by somebody else. */
  const after = async (step: Promise<unknown>) => {
    await step.finally(refresh);
  };
  /** A milestone that is made here, or taken away again, stands in the Schedule too, and the deliverable is drawn from both. */
  const refreshBoth = () => Promise.all([refresh(), refreshFromPlan(qc, trpc)]);
  const add = (deliverableId: string, check: string, criterionFactId: string | null) => quality.add.mutate({ projectId, subject: { kind: 'deliverable', factId: deliverableId }, check: check.slice(0, 600), criterionFactId });
  const taking = (added: readonly { id: string; version: number }[]): Back => () =>
    after(Promise.all(added.map(({ id, version }) => registers.setAside.mutate({ table: 'quality_check', id, version, reason: scopePageWords(locale).offer.takenBack }))));
  /** `instead`: the tie that it takes the place of. */
  const linkTo = (factId: string, id: string, instead?: string | null) =>
    registers.link.mutate({ projectId, from: { type: 'deliverable', factId }, to: { type: 'plan_task', id }, relation: 'related', instead: instead ?? undefined });
  const unlinking = (made: readonly { id: string }[]): Back => () => after(Promise.all(made.map(({ id }) => registers.unlink.mutate({ linkId: id }))));
  /** A tie that is put back is a new one: what each of these has become, until the page has read it. */
  const [became] = useState(() => new Map<string, string>());
  const tieOf = ({ linkId }: { linkId: string | null }) => linkId && (became.get(linkId) ?? linkId);
  const CHECK = { criteria: 'deliverable_without_criteria', openChecks: 'accepted_with_open_checks' } as const;
  const gapOf = (list: 'open' | 'dismissed', kind: 'criteria' | 'openChecks', key: string) =>
    gaps.data?.[list].find(({ check, target }) => check === CHECK[kind] && target.kind === 'deliverable' && target.key === key);
  return {
    did,
    ...byHand,
    makeMilestone: async ({ id }) => {
      const { task } = await registers.milestoneFor.mutate({ projectId, factId: id }).finally(refreshBoth);
      // Its link goes with it.
      return async () => {
        await client.plan.deleteTasks.mutate({ projectId, tasks: [{ taskId: task.id, version: task.version }] }).finally(refreshBoth);
      };
    },
    useTest: async (test) => {
      const added = await Promise.all(test.for.map(({ id }) => add(id, test.words, test.id))).finally(refresh);
      return taking(added);
    },
    linkSuggested: async (deliverables) => {
      const made = await Promise.all(deliverables.flatMap(({ id, work }) => (work && !work.linked ? [linkTo(id, work.id)] : []))).finally(refresh);
      return unlinking(made);
    },
    link: async ({ id, work }, workId) => {
      const made = await linkTo(id, workId, work && tieOf(work)).finally(refresh);
      return work?.linkId ? () => after(linkTo(id, work.id, made.id).then((again) => became.set(made.id, again.id))) : unlinking([made]);
    },
    unlink: async ({ id, work }) => {
      const tie = work && tieOf(work);
      if (tie) await after(registers.unlink.mutate({ linkId: tie }));
      return async () => {
        if (work) await after(linkTo(id, work.id));
      };
    },
    addCheck: async ({ deliverableId, words, testId }) => {
      const added = await add(deliverableId, words, testId);
      await refresh();
      return taking([added]);
    },
    record: ({ id, version }, { status, on, evidence }) => after(quality.record.mutate({ id, version, status, checkedOn: on, evidence: { acceptanceId: null, documentId: null, note: evidence } })),
    confirmDrafts: (drafts) => after(registers.confirmAll.mutate({ table: 'quality_check', rows: drafts.map(({ id, version }) => ({ id, version })) })),
    setAsideDraft: ({ id, version }) => after(registers.setAside.mutate({ table: 'quality_check', id, version, reason: null })),
    excuse: async (kind, deliverables, reason) => {
      const items = deliverables.flatMap(({ key }) => {
        const gap = gapOf('open', kind, key);
        return gap ? [{ check: CHECK[kind], key: gap.key }] : [];
      });
      await client.gaps.dismiss.mutate({ projectId, items, reason });
      await refresh();
      return () => after(Promise.all(items.map((item) => client.gaps.reopen.mutate({ projectId, ...item }))));
    },
    unexcuse: async (kind, { key }) => {
      const gap = gapOf('dismissed', kind, key);
      if (gap) await after(client.gaps.reopen.mutate({ projectId, check: CHECK[kind], key: gap.key }));
    },
    openWork: (id) => tasks.open(id),
    exportLink: ({ format, language, externalOnly }) => client.registerPages.exportLink.mutate({ projectId, register: 'quality', format, language, externalOnly }),
  };
}

/** What a request is weighed against, and those who may have asked for it. */
function useWeighed(enabled: boolean) {
  const trpc = useTRPC();
  const [items, dates, documents, people] = [useReadItems(enabled), useDatesView(), useDocuments(), usePeople()];
  const contractId = documents.data?.find(({ kind, access }) => kind === 'contract' && access === 'content')?.id;
  const contract = useQuery(trpc.projects.document.queryOptions({ documentId: contractId ?? '' }, { enabled: enabled && !!contractId }));
  const askers = useMemo<readonly Asker[]>(() => people.data?.parties.flatMap((party) => party.people.map(({ id, name }) => ({ id, name, party: party.name, side: party.kind }))) ?? [], [people.data]);
  const edge = useMemo(
    () => (items.data && dates.data && documents.data && (contract.data || !contractId) ? composeEdge(items.data, dates.data, documents.data.map(({ title }) => title), contract.data ?? null) : null),
    [contractId, items.data, dates.data, documents.data, contract.data],
  );
  return { edge, askers: people.data ? askers : null, waits: [items, dates, documents, people, contract] as const };
}

/** The same for a request's own page, which stands without it: the request says its day, and the contract's words come with it. `edge` is null where it couldn't be read. */
export function useWeighing(enabled: boolean): { edge: ScopeEdge | null; askers: readonly Asker[]; waits: boolean } {
  const { edge, askers, waits } = useWeighed(enabled);
  return { edge, askers: askers ?? [], waits: enabled && (!edge || !askers) && unanswered(waits) };
}

export function useChangesSeen(enabled: boolean): { seen: ChangesSeen | null; failed: unknown; retry: () => void } {
  const { project } = useSession();
  const log = useChangeLog();
  const { edge, askers, waits } = useWeighed(enabled);
  const readOnly = !!project?.archivedOn;
  const projectId = project?.id;
  const seen = useMemo(
    () => (enabled && projectId && log.data && edge && askers ? { projectId, today: log.data.today, readOnly, log: [...log.data.log].sort((a, b) => b.number - a.number), askers, edge } : null),
    [enabled, projectId, readOnly, log.data, edge, askers],
  );
  return { seen, ...waiting([log, ...waits], !!seen) };
}

export function useChangesActs(): ChangesActs {
  const { changes } = useTRPCClient();
  const { project } = useSession();
  const { locale } = useTheme();
  const refresh = useRefreshMoney();
  const projectId = project?.id ?? '';
  // Refused as well: what somebody else changed meanwhile is then on the page.
  const after = (step: Promise<unknown>) => step.finally(refresh).then(() => undefined);
  return {
    record: async ({ words, receivedOn, origin, fromPersonId }) => {
      const { id, number } = await changes.record.mutate({ projectId, request: words, receivedOn, origin, fromPersonId, language: locale });
      await refresh();
      return { id, label: changeLabel(number) };
    },
    reword: ({ id, version }, { words, receivedOn, fromPersonId }) => after(changes.edit.mutate({ id, version, request: words, receivedOn, fromPersonId })),
    setAssessBy: ({ id, version }, day) => after(changes.setAssessBy.mutate({ id, version, assessBy: day })),
    exportLink: ({ format, language }) => changes.exportLink.mutate({ projectId, format, language }),
  };
}
