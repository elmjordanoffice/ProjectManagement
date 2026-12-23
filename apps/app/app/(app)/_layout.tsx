import { useEffect, useState } from 'react';
import { Redirect, Slot, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { signOutOwed } from '../../src/lib/auth';
import { InstantProvider } from '../../src/lib/instant/Provider';
import { clearLocalData, keepFor, onLeft, useOnline } from '../../src/lib/query';
import { httpStatus, setRequestOrg, useTRPC } from '../../src/lib/trpc';
import { PendingOnly } from '../../src/screens/Invitation';
import { Centered, Launch } from '../../src/shell/Launch';
import { Shell } from '../../src/shell/Shell';
import { SessionProvider } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { ErrorState, Text, isWeb } from '../../src/ui';

/**
 * Nobody is signed in here any more: to sign-in. A browser loads the app anew for it, so that nothing they had open or half
 * written is left in this tab's memory. Without a connection it can't: the words stand in place of their pages until it can.
 */
function Left() {
  const router = useRouter();
  const online = useOnline();
  const { m } = useTheme();
  useEffect(() => {
    if (!online) return;
    if (isWeb) window.location.replace('/sign-in');
    else router.replace('/sign-in');
  }, [online, router]);
  if (online) return <Launch />;
  return (
    <Centered>
      <Text variant="body" role="status">
        {m.feel.signOutOwed}
      </Text>
    </Centered>
  );
}

/** The server knows of no session. A tab that held nobody's pages goes to sign-in as it is; one that did hears `onLeft`. */
function NotSignedIn() {
  const router = useRouter();
  useEffect(() => {
    setRequestOrg(null);
    void clearLocalData().then((held) => {
      if (!held) router.replace('/sign-in');
    });
  }, [router]);
  return <Launch />;
}

/** Every signed-in screen passes through here: no session means sign-in, no organisation means invitations. */
export default function SignedInLayout() {
  const trpc = useTRPC();
  const online = useOnline();
  // Who is signed in is always asked afresh: the account kept on this device may not be theirs.
  // An answer restored from this device is older than this screen; only one fetched since counts,
  // or being offline, when the kept copy is all there is. A failed request leaves the restored
  // answer in place, so a failure confirms nothing.
  const [openedAt] = useState(Date.now);
  // Signed out on this device and the server hasn't heard of it: sign-in finishes that before anybody's pages are asked for.
  const [owed] = useState(signOutOwed);
  const me = useQuery(trpc.me.get.queryOptions(undefined, { refetchOnMount: 'always', enabled: !owed }));
  const userId = me.data?.user.id;
  const confirmed = me.dataUpdatedAt >= openedAt || !online;
  // The device keeps their pages only from here on, and this tab shows them only then.
  const [holder, setHolder] = useState<string | null>(null);
  useEffect(() => {
    if (!userId || !confirmed || holder === userId) return;
    void keepFor(userId).then(() => setHolder(userId));
  }, [userId, confirmed, holder]);
  const [left, setLeft] = useState(false);
  useEffect(() => onLeft(() => setLeft(true)), []);

  if (owed || left) return <Left />;
  if (me.isPending) return <Launch />;
  if (me.error && httpStatus(me.error) === 401) return <NotSignedIn />;
  if (me.error && (!confirmed || !me.data)) {
    return (
      <Centered>
        <ErrorState onRetry={() => void me.refetch()} detail={me.error.message} />
      </Centered>
    );
  }
  if (!confirmed) return <Launch />;
  if (!me.data) return <Redirect href="/sign-in" />;
  if (holder !== me.data.user.id) return <Launch />;
  if (me.data.organisations.length === 0) {
    return (
      <Centered>
        <PendingOnly me={me.data} />
      </Centered>
    );
  }
  return (
    <SessionProvider me={me.data}>
      <InstantProvider>
        <Shell>
          <Slot />
        </Shell>
      </InstantProvider>
    </SessionProvider>
  );
}
