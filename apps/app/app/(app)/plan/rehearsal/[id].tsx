import { useLocalSearchParams } from 'expo-router';
import { RehearsalScreen } from '../../../../src/rehearsal/RehearsalScreen';

/** An earlier rehearsal, read-only, with how each way or sign was answered (docs/foresight.md section 7.4). */
export default function EarlierRehearsal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RehearsalScreen rehearsalId={id ?? null} />;
}
