/**
 * What matters now (docs/commitments.md section 5), at the top of My tasks: the person's next
 * commitment, who waits on them and on what, what they wait on, and a one-tap check-in on each of
 * their open commitments that needs a word now, the ones others wait on first. The rest fold into
 * "Later commitments" (UX-15). Opening it asks Deputy to draft progress from any comments written
 * since the last check-in.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { checkInReason, othersWaitOn } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Divider, Eyebrow, Icon, Press, Skeleton, Text } from '../ui';
import { CaretDownIcon, CaretRightIcon } from '../ui/icons';
import { names } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { CheckIn } from './CheckIn';
import { DetailLine } from './DetailLine';
import { useCommitments, useDrafts, type Commitment } from './data';
import { commitmentDates, reasonText } from './estimate';
import { laterGroups, waitingOnMe } from './waiting';

function Panel({ children, label }: { children: React.ReactNode; label: string }) {
  const t = useTheme();
  return (
    <View
      role="region"
      aria-label={label}
      style={{
        borderRadius: radius.l,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: t.c.cardEdge,
        backgroundColor: t.c.card,
        padding: t.layout === 'phone' ? space[4] : space[5],
        gap: space[4],
      }}
    >
      {children}
    </View>
  );
}

/**
 * One person who waits on the viewer. Waiting on one commitment, the row names it and opens it;
 * on several, it opens a short list of them by due date, each opening its commitment (UX-27).
 */
