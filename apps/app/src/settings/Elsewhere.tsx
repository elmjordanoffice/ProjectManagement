import { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { pluralise, settingsPageWords } from '@almodeer/i18n';
import { Act, Done, Go, NotSaved, Panel, useLook, Words } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';

/** What the keyboard goes on to once the button has gone. */
const LANDS = 'elsewhere';

/** Where else the person is signed in, how many and never which, with the way to end it there. Nothing stands here where they are signed in on this device alone. */
export function Elsewhere() {
  const { c, locale } = useLook();
  const { elsewhere: w } = settingsPageWords(locale);
  const trpc = useTRPC();
  const signedIn = useQuery(trpc.me.otherDevices.queryOptions()).data?.signedIn ?? 0;
  const [asks, setAsks] = useState(false);
  const [done, setDone] = useState(false);
  if (!signedIn && !done) return null;
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 14, gap: 8, alignItems: 'flex-start' }}>
      {signedIn ? (
        <>
          <Words>{pluralise(locale, w.stands, signedIn)}</Words>
          <Act onPress={() => setAsks(true)} landing={LANDS}>
            {w.signOut}
          </Act>
        </>
      ) : (
        <Done words={w.done} landing={LANDS} />
      )}
      {asks ? <SignOutOthers onDone={() => setDone(true)} onClose={() => setAsks(false)} /> : null}
    </View>
  );
}

function SignOutOthers({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { elsewhere: w } = settingsPageWords(useLook().locale);
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { busy, error, save } = useSaving();
  const signOut = () =>
    save(async () => {
      const now = await client.me.signOutOthers.mutate();
      onDone();
      qc.setQueryData(trpc.me.otherDevices.queryKey(), now);
      onClose();
    });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.asks}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Go wide waiting={busy} onPress={signOut}>
            {w.signOut}
          </Go>
        </>
      }
    >
      <Words>{w.what}</Words>
    </Panel>
  );
}
