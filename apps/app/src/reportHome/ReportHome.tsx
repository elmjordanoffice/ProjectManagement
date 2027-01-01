/**
 * Report's home (docs/reports-and-sponsor.md section 4; docs/ui/house-style.md section 9) as a page of tiles: what do I tell
 * people, and what do they see. The managers read what the sponsor sees, what would change it, and time, money and work
 * against what was promised; then what waits for the sponsor and for them; then the project's areas and its stages. The team,
 * an observer and the sponsor read how the project stands, the reports that were sent to them and what the stage still
 * misses. A client's or a vendor's people, and whoever follows from outside, never read the status: they read their reports.
 * A role whose Report has no home of its own goes to the page it does have, and one without Report goes to Today.
 */
import { Redirect, type Href } from 'expo-router';
import { Coming, useLook, useInFrame } from '../kit';
import { useProject } from '../screens/hooks';
import { LANDING, useNav } from '../shell/nav';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { readsStatus } from '../status/reads';
import { Managers } from './Managers';
import { Readers } from './Readers';
import { ToThem } from './ToThem';

export function ReportHome() {
  const { spaces } = useNav();
  const report = spaces.find((s) => s.key === 'report');
  if (!report) return <Redirect href={LANDING as Href} />;
  if (!report.home) return <Redirect href={report.href as Href} />;
  return <Home />;
}

function Home() {
  const { m } = useLook();
  const { orgRole, projectRole } = useSession();
  const manages = useManages();
  const project = useProject();
  const name = m.nav.spaces.report;
  useInFrame({ name });
  if (!project.data) return <Coming title={name} tiles="home" failed={project.error} onRetry={() => void project.refetch()} />;
  const { phase: stage } = project.data;
  if (!readsStatus(projectRole, orgRole)) return <ToThem stage={stage} />;
  return manages ? <Managers stage={stage} /> : <Readers stage={stage} />;
}
