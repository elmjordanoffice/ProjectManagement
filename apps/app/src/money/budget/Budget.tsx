import { useLocalSearchParams } from 'expo-router';
import { Brief, Loading, NotLoaded, useInFrame, useLook } from '../../kit';
import { useSession } from '../../state/session';
import { useManagesProject } from '../data';
import { BudgetTable } from './BudgetTable';
import { BudgetView } from './BudgetView';
import type { BudgetOpen } from './contract';
import { NotYours } from './NotYours';
import { useBudgetActs, useBudgetPage } from './useBudgetPage';

const HOME = '/plan/budget';
const TABLE = `${HOME}?view=table`;

/** Budget as it is opened: `?line=` opens a line's sheet, and `?view=table` is every line with everything it has. */
export default function Budget() {
  const { view, line } = useLocalSearchParams<{ view?: string; line?: string }>();
  const manages = useManagesProject();
  const { project } = useSession();
  const { seen, failed, retry } = useBudgetPage();
  const acts = useBudgetActs();
  if (!manages) return <NotYours />;
  if (!seen) return <Waiting failed={failed} onRetry={retry} />;
  if (view === 'table' && seen.page.lines.length) return <BudgetTable seen={seen} acts={acts} back={HOME} />;
  const opens: BudgetOpen = line ? { is: 'line', id: line } : null;
  return <BudgetView key={`${project?.id} ${line ?? ''}`} seen={seen} acts={acts} opens={opens} toCosts={view === 'costs' && !line} tableHref={TABLE} />;
}

function Waiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  const name = m.money.budget.title;
  useInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return <Brief name={name} top={failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 200 }, { kind: 'button' }, { kind: 'rows', count: 4 }]} />} />;
}
