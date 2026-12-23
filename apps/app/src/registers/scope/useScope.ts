import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { scopePageWords } from '@almodeer/i18n';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDatesView, useDeliveries } from '../../living/data';
import { useChangeLog, useRefreshMoney } from '../../money/data';
import { usePlan } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useDocuments, usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme/ThemeProvider';
import { useChecks, useDeliverables, useGaps, useLinks, useRefreshRegisters } from '../data';
import { composeEdge, composeScope } from './compose';
import type { Asker, Back, ChangesActs, ChangesSeen, ScopeActs, ScopeEdge, ScopeSeen } from './contract';

interface Wait {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** What a page waits for: nothing of it is drawn until all of it is there, and what failed is asked for again. */
const waiting = (waits: readonly Wait[], there: boolean) => ({
  failed: there ? null : (waits.find((one) => one.isError)?.error ?? null),
  retry: () => waits.filter((one) => one.isError).forEach((one) => void one.refetch()),
});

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
  const { project } = useSession();
  const { locale } = useTheme();
  const refresh = useRefreshRegisters();
  const tasks = useTaskSheet();
  const gaps = useGaps();
  const projectId = project?.id ?? '';
  const { quality, registers } = client;
  const after = async (step: Promise<unknown>) => {
    await step;
    await refresh();
  };
  const add = (deliverableId: string, check: string, criterionFactId: string | null) => quality.add.mutate({ projectId, subject: { kind: 'deliverable', factId: deliverableId }, check: check.slice(0, 600), criterionFactId });
  const taking = (added: readonly { id: string; version: number }[]): Back => () =>
    after(Promise.all(added.map(({ id, version }) => registers.setAside.mutate({ table: 'quality_check', id, version, reason: scopePageWords(locale).offer.takenBack }))));
  const linkTo = (factId: string, id: string) => registers.link.mutate({ projectId, from: { type: 'deliverable', factId }, to: { type: 'plan_task', id }, relation: 'related' });
  const unlinking = (made: readonly { id: string }[]): Back => () => after(Promise.all(made.map(({ id }) => registers.unlink.mutate({ linkId: id }))));
  const CHECK = { criteria: 'deliverable_without_criteria', openChecks: 'accepted_with_open_checks' } as const;
  const gapOf = (list: 'open' | 'dismissed', kind: 'criteria' | 'openChecks', key: string) =>
    gaps.data?.[list].find(({ check, target }) => check === CHECK[kind] && target.kind === 'deliverable' && target.key === key);
  return {
    useTest: async (test) => {
      const added = await Promise.all(test.for.map(({ id }) => add(id, test.words, test.id))).finally(refresh);
      return taking(added);
    },
    linkSuggested: async (deliverables) => {
      const made = await Promise.all(deliverables.flatMap(({ id, work }) => (work && !work.linked ? [linkTo(id, work.id)] : []))).finally(refresh);
      return unlinking(made);
    },
    link: async ({ id, work }, workId) => {
      if (work?.linkId) await registers.unlink.mutate({ linkId: work.linkId });
      const made = await linkTo(id, workId);
      await refresh();
      return unlinking([made]);
    },
    unlink: async ({ id, work }) => {
      if (work?.linkId) await registers.unlink.mutate({ linkId: work.linkId });
      await refresh();
      return async () => {
        if (work) await linkTo(id, work.id);
        await refresh();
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
  const askers = useMemo<readonly Asker[]>(() => people.data?.parties.flatMap((party) => party.people.map(({ id, name }) => ({ id, name, party: party.name }))) ?? [], [people.data]);
  const edge = useMemo(
    () => (items.data && dates.data && documents.data && (contract.data || !contractId) ? composeEdge(items.data, dates.data, documents.data.map(({ title }) => title), contract.data ?? null) : null),
    [contractId, items.data, dates.data, documents.data, contract.data],
  );
  return { edge, askers: people.data ? askers : null, waits: [items, dates, documents, people, contract] as const };
}

const NO_EDGE: ScopeEdge = { outside: [], missing: null, read: false, within: null, weighAt: null, signAt: null };

/** The same for a request's own page, which stands without it: the request says its day, and the contract's words come with it. */
export function useWeighing(enabled: boolean): { edge: ScopeEdge; askers: readonly Asker[]; waits: boolean } {
  const { edge, askers, waits } = useWeighed(enabled);
  return { edge: edge ?? NO_EDGE, askers: askers ?? [], waits: enabled && (!edge || !askers) && !waits.some((one) => one.isError) };
}

export function useChangesSeen(enabled: boolean): { seen: ChangesSeen | null; failed: unknown; retry: () => void } {
  const { project } = useSession();
  const log = useChangeLog();
  const { edge, askers, waits } = useWeighed(enabled);
  const readOnly = !!project?.archivedOn;
  const seen = useMemo(
    () => (enabled && log.data && edge && askers ? { today: log.data.today, readOnly, log: [...log.data.log].sort((a, b) => b.number - a.number), askers, edge } : null),
    [enabled, readOnly, log.data, edge, askers],
  );
  return { seen, ...waiting([log, ...waits], !!seen) };
}

export function useChangesActs(): ChangesActs {
  const { changes } = useTRPCClient();
  const { project } = useSession();
  const { locale } = useTheme();
  const refresh = useRefreshMoney();
  const projectId = project?.id ?? '';
  const after = async (step: Promise<unknown>) => {
    await step;
    await refresh();
  };
  return {
    record: async ({ words, receivedOn, origin, fromPersonId }) => {
      const { id, number } = await changes.record.mutate({ projectId, request: words, receivedOn, origin, fromPersonId, language: locale });
      await refresh();
      return { id, label: `CR${number}` };
    },
    reword: ({ id, version }, { words, receivedOn, fromPersonId }) => after(changes.edit.mutate({ id, version, request: words, receivedOn, fromPersonId })),
    setAssessBy: ({ id, version }, day) => after(changes.setAssessBy.mutate({ id, version, assessBy: day })),
    exportLink: ({ format, language }) => changes.exportLink.mutate({ projectId, format, language }),
  };
}
