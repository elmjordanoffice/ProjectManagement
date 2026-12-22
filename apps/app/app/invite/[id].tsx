import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { httpStatus, useTRPC } from '../../src/lib/trpc';
import { InvitationCard } from '../../src/screens/Invitation';
import { Centered, Launch } from '../../src/shell/Launch';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Button, ErrorState, Text, useDocumentTitle } from '../../src/ui';

/** The link someone was sent. Signed out, it asks them to sign in first and brings them back here. */
export default function InvitePage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  // Asked afresh: an account answer kept from before the invitation was sent would not list it.
  const me = useQuery(trpc.me.get.queryOptions(undefined, { refetchOnMount: 'always' }));
  const invitation = me.data?.pending.find((p) => p.id === id);
  const looking = me.isPending || (me.isFetching && !invitation);
  // Until the invitation is found the page claims none, in the tab's title too.
  const title = invitation ? t.m.invitation.title : t.m.invitation.cannotOpen;
  useDocumentTitle(looking || !me.data ? null : title, t.m.common.appName);
  if (looking) return <Launch />;
  if ((me.error && httpStatus(me.error) === 401) || (!me.error && !me.data)) {
    return <Redirect href={{ pathname: '/sign-in', params: { next: `/invite/${id}` } }} />;
  }
  if (!me.data) {
    return (
      <Centered>
        <ErrorState onRetry={() => void me.refetch()} detail={me.error?.message} />
      </Centered>
    );
  }
  return (
    <Centered>
      <View style={{ gap: space[4] }}>
        <Text variant="title1" level={1} display>
          {title}
        </Text>
        {invitation ? (
          <InvitationCard invitation={invitation} />
        ) : (
          <>
            <Text variant="body" tone="muted">
              {me.data.user.emailVerified ? t.m.invitation.notFound : interpolate(t.m.invitation.unconfirmed, { email: me.data.user.email })}
            </Text>
            {me.data.organisations.length > 0 ? <Button label={t.m.invitation.toApp} variant="primary" onPress={() => router.replace('/')} /> : null}
          </>
        )}
      </View>
    </Centered>
  );
}
