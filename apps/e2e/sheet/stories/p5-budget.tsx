import { Coming, useTilesInFrame } from '@/kit';
import { BudgetTable } from '@/money/budget/BudgetTable';
import { BudgetView, type BudgetViewProps } from '@/money/budget/BudgetView';
import { CostsView } from '@/money/budget/CostsView';
import { ForecastView } from '@/money/budget/ForecastView';
import { NoPage } from '@/shell/NoPage';
import type { Stories } from '../story';
import { useSay } from '../story';
import { manager, whole } from './frame';
import { ACTS, budget, early, FILE, many, over, within } from './p5Records';

/** Budget in each of its states, and what opens beside it. */

const HOME = '/plan/budget';
const PAGES = { forecast: `${HOME}?view=forecast`, costs: `${HOME}?view=costs`, table: `${HOME}?view=table` };
const facts = manager(() => ({ here: { space: 'plan', page: 'budget' } }));
const view = (seen: BudgetViewProps['seen'], more: Partial<BudgetViewProps> = {}) => whole({ facts, behind: <BudgetView seen={seen} acts={ACTS} pages={PAGES} {...more} /> });
const usual = budget();

function Waits() {
  const say = useSay();
  useTilesInFrame({ name: say('Budget', 'الميزانية') });
  return <Coming title={say('Budget', 'الميزانية')} failed={null} onRetry={() => undefined} />;
}

const stories: Stories = {
  budget: view(usual),
  over: view(over),
  within: view(within),
  early: view(early),
  unspent: view(budget({ lines: usual.page.lines.map((line) => [line.name, Number(line.plannedMinor) / 100, 0, 0]), costs: [] })),
  none: view(budget({ lines: [], costs: [] })),
  many: view(many),
  archived: view(budget({ readOnly: true, finished: true })),
  loading: whole({ facts, behind: <Waits /> }),
  refused: whole({ facts, behind: <NoPage name="Budget" back={{ words: 'Plan', href: '/plan' }} /> }),
  behind: view(budget({ today: '2027-04-06', lines: within.page.lines.map((line) => [line.name, Number(line.plannedMinor) / 100, Number(line.spentMinor) / 100, line.percent]) })),
  forecast: whole({ facts, behind: <ForecastView seen={usual} acts={ACTS} back={HOME} pages={PAGES} /> }),
  'forecast-many': whole({ facts, behind: <ForecastView seen={many} acts={ACTS} back={HOME} pages={PAGES} /> }),
  costs: whole({ facts, behind: <CostsView seen={usual} acts={ACTS} back={HOME} /> }),
  'costs-many': whole({ facts, behind: <CostsView seen={many} acts={ACTS} back={HOME} /> }),
  table: whole({ facts, behind: <BudgetTable seen={usual} acts={ACTS} back={HOME} /> }),
  /** No line has a category or a role yet. */
  'table-plain': whole({ facts, behind: <BudgetTable seen={budget({ lines: usual.page.lines.map((line) => [line.name, Number(line.plannedMinor) / 100, Number(line.spentMinor) / 100, line.percent]) })} acts={ACTS} back={HOME} /> }),
  'table-many': whole({ facts, behind: <BudgetTable seen={many} acts={ACTS} back={HOME} /> }),
  line: view(usual, { opens: { is: 'line', id: 'line-1' } }),
  'line-change': view(usual, { opens: { is: 'changeLine', id: 'line-3' } }),
  'line-new': view(usual, { opens: { is: 'newLine' } }),
  cost: view(usual, { opens: { is: 'cost', id: 'cost-0' } }),
  'cost-new': view(usual, { opens: { is: 'newCost' } }),
  import: view(usual, { opens: { is: 'import' } }),
  'import-rows': view(usual, { opens: { is: 'import', file: FILE } }),
  export: view(usual, { opens: { is: 'export' } }),
};

export default stories;
