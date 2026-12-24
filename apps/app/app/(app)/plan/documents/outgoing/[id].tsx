import { useLocalSearchParams } from 'expo-router';
import { OutgoingPage } from '../../../../../src/living/outgoing/OutgoingPage';

export default function Outgoing() {
  return <OutgoingPage id={String(useLocalSearchParams<{ id: string }>().id ?? '')} />;
}
