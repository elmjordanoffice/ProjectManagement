import { useLocalSearchParams, useRouter } from 'expo-router';
import { AwaitedPanel, Coming, useLook, useInFrame } from '../../kit';
import { useLooked } from '../../lib/looked';
import { ManagersPage } from '../../shell/NoPage';
import { useSession } from '../../state/session';
import { useBudget, useManagesProject } from '../data';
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
  const router = useRouter();
  const reading = useBudget();
  const looked = useLooked(line ?? null, seen && seen.page.lines.some(({ id }) => id === line), reading, true);
  if (!manages) return <ManagersPage name={m.money.budget.title} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  if (!seen) return <Waiting failed={failed} onRetry={retry} />;
  const behind = { seen, acts, back: HOME };
  if (view === 'table' && seen.page.lines.length) return <BudgetTable {...behind} />;
  if (view === 'forecast' && seen.forecast.case === 'forecast') return <ForecastView {...behind} pages={PAGES} />;
  if (view === 'costs' && !line && seen.page.costs.length) return <CostsView {...behind} />;
  // It opens what the address names as it is drawn, so it is drawn anew once that has come, and not again when it is let go.
  const here = looked === 'here' && line ? line : null;
  const opens: BudgetOpen = here ? { is: 'line', id: here } : null;
  return (
    <>
      <BudgetView key={`${project?.id} ${here ?? ''}`} seen={seen} acts={acts} opens={opens} pages={PAGES} />
      {looked === 'here' ? null : (
        <AwaitedPanel looked={looked} reading={reading} title={m.money.budget.title} gone={m.common.notFound} blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} onClose={() => router.setParams({ line: undefined })} />
      )}
    </>
  );
}

function Waiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  const name = m.money.budget.title;
  useInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return <Coming title={name} failed={failed} onRetry={onRetry} />;
}
