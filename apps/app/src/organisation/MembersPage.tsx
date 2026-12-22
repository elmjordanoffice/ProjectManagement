/**
 * Organisation → Members «الأعضاء» (docs/delivery-and-agile.md section 4.7), for owners and admins:
 * each member's organisation role, whether they may create projects while the organisation lists
 * them, and the projects they are on with their role on each; inviting a member with a role and no
 * project, changing a role and removing someone. An owner's role is changed only by another owner,
 * and the organisation keeps one. Never anyone's activity, count of work or workload.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { seesEveryProject, type OrgRole } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, ErrorState, MoreActions, PageSkeleton, RadioGroup, Sheet, Switch, Table, Tag, Text, TextField, useTableRoom, useToast, type TableColumn } from '../ui';
import { CopyIcon, TrashIcon, UserCircleIcon, UserPlusIcon } from '../ui/icons';
import { OrganisationPage } from './OrganisationArea';
import { membersSentence } from './words';

type Members = AppRouterOutputs['organisation']['members'];
type Member = Members['members'][number];
type Theme = ReturnType<typeof useTheme>;

const ROLES: Exclude<OrgRole, 'guest'>[] = ['owner', 'admin', 'portfolio_lead', 'member'];
const INVITE_ROLES = ['member', 'portfolio_lead', 'admin'] as const;

function refusal(t: Theme, e: unknown): string {
  const w = t.m.projects.organisation.memberList.refused;
  const code = errorCode(e);
  if (code === 'lastOwner' || code === 'alreadyMember' || code === 'alreadyInvited' || code === 'notYourself') return w[code];
  if (code === 'notAllowed') return w.ownerOnly;
  return saveErrorText(t, e);
}

function useRefreshMembers() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter())]);
}

/** Invites someone to the organisation; nothing is emailed: the link is copied and sent by the person inviting. */
function InviteSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMembers();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof INVITE_ROLES)[number]>('member');
  const [link, setLink] = useState<string | null>(null);
  const phone = t.layout === 'phone';
  const invite = useMutation({
    mutationFn: () => client.organisation.invite.mutate({ email: email.trim(), role }),
    onSuccess: async (r) => {
      setLink(r.link);
      await refresh();
    },
    onError: (e) => toast.error(refusal(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.inviteTitle}
      description={w.inviteBody}
      width={520}
      footer={
        link ? (
          <Button label={t.m.common.done} variant="primary" block={phone} onPress={onClose} />
        ) : (
          <>
            <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
            <Button label={w.makeLink} variant="primary" disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())} loading={invite.isPending} block={phone} onPress={() => invite.mutate()} />
          </>
        )
      }
    >
      {link ? (
        <View style={{ gap: space[3] }}>
          <Text variant="body">{interpolate(w.linkReady, { email: email.trim() })}</Text>
          <Text variant="footnote" lang="en" selectable>
            {link}
          </Text>
          <Button
            label={w.copy}
            icon={CopyIcon}
            onPress={() => {
              void Clipboard.setStringAsync(link).then(() => toast.success(w.copied));
            }}
          />
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          <TextField label={w.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={254} />
          <RadioGroup<(typeof INVITE_ROLES)[number]> label={w.role} value={role} onChange={setRole} options={INVITE_ROLES.map((r) => ({ value: r, label: t.m.orgRoles[r] }))} />
        </View>
      )}
    </Sheet>
  );
}

/** Changes one member's organisation role. */
function RoleSheet({ member, myRole, onClose }: { member: Member; myRole: OrgRole; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMembers();
  const [role, setRole] = useState<Exclude<OrgRole, 'guest'>>(member.role === 'guest' ? 'member' : member.role);
  const phone = t.layout === 'phone';
  // Only an owner makes someone an owner.
  const roles = ROLES.filter((r) => r !== 'owner' || myRole === 'owner');
  const save = useMutation({
    mutationFn: () => client.organisation.setRole.mutate({ userId: member.userId, role }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.roleChanged, { name: member.name, role: t.m.orgRoles[role] }));
      onClose();
    },
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e));
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.changeRole, { name: member.name })}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.projects.settings.save} variant="primary" disabled={role === member.role} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <RadioGroup<Exclude<OrgRole, 'guest'>> label={w.role} value={role} onChange={setRole} options={roles.map((r) => ({ value: r, label: t.m.orgRoles[r] }))} />
    </Sheet>
  );
}

