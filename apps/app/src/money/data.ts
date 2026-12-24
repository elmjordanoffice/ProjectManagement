/**
 * The queries and shared steps of the budget, the decision log and the change log (docs/spaces-and-
 * registers.md sections 6.5, 6.6, 6.10, 9 and 10). The server decides who may read what; these hooks
 * ask only when the person's role can be answered, so nobody waits on a refusal.
 */
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, orgHeaders, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type BudgetPage = AppRouterOutputs['budget']['page'];
export type BudgetLine = BudgetPage['lines'][number];
export type BudgetCost = BudgetPage['costs'][number];
export type DecisionLog = AppRouterOutputs['decisions']['list'];
export type DecisionItem = DecisionLog['decisions'][number];
export type DecisionPage = AppRouterOutputs['decisions']['get'];
export type DecisionOptionView = DecisionPage['options'][number];
export type ChangeLog = AppRouterOutputs['changes']['list'];
export type ChangeItem = ChangeLog['log'][number];
export type ChangePage = AppRouterOutputs['changes']['get'];
export type ImportPreview = AppRouterOutputs['budget']['importPreview'];

/** The project manager and the co-manager, who keep the budget and the change log. */
export function useManagesProject(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'manager' || projectRole === 'co_manager';
}

export function useBudget() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.budget.page.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

const readOnly = (log: DecisionLog): DecisionLog => ({ ...log, canManage: false, canDecide: false });

/** The decisions the person may read; `enabled` for a role that may read some. On an archived project nobody changes one. */
export function useDecisionLog(enabled = true) {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const reads = projectRole === 'manager' || projectRole === 'co_manager' || projectRole === 'team' || projectRole === 'sponsor';
  return useQuery(trpc.decisions.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads && enabled, select: project?.archivedOn ? readOnly : undefined }));
}

export function useChangeLog() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.changes.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

/** Fetches the budget, the decision log and the change log again after a change to any of them. */
export function useRefreshMoney() {
  const trpc = useTRPC();
  const client = useQueryClient();
  return () =>
    Promise.all(
      [trpc.budget.pathFilter(), trpc.decisions.pathFilter(), trpc.changes.pathFilter(), trpc.outgoing.pathFilter(), trpc.registers.pathFilter(), trpc.deputy.pathFilter()].map((f) =>
        client.invalidateQueries(f),
      ),
    );
}

/** Why the server refused a step here, in the person's words. */
export function moneyErrorText(t: ReturnType<typeof useTheme>, error: unknown): string {
  const code = errorCode(error);
  const own = t.m.money.errors as Record<string, string>;
  if (code && code in own) return own[code]!;
  if (code && code in t.m.contractErrors) return t.m.contractErrors[code as keyof typeof t.m.contractErrors];
  if (code && code in t.m.money.budget.importErrors) return t.m.money.budget.importErrors[code as keyof typeof t.m.money.budget.importErrors];
  return saveErrorText(t, error);
}

export type FinanceRead =
  | { ok: true; file: { key: string; sha256: string; name: string }; headings: string[]; mapping: Partial<Record<'date' | 'line' | 'description' | 'amount' | 'reference', number>> }
  | { ok: false; error: 'unreadable' | 'noRows' | 'tooMany' | 'tooLarge' | 'failed' };

export const FINANCE_FILE_TYPES = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
const MAX_FINANCE_MB = 5;

/** Sends finance's file to the project's import route; the server keeps it, reads its headings and suggests a mapping. */
export async function readFinanceFile(projectId: string, picked: PickedFile): Promise<FinanceRead> {
  if (picked.size !== null && picked.size > MAX_FINANCE_MB * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/budget/import`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { error?: string } & Partial<Extract<FinanceRead, { ok: true }>>;
    if (response.ok && body.file && body.headings && body.mapping) return { ok: true, file: body.file, headings: body.headings, mapping: body.mapping };
    if (body.error === 'too_large') return { ok: false, error: 'tooLarge' };
    const known = ['unreadable', 'noRows', 'tooMany'] as const;
    return { ok: false, error: known.find((k) => k === body.error) ?? 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}
