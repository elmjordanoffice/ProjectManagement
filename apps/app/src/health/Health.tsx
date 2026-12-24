import { Redirect, useLocalSearchParams } from 'expo-router';
import { useLook } from '../kit';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { AreaView } from './AreaView';
import { areasOf, healthAt } from './compose';
import { HealthView } from './HealthView';
import { HealthWaiting } from './HealthWaiting';
import { useHealthPage } from './useHealthPage';

/** Project health as it is opened, or the page of the area its link names. It is the managers' own. */
export default function Health() {
  return useManages() ? <Managers /> : <Redirect href="/report" />;
}

function Managers() {
  const { locale } = useLook();
  const { project } = useSession();
  const { ring } = useLocalSearchParams<{ ring?: string }>();
  const { seen, acts, failed, retry } = useHealthPage();
  if (!seen) return <HealthWaiting failed={failed} onRetry={retry} />;
  const area = areasOf(healthAt(locale, seen), seen.rings).find(({ domain }) => domain === ring);
  return area ? <AreaView key={`${project?.id} ${area.domain}`} seen={seen} acts={acts} area={area} /> : <HealthView seen={seen} acts={acts} />;
}
