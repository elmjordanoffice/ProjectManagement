import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { partyColor, radius, space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { useTRPC } from '../../src/lib/trpc';
import { PersonButton } from '../../src/people/PersonSheet';
import { roleLine } from '../../src/people/roleLine';
import { useSeesPlan } from '../../src/plan/data';
import { InviteSheet } from '../../src/screens/InviteSheet';
import { useProject } from '../../src/screens/hooks';
import { useSession } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import {
  Avatar,
  Bento,
  BentoItem,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  IconButton,
  ListRow,
  PageHeader,
  PageSkeleton,
  PressLink,
  Reveal,
  Tag,
  Text,
  useToast,
} from '../../src/ui';
import { CaretRightIcon, CopyIcon, TrashIcon, UserPlusIcon } from '../../src/ui/icons';

/**
 * Everyone on the project, by party, and the invitations still waiting to be accepted. Each person
 * opens their sheet; for those who see the plan, each outside party's name opens its page (UX-18).
 */
export default function People() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const session = useSession();
  const sees = useSeesPlan();
  const params = useLocalSearchParams<{ invite?: string }>();
  const project = useProject();
  const projectId = session.project?.id ?? '';
  const people = useQuery(trpc.projects.people.queryOptions({ projectId }, { enabled: !!projectId }));
  const canInvite = project.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!projectId && canInvite }));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState<{
    id: string;
    email: string;
  } | null>(null);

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
        toast.success(t.m.team.withdrawn);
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
  // A guest reads the project from their own side: "Our team" would mean the opposite to them, and
  // whether our staff have accounts is not their business. A guest sees only their own party
  // besides ours and the sponsor's, so any other party on their page is theirs.
  const guest = session.orgRole === 'guest';
  const kindLabel = (kind: (typeof parties)[number]['kind']) =>
    !guest || kind === 'sponsor' ? t.m.partyKinds[kind] : kind === 'internal' ? t.m.team.guestKinds.internal : t.m.team.guestKinds.own;

  return (
    <View style={{ gap: space[5] }}>
      <PageHeader
        eyebrow={`${pluralise(
          t.locale,
          t.m.team.count,
          parties.reduce((n, p) => n + p.people.length, 0),
        )} · ${pluralise(t.locale, t.m.team.parties, parties.length)}`}
        title={t.m.team.title}
        subtitle={t.m.team.intro}
        action={
          canInvite ? (
            <Button label={t.m.team.invite} icon={UserPlusIcon} variant="primary" onPress={() => setInviteOpen(true)} block={phone} />
          ) : undefined
        }
      />

      {parties.map((party, index) => (
        <Reveal key={party.id} order={index}>
          <Card padding={phone ? space[4] : space[6]}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                marginBottom: space[5],
              }}
            >
              <View
                aria-hidden
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radius.m - 2,
                  borderCurve: 'continuous',
                  backgroundColor: partyColor[party.kind],
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
                }}
              >
                <Text
                  variant="headline"
                  weight="700"
                  tone="inherit"
                  style={{ color: '#FFFFFF' }}
                  display
                  autoDirection
                  maxFontSizeMultiplier={1.2}
                >
                  {party.name.trim().charAt(0).toUpperCase()}
                </Text>
              </View>
              {sees && party.kind !== 'internal' ? (
                <PressLink
                  href={`/team/${party.id}`}
                  // Named by what it shows, the party's name, kind and size, so what is heard matches what is seen.
                  style={({ hovered }) => ({
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[2],
                    minHeight: 44,
                    marginVertical: -space[1],
                    paddingHorizontal: space[2],
                    marginHorizontal: -space[2],
                    borderRadius: radius.s,
                    backgroundColor: hovered ? t.c.glassHover : 'transparent',
                  })}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="title2" level={2} display autoDirection>
                      {party.name}
                    </Text>
                    <Text variant="footnote" tone="muted">
                      {`${kindLabel(party.kind)} · ${pluralise(t.locale, t.m.team.count, party.people.length)}`}
                    </Text>
                  </View>
                  <CaretRightIcon size={18} color={t.c.inkMuted} style={t.isRTL ? { transform: [{ scaleX: -1 }] } : undefined} />
                </PressLink>
              ) : (
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="title2" level={2} display autoDirection>
                    {party.name}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {`${kindLabel(party.kind)} · ${pluralise(t.locale, t.m.team.count, party.people.length)}`}
                  </Text>
                </View>
              )}
            </View>
            {party.people.length === 0 ? (
              <Text variant="body" tone="muted">
                {t.m.team.emptyParty}
              </Text>
            ) : (
              <View role="list">
                <Bento minColumn={phone ? 260 : 230} gap={space[3]}>
                  {party.people.map((person) => (
                    <BentoItem key={person.id}>
                      <View role="listitem" style={{ flex: 1 }}>
                      <PersonButton
                        personId={person.id}
                        style={({ hovered }) => ({
                          flex: 1,
                          flexDirection: 'row',
                          gap: space[3],
                          padding: space[4],
                          borderRadius: radius.m,
                          backgroundColor: hovered ? t.c.glassHover : t.c.surface,
                        })}
                      >
                        <Avatar name={person.name} color={partyColor[party.kind]} size={40} />
                        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                          <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                            {person.name}
                          </Text>
                          <Text variant="footnote" tone="muted" numberOfLines={2} autoDirection>
                            {roleLine(t.m, person.roleTitle, person.projectRole)}
                          </Text>
                          {person.email === myEmail || (!person.hasAccount && !guest) ? (
                            <View
                              style={{
                                flexDirection: 'row',
                                gap: space[2],
                                marginTop: space[2],
                                flexWrap: 'wrap',
                              }}
                            >
                              {person.email === myEmail ? <Tag label={t.m.team.you} /> : null}
                              {!person.hasAccount && !guest ? <Tag label={t.m.team.noAccount} outline /> : null}
                            </View>
                          ) : null}
                        </View>
                      </PersonButton>
                      </View>
                    </BentoItem>
                  ))}
                </Bento>
              </View>
            )}
          </Card>
        </Reveal>
      ))}

      {canInvite && invitations.data && invitations.data.length > 0 ? (
        <View style={{ gap: space[3], marginTop: space[3] }}>
          <Text variant="title2" level={2} display>
            {t.m.team.pendingTitle}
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
                      interpolate(t.m.team.expires, {
                        date: formatDate(t.locale, inv.expiresAt, 'medium'),
                      }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    trailing={
                      <View style={{ flexDirection: 'row', gap: space[1] }}>
                        <IconButton
                          icon={CopyIcon}
                          label={`${t.m.team.copyLink}: ${inv.email}`}
                          onPress={() => void Clipboard.setStringAsync(inv.link).then(() => toast.success(t.m.team.linkCopied))}
                        />
                        <IconButton
                          icon={TrashIcon}
                          label={`${t.m.team.withdraw}: ${inv.email}`}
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

      {canInvite ? <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} projectId={projectId} parties={parties} /> : null}
      <ConfirmDialog
        open={withdrawing !== null}
        title={interpolate(t.m.team.withdrawTitle, {
          email: withdrawing?.email ?? '',
        })}
        body={t.m.team.withdrawBody}
        confirmLabel={t.m.team.withdraw}
        destructive
        busy={revoke.isPending}
        onCancel={() => setWithdrawing(null)}
        onConfirm={() => withdrawing && revoke.mutate({ id: withdrawing.id })}
      />
    </View>
  );
}
