/**
 * What Stakeholders reads, and what a person changes on it (docs/spaces-and-registers.md sections 6.3 and 6.8). The server
 * decides who reads what: the managers everything; the sponsor the people and the messages, without the ratings of our own
 * side; a team member the messages that name them.
 */
import { useCallback, useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { clauseLabel, stakeholderPageWords } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import type { OpenQuestions } from '../matters/questions';
import { useGaps, useManagesRegisters, useMessageDates, useMessages, useRefreshRegisters, useStakeholders, type Item, type OpenGap, type StakeholderRow } from '../registers/data';
import type { LogPage } from '../registers/log/useLog';
import { usePeople, useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { audiencesOf, type Audience, type NextOf } from './view';

export interface StakesRead {
  today: string;
  /** The managers read everything. */
  manages: boolean;
  /** A manager, in a project that isn't in the archive. */
  edits: boolean;
  people: readonly StakeholderRow[];
  messages: readonly Item[];
  drafts: { people: readonly StakeholderRow[]; messages: readonly Item[] };
  audiences: readonly Audience[];
  parties: LogPage['parties'];
  nextOf: NextOf;
  /** It goes out when something happens, not on a day. */
  notice: (item: Item) => boolean;
  /** Where the contract asks for it. */
  clauseOf: (item: Item) => string | null;
  /** The duty of the contract that it answers. */
  dutyOf: (item: Item) => string | null;
  /** The days it goes out on were set here. */
  dated: (item: Item) => boolean;
  /** The last day each party outside our own gave any word; null for whoever isn't told. */
  heard: ReadonlyMap<string, string | null> | null;
  /** The contract gives two rhythms for the same report, and nobody has said which one holds. */
  twoRhythms: boolean;
  duties: { id: string; words: string; clause: string | null }[];
}

export function useStakeholderWords(today: string) {
  const { locale } = useLook();
  return useMemo(() => stakeholderPageWords(locale, today), [locale, today]);
}

const asksRhythm = (read: OpenQuestions | undefined) => !!read?.questions.some((q) => q.options?.some((o) => o.id === 'two_weekly'));

export function useStakes(): { read: StakesRead | null; error: unknown; retry: () => void } {
  const { locale } = useLook();
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const manages = useManagesRegisters();
  const at = { projectId: project?.id ?? '' };
  const mine = { enabled: !!project && manages };
  const rows = useStakeholders();
  const items = useMessages();
  const dates = useMessageDates();
  const gaps = useGaps();
  const people = usePeople();
  const about = useProject();
  const rules = useQuery(trpc.reports.rules.queryOptions(at, mine));
  const words = useQuery(trpc.notHeard.lastWords.queryOptions(at, mine));
  const questions = useQuery(trpc.matters.questions.queryOptions(at, mine));
  const needed = [rows, items, people, about, ...(manages ? [dates, gaps, rules, words, questions] : [])];
  const missing = needed.find((q) => !q.data);

  const read = useMemo((): StakesRead | null => {
    if (!rows.data || !items.data || !people.data || !about.data || (manages && !(dates.data && gaps.data && rules.data && words.data && questions.data))) return null;
    const known = dates.data?.managed ? dates.data.dates : {};
    const duties = dates.data?.managed ? dates.data.obligations : [];
    const ruleOf = new Map(rules.data?.rules.map((r) => [r.itemId, r]));
    // A team member reads the messages that name them alone, so whom the plan leaves out isn't theirs to be told.
    const parties = projectRole === 'team' ? [] : people.data.parties;
    return {
      today: about.data.today,
      manages,
      edits: manages && !project?.archivedOn,
      people: rows.data.rows,
      messages: items.data.items,
      drafts: { people: rows.data.drafts, messages: items.data.drafts },
      // Whom the plan leaves out is for whoever keeps it.
      audiences: audiencesOf(items.data.items, parties, gaps.data ?? null).filter((a) => manages || a.messages.length),
      parties: people.data.parties,
      nextOf: (item) => known[item.id]?.nextOn ?? ruleOf.get(item.id)?.next ?? null,
      notice: (item) => known[item.id]?.notice ?? false,
      clauseOf: (item) => {
        const clause = duties.find((d) => d.factId === known[item.id]?.obligationFactId)?.clause;
        return clause ? clauseLabel(locale, clause) : null;
      },
      dutyOf: (item) => known[item.id]?.obligationFactId ?? null,
      dated: (item) => ruleOf.has(item.id),
      heard: words.data ? new Map(words.data.parties.map((p) => [p.id, p.on])) : null,
      twoRhythms: asksRhythm(questions.data),
      duties: duties.map((d) => ({ id: d.factId, words: d.label, clause: d.clause })),
    };
  }, [rows.data, items.data, people.data, about.data, dates.data, gaps.data, rules.data, words.data, questions.data, manages, project?.archivedOn, projectRole, locale]);

  return { read, error: read ? null : (missing?.error ?? null), retry: () => void Promise.all(needed.filter((q) => q.error).map((q) => q.refetch())) };
}

type MessageWords = AppRouterInputs['communication']['add']['item'];
type Ratings = AppRouterInputs['stakeholders']['update']['ratings'];
type Who = AppRouterInputs['stakeholders']['add']['who'];
type Assessed = Omit<AppRouterInputs['stakeholders']['assess'], 'stakeholderId'>;
export type Kept = { table: 'stakeholder' | 'communication_item'; id: string; version: number };

/** Everything a manager changes on the page. Each says beside its own button why it wasn't kept. */
export function useStakeActs() {
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const then = useCallback(<T,>(done: T) => refresh().then(() => done), [refresh]);
  const says = { meta: { saysWhy: true } } as const;
  const gapOf = ({ key }: Pick<OpenGap, 'key'>) => ({ check: 'party_not_reached' as const, key });
  return {
    plan: useMutation({ ...says, mutationFn: ({ of, item }: { of: Item | null; item: MessageWords }) => (of ? client.communication.update.mutate({ id: of.id, version: of.version, item }) : client.communication.add.mutate({ projectId, item })).then(then) }),
    place: useMutation({ ...says, mutationFn: ({ of, who, ratings }: { of: StakeholderRow | null; who: Who | null; ratings: Ratings }) => (of ? client.stakeholders.update.mutate({ id: of.id, version: of.version, ratings }) : client.stakeholders.add.mutate({ projectId, who: who!, ratings })).then(then) }),
    assess: useMutation({ ...says, mutationFn: ({ of, ...said }: Assessed & { of: StakeholderRow }) => client.stakeholders.assess.mutate({ stakeholderId: of.id, ...said }).then(then) }),
    confirm: useMutation({ ...says, mutationFn: (of: Kept) => client.registers.confirm.mutate(of).then(then) }),
    all: useMutation({
      ...says,
      mutationFn: async ({ people, messages }: StakesRead['drafts']) => {
        const rows = (of: readonly { id: string; version: number }[]) => of.map(({ id, version }) => ({ id, version }));
        if (messages.length) await client.registers.confirmAll.mutate({ table: 'communication_item', rows: rows(messages) });
        if (people.length) await client.registers.confirmAll.mutate({ table: 'stakeholder', rows: rows(people) });
        await refresh();
      },
    }),
    aside: useMutation({ ...says, mutationFn: (of: Kept & { reason: string | null }) => client.registers.setAside.mutate(of).then(then) }),
    unneeded: useMutation({ ...says, mutationFn: ({ gap, reason }: { gap: Pick<OpenGap, 'key'>; reason: string }) => client.gaps.dismiss.mutate({ projectId, items: [gapOf(gap)], reason }).then(then) }),
    needed: useMutation({ ...says, mutationFn: (gap: Pick<OpenGap, 'key'>) => client.gaps.reopen.mutate({ projectId, ...gapOf(gap) }).then(then) }),
  };
}
export type StakeActs = ReturnType<typeof useStakeActs>;
