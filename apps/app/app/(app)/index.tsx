import { Redirect } from 'expo-router';
import { landingFor } from '../../src/shell/nav';
import { useSession } from '../../src/state/session';

/** Where someone lands after signing in: managers on the plan, the team on their tasks, everyone else on the overview. */
export default function Landing() {
  const session = useSession();
  return <Redirect href={landingFor(session.projectRole)} />;
}
