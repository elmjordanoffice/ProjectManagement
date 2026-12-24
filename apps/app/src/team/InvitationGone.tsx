import { View } from 'react-native';
import { NotLoaded, Words } from '../kit';
import { useTeamWords } from './useTeam';

/** Whether somebody was invited isn't known: nothing is said of it but that, under its name. */
export function InvitationGone({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const w = useTeamWords('');
  return (
    <View style={{ marginTop: 8 }}>
      <Words as="note" tone="mute">
        {w.link.open}
      </Words>
      <NotLoaded error={error} onRetry={onRetry} />
    </View>
  );
}