function WaitingRow({ name, tasks, today, onOpen }: { name: string; tasks: Commitment[]; today: string; onOpen: (taskId: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const phone = t.layout === 'phone';
  const one = tasks.length === 1 ? tasks[0]! : null;
  return (
    <View role="listitem" style={{ gap: space[1] }}>
      <Press
        role="button"
        aria-expanded={one ? undefined : open}
        onPress={() => (one ? onOpen(one.taskId) : setOpen((v) => !v))}
        ring="inner"
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          minHeight: phone ? 44 : 36,
          paddingVertical: space[1],
          paddingHorizontal: space[2],
          marginHorizontal: -space[2],
          borderRadius: radius.s,
          backgroundColor: hovered ? t.c.fill : 'transparent',
        })}
      >
        <Avatar name={name} size={28} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
            {name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
            {one ? interpolate(t.m.now.waitsOnTask, { name: one.name }) : pluralise(t.locale, t.m.now.waitsOnYours, tasks.length)}
          </Text>
        </View>
        {one ? null : <Icon icon={open ? CaretDownIcon : CaretRightIcon} size={16} color={t.c.inkMuted} directional={!open} />}
      </Press>
      {open && !one ? (
        <View role="list" aria-label={interpolate(t.m.now.waitsOnList, { name })} style={{ gap: 2, paddingStart: space[6] }}>
          {tasks.map((c) => (
            <View key={c.taskId} role="listitem">
              <Press
                role="button"
                onPress={() => onOpen(c.taskId)}
                ring="inner"
                style={({ hovered }) => ({
                  minHeight: phone ? 44 : undefined,
                  justifyContent: 'center',
                  paddingVertical: space[1],
                  paddingHorizontal: space[2],
                  borderRadius: radius.s,
                  backgroundColor: hovered ? t.c.fill : 'transparent',
                })}
              >
                <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                  {c.name}
                </Text>
                <DetailLine variant="caption" numberOfLines={1} parts={commitmentDates(t.locale, t.m, c, today)} />
              </Press>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function WhatMattersNow() {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project } = useSession();
  const sheet = useTaskSheet();
  const list = useCommitments();
  const asked = useRef<string | null>(null);
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  // Read once the drafts are asked for, so the list read is never the one from just before.
  const drafts = useDrafts(!!project && preparedFor === project.id);
  const [showLater, setShowLater] = useState(false);
  // What was asked about on this visit stays asked about once answered, so a row does not jump
  // into "Later" under the person's finger the moment they tap.
  const asking = useRef<{ projectId: string | null; ids: Set<string> }>({ projectId: null, ids: new Set() });
  const phone = t.layout === 'phone';

  // Once per visit to a project: Deputy drafts from comments written since the last check-in.
  useEffect(() => {
    if (!project || asked.current === project.id) return;
    asked.current = project.id;
    client.commitments.prepareDrafts
      .mutate({ projectId: project.id })
      .then((r) => (r.queued > 0 ? qc.invalidateQueries(trpc.commitments.drafts.pathFilter()) : undefined))
      .catch(() => undefined)
      .finally(() => setPreparedFor(project.id));
  }, [project, client, qc, trpc]);

  if (list.isPending) return <Skeleton height={220} round={radius.l} />;
  const data = list.data;
  if (!data?.mine || !data.myPersonId) return null;
  const me = data.myPersonId;
  const mine = data.mine;
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const nameOf = (id: string) => people.get(id)?.name ?? '';
  const managerName = data.managerPersonId && data.managerPersonId !== me ? nameOf(data.managerPersonId) : null;
  const draftFor = new Map((drafts.data ?? []).map((d) => [d.taskId, d]));
  const focus = new Set(mine.focus);
  const next = mine.next ? index.get(mine.next) : undefined;
  const nextReason = next ? reasonText(t.locale, next, nameOf, me) : null;
  // What they delivered waits for its party, so no check-in is asked on it (E168).
  const open = mine.mine.map((id) => index.get(id)).filter((c): c is Commitment => !!c && !c.delivered);
  const waiting = waitingOnMe(data);
  const iWaitOn = mine.iWaitOn.map((id) => index.get(id)).filter((c): c is Commitment => !!c);
  if (asking.current.projectId !== (project?.id ?? null)) asking.current = { projectId: project?.id ?? null, ids: new Set() };
  for (const c of open) if (checkInReason(c, me, data.today)) asking.current.ids.add(c.taskId);
  const now = open.filter((c) => asking.current.ids.has(c.taskId));
  const later = open.filter((c) => !asking.current.ids.has(c.taskId));
  const groups = laterGroups(later, me);
  const byDue = (a: Commitment, b: Commitment) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
  const checkIn = (c: Commitment) => {
    const owner = c.owners.find((o) => o.personId === me);
    return (
      <CheckIn
        target={{
          taskId: c.taskId,
          name: c.name,
          due: c.due,
          otherDue: c.otherDue,
          percentComplete: c.percentComplete,
          milestone: c.milestone,
          personId: me,
          personName: nameOf(me),
          confidence: owner?.confidence ?? null,
          self: true,
          checkedOn: owner?.checkedOn ?? null,
          dates: commitmentDates(t.locale, t.m, c, data.today),
          overdue: c.overdue,
          waitsFor: c.heldUp && c.overdue ? reasonText(t.locale, c, nameOf, me) : null,
          expectedOn: owner?.expectedOn ?? null,
          today: data.today,
          note: owner?.note ?? null,
        }}
        draft={draftFor.get(c.taskId)}
        managerName={managerName}
        focus={focus.has(c.taskId) && othersWaitOn(c, me)}
        onOpen={() => sheet.open(c.taskId)}
      />
    );
  };

  return (
    <View style={{ gap: space[3] }}>
      <Panel label={t.m.now.title}>
        <Text variant="title2" level={2}>
          {t.m.now.title}
        </Text>
        {next ? (
          <Press
            role="button"
            onPress={() => sheet.open(next.taskId)}
            ring="inner"
            style={({ hovered }) => ({
              gap: space[1],
              padding: space[4],
              borderRadius: radius.m,
              backgroundColor: hovered ? t.c.fill : t.c.surface,
            })}
          >
            <Eyebrow>{t.m.now.next}</Eyebrow>
            <Text variant="headline" autoDirection>
              {next.name}
            </Text>
            <DetailLine parts={[...commitmentDates(t.locale, t.m, next, data.today), nextReason]} />
          </Press>
        ) : (
          <View style={{ gap: space[1] }}>
            <Text variant="body" weight="600">
              {t.m.now.nothingTitle}
            </Text>
            <Text variant="footnote" tone="muted">
              {t.m.now.nothingBody}
            </Text>
          </View>
        )}
        <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[5] }}>
          <View style={{ flex: phone ? undefined : 1, gap: space[2] }}>
            <Text variant="headline" weight="600" level={3}>
              {t.m.now.waitingOnYou}
            </Text>
            {waiting.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {t.m.now.nobodyWaiting}
              </Text>
            ) : (
              <View role="list" style={{ gap: space[1] }}>
                {waiting.map((w) => (
                  <WaitingRow
                    key={w.personId}
                    name={nameOf(w.personId)}
                    today={data.today}
                    tasks={w.taskIds
                      .map((id) => index.get(id))
                      .filter((c): c is Commitment => !!c)
                      .sort(byDue)}
                    onOpen={(taskId) => sheet.open(taskId)}
                  />
                ))}
              </View>
            )}
          </View>
          <View style={{ flex: phone ? undefined : 1, gap: space[2] }}>
            <Text variant="headline" weight="600" level={3}>
              {t.m.now.youWaitOn}
            </Text>
            {iWaitOn.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {t.m.now.youWaitOnNobody}
              </Text>
            ) : (
              <View role="list" style={{ gap: space[1] }}>
                {iWaitOn.slice(0, 5).map((c) => (
                  <View key={c.taskId} role="listitem">
                    <Press
                      role="button"
                      onPress={() => sheet.open(c.taskId)}
                      ring="inner"
                      style={({ hovered }) => ({ paddingVertical: space[1], paddingHorizontal: space[2], marginHorizontal: -space[2], borderRadius: radius.s, backgroundColor: hovered ? t.c.fill : 'transparent' })}
                    >
                      <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                        {c.name}
                      </Text>
                      <DetailLine
                        variant="caption"
                        numberOfLines={1}
                        parts={[interpolate(t.m.now.from, { names: names(t.locale, c.owners.map((o) => nameOf(o.personId))) }), ...commitmentDates(t.locale, t.m, c, data.today)]}
                      />
                    </Press>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </Panel>

      {open.length > 0 ? (
        <Panel label={t.m.now.checkInTitle}>
          <View style={{ gap: space[1] }}>
            <Text variant="title2" level={2}>
              {t.m.now.checkInTitle}
            </Text>
            <Text variant="footnote" tone="muted">
              {t.m.now.checkInBody}
            </Text>
          </View>
          {now.length === 0 ? (
            <Text variant="footnote" weight="600">
              {t.m.now.nothingNow}
            </Text>
          ) : (
            <View role="list" style={{ gap: space[4] }}>
              {now.map((c, i) => (
                <View key={c.taskId} role="listitem" style={{ gap: space[4] }}>
                  {i > 0 ? <Divider /> : null}
                  {checkIn(c)}
                </View>
              ))}
            </View>
          )}
          {later.length > 0 ? (
            <View style={{ gap: space[3] }}>
              <Divider />
              <Press
                role="button"
                aria-expanded={showLater}
                onPress={() => setShowLater((v) => !v)}
                ring="inner"
                style={({ hovered }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[2],
                  alignSelf: 'flex-start',
                  minHeight: phone ? 44 : 32,
                  paddingHorizontal: space[2],
                  marginHorizontal: -space[2],
                  borderRadius: radius.s,
                  backgroundColor: hovered ? t.c.fill : 'transparent',
                })}
              >
                <Icon icon={showLater ? CaretDownIcon : CaretRightIcon} size={16} color={t.c.ink} directional={!showLater} />
                <Text variant="body" weight="600">
                  {interpolate(t.m.now.laterTitle, { count: String(later.length) })}
                </Text>
              </Press>
              {showLater ? (
                <View style={{ gap: space[4] }}>
                  {[
                    { help: t.m.now.laterHeld, rows: groups.held },
                    { help: t.m.now[groups.restHelp], rows: groups.rest },
                  ].map(({ help, rows }) =>
                    rows.length === 0 ? null : (
                      <View key={help} style={{ gap: space[4] }}>
                        <Text variant="footnote" tone="muted">
                          {help}
                        </Text>
                        <View role="list" aria-label={help} style={{ gap: space[4] }}>
                          {rows.map((c, i) => (
                            <View key={c.taskId} role="listitem" style={{ gap: space[4] }}>
                              {i > 0 ? <Divider /> : null}
                              <View style={{ gap: space[2] }}>
                                {checkIn(c)}
                                {c.heldUp && !c.overdue ? (
                                  <Text variant="footnote" tone="muted" autoDirection>
                                    {reasonText(t.locale, c, nameOf, me)}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          ))}
                        </View>
                      </View>
                    ),
                  )}
                </View>
              ) : null}
            </View>
          ) : null}
        </Panel>
      ) : null}
    </View>
  );
}
