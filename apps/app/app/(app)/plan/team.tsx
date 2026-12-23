import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { partyColor, radius, space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { saveErrorText } from '../../../src/lib/readErrorText';
import { useTRPC } from '../../../src/lib/trpc';
import { PersonButton, usePersonSheet } from '../../../src/people/PersonSheet';
import { roleLine } from '../../../src/people/roleLine';
import { usePlan, useSeesPlan } from '../../../src/plan/data';
import { PeopleNeedingMe, type PersonNeed } from '../../../src/visuals';
import { ShowAsList, useShowAsList } from '../../../src/ui/ShowAsList';
import { InviteSheet } from '../../../src/screens/InviteSheet';
import { ResponsibilitiesView, TeamViews, useTeamViews } from '../../../src/registers/ResponsibilitiesView';
import { useProject } from '../../../src/screens/hooks';
import { useSession } from '../../../src/state/session';
import { useTheme } from '../../../src/theme/ThemeProvider';
import {
  Avatar,
  Bento,
  BentoItem,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Group,
  GroupRow,
  Icon,
  IconButton,
  ListRow,
  PageHeader,
  PageSkeleton,
  PressLink,
  Reveal,
  Tag,
  Text,
  useToast,
} from '../../../src/ui';
import { CaretRightIcon, CopyIcon, TrashIcon, UserPlusIcon } from '../../../src/ui/icons';

/**
 * Everyone on the project, by party, and the invitations still waiting to be accepted
 * (docs/redesign.md section 3). The page answers first with how many people and parties there are,
 * then the people as avatars by party, our own side with a ring of each person's planned week for
 * those who may see it (workload only, never a score). The people with their roles and accounts are
 * one tap deeper on a tablet or a desktop, behind "Show as a list", and the inset grouped list under
 * the avatars on a phone. Each person opens their sheet; for those who see the plan, each outside
 * party's name opens its page (UX-18).
 */
/** Where the hairlines between a party's rows start on a phone: past the avatar. */
const PERSON_INSET = space[4] + 36 + space[3];

/** A party's coloured tile with its initial. */
function PartyTile({ name, color, size }: { name: string; color: string; size: number }) {
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size > 40 ? radius.m - 2 : radius.s,
        borderCurve: 'continuous',
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
      }}
    >
      <Text variant="headline" weight="700" tone="inherit" style={{ color: '#FFFFFF' }} display autoDirection maxFontSizeMultiplier={1.2}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * One party's people as avatars, under the party's name; for those who see the plan, an outside
 * party's name opens its page. Our side's avatars carry the ring of their week where the reader may
 * see it.
 */
function PartyAvatars({
  name,
  kind,
  color,
  href,
  people,
  onPersonPress,
}: {
  name: string;
  kind: string;
  color: string;
  href?: string;
  people: PersonNeed[];
  onPersonPress: (id: string) => void;
}) {
  const t = useTheme();
  const line = `${kind} · ${pluralise(t.locale, t.m.team.count, people.length)}`;
  const heading = (
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text variant="headline" level={3} autoDirection>
        {name}
      </Text>
      <Text variant="footnote" tone="muted">
        {line}
      </Text>
    </View>
  );
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <PartyTile name={name} color={color} size={32} />
        {href ? (
          <PressLink
            href={href}
            ring="inner"
            style={({ hovered }) => ({
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[2],
              minHeight: 44,
              paddingHorizontal: space[2],
              marginHorizontal: -space[2],
              borderRadius: radius.s,
              backgroundColor: hovered ? t.c.glassHover : 'transparent',
            })}
          >
            {heading}
            <Icon icon={CaretRightIcon} size={16} color={t.c.inkMuted} directional />
          </PressLink>
        ) : (
          heading
        )}
      </View>
      {people.length === 0 ? (
        <Text variant="body" tone="muted">
          {t.m.team.emptyParty}
        </Text>
      ) : (
        <PeopleNeedingMe people={people} title={`${name}, ${line}`} onPersonPress={onPersonPress} />
      )}
    </View>
  );
}

/** Team and roles: the Team view, and the responsibility matrix as its Responsibilities view (docs/spaces-and-registers.md section 3.3). */
export default function TeamPage() {
  const { view } = useTeamViews();
  return view === 'responsibilities' ? <Responsibilities /> : <People />;
}

function Responsibilities() {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader compact title={t.m.team.title} fact={t.m.registerPages.names.responsibilities} />
      <View style={{ marginTop: -space[4] }}>
        <TeamViews />
      </View>
      <ResponsibilitiesView />
    </View>
  );
}

