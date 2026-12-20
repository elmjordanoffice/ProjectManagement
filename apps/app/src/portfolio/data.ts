/**
 * The portfolio's data (docs/closure-and-portfolio.md section 6): the list worst first with its
 * filters, which live in the page's address so a link or a reload keeps them, and a project's page,
 * both read from `portfolio.*`, which only the organisation's owners, admins and portfolio leads may.
 */
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { APPROACH_CHOICES, PROJECT_STATUSES, STAGES, type ApproachChoice, type ProjectStatus, type Stage } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';

export type PortfolioList = AppRouterOutputs['portfolio']['list'];
export type PortfolioRow = PortfolioList['rows'][number];
export type PortfolioProject = AppRouterOutputs['portfolio']['project'];

export interface PortfolioFilters {
  stage?: Stage;
  status?: ProjectStatus | 'none';
  client?: string;
  approach?: ApproachChoice;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The filters the address holds; a value the list does not know is left out. */
export function filtersOf(params: Record<string, string | string[] | undefined>): PortfolioFilters {
  const stage = one(params.stage);
  const status = one(params.status);
  const client = one(params.client);
  const approach = one(params.approach);
  return {
    ...((STAGES as readonly string[]).includes(stage ?? '') ? { stage: stage as Stage } : {}),
    ...([...PROJECT_STATUSES, 'none'] as readonly string[]).includes(status ?? '') ? { status: status as ProjectStatus | 'none' } : {},
    ...(client && client.trim() ? { client: client.trim() } : {}),
    ...((APPROACH_CHOICES as readonly string[]).includes(approach ?? '') ? { approach: approach as ApproachChoice } : {}),
  };
}

export const FILTER_KEYS = ['stage', 'status', 'client', 'approach'] as const;

export function usePortfolioFilters(): PortfolioFilters {
  return filtersOf(useLocalSearchParams<Record<string, string>>());
}

/** The list, asked only for someone the portfolio is for, so no one else's page sends a request the server refuses. */
export function usePortfolio(filters: PortfolioFilters, enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(trpc.portfolio.list.queryOptions(Object.keys(filters).length > 0 ? filters : undefined, { enabled }));
}

export function usePortfolioProject(projectId: string, enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(trpc.portfolio.project.queryOptions({ projectId }, { enabled: enabled && projectId.length > 0, retry: (count, error) => error.data?.code !== 'NOT_FOUND' && count < 2 }));
}
