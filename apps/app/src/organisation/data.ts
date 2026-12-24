/** What the organisation's own pages read and change, and what the server's refusals mean there. */
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { OrgRole } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { errorCode, useTRPC } from '../lib/trpc';

export type People = AppRouterOutputs['organisation']['members'];
export type Someone = People['members'][number];
export type Waiting = People['invitations'][number];
export type GivenRole = Exclude<OrgRole, 'guest'>;

/** The roles someone is invited with. Another owner makes them an owner afterwards. */
export const INVITED_AS = ['member', 'portfolio_lead', 'admin'] as const;
export const ROLES: readonly GivenRole[] = ['member', 'portfolio_lead', 'admin', 'owner'];

/** Reads the area's pages again, and what a new project asks, once one of them has changed. */
export function useAreaRefresh(): () => Promise<unknown> {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return useCallback(() => Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter())]), [qc, trpc]);
}

/** Why a change to someone's place in the organisation was refused, where the page has words for it. */
export function useRefusal(): (error: unknown) => string | undefined {
  const { ownerOnly, ...known } = useLook().m.projects.organisation.memberList.refused;
  const words: Readonly<Record<string, string>> = { ...known, notAllowed: ownerOnly };
  return (error) => words[errorCode(error) ?? ''];
}
