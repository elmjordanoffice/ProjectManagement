/**
 * The approved risk register's top risks for the Overview's "Risks and issues" card (UX-51, step 1),
 * and its risks placed on the risk map. Ranked by likelihood times impact as the register rates
 * them; nothing is added or inferred.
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

/** A rated risk as the risk map places it: the register's three levels as steps 1 to 3. */
export interface RatedRisk {
  id: string;
  title: string;
  likelihood: number;
  impact: number;
  /** No owner or no response written. */
  incomplete: boolean;
}

/**
 * The register's risks that are rated on both likelihood and impact, for the risk map on its three
 * steps. A risk left unrated has no place on the map, so it is not drawn; the register lists it.
 */
export function ratedRisks(content: PlanContent): RatedRisk[] {
  const register = content.sections.register;
  if (register?.block !== 'table') return [];
  return register.rows.flatMap((row) => {
    const title = (row.cells.risk ?? '').trim();
    const likelihood = SCORE[row.cells.likelihood ?? ''];
    const impact = SCORE[row.cells.impact ?? ''];
    if (!title || !likelihood || !impact) return [];
    const incomplete = (row.cells.owner ?? '').trim() === '' || (row.cells.response ?? '').trim() === '';
    return [{ id: row.id, title, likelihood, impact, incomplete }];
  });
}
