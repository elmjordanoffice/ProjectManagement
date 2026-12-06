/**
 * What matters now (docs/commitments.md section 5), at the top of My tasks: the person's next
 * commitment, who waits on them, what they wait on, and a one-tap check-in on each of their open
 * commitments, the ones others wait on first. Opening it asks Deputy to draft progress from any
 * comments written since the last check-in.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Divider, Eyebrow, Press, Skeleton, Text } from '../ui';
import { day, names } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { CheckIn } from './CheckIn';
import { DetailLine } from './DetailLine';
import { firstReason, useCommitments, useDrafts, type Commitment } from './data';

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
  const nextReason = next ? firstReason(next) : null;
  const open = mine.mine.map((id) => index.get(id)).filter((c): c is Commitment => !!c);
  const iWaitOn = mine.iWaitOn.map((id) => index.get(id)).filter((c): c is Commitment => !!c);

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
            <DetailLine parts={[{ text: interpolate(t.m.commitments.due, { date: day(t.locale, next.due, 'short') }), late: next.overdue }, nextReason ? t.m.riskReasons[nextReason] : null]} />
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
            {mine.waitingOnMe.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {t.m.now.nobodyWaiting}
              </Text>
            ) : (
              <View role="list" style={{ gap: space[2] }}>
                {mine.waitingOnMe.map((w) => (
                  <View key={w.personId} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                    <Avatar name={nameOf(w.personId)} size={28} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                        {nameOf(w.personId)}
                      </Text>
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {pluralise(t.locale, t.m.now.waitsOnYours, w.taskIds.length)}
                      </Text>
                    </View>
                  </View>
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
                        parts={[interpolate(t.m.now.from, { names: names(t.locale, c.owners.map((o) => nameOf(o.personId))) }), { text: interpolate(t.m.commitments.due, { date: day(t.locale, c.due, 'short') }), late: c.overdue }]}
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
          <View role="list" style={{ gap: space[4] }}>
            {open.map((c, i) => {
              const owner = c.owners.find((o) => o.personId === me);
              return (
                <View key={c.taskId} role="listitem" style={{ gap: space[4] }}>
                  {i > 0 ? <Divider /> : null}
                  <CheckIn
                    target={{
                      taskId: c.taskId,
                      name: c.name,
                      due: c.due,
                      percentComplete: c.percentComplete,
                      milestone: c.milestone,
                      personId: me,
                      personName: nameOf(me),
                      confidence: owner?.confidence ?? null,
                      self: true,
                    }}
                    draft={draftFor.get(c.taskId)}
                    managerName={managerName}
                    focus={focus.has(c.taskId)}
                    onOpen={() => sheet.open(c.taskId)}
                  />
                </View>
              );
            })}
          </View>
        </Panel>
      ) : null}
    </View>
  );
}
