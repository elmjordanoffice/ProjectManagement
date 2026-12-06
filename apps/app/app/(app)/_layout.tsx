import { useEffect, useState } from 'react';
import { Redirect, Slot, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { cacheOwner, clearLocalData, keepFor, useOnline } from '../../src/lib/query';
import { httpStatus, setRequestOrg, useTRPC } from '../../src/lib/trpc';
import { PendingOnly } from '../../src/screens/Invitation';
import { Centered, Launch } from '../../src/shell/Launch';
import { Shell } from '../../src/shell/Shell';
import { SessionProvider } from '../../src/state/session';
import { ErrorState } from '../../src/ui';

/** The session has ended: forget what this device kept for the person, then go to sign-in. */
function SignedOut() {
  const router = useRouter();
  useEffect(() => {
    setRequestOrg(null);
    void clearLocalData().then(() => router.replace('/sign-in'));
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
  const me = useQuery(trpc.me.get.queryOptions(undefined, { refetchOnMount: 'always' }));
  const userId = me.data?.user.id;
  const confirmed = me.dataUpdatedAt >= openedAt || !online;
  const [owner, setOwner] = useState(cacheOwner);
  useEffect(() => {
    if (!userId || !confirmed || owner === userId) return;
    void keepFor(userId).then(() => setOwner(userId));
  }, [userId, confirmed, owner]);

  if (me.isPending) return <Launch />;
  if (me.error && httpStatus(me.error) === 401) return <SignedOut />;
  if (me.error && (!confirmed || !me.data)) {
    return (
      <Centered>
        <ErrorState onRetry={() => void me.refetch()} detail={me.error.message} />
      </Centered>
    );
  }
  if (!confirmed) return <Launch />;
  if (!me.data) return <Redirect href="/sign-in" />;
  if (owner !== me.data.user.id) return <Launch />;
  if (me.data.organisations.length === 0) {
    return (
      <Centered>
        <PendingOnly me={me.data} />
      </Centered>
    );
  }
  return (
    <SessionProvider me={me.data}>
      <Shell>
        <Slot />
      </Shell>
    </SessionProvider>
  );
}
