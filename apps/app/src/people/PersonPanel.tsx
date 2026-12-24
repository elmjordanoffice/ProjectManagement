/** What opens from every name (`PersonSheet.tsx`). */
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { partyColor, radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useProject } from '../screens/hooks';
import { InviteSheet } from '../screens/InviteSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, IconButton, Press, Sheet, Skeleton, Tag, Text, useToast } from '../ui';
import { CopyIcon, UserPlusIcon } from '../ui/icons';
import { useCommitments, type Commitment } from '../commitments/data';
import { DetailLine } from '../commitments/DetailLine';
import { commitmentDates, EstimateStatus } from '../commitments/estimate';
import { usePlan, useSeesPlan, type PlanTask } from '../plan/data';
import { day, names } from '../plan/format';
import { taskDates } from '../plan/due';
import { useTaskSheet } from '../plan/TaskSheet';
import { roleLine } from './roleLine';

function Facts({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: radius.m, backgroundColor: t.c.surface, paddingHorizontal: space[3] }}>
      {rows.map((row, i) => (
        <View
          key={row.label}
          style={{
            flexDirection: t.layout === 'phone' ? 'column' : 'row',
            alignItems: t.layout === 'phone' ? 'flex-start' : 'center',
            gap: t.layout === 'phone' ? 2 : space[3],
            minHeight: 44,
            paddingVertical: space[2],
            borderTopWidth: i === 0 ? 0 : 1,
            borderTopColor: t.c.line,
          }}
        >
          <Text variant="footnote" tone="muted" style={{ width: t.layout === 'phone' ? undefined : 96 }}>
            {row.label}
          </Text>
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>{row.value}</View>
        </View>
      ))}
    </View>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={3} autoDirection>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One linked line in the sheet: a task or commitment that opens in the task panel. */
function LinkRow({ label, detail, trailing, onPress }: { label: string; detail: ReactNode; trailing?: ReactNode; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press
      role="button"
      onPress={onPress}
      ring="inner"
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        minHeight: 48,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        // The surface, not the glass's hover tint, so a late date in red keeps its contrast under the pointer in dark appearance.
        backgroundColor: hovered ? t.c.surface : 'transparent',
      })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" weight="500" numberOfLines={2} autoDirection>
          {label}
        </Text>
        {detail}
      </View>
      {trailing}
    </Press>
  );
}

function None({ children }: { children: string }) {
  return (
    <Text variant="footnote" tone="muted" style={{ paddingHorizontal: space[2] }}>
      {children}
    </Text>
  );
}

