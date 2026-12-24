import { useLocalSearchParams } from 'expo-router';
import { KickoffPage } from '../../../../src/plans/KickoffPage';

export default function Kickoff() {
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  return <KickoffPage email={draft === 'email'} />;
}
