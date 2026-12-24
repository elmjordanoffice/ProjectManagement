import { useQueryClient } from '@tanstack/react-query';
import { settingsPageWords } from '@almodeer/i18n';
import { Toggle, useLook } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { Section } from './Section';
import { useKeeping } from './useKeeping';

/** Whether the phone answers a hand with a light tap, in the apps for iPhone and Android. The switch moves in the press; a refusal puts it back and says why. */
export function Vibration() {
  const { locale } = useLook();
  const { phone: w } = settingsPageWords(locale);
  const { vibration } = useSession().me.user;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { keep, under } = useKeeping<'vibration'>();
  const own = trpc.me.get.queryOptions().queryKey;
  const put = (on: boolean) => qc.setQueryData(own, (me) => me && { ...me, user: { ...me.user, vibration: on } });
  const set = async (on: boolean) => {
    put(on);
    try {
      await client.me.updatePreferences.mutate({ vibration: on });
    } catch (error) {
      put(!on);
      throw error;
    }
  };
  return (
    <Section name={w.title}>
      <Toggle
        label={w.vibration}
        note={w.vibrationIs}
        on={vibration}
        onChange={(on) => {
          put(on);
          keep('vibration', w.vibration, () => set(on), () => set(!on));
        }}
      />
      {under('vibration')}
    </Section>
  );
}
