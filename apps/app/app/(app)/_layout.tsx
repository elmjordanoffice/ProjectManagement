import { useEffect } from 'react';
import { Redirect, Slot, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { clearLocalData } from '../../src/lib/query';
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
  const me = useQuery(trpc.me.get.queryOptions());
  if (me.isPending) return <Launch />;
  if (me.error && httpStatus(me.error) === 401) return <SignedOut />;
  if (!me.data) {
    if (me.error) {
      return (
        <Centered>
          <ErrorState onRetry={() => void me.refetch()} detail={me.error.message} />
        </Centered>
      );
    }
    return <Redirect href="/sign-in" />;
  }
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