export function PersonPanel({ personId, onClose }: { personId: string; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const toast = useToast();
  const session = useSession();
  const tasks = useTaskSheet();
  const sees = useSeesPlan();
  const project = useProject();
  const projectId = session.project?.id ?? '';
  const people = useQuery(trpc.projects.people.queryOptions({ projectId }, { enabled: !!projectId }));
  const canInvite = project.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!projectId && canInvite }));
  const plan = usePlan();
  const commitments = useCommitments();
  const [inviting, setInviting] = useState(false);
  const snapshot = plan.data;
  // Workload is the managers' view; a team member sees only their own (the server decides the same).
  const mine = !!snapshot?.myPersonId && snapshot.myPersonId === personId;
  const seesWeeks = sees && !!snapshot && (!!project.data?.can.manage || (mine && snapshot.myRole === 'team'));
  const weeks = useQuery(
    trpc.tasks.workload.queryOptions({ projectId, from: snapshot?.today, weeks: 8 }, { enabled: !!projectId && seesWeeks && !!snapshot }),
  );

  const openTask = useCallback(
    (taskId: string) => {
      onClose();
      tasks.open(taskId);
    },
    [onClose, tasks],
  );

  const parties = people.data?.parties ?? [];
  const party = parties.find((p) => p.people.some((x) => x.id === personId));
  const person = party?.people.find((x) => x.id === personId);
  const name = person?.name ?? snapshot?.people.find((p) => p.id === personId)?.name ?? '';

  if (people.isPending) {
    return (
      <Sheet open onClose={onClose} title={name || t.m.common.loading} placement="end" width={480}>
        <Skeleton height={160} round={radius.m} />
      </Sheet>
    );
  }
  if (!person || !party) {
    return (
      <Sheet open onClose={onClose} title={name || t.m.find.person.gone} placement="end" width={480}>
        <Text variant="body">{t.m.find.person.gone}</Text>
      </Sheet>
    );
  }

  const guest = session.orgRole === 'guest';
  const invitation = person.email ? invitations.data?.find((i) => i.email.toLowerCase() === person.email!.toLowerCase()) : undefined;
  const roles = roleLine(t.m, person.roleTitle, person.projectRole);
  const openTasks: PlanTask[] = snapshot
    ? snapshot.tasks
        .filter((x) => !x.summary && x.status !== 'done' && x.assignees.some((a) => a.personId === personId))
        .sort((a, b) => (a.due ?? a.finish).localeCompare(b.due ?? b.finish) || a.row - b.row)
    : [];
  const all = commitments.data?.commitments ?? [];
  const owes = all.filter((c) => !c.kept && c.owners.some((o) => o.personId === personId));
  const waitsOn = all.filter((c) => !c.kept && c.waiting.includes(personId) && !c.owners.some((o) => o.personId === personId));
  const nameOf = new Map((commitments.data?.people ?? []).map((p) => [p.id, p.name]));
  const ownersOf = (c: Commitment) => names(t.locale, c.owners.map((o) => nameOf.get(o.personId) ?? ''));
  const row = weeks.data?.people.find((p) => p.personId === personId);

  const accountValue = person.hasAccount ? (
    <Text variant="body">{t.m.find.person.hasAccount}</Text>
  ) : invitation ? (
    <Text variant="body">{interpolate(t.m.find.person.invited, { date: formatDate(t.locale, invitation.expiresAt, 'medium') })}</Text>
  ) : (
    <>
      <Tag label={t.m.team.noAccount} outline />
      {canInvite && person.email ? <Button label={t.m.team.invite} icon={UserPlusIcon} size="small" variant="secondary" onPress={() => setInviting(true)} /> : null}
    </>
  );

  return (
    <>
      <Sheet open={!inviting} onClose={onClose} title={person.name} description={roles || undefined} placement="end" width={480}>
        <View style={{ gap: space[5] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <Avatar name={person.name} color={partyColor[party.kind]} size={56} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="body" weight="600" autoDirection>
                {party.name}
              </Text>
              <Text variant="footnote" tone="muted">
                {t.m.partyKinds[party.kind]}
              </Text>
            </View>
            {sees ? (
              <Button
                label={interpolate(t.m.find.party.open, { party: party.name })}
                size="small"
                variant="quiet"
                onPress={() => {
                  onClose();
                  router.push(`/plan/team/${party.id}`);
                }}
              />
            ) : null}
          </View>
          <Facts
            rows={[
              ...(roles ? [{ label: t.m.find.person.role, value: <Text variant="body" autoDirection>{roles}</Text> }] : []),
              {
                label: t.m.find.person.email,
                value: person.email ? (
                  <>
                    <Text variant="body" lang="en" selectable style={{ flexShrink: 1 }}>
                      {person.email}
                    </Text>
                    <IconButton
                      icon={CopyIcon}
                      label={t.m.find.person.copyEmail}
                      onPress={() => void Clipboard.setStringAsync(person.email!).then(() => toast.success(t.m.find.person.emailCopied))}
                    />
                  </>
                ) : (
                  <Text variant="body" tone="muted">
                    {t.m.find.person.noEmail}
                  </Text>
                ),
              },
              // Whether our own staff have accounts is not a guest's business, as on the Team page.
              ...(guest ? [] : [{ label: t.m.find.person.account, value: accountValue }]),
            ]}
          />

          {sees && snapshot ? (
            <Part title={t.m.find.person.tasks}>
              {openTasks.length === 0 ? (
                <None>{t.m.find.person.noTasks}</None>
              ) : (
                <View role="list" aria-label={t.m.find.person.tasks}>
                  {openTasks.map((x) => (
                    <View key={x.id} role="listitem">
                      <LinkRow
                        label={x.name}
                        detail={<DetailLine parts={taskDates(t.locale, t.m, snapshot, x)} />}
                        onPress={() => openTask(x.id)}
                      />
                    </View>
                  ))}
                </View>
              )}
            </Part>
          ) : null}

          {sees && commitments.data ? (
            <>
              <Part title={interpolate(t.m.find.person.owes, { name: person.name })}>
                {/* Someone with no account is never waited on for a check-in: each row leads to recording what they say. */}
                {owes.length > 0 && !person.hasAccount ? <None>{commitments.data.canRecordFor ? t.m.commitments.noAccountRecord : t.m.commitments.noAccountCheckin}</None> : null}
                {owes.length === 0 ? (
                  <None>{t.m.find.person.noOwes}</None>
                ) : (
                  <View role="list" aria-label={interpolate(t.m.find.person.owes, { name: person.name })}>
                    {owes.map((c) => {
                      const own = c.owners.find((o) => o.personId === personId)!;
                      return (
                        <View key={c.taskId} role="listitem">
                          <LinkRow
                            label={c.name}
                            detail={<DetailLine parts={commitmentDates(t.locale, t.m, c, commitments.data!.today)} />}
                            trailing={
                              // Their own last check-in on it, dated, or that they have not given one.
                              <EstimateStatus c={{ kept: false, doneOn: null, delivered: c.delivered, confidence: own.confidence, confidenceOn: own.checkedOn, expectedOn: own.expectedOn, stale: own.stale, canCheckIn: person.hasAccount }} />
                            }
                            onPress={() => openTask(c.taskId)}
                          />
                        </View>
                      );
                    })}
                  </View>
                )}
              </Part>
              <Part title={interpolate(t.m.find.person.waitsOn, { name: person.name })}>
                {waitsOn.length === 0 ? (
                  <None>{t.m.find.person.noWaitsOn}</None>
                ) : (
                  <View role="list" aria-label={interpolate(t.m.find.person.waitsOn, { name: person.name })}>
                    {waitsOn.map((c) => (
                      <View key={c.taskId} role="listitem">
                        <LinkRow label={c.name} detail={<DetailLine parts={[ownersOf(c), ...commitmentDates(t.locale, t.m, c, commitments.data!.today)]} />} onPress={() => openTask(c.taskId)} />
                      </View>
                    ))}
                  </View>
                )}
              </Part>
            </>
          ) : null}

          {seesWeeks && weeks.data && row ? (
            <Part title={t.m.find.person.weeks}>
              <Text variant="footnote" tone="muted">
                {t.m.find.person.weeksHelp}
              </Text>
              <View role="list" aria-label={t.m.find.person.weeks} style={{ gap: space[1] }}>
                {row.cells.map((cell, i) => {
                  const over = cell.assignedDays > cell.capacityDays;
                  const share = cell.capacityDays > 0 ? Math.min(1, cell.assignedDays / cell.capacityDays) : cell.assignedDays > 0 ? 1 : 0;
                  const days = pluralise(t.locale, t.m.find.person.days, cell.capacityDays, { planned: formatNumber(t.locale, cell.assignedDays) });
                  const week = interpolate(t.m.tasks.weekOf, { date: day(t.locale, weeks.data.weeks[i]!.start, 'short') });
                  return (
                    <View key={weeks.data.weeks[i]!.start} role="listitem" aria-label={`${week}: ${days}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 28 }}>
                      <Text variant="footnote" style={{ width: 120 }} numberOfLines={1}>
                        {week}
                      </Text>
                      <View aria-hidden style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.c.fill, overflow: 'hidden' }}>
                        <View style={{ width: `${share * 100}%`, height: '100%', borderRadius: 4, backgroundColor: over ? t.c.red : t.c.selectionFill }} />
                      </View>
                      <Text variant="footnote" tone={over ? 'danger' : 'muted'} tabular style={{ minWidth: 88 }} numberOfLines={1}>
                        {days}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Part>
          ) : null}
        </View>
      </Sheet>
      {inviting && person.email ? (
        <InviteSheet
          open
          onClose={() => setInviting(false)}
          projectId={projectId}
          parties={parties}
          start={{ email: person.email, partyId: party.id }}
        />
      ) : null}
    </>
  );
}
