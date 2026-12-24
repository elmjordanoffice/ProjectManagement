import { useEffect, useState } from 'react';
import { Navigator, Redirect, Slot, usePathname, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { signOutOwed } from '../../src/lib/auth';
import { Waiting } from '../../src/invited/InvitedPage';
import { InstantProvider } from '../../src/lib/instant/Provider';
import { sessionEnded } from '../../src/lib/owner';
import { clearLocalData, keepFor, onLeft, useOnline } from '../../src/lib/query';
import { httpStatus, setRequestOrg, useTRPC } from '../../src/lib/trpc';
import { withOverPage } from '../../src/plan/overPage';
import { Centered, Launch } from '../../src/shell/Launch';
import { Shell } from '../../src/shell/Shell';
import { InItsProject } from '../../src/state/InItsProject';
import { SessionProvider } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { NotLoaded, Words } from '../../src/kit';
import { isWeb } from '../../src/ui';

/** Where this tab stands, as an address to come back to. */
const addressHere = (pathname: string) => (isWeb ? window.location.pathname + window.location.search : pathname);

/**
 * Nobody is signed in here any more: to sign-in, and from there back to this page, and the task open over it, where their session ran out. A browser loads
 * the app anew for it, so that nothing they had open is left in this tab's memory. Without a connection it can't: the words
 * stand in place of their pages until it can.
 */
function Left() {
  const router = useRouter();
  const pathname = usePathname();
  // Whoever signed out leaves nothing of where they were.
  const [next] = useState(() => (sessionEnded() ? withOverPage(addressHere(pathname)) : '/'));
  const online = useOnline();
  const { m } = useTheme();
  useEffect(() => {
    if (!online) return;
    const to = next === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(next)}`;
    if (isWeb) window.location.replace(to);
    else router.replace(to as Href);
  }, [online, router, next]);
  if (online) return <Launch />;
  return (
    <Centered>
      <View role="status">
        <Words>{m.feel.signOutOwed}</Words>
      </View>
    </Centered>
  );
}

/**
 * The server knows of no session. A tab that held nobody's pages goes to sign-in, and from there to the page its address
 * names; one that did hears `onLeft`.
 */
function NotSignedIn() {
  const router = useRouter();
  const pathname = usePathname();
  const [next] = useState(() => addressHere(pathname));
  useEffect(() => {
    setRequestOrg(null);
    void clearLocalData().then((held) => {
      if (!held) router.replace(next === '/' ? '/sign-in' : { pathname: '/sign-in', params: { next } });
    });
  }, [router, next]);
  return <Launch />;
}

/** Every signed-in screen passes through here: no session means sign-in, no organisation means invitations. */
export default function SignedInLayout() {
  const router = useRouter();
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
    void keepFor(userId).then(({ after }) => {
      if (after) router.replace('/');
      setHolder(userId);
    });
  }, [userId, confirmed, holder, router]);
  const [left, setLeft] = useState(false);
  useEffect(() => onLeft(() => setLeft(true)), []);

  if (owed || left) return <Left />;
  if (me.isPending) return <Launch />;
  if (me.error && httpStatus(me.error) === 401) return <NotSignedIn />;
  if (me.error && (!confirmed || !me.data)) {
    return (
      <Centered>
        <NotLoaded error={me.error} onRetry={() => void me.refetch()} />
      </Centered>
    );
  }
  if (!confirmed) return <Launch />;
  if (!me.data) return <Redirect href="/sign-in" />;
  if (holder !== me.data.user.id) return <Launch />;
  if (me.data.organisations.length === 0) return <Waiting me={me.data} />;
  return (
    <SessionProvider me={me.data}>
      <InstantProvider>
        {/* The router stands round the frame: a page is left out while its code isn't here, and which page is open must not go with it. */}
        <Navigator>
          <InItsProject page={<Slot />}>{(page) => <Shell>{page}</Shell>}</InItsProject>
        </Navigator>
      </InstantProvider>
    </SessionProvider>
  );
}
