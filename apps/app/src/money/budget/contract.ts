import type { BudgetForecast, CostMapping, RowChoice } from '@almodeer/domain';
import type { Day } from '../../kit';
import type { ExportAsked } from '../../registers/ExportPanel';
import type { Back, Keep } from '../../registers/useSaid';
import type { BudgetCost, BudgetLine, BudgetPage, FinanceRead, ImportPreview } from '../data';

/** The Budget page as it is handed what it shows and what its buttons do, so that it can be looked at without a server. */

export type { BudgetCost, BudgetLine, BudgetPage };
export type FinanceFile = Extract<FinanceRead, { ok: true }>;
export interface LineInput {
  name: string;
  category: string | null;
  role: string | null;
  plannedMinor: string;
  taskId: string | null;
}

export interface CostInput {
  lineId: string;
  amountMinor: string;
  incurredOn: Day;
  description: string;
  reference: string | null;
}

export interface BudgetSeen {
  page: BudgetPage;
  forecast: BudgetForecast;
  /** The project's day. */
  today: Day;
  /** It has gone live: no month's costs are still to come. */
  finished: boolean;
  /** It is archived: everything is read and nothing changed. */
  readOnly: boolean;
}

/** Said by the page once a panel has done its work, with what takes it back where something does. */
export type OnDone = (words: string, back?: Back) => void;

/** What the page's buttons do. Each is done when it resolves, with the page read again. */
export interface BudgetActs {
  did: Keep;
  addLine: (input: LineInput) => Promise<void>;
  /** At the version that the change was made on: the server refuses an older one, and the page is read again. */
  saveLine: (line: Pick<BudgetLine, 'id' | 'version'>, input: LineInput) => Promise<void>;
  removeLine: (line: BudgetLine) => Promise<void>;
  /** Gives the way back. */
  addCost: (input: CostInput) => Promise<() => Promise<void>>;
  /** At the version that the change was made on, as a line. */
  saveCost: (cost: Pick<BudgetCost, 'id' | 'version'>, input: CostInput) => Promise<void>;
  removeCost: (cost: BudgetCost) => Promise<() => Promise<void>>;
  /** Nothing where no file was chosen. */
  readFile: () => Promise<FinanceRead | null>;
  preview: (file: FinanceFile, mapping: CostMapping) => Promise<ImportPreview>;
  applyImport: (file: FinanceFile, mapping: CostMapping, choices: Readonly<Record<number, RowChoice>>) => Promise<{ kept: number; undo: () => Promise<void> }>;
  undoImport: (id: string) => Promise<void>;
  exportLink: (asked: ExportAsked) => Promise<{ url: string }>;
}

/** The pages behind Budget's tiles, by their addresses. */
export interface BudgetPages {
  /** How the forecast is worked out. */
  forecast: string;
  /** Every cost, month by month. */
  costs: string;
  /** Every line with everything it has. */
  table: string;
}

/** What stands open beside the page. */
export type BudgetOpen = { is: 'line' | 'changeLine' | 'cost' | 'changeCost'; id: string } | { is: 'newLine' | 'export' } | { is: 'import'; file?: FinanceFile } | { is: 'newCost'; line?: string } | null;
