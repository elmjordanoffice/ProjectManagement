import { Brief, Loading, useInFrame } from '@/kit';
import { BudgetTable } from '@/money/budget/BudgetTable';
import { BudgetView, type BudgetViewProps } from '@/money/budget/BudgetView';
import { NotYours } from '@/money/budget/NotYours';
import type { Stories } from '../story';
import { useSay } from '../story';
import { manager, whole } from './frame';
import { ACTS, budget, early, FILE, many, over, within } from './p5Records';

/** Budget in each of its states, and what opens beside it. */

const facts = manager(() => ({ here: { space: 'plan', page: 'budget' } }));
const view = (seen: BudgetViewProps['seen'], more: Partial<BudgetViewProps> = {}) => whole({ facts, behind: <BudgetView seen={seen} acts={ACTS} tableHref="/plan/budget?view=table" {...more} /> });
const usual = budget();

function Coming() {
  const say = useSay();
  useInFrame({ name: say('Budget', 'الميزانية') });
  return <Brief name={say('Budget', 'الميزانية')} top={<Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 200 }, { kind: 'button' }, { kind: 'rows', count: 4 }]} />} />;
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
  loading: whole({ facts, behind: <Coming /> }),
  refused: whole({ facts, behind: <NotYours /> }),
  table: whole({ facts, behind: <BudgetTable seen={usual} acts={ACTS} back="/plan/budget" /> }),
  'table-many': whole({ facts, behind: <BudgetTable seen={many} acts={ACTS} back="/plan/budget" /> }),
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
