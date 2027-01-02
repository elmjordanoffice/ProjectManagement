/**
 * What People reads, and what a manager changes on it (docs/spaces-and-registers.md sections 3.3 and 6.1). The
 * server decides who reads what: everyone the people of the parties they see; whoever invites the open invitations; the
 * managers everybody's weeks; the managers, the team and the sponsor who does what.
 */
import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { interpolate, pluralise, teamPageWords, type TeamPageWords } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import type { Person } from '../kit';
import { useLook } from '../kit';
import { useChangeOf } from '../lib/changeOf';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { refreshFromPlan } from '../plan/refresh';
import { useRefreshRegisters } from '../registers/data';
import { sideOf } from '../registers/log/who';
import { usePeople, useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import type { Workload } from '../tasks/weeks';
import { initialsOf } from '../ui/initials';
import type { Duty, Expired, Invitation, Member, Party } from './view';

export function useTeamWords(today: string) {
  const { locale } = useLook();
  return useMemo(() => teamPageWords(locale, today), [locale, today]);
}

export interface TeamRead {
  today: string;
  /** The reader's own address: which of the people they are. */
  me: string;
  /** Reads the project from outside: whether our people can sign in isn't theirs to be told. */
  guest: boolean;
  invites: boolean;
  manages: boolean;
  /** A manager of a project that isn't archived, where alone anything can be changed. */
  edits: boolean;
  /** Sees the plan, and with it each outside party's own page. */
  sees: boolean;
  parties: readonly Party[];
  /** The open ones, or `null` where they couldn't be read: then nobody is said to have none. */
  invitations: readonly Invitation[] | null;
  /** Those that ran out unused. */
  expired: readonly Expired[];
  /** The eight weeks ahead of everyone on our side, for the managers. */
  weeks: Workload | null;
  plan: PlanSnapshot | null;
}

/** What stands beside the people and couldn't be read, with the way to ask for it again. */
export interface TeamMissed {
  invitations: Missed | null;
  weeks: Missed | null;
}
type Missed = { error: unknown; retry: () => void };
const missed = (of: { data: unknown; error: unknown; refetch: () => Promise<unknown> }): Missed | null => (of.error && !of.data ? { error: of.error, retry: () => void of.refetch() } : null);

export const EIGHT = 8;

/** The open invitations, for whoever may invite: nobody on an archived project. */
export function useInvitations() {
  const trpc = useTRPC();
  const { project } = useSession();
  const about = useProject();
  return useQuery(trpc.invitations.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && !project.archivedOn && !!about.data?.can.invite }));
}

/** The ones that ran out unused, for the same people. */
export function useExpired() {
  const trpc = useTRPC();
  const { project } = useSession();
  const about = useProject();
  return useQuery(trpc.invitations.expired.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && !project.archivedOn && !!about.data?.can.invite }));
}

/** `ahead`: with the weeks ahead of our own people, which People alone draws. */
export function useTeam({ ahead = true }: { ahead?: boolean } = {}): { read: TeamRead | null; missing: TeamMissed; error: unknown; retry: () => void } {
  const trpc = useTRPC();
  const { project, me, orgRole } = useSession();
  const sees = useSeesPlan();
  const people = usePeople();
  const about = useProject();
  const invitations = useInvitations();
  const expired = useExpired();
  const manages = !!about.data?.can.manage;
  const counts = manages && ahead;
  const plan = usePlan(counts);
  const weeks = useQuery(trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from: plan.data?.today, weeks: EIGHT }, { enabled: counts && !!plan.data }));
  const live = !project?.archivedOn;
  const invites = !!about.data?.can.invite && live;
  // What stands in the rows comes before they are drawn, so that nothing moves under the reader.
  const waits = (invites && (invitations.isPending || expired.isPending)) || (counts && sees && (plan.isPending || (!!plan.data && weeks.isPending)));
  const read = useMemo(
    (): TeamRead | null =>
      people.data && about.data && !waits
        ? {
            today: about.data.today,
            me: me.user.email,
            guest: orgRole === 'guest',
            invites,
            manages,
            edits: manages && live,
            sees,
            parties: people.data.parties,
            invitations: invitations.data ?? (invites ? null : []),
            expired: expired.data ?? [],
            weeks: weeks.data ?? null,
            plan: plan.data ?? null,
          }
        : null,
    [people.data, about.data, waits, me.user.email, orgRole, invites, manages, live, sees, invitations.data, expired.data, weeks.data, plan.data],
  );
  const failed = [people, about].filter((q) => q.error);
  const missing = { invitations: missed(invitations), weeks: counts ? (missed(plan) ?? missed(weeks)) : null };
  return { read, missing, error: read ? null : (failed[0]?.error ?? null), retry: () => void Promise.all(failed.map((q) => q.refetch())) };
}

/** Someone as the drawings take them: ink for the reader, a colour for another company. */
export const faceOf = (of: Pick<Member, 'name' | 'email'>, kind: Party['kind'], me: string): Person => ({ name: of.name, initials: initialsOf(of.name), side: of.email === me ? 'you' : sideOf(kind) });

