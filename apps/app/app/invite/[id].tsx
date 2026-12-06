import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { httpStatus, useTRPC } from '../../src/lib/trpc';
import { InvitationCard } from '../../src/screens/Invitation';
import { Centered, Launch } from '../../src/shell/Launch';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Button, ErrorState, Text } from '../../src/ui';

/** The link someone was sent. Signed out, it asks them to sign in first and brings them back here. */
export default function InvitePage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const me = useQuery(trpc.me.get.queryOptions());
  if (me.isPending) return <Launch />;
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
  const invitation = me.data.pending.find((p) => p.id === id);
  return (
    <Centered>
      <View style={{ gap: space[4] }}>
        <Text variant="title1" level={1} display>
          {t.m.invitation.title}
        </Text>
        {invitation ? (
          <InvitationCard invitation={invitation} />
        ) : (
          <>
            <Text variant="body" tone="muted">
              {t.m.invitation.notFound}
            </Text>
            {me.data.organisations.length > 0 ? <Button label={t.m.invitation.openProject} variant="primary" onPress={() => router.replace('/')} /> : null}
          </>
        )}
      </View>
    </Centered>
  );
}
