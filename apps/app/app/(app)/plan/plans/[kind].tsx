import { useLocalSearchParams } from 'expo-router';
import { PlanPage } from '../../../../src/plans/PlanPage';

export default function Plan() {
  const { kind, version, focus } = useLocalSearchParams<{ kind: string; version?: string; focus?: string }>();
  return <PlanPage kind={String(kind ?? '')} versionId={version || undefined} focus={focus || undefined} />;
}
