import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate } from '@almodeer/i18n';
import { local } from '../lib/local';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { endSession, type Me } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Segmented, Text, useDocumentTitle, useToast } from '../ui';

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
        // The organisation just joined opens next. SessionProvider forgets the answers kept for
        // the one open before ahead of any page, so its projects never show under the new name.
        await qc.invalidateQueries(trpc.me.get.queryFilter());
        router.replace('/');
      },
      onError: (e) => {
        const code = errorCode(e);
        // notAllowed: the database keeps a client or vendor representative a guest of the organisation.
        if (code === 'notAllowed') toast.error(interpolate(t.m.invitation.staysGuest, { name: invitation.invitedByName }));
        else toast.error(code === 'notFound' ? t.m.invitation.notFound : saveErrorText(t, e));
      },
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
          {interpolate(t.m.team.expires, { date: formatDate(t.locale, invitation.expiresAt, 'long') })}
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

/**
 * For someone who belongs to no organisation yet but has invitations waiting. They can still
 * change the language, or sign out if this is not the account they meant to use.
 */
export function PendingOnly({ me }: { me: Me }) {
  const t = useTheme();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  useDocumentTitle(t.m.invitation.title, t.m.common.appName);
  const signOut = async () => {
    setLeaving(true);
    await endSession();
    router.replace('/sign-in');
  };
  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
        <Segmented
          label={t.m.account.language}
          value={t.locale}
          onChange={t.setLocale}
          segments={[
            { value: 'en', label: 'English', lang: 'en' },
            { value: 'ar', label: 'العربية', lang: 'ar' },
          ]}
        />
        <Button label={t.m.account.signOut} variant="quiet" loading={leaving} onPress={() => void signOut()} />
      </View>
      <Text variant="title1" level={1} display>
        {t.m.invitation.title}
      </Text>
      {me.pending.map((p) => (
        <InvitationCard key={p.id} invitation={p} />
      ))}
    </View>
  );
}
