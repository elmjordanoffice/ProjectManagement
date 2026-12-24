import { useState } from 'react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { authClient, devSignIn, fetchServerConfig, settleSignOut } from '../lib/auth';
import { sessionEnded } from '../lib/owner';
import { clearLocalData } from '../lib/query';
import { signingIn, type WayIn } from '../lib/wayIn';
import { passOn } from '../task/drafts';

/** Why somebody is still at sign-in, and where it is said: under the ways in, or beside the list for development. */
export interface Wrong {
  why: 'failed' | 'cancelled' | 'notLinked' | 'notInvited' | 'notConfirmed' | 'dev';
}

/** Only an address inside the app is a place to go on to. */
export const insideApp = (next: string | undefined): string => (next && /^\/(?![/\\])/.test(next) ? next : '/');

/**
 * What a sign-in sent somebody back with. `account_not_linked`: the address has an account that was opened with another way
 * in, and the server joins the two only when both confirmed the address (apps/server/src/auth.ts), so the way they came
 * before works in either case. `not_invited` and `email_not_confirmed` are the server's own rule on who may open an account.
 */
const BACK: Partial<Record<string, Wrong['why']>> = { access_denied: 'cancelled', account_not_linked: 'notLinked', not_invited: 'notInvited', email_not_confirmed: 'notConfirmed' };
const cameBack = (error: string): Wrong => ({ why: BACK[error] ?? 'failed' });

/** The ways in, what became of the last try, and where it leads. */
export function useSignIn() {
  const router = useRouter();
  const { next: asked, error } = useLocalSearchParams<{ next?: string; error?: string }>();
  const next = insideApp(asked);
  const config = useQuery({ queryKey: ['serverConfig'], queryFn: fetchServerConfig, staleTime: 60_000 });
  // The check answers "no session" without an error, and a sign-out that is still owed is finished before it.
  const session = useQuery({ queryKey: ['session'], queryFn: () => settleSignOut().then(() => authClient.getSession()), retry: false, gcTime: 0 });
  const [ended] = useState(sessionEnded);
  const [wrong, setWrong] = useState<Wrong | null>(() => (error ? cameBack(error) : null));
  /** The way that was pressed, or the address of the person that was chosen. */
  const [going, setGoing] = useState<string | null>(null);
  const stay = (because: Wrong) => {
    setGoing(null);
    setWrong(because);
  };

  const withAccount = async (way: WayIn) => {
    setGoing(way);
    setWrong(null);
    try {
      await settleSignOut();
      // Whatever this device kept is forgotten before the sign-in starts, so it is never shown to whoever signs in next.
      await clearLocalData();
      signingIn(way);
      const origin = typeof window === 'undefined' ? '' : window.location.origin;
      const { error: refused } = await authClient.signIn.social({ provider: way, callbackURL: `${origin}${next}`, errorCallbackURL: `${origin}/sign-in?next=${encodeURIComponent(next)}` });
      if (refused) stay({ why: 'failed' });
      else passOn();
    } catch {
      stay({ why: 'failed' });
    }
  };

  const asPerson = async (email: string) => {
    setGoing(email);
    setWrong(null);
    try {
      await settleSignOut();
      await devSignIn(email);
      await clearLocalData();
      signingIn('dev');
      router.replace(next as Href);
    } catch {
      stay({ why: 'dev' });
    }
  };

  return { next, ended, config, signedIn: !!session.data?.data?.user, wrong, going, withAccount, asPerson };
}
