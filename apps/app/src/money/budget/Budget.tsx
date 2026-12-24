import { useLocalSearchParams } from 'expo-router';
import { Coming, useLook, useTilesInFrame } from '../../kit';
import { NoPage } from '../../shell/NoPage';
import { useSession } from '../../state/session';
import { useManagesProject } from '../data';
import { BudgetTable } from './BudgetTable';
import { BudgetView } from './BudgetView';
import type { BudgetOpen, BudgetPages } from './contract';
import { CostsView } from './CostsView';
import { ForecastView } from './ForecastView';
import { useBudgetActs, useBudgetPage } from './useBudgetPage';

const HOME = '/plan/budget';
const PAGES: BudgetPages = { forecast: `${HOME}?view=forecast`, costs: `${HOME}?view=costs`, table: `${HOME}?view=table` };

/** Budget as it is opened: `?line=` opens a line's sheet, and `?view=` one of the pages behind it. One with nothing to show yet leads to Budget itself. */
export default function Budget() {
  const { view, line } = useLocalSearchParams<{ view?: string; line?: string }>();
  const { m } = useLook();
  const manages = useManagesProject();
  const { project } = useSession();
  const { seen, failed, retry } = useBudgetPage();
  const acts = useBudgetActs();
  if (!manages) return <NoPage name={m.money.budget.title} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  if (!seen) return <Waiting failed={failed} onRetry={retry} />;
  const behind = { seen, acts, back: HOME };
  if (view === 'table' && seen.page.lines.length) return <BudgetTable {...behind} />;
  if (view === 'forecast' && seen.forecast.case === 'forecast') return <ForecastView {...behind} pages={PAGES} />;
  if (view === 'costs' && !line && seen.page.costs.length) return <CostsView {...behind} />;
  const opens: BudgetOpen = line ? { is: 'line', id: line } : null;
  return <BudgetView key={`${project?.id} ${line ?? ''}`} seen={seen} acts={acts} opens={opens} pages={PAGES} />;
}

function Waiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  const name = m.money.budget.title;
  useTilesInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return <Coming title={name} failed={failed} onRetry={onRetry} />;
}
