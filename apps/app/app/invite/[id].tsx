import { Redirect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Alone } from '../../src/invited/Alone';
import { Received, Shut } from '../../src/invited/InvitedPage';
import { NotLoaded } from '../../src/kit/parts/States';
import { httpStatus, useTRPC } from '../../src/lib/trpc';
import { Launch } from '../../src/shell/Launch';

/** The link someone was sent. Signed out, it asks them to sign in first and brings them back here. */
export default function InvitePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  // Asked afresh: an account answer kept from before the invitation was sent would not list it.
  const me = useQuery(trpc.me.get.queryOptions(undefined, { refetchOnMount: 'always' }));
  const invitation = me.data?.pending.find((p) => p.id === id);
  const known = !me.isPending && !me.isFetching;
  const withdrawn = useQuery(trpc.invitations.withdrawn.queryOptions({ id }, { enabled: known && !!me.data && !invitation }));
  // Until the invitation is found the page claims none.
  if (me.isPending || (!invitation && (me.isFetching || withdrawn.isLoading))) return <Launch />;
  if ((me.error && httpStatus(me.error) === 401) || (!me.error && !me.data)) return <Redirect href={{ pathname: '/sign-in', params: { next: `/invite/${id}` } }} />;
  if (!me.data)
    return (
      <Alone who={null}>
        <NotLoaded error={me.error} onRetry={() => void me.refetch()} />
      </Alone>
    );
  return invitation ? <Received me={me.data} invitation={invitation} /> : <Shut me={me.data} back={`/invite/${id}`} withdrawn={withdrawn.data?.withdrawn} />;
}