function People() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const session = useSession();
  const sees = useSeesPlan();
  const personSheet = usePersonSheet();
  const params = useLocalSearchParams<{ invite?: string }>();
  const teamViews = useTeamViews();
  const asList = useShowAsList();
  const project = useProject();
  const projectId = session.project?.id ?? '';
  const people = useQuery(trpc.projects.people.queryOptions({ projectId }, { enabled: !!projectId }));
  const canInvite = project.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!projectId && canInvite }));
  // This week and next, as Health counts them, for each person on our side whose week the server says the reader may see.
  const plan = usePlan();
  const week = useQuery(trpc.tasks.workload.queryOptions({ projectId, weeks: 2 }, { enabled: !!projectId && sees && !!plan.data?.workload }));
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
      onError: (e) => toast.error(saveErrorText(t, e)),
    }),
  );

  if (people.isPending || project.isPending) return <PageSkeleton rows={5} />;
  if (!people.data || !project.data) return <ErrorState onRetry={() => void people.refetch()} detail={people.error?.message} />;

  const myEmail = session.me.user.email;
  const parties = people.data.parties;
  const phone = t.layout === 'phone';
  // A guest reads the project from their own side: "Our side" would mean the opposite to them, and
  // whether our staff have accounts is not their business. A guest sees only their own party
  // besides ours and the sponsor's, so any other party on their page is theirs.
  const guest = session.orgRole === 'guest';
  const kindLabel = (kind: (typeof parties)[number]['kind']) =>
    !guest || kind === 'sponsor' ? t.m.partyKinds[kind] : kind === 'internal' ? t.m.team.guestKinds.internal : t.m.team.guestKinds.own;

  const headcount = parties.reduce((n, p) => n + p.people.length, 0);
  // Workload is the week's planned days against the days each person can work; it is ours to plan, so only our side has rings.
  const load = new Map((week.data?.people ?? []).map((p) => [p.personId, p.cells]));
  // On a phone the list sits under the avatars; wider, it is one tap deeper.
  const view: 'glance' | 'list' = !phone && asList ? 'list' : 'glance';
  const partyLink = (party: (typeof parties)[number]) => (sees && party.kind !== 'internal' ? `/plan/team/${party.id}` : undefined);

  return (
    <View style={{ gap: space[5] }}>
      <PageHeader title={t.m.team.title} main={canInvite ? { label: t.m.team.invite, icon: UserPlusIcon, onPress: () => setInviteOpen(true) } : undefined} />
      {teamViews.offered.length > 1 ? (
        <View style={{ marginTop: phone ? -space[2] : -space[6] }}>
          <TeamViews />
        </View>
      ) : null}
      {/* The page's answer: who is on it, in a sentence. */}
      <Text variant="title2" level={2} style={{ marginTop: teamViews.offered.length > 1 ? 0 : phone ? -space[2] : -space[6] }}>
        {interpolate(t.m.team.sentence, { people: pluralise(t.locale, t.m.team.count, headcount), parties: pluralise(t.locale, t.m.team.parties, parties.length) })}
      </Text>
      {phone ? null : <ShowAsList list={view === 'list'} toList={t.m.team.showList} toVisual={t.m.team.showAvatars} />}
      {view === 'glance' ? (
        <Card padding={phone ? space[5] : space[6]}>
          <View style={{ gap: space[6] }}>
            {parties.map((party) => (
              <PartyAvatars
                key={party.id}
                name={party.name}
                kind={kindLabel(party.kind)}
                color={partyColor[party.kind]}
                href={partyLink(party)}
                people={party.people.map((person) => {
                  const [now, next] = party.kind === 'internal' ? (load.get(person.id) ?? []) : [];
                  return {
                    id: person.id,
                    name: person.name,
                    color: partyColor[party.kind],
                    assigned: now?.assignedDays ?? null,
                    capacity: now?.capacityDays ?? null,
                    next: next ? { assigned: next.assignedDays, capacity: next.capacityDays } : null,
                  };
                })}
                onPersonPress={(id) => personSheet.open(id)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {phone
        ? parties.map((party) => (
            // On a phone each party is a group of rows, as an iOS list draws one: the party, then its people.
            <Group key={party.id} title={`${kindLabel(party.kind)} · ${pluralise(t.locale, t.m.team.count, party.people.length)}`} label={party.name} inset={PERSON_INSET}>
              <GroupRow title={party.name} leading={<PartyTile name={party.name} color={partyColor[party.kind]} size={36} />} href={partyLink(party)} />
              {party.people.length === 0 ? <GroupRow title={t.m.team.emptyParty} /> : null}
              {party.people.map((person) => {
                // The tag at the row's end is drawn only, so its word is read after the name instead.
                const tag = person.email === myEmail ? { label: t.m.team.you, outline: false } : !person.hasAccount && !guest ? { label: t.m.team.noAccount, outline: true } : null;
                return (
                  <GroupRow
                    key={person.id}
                    title={person.name}
                    subtitle={roleLine(t.m, person.roleTitle, person.projectRole)}
                    leading={<Avatar name={person.name} color={partyColor[party.kind]} size={36} />}
                    trailing={tag ? <Tag label={tag.label} outline={tag.outline} /> : undefined}
                    description={tag?.label}
                    onPress={() => personSheet.open(person.id)}
                  />
                );
              })}
            </Group>
          ))
        : null}
      {view !== 'list' ? null : parties.map((party, index) => (
        <Reveal key={party.id} order={index}>
          <Card padding={space[6]}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                marginBottom: space[5],
              }}
            >
              <PartyTile name={party.name} color={partyColor[party.kind]} size={44} />
              {partyLink(party) ? (
                <PressLink
                  href={partyLink(party)!}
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
