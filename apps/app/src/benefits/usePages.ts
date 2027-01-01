/** What Benefits, one benefit and importing their values read from the server, and what their buttons do there. */
import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ENTRY_LIMITS } from '@almodeer/domain';
import type { LiveBy } from '@almodeer/i18n';
import { whyNotTaken } from '../lib/readErrorText';
import { useTheme } from '../theme/ThemeProvider';
import { pickDocument } from '../lib/files';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useKeptKey } from '../lib/useKept';
import { waiting } from '../lib/waiting';
import { citedAt } from '../registers/clauseAt';
import { linksOf } from '../registers/compute';
import { useClauses, useEntries, useEntry, useGaps, useLinks, useRefreshRegisters, type Entry, type OpenGap } from '../registers/data';
import { useFinish } from '../plan/finish';
import { usePeople } from '../screens/hooks';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import { liveByOf } from './compose';
import type { Answerer, BenefitActs, BenefitInput, BenefitRow, BenefitSeen, BenefitsActs, BenefitsSeen, ImportActs, ImportSeen, RecordActs } from './contract';
import { readValuesFile, useBenefit, useBenefits, useRefreshBenefits, VALUES_FILE_TYPES, type BenefitItem } from './data';

const LACKS = 'benefit_incomplete' as const;
const isAbout =
  (id: string) =>
  ({ check, target }: Pick<OpenGap, 'check' | 'target'>) =>
    check === LACKS && target.kind === 'entry' && target.id === id;

/** Those who may answer for a benefit: our side and the sponsor's. */
const ANSWERERS: readonly string[] = ['internal', 'sponsor'];

function useAnswerers() {
  const people = usePeople();
  const { m } = useTheme();
  const { me } = useSession();
  const everyone = useMemo<readonly (Answerer & { offered: boolean })[] | null>(
    () =>
      people.data?.parties.flatMap((party) =>
        party.people.map(({ id, name, roleTitle, email, projectRole, onProject }) => ({ id, name, role: roleTitle ?? (projectRole ? m.projectRoles[projectRole] : null), party: party.name, me: !!email && email.toLowerCase() === me.user?.email.toLowerCase(), offered: onProject && ANSWERERS.includes(party.kind) })),
      ) ?? null,
    [people.data, m, me.user?.email],
  );
  return { people, everyone, answerers: useMemo(() => everyone?.filter(({ offered }) => offered) ?? [], [everyone]) };
}

/** What each benefit rests on and where its words come from, beside what its values show. */
function useRows() {
  const [links, clauses, entries] = [useLinks(), useClauses(), useEntries('benefits')];
  const rowOf = useMemo(() => {
    const refs = new Map([...(entries.data?.entries ?? []), ...(entries.data?.drafts ?? [])].map((entry) => [entry.id, entry.refs.map(({ label }) => label)]));
    return (benefit: BenefitItem): BenefitRow => ({
      ...benefit,
      restsOn: linksOf(links.data?.links ?? [], benefit.id, ({ type }, relation) => type === 'deliverable' && relation === 'depends_on').flatMap(({ end }) => (end.label ? [end.label] : [])),
      clauses: clauses.data?.clauses[benefit.id] ?? [],
      refs: refs.get(benefit.id) ?? [],
    });
  }, [links.data, clauses.data, entries.data]);
  return { rowOf, links, clauses, entries };
}

/** The day go-live is due or planned, while that is still to come. */
function useLiveBy(): (today: string) => LiveBy | null {
  const { finish } = useFinish();
  const { project } = useSession();
  // Whoever reads no forecast has the contract's date as the project keeps it.
  const contract = finish?.contract?.date ?? project?.finishesOn ?? null;
  const off = finish?.contract?.off;
  const plan = finish?.restToPlan?.on ?? null;
  return useCallback((today) => liveByOf(contract, plan, today, off), [contract, plan, off]);
}