/** What an owner or admin may change of one member, in a "⋯" menu: their role, and removing them, each confirmed in a sheet. */
function MemberMore({ member, myRole, guest }: { member: Member; myRole: OrgRole; guest?: boolean }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMembers();
  const [changing, setChanging] = useState(false);
  const [removing, setRemoving] = useState(false);
  const remove = useMutation({
    mutationFn: () => client.organisation.removeMember.mutate({ userId: member.userId }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.removed, { name: member.name }));
    },
    onError: (e) => toast.error(refusal(t, e)),
  });
  // An owner is changed only by another owner, and nobody removes themselves.
  const changeable = !member.me && (member.role !== 'owner' || myRole === 'owner');
  if (!changeable) return null;
  return (
    <>
      <MoreActions
        label={interpolate(w.more, { name: member.name })}
        actions={[
          ...(guest ? [] : [{ key: 'role', label: interpolate(w.changeRole, { name: member.name }), icon: UserCircleIcon, onPress: () => setChanging(true) }]),
          { key: 'remove', label: interpolate(w.removeLabel, { name: member.name }), icon: TrashIcon, destructive: true, onPress: () => setRemoving(true) },
        ]}
      />
      {changing ? <RoleSheet member={member} myRole={myRole} onClose={() => setChanging(false)} /> : null}
      <ConfirmDialog
        open={removing}
        title={interpolate(w.removeTitle, { name: member.name })}
        body={interpolate(w.removeBody, { name: member.name })}
        confirmLabel={w.remove}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setRemoving(false) })}
        onCancel={() => setRemoving(false)}
      />
    </>
  );
}

/** "May create projects", while the organisation lists who may: for members and portfolio leads. `named` names the switch for its row in a table. */
function MayCreate({ member, named }: { member: Member; named?: boolean }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMembers();
  const setMay = useMutation({
    mutationFn: (on: boolean) => client.organisation.setMayCreate.mutate({ userId: member.userId, on }),
    onSuccess: () => refresh(),
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e));
    },
  });
  if (named) return <Switch label={`${w.mayCreate}: ${member.name}`} compact value={member.listed} onChange={(on) => setMay.mutate(on)} />;
  return <Switch label={w.mayCreate} value={member.listed} onChange={(on) => setMay.mutate(on)} />;
}

const offersMayCreate = (member: Member, listed: boolean) => listed && (member.role === 'member' || member.role === 'portfolio_lead');

/** Each project a member is on, with their role there; in Arabic each name typed in another language keeps its own direction. */
function projectLines(t: Theme, member: Member): string[] {
  return member.projects.map((p) => `${t.locale === 'ar' ? isolate(p.name) : p.name} (${t.m.projectRoles[p.role]})`);
}

/** The projects a member is on, as one line: "Qamar patient portal (Co-manager), …". */
function projectsOf(t: Theme, member: Member): string {
  return projectLines(t, member).join(t.locale === 'ar' ? '، ' : ', ');
}

