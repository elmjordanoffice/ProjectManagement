import { useState } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Alone } from '../../src/invited/Alone';
import { Received, Shut } from '../../src/invited/InvitedPage';
import { NotLoaded } from '../../src/kit/parts/States';
import { httpStatus, useTRPC } from '../../src/lib/trpc';
import { Launch } from '../../src/shell/Launch';
import { useWho } from '../../src/state/who';

/** The link someone was sent. Signed out, it asks them to sign in first and brings them back here. */
export default function InvitePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const { who: me, fresh, confirmed } = useWho();
  const invitation = me.data?.pending.find((p) => p.id === id);
  // Theirs to accept when the page opened. By now it may have ended, or been withdrawn.
  const [theirs, setTheirs] = useState<string | null>(null);
  if (invitation && theirs !== id) setTheirs(id);
  const withdrawn = useQuery(trpc.invitations.withdrawn.queryOptions({ id }, { enabled: fresh && !me.isFetching && !!me.data && !invitation }));
  if (me.isPending || (!confirmed && !me.error)) return <Launch />;
  if ((me.error && httpStatus(me.error) === 401) || (!me.error && !me.data)) return <Redirect href={{ pathname: '/sign-in', params: { next: `/invite/${id}` } }} />;
  // The account kept on this device may be somebody else's, or from before the invitation was sent, and then it doesn't list it.
  if (!me.data || !confirmed || (!invitation && !fresh))
    return (
      <Alone who={null}>
        <NotLoaded error={me.error} onRetry={() => void me.refetch()} />
      </Alone>
    );
  // Until the invitation is found the page claims none.
  if (!invitation && (me.isFetching || withdrawn.isLoading)) return <Launch />;
  return invitation ? <Received me={me.data} invitation={invitation} /> : <Shut me={me.data} back={`/invite/${id}`} over={withdrawn.data?.withdrawn ? 'withdrawn' : theirs === id ? 'meanwhile' : null} />;
}
