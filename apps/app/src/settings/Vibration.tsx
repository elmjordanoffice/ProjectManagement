import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Switch, useToast } from '../ui';
import { SettingsCard } from './parts';

/** When the phone vibrates, and the switch that stops it. The switch moves in the press; a refusal puts it back and says why. */
export function Vibration() {
  const t = useTheme();
  const w = t.m.feel;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const { vibration } = useSession().me.user;
  const own = trpc.me.get.queryOptions().queryKey;
  const put = (on: boolean) => qc.setQueryData(own, (me) => me && { ...me, user: { ...me.user, vibration: on } });
  const save = useMutation(
    trpc.me.updatePreferences.mutationOptions({
      meta: { saysWhy: true },
      onError: (error, { vibration: on }) => {
        put(!on);
        toast.error(saveErrorText(t, error));
      },
      onSettled: () => qc.invalidateQueries({ queryKey: own }),
    }),
  );
  return (
    <SettingsCard title={w.vibration} body={w.vibrationBody}>
      {/* Its words begin where those above them do; what a pointer lights goes past them. */}
      <View style={{ marginHorizontal: -space[3] }}>
        <Switch
          label={w.vibrationSwitch}
          value={vibration}
          onChange={(on) => {
            put(on);
            save.mutate({ vibration: on });
          }}
        />
      </View>
    </SettingsCard>
  );
}