/** One member: their name and address, role, the projects they are on, and what an owner or admin may change. */
function MemberCard({ member, listed, myRole, guest }: { member: Member; listed: boolean; myRole: OrgRole; guest?: boolean }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const projects = projectsOf(t, member);
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID={`member-${member.email}`}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
              <Text variant="headline" level={3} autoDirection>
                {member.name}
              </Text>
              {member.me ? <Tag label={w.you} /> : null}
            </View>
            <Text variant="footnote" tone="muted" lang="en" autoDirection>
              {member.email}
            </Text>
            <Text variant="footnote" weight="600">
              {t.m.orgRoles[member.role]}
            </Text>
            <Text variant="footnote" tone="muted" autoDirection>
              {projects ? interpolate(w.onProjects, { projects }) : seesEveryProject(member.role) ? w.seesAll : w.noProjects}
            </Text>
          </View>
          <MemberMore member={member} myRole={myRole} guest={guest} />
        </View>
        {offersMayCreate(member, listed) ? (
          <View style={{ borderRadius: radius.s, borderWidth: 1, borderColor: t.c.cardEdge }}>
            <MayCreate member={member} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

type MemberRow = { kind: 'member'; member: Member } | { kind: 'invitation'; id: string; email: string; role: OrgRole };

/**
 * The members as a table on a desktop with room for one (docs/design-system.md section 9, Table): each
 * member's name, address, role, projects and "May create projects" in columns, so they scan and compare
 * down the page, sorted by a heading. Invitations not yet accepted are rows of their own, waiting.
 */
function MembersTable({ label, rows, listed, myRole, guest }: { label: string; rows: MemberRow[]; listed: boolean; myRole: OrgRole; guest?: boolean }) {
  const t = useTheme();
  const w = t.m.projects.organisation.memberList;
  const nameOf = (r: MemberRow) => (r.kind === 'member' ? r.member.name : r.email);
  const columns: TableColumn<MemberRow>[] = [
    {
      key: 'name',
      label: w.columns.name,
      flex: 2,
      compare: (a, b) => nameOf(a).localeCompare(nameOf(b)),
      cell: (r) =>
        r.kind === 'member' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
            <Text variant="body" weight="600" autoDirection>
              {r.member.name}
            </Text>
            {r.member.me ? <Tag label={w.you} /> : null}
          </View>
        ) : (
          <Text variant="body" tone="muted">
            {w.waiting}
          </Text>
        ),
    },
    {
      key: 'email',
      label: w.email,
      flex: 2,
      compare: (a, b) => (a.kind === 'member' ? a.member.email : a.email).localeCompare(b.kind === 'member' ? b.member.email : b.email),
      cell: (r) => (
        <Text variant="footnote" tone="muted" lang="en" autoDirection numberOfLines={1}>
          {r.kind === 'member' ? r.member.email : r.email}
        </Text>
      ),
    },
    {
      key: 'role',
      label: w.role,
      flex: 1.2,
      compare: (a, b) => (a.kind === 'member' ? a.member.role : a.role).localeCompare(b.kind === 'member' ? b.member.role : b.role),
      cell: (r) => <Text variant="footnote" weight="600">{t.m.orgRoles[r.kind === 'member' ? r.member.role : r.role]}</Text>,
    },
    {
      key: 'projects',
      label: w.columns.projects,
      flex: 2.5,
      // One project to a line, so a name never breaks across two lines into the next one's, in Arabic above all.
      cell: (r) =>
        r.kind !== 'member' ? null : r.member.projects.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {seesEveryProject(r.member.role) ? w.columns.seesAll : w.columns.noProject}
          </Text>
        ) : (
          <View style={{ gap: 2 }}>
            {projectLines(t, r.member).map((line, i) => (
              <Text key={i} variant="footnote" autoDirection>
                {line}
              </Text>
            ))}
          </View>
        ),
    },
    ...(listed && !guest
      ? [
          {
            key: 'may',
            label: w.mayCreate,
            width: 168,
            cell: (r: MemberRow) => (r.kind === 'member' && offersMayCreate(r.member, listed) ? <MayCreate member={r.member} named /> : null),
          },
        ]
      : []),
    {
      key: 'more',
      label: w.columns.more,
      labelHidden: true,
      width: 56,
      cell: (r) => (r.kind === 'member' ? <MemberMore member={r.member} myRole={myRole} guest={guest} /> : null),
    },
  ];
  return (
    <Card padding={space[3]}>
      <Table
        label={label}
        columns={columns}
        groups={[{ key: 'all', rows }]}
        rowKey={(r) => (r.kind === 'member' ? r.member.userId : r.id)}
        rowTestID={(r) => (r.kind === 'member' ? `member-${r.member.email}` : undefined)}
      />
    </Card>
  );
}

export function MembersPage() {
  const t = useTheme();
  const trpc = useTRPC();
  const w = t.m.projects.organisation;
  const members = useQuery(trpc.organisation.members.queryOptions());
  const [inviting, setInviting] = useState(false);
  const data = members.data;
  // On a desktop with room for it, the members read as a table; narrower, as cards.
  const table = useTableRoom();
  return (
    <OrganisationPage
      page="members"
      sentence={data ? membersSentence(t.locale, t.m, data.members.length, data.guests.length) : null}
      main={{ label: w.memberList.invite, icon: UserPlusIcon, onPress: () => setInviting(true) }}
    >
      {members.isPending ? (
        <PageSkeleton rows={4} />
      ) : !data ? (
        <ErrorState onRetry={() => void members.refetch()} detail={members.error?.message} />
      ) : table.wide ? (
        <View style={{ gap: space[3] }} onLayout={table.onLayout}>
          <MembersTable
            label={w.pages.members}
            rows={[...data.members.map((member): MemberRow => ({ kind: 'member', member })), ...data.invitations.map((i): MemberRow => ({ kind: 'invitation', id: i.id, email: i.email, role: i.role }))]}
            listed={data.projectCreation === 'listed'}
            myRole={data.myRole}
          />
          {data.guests.length > 0 ? (
            <View style={{ gap: space[3], marginTop: space[3] }}>
              <View style={{ gap: 2 }}>
                <Text variant="title2" level={2}>
                  {w.memberList.guestsTitle}
                </Text>
                <Text variant="footnote" tone="muted">
                  {w.memberList.guestsBody}
                </Text>
              </View>
              <MembersTable label={w.memberList.guestsTitle} rows={data.guests.map((member): MemberRow => ({ kind: 'member', member }))} listed={false} myRole={data.myRole} guest />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: space[3] }} onLayout={table.onLayout}>
          <View role="list" aria-label={w.pages.members} style={{ gap: space[3] }}>
            {data.members.map((member) => (
              <View key={member.userId} role="listitem">
                <MemberCard member={member} listed={data.projectCreation === 'listed'} myRole={data.myRole} />
              </View>
            ))}
            {data.invitations.map((i) => (
              <View key={i.id} role="listitem">
                <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
                  <Text variant="body" lang="en" autoDirection>
                    {i.email}
                  </Text>
                  <Text variant="footnote" tone="muted">{`${t.m.orgRoles[i.role]} · ${w.memberList.waiting}`}</Text>
                </Card>
              </View>
            ))}
          </View>
          {data.guests.length > 0 ? (
            <View style={{ gap: space[3], marginTop: space[3] }}>
              <View style={{ gap: 2 }}>
                <Text variant="title2" level={2}>
                  {w.memberList.guestsTitle}
                </Text>
                <Text variant="footnote" tone="muted">
                  {w.memberList.guestsBody}
                </Text>
              </View>
              <View role="list" aria-label={w.memberList.guestsTitle} style={{ gap: space[3] }}>
                {data.guests.map((member) => (
                  <View key={member.userId} role="listitem">
                    <MemberCard member={member} listed={false} myRole={data.myRole} guest />
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}
      {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
    </OrganisationPage>
  );
}
