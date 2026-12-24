import { useMemo } from 'react';
import { pickDocument } from '../../lib/files';
import { useTRPCClient } from '../../lib/trpc';
import { useFinish } from '../../plan/finish';
import { useProject } from '../../screens/hooks';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useBudgetSummary } from '../../status/data';
import { FINANCE_FILE_TYPES, readFinanceFile, useBudget, useRefreshMoney } from '../data';
import type { BudgetActs, BudgetSeen } from './contract';

/** The budget, its forecast and the project's day, from the server. `seen` waits for all of them, so that nothing on the page moves once it is there. */
export function useBudgetPage(): { seen: BudgetSeen | null; failed: unknown; retry: () => void } {
  const { project } = useSession();
  const page = useBudget();
  const forecast = useBudgetSummary();
  const details = useProject();
  const { finish, loading } = useFinish(project?.id);
  const readOnly = !!project?.archivedOn;
  const today = details.data?.today;
  const finished = !!finish?.finished;
  const seen = useMemo(() => (page.data && forecast.data && today && !loading ? { page: page.data, forecast: forecast.data.forecast, today, finished, readOnly } : null), [page.data, forecast.data, today, loading, finished, readOnly]);
  const waits = [page, forecast, details];
  return { seen, failed: seen ? null : (waits.find((one) => one.isError)?.error ?? null), retry: () => void waits.filter((one) => one.isError).forEach((one) => void one.refetch()) };
}

/** What the page's buttons do on the server. Each is done once the page has been read again. */
export function useBudgetActs(): BudgetActs {
  const client = useTRPCClient();
  const { project } = useSession();
  const refresh = useRefreshMoney();
  const did = useDid();
  const projectId = project?.id ?? '';
  const { budget } = client;
  /** Read again after a refusal too: what was refused may have been changed by somebody else. */
  const after = async (step: Promise<unknown>) => {
    try {
      await step;
    } finally {
      await refresh();
    }
  };
  const added = async (cost: Parameters<BudgetActs['addCost']>[0]) => {
    const { id, version } = await budget.addCost.mutate({ projectId, cost });
    await refresh();
    return () => after(budget.removeCost.mutate({ id, version }));
  };
  return {
    did,
    addLine: (line) => after(budget.addLine.mutate({ projectId, line })),
    saveLine: ({ id, version }, line) => after(budget.updateLine.mutate({ id, version, line })),
    removeLine: ({ id, version }) => after(budget.removeLine.mutate({ id, version })),
    addCost: added,
    saveCost: ({ id, version }, cost) => after(budget.updateCost.mutate({ id, version, cost })),
    removeCost: async ({ id, version, lineId, amountMinor, incurredOn, description, reference }) => {
      await after(budget.removeCost.mutate({ id, version }));
      return async () => void (await added({ lineId, amountMinor, incurredOn, description, reference }));
    },
    readFile: async () => {
      const picked = await pickDocument(FINANCE_FILE_TYPES);
      return picked ? readFinanceFile(projectId, picked) : null;
    },
    preview: ({ file }, mapping) => budget.importPreview.query({ projectId, file, mapping }),
    applyImport: async ({ file }, mapping, choices) => {
      const { id, rowsKept } = await budget.importApply.mutate({ projectId, file, mapping, choices });
      await refresh();
      return { kept: rowsKept, undo: () => after(budget.undoImport.mutate({ id })) };
    },
    undoImport: (id) => after(budget.undoImport.mutate({ id })),
    exportLink: ({ format, language }) => budget.exportLink.mutate({ projectId, format, language }),
  };
}
