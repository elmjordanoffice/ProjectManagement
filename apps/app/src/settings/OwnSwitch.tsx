import { useQueryClient } from '@tanstack/react-query';
import { Toggle } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useKeeping } from './useKeeping';

/** One of the person's own choices that is on or off, kept with their account. The switch moves in the press; a refusal puts it back and says why. */
export function OwnSwitch({ of, label, note }: { of: 'vibration' | 'oneKeyShortcuts'; label: string; note: string }) {
  const on = useSession().me.user[of];
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { keep, under } = useKeeping<typeof of>();
  const own = trpc.me.get.queryOptions().queryKey;
  const put = (to: boolean) => qc.setQueryData(own, (me) => me && { ...me, user: { ...me.user, [of]: to } });
  const set = async (to: boolean) => {
    put(to);
    try {
      await client.me.updatePreferences.mutate({ [of]: to });
    } catch (error) {
      put(!to);
      throw error;
    }
  };
  return (
    <>
      <Toggle
        label={label}
        note={note}
        on={on}
        onChange={(to) => {
          put(to);
          keep(of, label, () => set(to), () => set(!to));
        }}
      />
      {under(of)}
    </>
  );
}
