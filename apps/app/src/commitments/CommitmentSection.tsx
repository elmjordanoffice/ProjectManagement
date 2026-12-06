/**
 * The commitment a task is, in the task panel: each owner's confidence and a check-in for those
 * the viewer may check in for, who waits on it, who it is owed to, the chain it sits in (each step
 * opens that commitment) and every check-in so far.
 */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Divider, Press, Status, Text } from '../ui';
import { usePlanActions } from '../plan/actions';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { day, names } from '../plan/format';
import { Chip, useTaskSheet } from '../plan/TaskSheet';
import { CheckIn } from './CheckIn';
import { ChainSteps, ConfidenceStatus } from './CommitmentsScreen';
import { CONFIDENCE_TONE, useCommitments, useDrafts } from './data';

function Heading({ children }: { children: string }) {
  return (
    <Text variant="footnote" weight="600" tone="muted">
      {children}
    </Text>
  );
}

export function CommitmentSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const list = useCommitments();
  const data = list.data;
  const c = data?.commitments.find((x) => x.taskId === task.id);
  const me = data?.myPersonId ?? null;
  const owns = !!c && !!me && c.owners.some((o) => o.personId === me);
  const drafts = useDrafts(owns);
  const history = useQuery(trpc.commitments.history.queryOptions({ projectId: project?.id ?? '', taskId: task.id }, { enabled: !!project && !!c }));

  if (task.summary || !data || !c) return null;
  const people = new Map(data.people.map((p) => [p.id, p]));
  const nameOf = (id: string) => people.get(id)?.name ?? '';
  const managerName = data.managerPersonId && data.managerPersonId !== me ? nameOf(data.managerPersonId) : null;
  const index = new Map(data.commitments.map((x) => [x.taskId, x]));
  const chain = data.chains.find((ch) => ch.steps.includes(c.taskId)) ?? (c.blockedBy ? data.chains.find((ch) => ch.steps[0] === c.blockedBy) : undefined);
  const root = c.blockedBy ? index.get(c.blockedBy) : undefined;
  const owedTo = c.owedToPartyId ? data.parties.find((p) => p.id === c.owedToPartyId) : undefined;
  const outside = data.parties.filter((p) => p.kind !== 'internal');
  const draft = drafts.data?.find((d) => d.taskId === c.taskId);

  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={3}>
        {t.m.commitments.sectionTitle}
      </Text>
      <View style={{ gap: space[1] }}>
        <ConfidenceStatus c={c} />
        <Text variant="footnote" tabular>
          {interpolate(t.m.commitments.dueLine, { date: day(t.locale, c.due), source: t.m.commitments.dueSource[c.dueSource] })}
        </Text>
        {c.finish !== c.due && !c.kept ? (
          <Text variant="footnote" tone="muted" tabular>
            {interpolate(t.m.commitments.finishesOn, { date: day(t.locale, c.finish) })}
          </Text>
        ) : null}
        {c.kept
          ? null
          : c.reasons.map((r) => (
              <Text key={r} variant="footnote" tone={r === 'overdue' || r === 'will_miss' ? 'danger' : 'muted'}>
                {t.m.riskReasons[r]}
              </Text>
            ))}
      </View>

      <View style={{ gap: space[2] }}>
        {c.owners.map((o) => {
          const person = people.get(o.personId);
          const self = o.personId === me;
          const may = !c.kept && (self || (data.canRecordFor && person !== undefined && !person.hasAccount));
          return (
            <View key={o.personId} style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                <Avatar name={nameOf(o.personId)} size={28} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                    {nameOf(o.personId)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {o.checkedOn ? interpolate(t.m.commitments.checkedOn, { date: day(t.locale, o.checkedOn, 'short') }) : t.m.commitments.noCheckin}
                  </Text>
                </View>
                {o.confidence ? <Status tone={CONFIDENCE_TONE[o.confidence]} label={t.m.confidence[o.confidence]} /> : null}
              </View>
              {may ? (
                <CheckIn
                  target={{
                    taskId: c.taskId,
                    name: c.name,
                    due: c.due,
                    percentComplete: c.percentComplete,
                    milestone: c.milestone,
                    personId: o.personId,
                    personName: nameOf(o.personId),
                    confidence: o.confidence,
                    self,
                  }}
                  draft={self ? draft : undefined}
                  managerName={managerName}
                  showName={false}
                />
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={{ gap: space[1] }}>
        {c.waitingSource === 'linked' && c.waiting.length > 0 ? (
          <Text variant="footnote" autoDirection>
            {interpolate(t.m.commitments.waitingOn, { names: names(t.locale, c.waiting.map(nameOf)) })}
          </Text>
        ) : null}
        {c.waitingSource === 'manager' && data.managerPersonId ? (
          <Text variant="footnote" autoDirection>
            {interpolate(t.m.commitments.managerWaits, { name: nameOf(data.managerPersonId) })}
          </Text>
        ) : null}
        {owedTo ? (
          <Text variant="footnote" autoDirection>
            {interpolate(t.m.commitments.owedTo, { party: owedTo.name })}
          </Text>
        ) : null}
        {c.downstream > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, t.m.commitments.downstream, c.downstream)}
          </Text>
        ) : null}
      </View>

      {snapshot.canEdit && outside.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Heading>{t.m.commitments.owedToLabel}</Heading>
          <View role="radiogroup" aria-label={t.m.commitments.owedToLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
            <Chip label={t.m.commitments.owedToTeam} selected={!task.owedToPartyId} onPress={() => void actions.updateTask(task, { owedToPartyId: null })} />
            {outside.map((p) => (
              <Chip key={p.id} label={p.name} selected={task.owedToPartyId === p.id} onPress={() => void actions.updateTask(task, { owedToPartyId: p.id })} />
            ))}
          </View>
          <Text variant="caption" tone="muted">
            {t.m.commitments.owedToHelp}
          </Text>
        </View>
      ) : null}

      {root && root.taskId !== c.taskId ? (
        <Press
          role="button"
          onPress={() => sheet.open(root.taskId)}
          ring="inner"
          style={({ hovered }) => ({ alignSelf: 'flex-start', paddingVertical: space[1], borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
        >
          <Text variant="footnote" weight="600" tone="danger" autoDirection>
            {interpolate(t.m.commitments.heldUpBy, { name: root.name })}
          </Text>
        </Press>
      ) : null}
      {chain ? (
        <View style={{ gap: space[1] }}>
          <Heading>{t.m.commitments.chainTitle}</Heading>
          <ChainSteps chain={chain} data={data} current={c.taskId} />
        </View>
      ) : null}

      <Divider />
      <View style={{ gap: space[2] }}>
        <Heading>{t.m.commitments.historyTitle}</Heading>
        {history.data && history.data.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {t.m.commitments.noHistory}
          </Text>
        ) : null}
        {(history.data ?? []).slice(0, 20).map((h) => (
          <View key={h.id} style={{ flexDirection: 'row', gap: space[3], alignItems: 'baseline' }}>
            <Text variant="caption" tone="muted" tabular style={{ width: 64 }}>
              {day(t.locale, h.checkedOn, 'short')}
            </Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="footnote">
                <Text variant="footnote" weight="600">
                  {nameOf(h.personId)}
                </Text>
                {` · ${t.m.confidence[h.confidence]}`}
                {h.percent !== null ? ` · ${interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, h.percent / 100) })}` : ''}
              </Text>
              {h.note ? (
                <Text variant="footnote" tone="muted" autoDirection>
                  {h.note}
                </Text>
              ) : null}
              {h.recordedBy || h.noteSource === 'draft' ? (
                <Text variant="caption" tone="muted">
                  {[h.recordedBy ? interpolate(t.m.commitments.recordedBy, { name: h.recordedBy }) : null, h.noteSource === 'draft' ? t.m.commitments.fromDraft : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
