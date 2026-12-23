import { Redirect, useLocalSearchParams } from 'expo-router';
import { RING_DOMAINS, type RingDomain } from '@almodeer/domain';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { HealthView } from './HealthView';
import { HealthWaiting } from './HealthWaiting';
import { useHealthPage } from './useHealthPage';

/** Project health as it is opened: at the area its link names, or at the worst. It is the managers' own. */
export default function Health() {
  return useManages() ? <Managers /> : <Redirect href="/report" />;
}

function Managers() {
  const { project } = useSession();
  const { ring } = useLocalSearchParams<{ ring?: string }>();
  const { seen, acts, failed, retry } = useHealthPage();
  const area = RING_DOMAINS.find((domain): domain is RingDomain => domain === ring);
  return seen ? <HealthView key={`${project?.id} ${area ?? ''}`} seen={seen} acts={acts} opens={{ area }} /> : <HealthWaiting failed={failed} onRetry={retry} />;
}
