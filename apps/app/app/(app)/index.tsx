import { Redirect, type Href } from 'expo-router';
import { landingFor } from '../../src/shell/nav';
import { useSession } from '../../src/state/session';

/**
 * Where someone lands after signing in: Today, for every role, and the sponsor's own home in its place
 * (decisions E1 and E10); the organisation's owners, admins and portfolio leads who hold no role on the
 * project open land on the portfolio (decision E125).
 */
export default function Landing() {
  const { projectRole, orgRole } = useSession();
  return <Redirect href={landingFor(projectRole, orgRole) as Href} />;
}
