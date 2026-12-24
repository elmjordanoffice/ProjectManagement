import { useLocalSearchParams } from 'expo-router';
import { PackLink } from '../../src/closure/paper/PackLink';

/** The pack link, for whoever holds it: the approved closure pack and its files, with no account. */
export default function PackLinkRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <PackLink token={token ?? ''} />;
}