function useImports(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.benefits.imports.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

export function useBenefitsSeen(manages: boolean): { seen: BenefitsSeen | null; failed: unknown; retry: () => void } {
  const [list, gaps, liveBy] = [useBenefits(), useGaps(), useLiveBy()];
  const { rowOf, links, clauses, entries } = useRows();
  const { people, everyone, answerers } = useAnswerers();
  const seen = useMemo(
    () =>
      list.data?.today && links.data && entries.data && (!manages || (gaps.data && clauses.data && everyone))
        ? {
            today: list.data.today,
            manages: list.data.manages,
            archivedOn: list.data.archivedOn,
            benefits: list.data.benefits.map(rowOf),
            drafts: entries.data.drafts,
            gaps: gaps.data?.open.filter(({ check, target }) => check === LACKS && target.kind === 'entry' && list.data.benefits.some(({ id }) => id === target.id)) ?? [],
            answerers,
            liveBy: liveBy(list.data.today),
          }
        : null,
    [manages, list.data, links.data, entries.data, gaps.data, clauses.data, everyone, rowOf, answerers, liveBy],
  );
  return { seen, ...waiting([list, links, entries, ...(manages ? [gaps, clauses, people] : [])], !!seen) };
}

/** Everything that reads a benefit: its values, and its place in the registers. */
function useRefresh() {
  const [benefits, registers] = [useRefreshBenefits(), useRefreshRegisters()];
  return async () => {
    await Promise.all([benefits(), registers()]);
  };
}

const entryOf = (input: BenefitInput, entry: Entry | null) => ({
  title: input.title,
  description: input.description,
  ownerPersonId: input.ownerId,
  namedPersonIds: entry?.named.map(({ id }) => id) ?? [],
  reviewOn: entry?.reviewOn ?? null,
  sharing: input.sharing,
});
const fieldsOf = ({ measure, startingValue, target, targetDate }: BenefitInput) => ({ measure, startingValue, target, targetDate });

/** What is done to a benefit the same way on its page and in the list. */
function useCommonActs() {
  const { registers, benefits, gaps } = useTRPCClient();
  const { project } = useSession();
  const refresh = useRefresh();
  const did = useDid();
  const projectId = project?.id ?? '';
  const after = async (step: Promise<unknown>) => {
    await step;
    await refresh();
  };
  const reopen: BenefitActs['ask'] = ({ key }) => after(gaps.reopen.mutate({ projectId, check: LACKS, key }));
  const record: RecordActs['record'] = ({ id }, { kind, for: on, value, from, note, why }) => {
    const input = { id, kind, for: on, value, fromWords: from, note };
    return after(why === null ? benefits.recordValue.mutate(input) : benefits.correctValue.mutate({ ...input, reason: why }));
  };
  return {
    projectId,
    did,
    after,
    record,
    reopen,
    change: (entry: Entry, input: BenefitInput, version: number) =>
      // How it is measured is written among its fields, and stays as it is.
      after(registers.correct.mutate({ entryId: entry.id, version, entry: entryOf(input, entry), fields: { ...entry.fields, ...fieldsOf(input) }, status: entry.status, closedOn: null })),
    setAside: ({ id, version }: Pick<Entry, 'id' | 'version'>, why: string | null) => after(registers.setAside.mutate({ table: 'register_entry', id, version, reason: why })),
    excuse: async ({ key }: Pick<OpenGap, 'key'>, reason: string) => {
      await after(gaps.dismiss.mutate({ projectId, items: [{ check: LACKS, key }], reason: reason.slice(0, ENTRY_LIMITS.reason) }));
      return () => reopen({ key });
    },
  };
}

export function useBenefitsActs(): BenefitsActs {
  const { registers, registerPages } = useTRPCClient();
  const { projectId, did, after, record, change, setAside, excuse } = useCommonActs();
  return {
    did,
    record,
    change,
    setAside,
    excuse,
    add: async (input) => {
      const made = await registers.create.mutate({ projectId, kind: 'benefit', entry: entryOf(input, null), fields: fieldsOf(input), tags: [] });
      await after(Promise.resolve());
      return { id: made.id, label: `B${made.number}` };
    },
    confirm: (drafts) => after(registers.confirmAll.mutate({ table: 'register_entry', rows: drafts.map(({ id, version }) => ({ id, version })) })),
    exportLink: ({ format, language, externalOnly }) => registerPages.exportLink.mutate({ projectId, register: 'benefits', format, language, externalOnly }),
  };
}

/** What the server says of a benefit that isn't there, or isn't this person's to read. */
export const notTheirs = (error: unknown): boolean => ['NOT_FOUND', 'notFound'].includes(errorCode(error) ?? '');

export function useBenefitSeen(id: string | null, manages: boolean): { seen: BenefitSeen | null; failed: unknown; retry: () => void } {
  const [page, record, gaps] = [useBenefit(id), useEntry(id), useGaps()];
  const { rowOf, links } = useRows();
  const { people, everyone, answerers } = useAnswerers();
  const letterKept = useKeptKey(`letter.benefit.${id}`);
  const liveBy = useLiveBy();
  const data = page.data;
  const { data: kept, isFetched, isError, error, refetch } = record;
  const seen = useMemo(() => {
    if (!data || !links.data || (!kept && !isFetched) || (manages && !gaps.data) || !everyone) return null;
    const benefit = rowOf(data.benefit);
    const { owner } = benefit;
    return {
      ...data,
      benefit,
      entry: kept?.entry ?? null,
      entryLost: isError && !kept && !notTheirs(error) ? { data: kept, isError, error, refetch } : null,
      written: kept?.quotes.map(citedAt) ?? [],
      owner: owner ? (everyone.find((one) => one.id === owner.id) ?? { id: owner.id, name: owner.name, role: null, party: '', me: false }) : null,
      answerers,
      gap: gaps.data?.open.find(isAbout(benefit.id)) ?? null,
      excused: gaps.data?.dismissed.find(isAbout(benefit.id)) ?? null,
      letterKept,
      liveBy: liveBy(data.today),
    };
  }, [letterKept, liveBy, data, links.data, kept, isFetched, isError, error, refetch, gaps.data, everyone, answerers, manages, rowOf]);
  return { seen, ...waiting([page, links, people, ...(manages ? [gaps] : [])], !!seen) };
}

export function useBenefitActs(): BenefitActs {
  const { benefits } = useTRPCClient();
  const { did, after, record, reopen, change, setAside, excuse } = useCommonActs();
  return {
    did,
    record,
    change,
    setAside,
    excuse,
    ask: reopen,
    setMeasure: ({ id, version }, change_) => after(benefits.setMeasure.mutate({ id, version, change: change_ })),
    judge: ({ id }, verdict, why) => after(benefits.verdict.mutate({ id, verdict, reason: why })),
  };
}

export function useImportSeen(manages: boolean): { seen: ImportSeen | null; failed: unknown; retry: () => void } {
  const [list, past] = [useBenefits(), useImports(manages)];
  const seen = useMemo(() => (list.data?.today && past.data ? { today: list.data.today, examples: list.data.benefits, past: past.data } : null), [list.data, past.data]);
  return { seen, ...waiting([list, past], !!seen) };
}

export function useImportActs(): ImportActs {
  const { benefits } = useTRPCClient();
  const { project } = useSession();
  const { m } = useTheme();
  const refresh = useRefresh();
  const did = useDid();
  const projectId = project?.id ?? '';
  return {
    did,
    choose: async () => {
      const picked = await pickDocument(VALUES_FILE_TYPES);
      if (!picked) return null;
      const sent = await readValuesFile(projectId, picked);
      if (!sent.ok) throw new Error(whyNotTaken(m, m.benefits.import.errors, sent.error, sent.refused));
      const input = { projectId, file: sent.file };
      const preview = await benefits.importPreview.query(input).catch((refused: unknown) => {
        throw new Error(whyNotTaken(m, m.benefits.import.errors, 'failed', refused));
      });
      return {
        name: sent.file.name,
        preview,
        apply: async (why) => {
          const made = await benefits.importApply.mutate({ ...input, correct: why !== null, reason: why });
          await refresh();
          return { id: made.id, kept: made.kept };
        },
      };
    },
    undo: async (id) => {
      await benefits.undoImport.mutate({ id });
      await refresh();
    },
  };
}
