import { useLocalSearchParams } from 'expo-router';
import { LiveReportPage } from '../../src/reports/delivery/LiveReportPage';

/** The live link to an approved report, for readers outside the organisation: no account needed. */
export default function LiveLinkRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <LiveReportPage token={token ?? ''} />;
}
