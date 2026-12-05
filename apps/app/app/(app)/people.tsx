import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate } from '@almodeer/i18n';
import { useTRPC } from '../../src/lib/trpc';
import { InviteSheet } from '../../src/screens/InviteSheet';
import { useProject } from '../../src/screens/hooks';
import { useSession } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  IconButton,
  ListRow,
  PageHeader,
  PageSkeleton,
  Tag,
  Text,
  useToast,
} from '../../src/ui';
import { CopyIcon, TrashIcon, UserPlusIcon } from '../../src/ui/icons';

/** Everyone on the project, by party, and the invitations still waiting to be accepted. */
export default function People() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const session = useSession();
  const params = useLocalSearchParams<{ invite?: string }>();
  const project = useProject();
  const projectId = session.project?.id ?? '';
  const people = useQuery(trpc.projects.people.queryOptions({ projectId }, { enabled: !!projectId }));
  const canInvite = project.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!projectId && canInvite }));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState<{ id: string; email: string } | null>(null);

  useEffect(() => {
    if (params.invite && canInvite) {
      setInviteOpen(true);
      router.setParams({ invite: undefined });
    }
  }, [params.invite, canInvite, router]);

  const revoke = useMutation(
    trpc.invitations.revoke.mutationOptions({
      onSuccess: async () => {
        setWithdrawing(null);
        toast.success(t.m.people.withdrawn);
        await qc.invalidateQueries(trpc.invitations.list.queryFilter());
      },
      onError: () => toast.error(t.m.common.errorTitle),
    }),
  );

  if (people.isPending || project.isPending) return <PageSkeleton rows={5} />;
  if (!people.data || !project.data) return <ErrorState onRetry={() => void people.refetch()} detail={people.error?.message} />;

  const myEmail = session.me.user.email;
  const parties = people.data.parties;
  const phone = t.layout === 'phone';

  return (
    <View style={{ gap: space[8] }}>
      <PageHeader
        title={t.m.people.title}
        subtitle={t.m.people.intro}
        action={canInvite ? <Button label={t.m.people.invite} icon={UserPlusIcon} variant="primary" onPress={() => setInviteOpen(true)} block={phone} /> : undefined}
      />

      {parties.map((party) => (
        <View key={party.id} style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
            <Text variant="headline" level={2} autoDirection>
              {party.name}
            </Text>
            <Tag label={t.m.partyKinds[party.kind]} />
          </View>
          <Card padding={space[1]}>
            {party.people.length === 0 ? (
              <Text variant="body" tone="muted" style={{ padding: space[4] }}>
                {t.m.people.emptyParty}
              </Text>
            ) : (
              <View role="list">
                {party.people.map((person, i) => (
                  <View key={person.id} role="listitem">
                    {i > 0 ? <Divider inset={space[4] + 32 + space[3]} /> : null}
                    <ListRow
                      leading={<Avatar name={person.name} />}
                      title={person.name}
                      subtitle={[
                        ...new Set([person.roleTitle, person.projectRole ? t.m.projectRoles[person.projectRole] : null].filter(Boolean)),
                      ].join(' · ')}
                      trailing={
                        <View style={{ flexDirection: 'row', gap: space[2] }}>
                          {person.email === myEmail ? <Tag label={t.m.people.you} /> : null}
                          {!person.hasAccount ? <Tag label={t.m.people.noAccount} outline /> : null}
                        </View>
                      }
                    />
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>
      ))}

      {canInvite && invitations.data && invitations.data.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <Text variant="headline" level={2}>
            {t.m.people.pendingTitle}
          </Text>
          <Card padding={space[1]}>
            <View role="list">
              {invitations.data.map((inv, i) => (
                <View key={inv.id} role="listitem">
                  {i > 0 ? <Divider inset={space[4]} /> : null}
                  <ListRow
                    title={inv.email}
                    titleLang="en"
                    subtitle={[
                      t.m.projectRoles[inv.projectRole],
                      inv.partyName,
                      interpolate(t.m.people.expires, { date: formatDate(t.locale, inv.expiresAt, 'medium') }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    trailing={
                      <View style={{ flexDirection: 'row', gap: space[1] }}>
                        <IconButton
                          icon={CopyIcon}
                          label={`${t.m.people.copyLink}: ${inv.email}`}
                          onPress={() =>
                            void Clipboard.setStringAsync(inv.link).then(() => toast.success(t.m.people.linkCopied))
                          }
                        />
                        <IconButton
                          icon={TrashIcon}
                          label={`${t.m.people.withdraw}: ${inv.email}`}
                          onPress={() => setWithdrawing({ id: inv.id, email: inv.email })}
                        />
                      </View>
                    }
                  />
                </View>
              ))}
            </View>
          </Card>
        </View>
      ) : null}

      {canInvite ? (
        <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} projectId={projectId} parties={parties} />
      ) : null}
      <ConfirmDialog
        open={withdrawing !== null}
        title={interpolate(t.m.people.withdrawTitle, { email: withdrawing?.email ?? '' })}
        body={t.m.people.withdrawBody}
        confirmLabel={t.m.people.withdraw}
        destructive
        busy={revoke.isPending}
        onCancel={() => setWithdrawing(null)}
        onConfirm={() => withdrawing && revoke.mutate({ id: withdrawing.id })}
      />
    </View>
  );
}
