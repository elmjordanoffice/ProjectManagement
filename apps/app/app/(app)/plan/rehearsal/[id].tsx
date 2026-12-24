import { useLocalSearchParams } from 'expo-router';
import { RehearsalPage } from '../../../../src/rehearsal/page/RehearsalPage';

/** An earlier rehearsal, read-only, with how each way or sign was answered (docs/foresight.md section 7.4). */
export default function EarlierRehearsal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RehearsalPage key={id} rehearsalId={id ?? null} />;
}
