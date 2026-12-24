import { useLocalSearchParams } from 'expo-router';
import { CallBrief } from '../../../../src/today/call/CallBrief';
import { MeetingBrief } from '../../../../src/today/call/MeetingBrief';

/** `call` is the brief for a call with the client, from the questions open now; anything else is a meeting's own. */
export default function BriefPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return id === 'call' ? <CallBrief /> : <MeetingBrief id={id} />;
}