/** Which side a party is on, as the reader stands to it. */
export function sideWords(w: TeamPageWords, party: Party, parties: readonly Party[], guest: boolean): string {
  if (guest && party.kind !== 'sponsor') return party.kind === 'internal' ? w.guestSides.internal : w.guestSides.own;
  const several = parties.filter((p) => p.kind === party.kind).length > 1;
  return several && (party.kind === 'vendor' || party.kind === 'partner') ? w.others[party.kind] : w.sides[party.kind];
}

/** Opens a message to somebody in the reader's own mail. Almodeer sends nothing itself. */
export const mailTo = (email: string, mail?: { subject: string; body: string }) => `mailto:${email}${mail ? `?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body.replaceAll('\n', '\r\n'))}` : ''}`;

type Change = { personId: string; letter: AppRouterInputs['matrix']['setLetter']['letter']; was: AppRouterInputs['matrix']['setLetter']['letter'] };
type DraftRow = { id: string; version: number };

/** Everything a manager changes about who does what. Each says beside its own button why it wasn't kept. */
export function useDutyActs() {
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const then = useCallback(<T,>(done: T) => refresh().then(() => done), [refresh]);
  const says = { meta: { saysWhy: true } } as const;
  const table = 'raci_assignment' as const;
  const check = 'no_accountable' as const;
  return {
    give: useMutation({
      ...says,
      mutationFn: async ({ of, changes }: { of: Duty; changes: readonly Change[] }) => {
        // One after another: a part somebody gives up goes before the one who takes it.
        for (const { personId, letter } of changes) await client.matrix.setLetter.mutate({ projectId, subject: of.subject!, personId, letter });
        await refresh();
      },
    }),
    /** That nobody is needed for a duty, with why; with null for a reason, that somebody is after all. */
    unneeded: useChangeOf(
      {
        ...says,
        mutationFn: async ({ key, reason }: { key: string; reason: string | null }) => {
          await (reason === null ? client.gaps.reopen.mutate({ projectId, check, key }) : client.gaps.dismiss.mutate({ projectId, items: [{ check, key }], reason }));
          await refresh();
        },
      },
      ({ key }) => key,
    ),
    confirm: useChangeOf({ ...says, mutationFn: ({ id, version }: DraftRow) => client.registers.confirm.mutate({ table, id, version }).then(then) }, ({ id }) => id),
    all: useMutation({ ...says, mutationFn: (rows: readonly DraftRow[]) => client.registers.confirmAll.mutate({ table, rows: rows.map(({ id, version }) => ({ id, version })) }).then(then) }),
    aside: useChangeOf({ ...says, mutationFn: ({ id, version, reason }: DraftRow & { reason: string | null }) => client.registers.setAside.mutate({ table, id, version, reason }).then(then) }, ({ id }) => id),
  };
}
export type DutyActs = ReturnType<typeof useDutyActs>;

/** What a manager changes of who is on the project. Each says beside its own button why it wasn't kept. */
export function useCrewActs() {
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const says = { meta: { saysWhy: true } } as const;
  const then = <T,>(done: T) => refreshFromPlan(qc, trpc).then(() => done);
  return {
    add: useMutation({ ...says, mutationFn: (of: AppRouterInputs['team']['add']) => client.team.add.mutate(of).then(then) }),
    takeBack: useMutation({ ...says, mutationFn: (of: AppRouterInputs['team']['takeBack']) => client.team.takeBack.mutate(of).then(then) }),
    takeOff: useMutation({ ...says, mutationFn: (of: AppRouterInputs['team']['takeOff']) => client.team.takeOff.mutate(of).then(then) }),
    correct: useMutation({ ...says, mutationFn: (of: AppRouterInputs['team']['correct']) => client.team.correct.mutate(of).then(then) }),
    rename: useMutation({ ...says, mutationFn: (of: AppRouterInputs['team']['correctCompany']) => client.team.correctCompany.mutate(of).then(then) }),
  };
}

/** Making an invitation, saying that its link was handed on, and withdrawing it. */
export function useInviteActs() {
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const says = { meta: { saysWhy: true } } as const;
  const then = <T,>(done: T) => Promise.all([trpc.invitations.list, trpc.invitations.expired].map((of) => qc.invalidateQueries(of.queryFilter()))).then(() => done);
  return {
    make: useMutation({ ...says, mutationFn: (input: AppRouterInputs['invitations']['create']) => client.invitations.create.mutate(input).then(then) }),
    handed: useMutation({ ...says, mutationFn: (id: string) => client.invitations.handed.mutate({ id }).then(then) }),
    withdraw: useMutation({ ...says, mutationFn: (id: string) => client.invitations.revoke.mutate({ id }).then(then) }),
  };
}

/** "Our side, 8 people". */
export const peopleOn = (locale: Parameters<typeof pluralise>[0], w: TeamPageWords, side: string, n: number) => interpolate(w.side, { side, people: pluralise(locale, w.people, n) });
