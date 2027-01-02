import { useEffect, useState } from 'react';
import { Redirect, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { signOutOwed } from '../../src/lib/auth';
import { usePathname } from '../../src/lib/here';
import { Waiting } from '../../src/invited/InvitedPage';
import { InstantProvider } from '../../src/lib/instant/Provider';
import { sessionEnded } from '../../src/lib/owner';
import { clearLocalData, keepFor, onLeft, useOnline } from '../../src/lib/query';
import { httpStatus, setRequestOrg } from '../../src/lib/trpc';
import { withOverPage } from '../../src/plan/overPage';
import { Centered, Launch } from '../../src/shell/Launch';
import { Pages } from '../../src/shell/Pages';
import { Shell } from '../../src/shell/Shell';
import { WhichServer } from '../../src/phone/OnPhone';
import { InItsProject } from '../../src/state/InItsProject';
import { LiveProvider } from '../../src/state/Live';
import { SessionProvider } from '../../src/state/session';
import { useOrganisationLeft } from '../../src/state/usePlace';
import { useWho } from '../../src/state/who';
import { useTheme } from '../../src/theme/ThemeProvider';
import { NotLoaded, Words } from '../../src/kit';
import { isWeb } from '../../src/ui';

/** Where this tab stands, as an address to come back to, with the task that is open over the page. */
const addressHere = (pathname: string) => withOverPage(isWeb ? window.location.pathname + window.location.search : pathname);

/**
 * Nobody is signed in here any more: to sign-in, and from there back to this page, and the task open over it, where their session ran out. A browser loads
 * the app anew for it, so that nothing they had open is left in this tab's memory. Without a connection it can't: the words
 * stand in place of their pages until it can. `from`: where it stood, if its pages went before this was drawn.
 */
function Left({ from }: { from: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  // Whoever signed out leaves nothing of where they were.
  const [next] = useState(() => (sessionEnded() ? (from ?? addressHere(pathname)) : '/'));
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
 * names; one that did hears `onLeft`. The pages go as this is drawn, and the router's address with them, so where it stood is
 * read at once (`onStood`).
 */
function NotSignedIn({ onStood }: { onStood: (address: string) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [next] = useState(() => addressHere(pathname));
  useEffect(() => {
    onStood(next);
    setRequestOrg(null);
    void clearLocalData().then((held) => {
      if (!held) router.replace(next === '/' ? '/sign-in' : { pathname: '/sign-in', params: { next } });
    });
  }, [router, next, onStood]);
  return <Launch />;
}

/** Every signed-in screen passes through here: no session means sign-in, no organisation means invitations. */
export default function SignedInLayout() {
  const router = useRouter();
  // Signed out on this device and the server hasn't heard of it: sign-in finishes that before anybody's pages are asked for.
  const [owed] = useState(signOutOwed);
  const { who: me, confirmed } = useWho({ asks: !owed });
  const userId = me.data?.user.id;
  // The device keeps their pages only from here on, and this tab shows them only then.
  const [holder, setHolder] = useState<string | null>(null);
  useEffect(() => {
    if (!userId || !confirmed || holder === userId) return;
    void keepFor(userId).then(({ after }) => {
      if (after) router.replace('/');
      setHolder(userId);
    });
  }, [userId, confirmed, holder, router]);
  useOrganisationLeft(holder === userId ? (me.data ?? undefined) : undefined);
  const [left, setLeft] = useState(false);
  useEffect(() => onLeft(() => setLeft(true)), []);
  const [stood, setStood] = useState<string | null>(null);

  if (owed || left) return <Left from={stood} />;
  if (me.isPending) return <Launch />;
  if (me.error && httpStatus(me.error) === 401) return <NotSignedIn onStood={setStood} />;
  if (me.error && (!confirmed || !me.data)) {
    return (
      <Centered>
        <NotLoaded error={me.error} onRetry={() => void me.refetch()} />
        <WhichServer at="trouble" />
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
        <LiveProvider>
          <Pages>{(open) => <InItsProject page={open}>{(page) => <Shell>{page}</Shell>}</InItsProject>}</Pages>
        </LiveProvider>
      </InstantProvider>
    </SessionProvider>
  );
}
