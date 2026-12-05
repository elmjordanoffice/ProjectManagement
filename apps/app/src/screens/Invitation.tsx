import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate } from '@almodeer/i18n';
import { local } from '../lib/local';
import { errorCode, useTRPC } from '../lib/trpc';
import type { Me } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Text, useToast } from '../ui';

type Pending = Me['pending'][number];

/** One invitation, in plain words, with the one action that accepts it. */
export function InvitationCard({ invitation }: { invitation: Pending }) {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const accept = useMutation(
    trpc.invitations.accept.mutationOptions({
      onSuccess: async ({ orgId }) => {
        local.set('org', orgId);
        if (invitation.projectId) local.set(`project:${orgId}`, invitation.projectId);
        await qc.invalidateQueries(trpc.me.get.queryFilter());
        router.replace('/');
      },
      onError: (e) => toast.error(errorCode(e) === 'notFound' ? t.m.invitation.notFound : t.m.common.errorTitle),
    }),
  );
  const line =
    invitation.projectName && invitation.projectRole
      ? interpolate(t.m.invitation.toProject, {
          name: invitation.invitedByName,
          project: invitation.projectName,
          role: t.m.projectRoles[invitation.projectRole],
        })
      : interpolate(t.m.invitation.toOrg, { name: invitation.invitedByName, org: invitation.orgName });
  return (
    <Card padding={space[6]}>
      <View style={{ gap: space[3] }}>
        <Text variant="body" autoDirection>
          {line}
        </Text>
        <Text variant="footnote" tone="muted">
          {interpolate(t.m.people.expires, { date: formatDate(t.locale, invitation.expiresAt, 'long') })}
        </Text>
        <View style={{ marginTop: space[2] }}>
          <Button
            label={t.m.invitation.accept}
            variant="primary"
            loading={accept.isPending}
            onPress={() => accept.mutate({ id: invitation.id })}
            block={t.layout === 'phone'}
          />
        </View>
      </View>
    </Card>
  );
}

/** For someone who belongs to no organisation yet but has invitations waiting. */
export function PendingOnly({ me }: { me: Me }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="title1" level={1} display>
        {t.m.invitation.title}
      </Text>
      {me.pending.map((p) => (
        <InvitationCard key={p.id} invitation={p} />
      ))}
    </View>
  );
}
