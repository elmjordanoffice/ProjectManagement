import { Redirect, type Href } from 'expo-router';
import { PAGE_HREF } from '../../../src/shell/navOrder';
import { useSession } from '../../../src/state/session';
import { AllToday } from '../../../src/today/AllToday';

/**
 * Today scoped to All my projects (docs/one-today.md section 4.1). Someone offered no All my projects,
 * with a role on fewer than two projects, lands on Today; a sponsor of every project they hold, on their
 * short list, which is their All my projects.
 */
export default function AllTodayRoute() {
  const { held } = useSession();
  if (!held.offered) return <Redirect href={PAGE_HREF.today as Href} />;
  if (held.sponsorOnly) return <Redirect href={PAGE_HREF.sponsorHome as Href} />;
  return <AllToday />;
}
