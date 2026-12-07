/**
 * The approved risk register's top risks for the Overview's "Risks and issues" card (UX-51, step 1).
 * Ranked by likelihood times impact as the register rates them; nothing is added or inferred.
 */
import type { PlanContent } from '@almodeer/domain';

const SCORE: Record<string, number> = { high: 3, medium: 2, low: 1 };

export interface TopRisk {
  id: string;
  risk: string;
  owner: string;
  /** The early sign its owner watches for. */
  sign: string;
}

/** The highest-rated risks first; a risk left unrated comes after every rated one, and ties keep the register's order. */
export function topRisks(content: PlanContent, count = 3): TopRisk[] {
  const register = content.sections.register;
  if (register?.block !== 'table') return [];
  return register.rows
    .map((row, i) => ({ row, i, score: (SCORE[row.cells.likelihood ?? ''] ?? 0) * (SCORE[row.cells.impact ?? ''] ?? 0) }))
    .filter((r) => (r.row.cells.risk ?? '').trim() !== '')
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, count)
    .map(({ row }) => ({ id: row.id, risk: row.cells.risk!.trim(), owner: (row.cells.owner ?? '').trim(), sign: (row.cells.trigger ?? '').trim() }));
}
