/**
 * The language and the look are the person's own, on every device: an account has them, and a page follows what it says, also when
 * they were changed elsewhere while it stood open. Only a choice changes them (`lib/chosen.ts`). An account that has no language
 * yet takes the one this device is in, which is the browser's until somebody chose another.
 */
import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Locale } from '@almodeer/i18n';
import { chosen, settled, type Look } from '../lib/chosen';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';

export function useTheirLook({ locale, appearance }: { locale: Locale | null; appearance: Look['appearance'] }): void {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { locale: spoken, appearancePref, follow } = useTheme();
  const { mutate } = useMutation(
    trpc.me.updatePreferences.mutationOptions({
      onSuccess: (_, sent: Partial<Look>) => {
        const mine = trpc.me.get.queryFilter();
        chosen.saved(sent);
        qc.setQueryData(trpc.me.get.queryKey(), (me) => me && { ...me, user: { ...me.user, ...sent } });
        // The account that is being asked for at this moment may be the one from before.
        if (qc.isFetching(mine)) void qc.invalidateQueries(mine);
      },
    }),
  );
  useEffect(() => {
    const { send, take } = settled({ locale, appearance }, { locale: spoken, appearance: appearancePref }, chosen.get());
    if (Object.keys(send).length) mutate(send);
    if (Object.keys(take).length) follow(take);
  }, [locale, appearance, spoken, appearancePref, follow, mutate]);
}
