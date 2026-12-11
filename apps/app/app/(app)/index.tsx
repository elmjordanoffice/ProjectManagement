import { Redirect, type Href } from 'expo-router';
import { landingFor } from '../../src/shell/nav';
import { useSession } from '../../src/state/session';

/** Where someone lands after signing in: Today, for every role, and the sponsor's own home in its place (decisions E1 and E10). */
export default function Landing() {
  const { projectRole } = useSession();
  return <Redirect href={landingFor(projectRole) as Href} />;
}
