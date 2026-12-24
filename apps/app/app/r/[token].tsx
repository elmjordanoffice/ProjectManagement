import { useLocalSearchParams } from 'expo-router';
import { LivePage } from '../../src/reports/paper/LivePage';

/** The live link to an approved report, for readers outside the organisation: no account needed. */
export default function LiveLinkRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <LivePage token={token ?? ''} />;
}
