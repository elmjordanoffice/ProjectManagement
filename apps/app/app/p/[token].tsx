import { useLocalSearchParams } from 'expo-router';
import { PackLinkPage } from '../../src/closure/PackLinkPage';

/** The pack link, for whoever holds it: the approved closure pack and its items, with no account. */
export default function PackLinkRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <PackLinkPage token={token ?? ''} />;
}
