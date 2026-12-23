/**
 * The commitment a task is, in the task panel: each owner's confidence and a check-in for those the
 * viewer may check in for; the date an owner expects overdue work, which the project manager can
 * use in the plan; who waits on it, who it is owed to, and what it waits on and what waits on it, each
 * under its own heading (each step opens that commitment). Every check-in so far is in the task's activity (UX-55). What holds the task up opens
 * the panel (HeldUpLink).
 * The percent done is set once, beside the task's status above (UX-26); the check-in here asks
 * only how sure the owner is.
 */
import { View } from 'react-native';
import { contractDateText, deliveredText, finishLine, interpolate, pluralise, waitsForText } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, Press, Status, Text, useToast } from '../ui';
import { usePlanActions } from '../plan/actions';
import { calendarOf, type PlanSnapshot, type PlanTask } from '../plan/data';
import { landingPatch, openContractDates } from '../plan/due';
import { useFinish } from '../plan/finish';
import { day, names } from '../plan/format';
import { Chip, useTaskSheet } from '../plan/TaskSheet';
import { CheckIn } from './CheckIn';
import { ChainSides, ConfidenceStatus } from './CommitmentsScreen';
import { CONFIDENCE_TONE, useCommitments, useDrafts } from './data';
import { landsText, reasonText } from './estimate';

/**
 * The panel's first line when earlier work holds this one up: "Held up by Write the solution design
 * document (Yousef Karim, 24 days late)", opening that one. It names the root of the delay, not the step
 * just before, so the manager asks the right person (UX-13). With more than one, it names each, and the
 * chain below opens them.
 */
export function HeldUpLink({ task }: { task: PlanTask }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const data = useCommitments().data;
  const c = data?.commitments.find((x) => x.taskId === task.id);
  if (task.summary || !data || !c?.heldUp || c.kept) return null;
  const people = new Map(data.people.map((p) => [p.id, p.name]));
  const text = reasonText(t.locale, c, (id) => people.get(id) ?? '', data.myPersonId);
  const root = c.heldUpBy.length === 1 ? c.heldUpBy[0]!.taskId : null;
  if (!text) return null;
  const words = (
    <Text variant="footnote" weight="600" tone="danger" autoDirection>
      {text}
    </Text>
  );
  if (!root) return <View style={{ paddingVertical: space[1] }}>{words}</View>;
  return (
    <Press
      role="link"
      onPress={() => sheet.open(root)}
      ring="inner"
      style={({ hovered }) => ({ alignSelf: 'flex-start', paddingVertical: space[1], borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
    >
      {words}
    </Press>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text variant="footnote" weight="600" tone="muted">
      {children}
    </Text>
  );
}

export function CommitmentSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const toast = useToast();
  const list = useCommitments();
  const { finish } = useFinish(snapshot.projectId);
  const data = list.data;
  const c = data?.commitments.find((x) => x.taskId === task.id);
  const me = data?.myPersonId ?? null;
  const owns = !!c && !!me && c.owners.some((o) => o.personId === me);
  const drafts = useDrafts(owns);

  if (task.summary || !data || !c) return null;
  const people = new Map(data.people.map((p) => [p.id, p]));
  const nameOf = (id: string) => people.get(id)?.name ?? '';
  const managerName = data.managerPersonId && data.managerPersonId !== me ? nameOf(data.managerPersonId) : null;
  const index = new Map(data.commitments.map((x) => [x.taskId, x]));
  const root = c.blockedBy ? index.get(c.blockedBy) : undefined;
  const owedTo = c.owedToPartyId ? data.parties.find((p) => p.id === c.owedToPartyId) : undefined;
  const outside = data.parties.filter((p) => p.kind !== 'internal');
  const draft = drafts.data?.find((d) => d.taskId === c.taskId);
  const landing = snapshot.canEdit && c.expectedOn && !c.kept ? landingPatch(calendarOf(snapshot), task, c.expectedOn) : null;
  // The project's own finish for the key date; a task's own, with unfinished work moved to after today, for the rest.
  const lands = c.kept ? null : c.delivered ? deliveredText(t.locale, c.delivered, { party: owedTo?.name }) : c.key && finish ? finishLine(t.locale, finish) : landsText(t.m, t.locale, task, c, data.today);
  const twoDates = c.kept ? null : openContractDates(task);
  const useLanding = async () => {
    if (!landing || !c.expectedOn) return;
    const saved = await actions.updateTask(task, landing);
    if (saved) toast.success(interpolate(t.m.commitments.usedExpected, { date: day(t.locale, c.expectedOn) }), { label: t.m.plan.undo, run: saved.undo });
  };

  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={3}>
        {t.m.commitments.sectionTitle}
      </Text>
      <View style={{ gap: space[1] }}>
        <ConfidenceStatus c={c} people={people} />
        <Text variant="footnote" tabular>
          {/* While the contract gives two dates, neither is called its date: the question is settled below, under When. */}
          {twoDates ? contractDateText(t.locale, twoDates, { start: true }) : interpolate(t.m.commitments.dueLine, { date: day(t.locale, c.due), source: t.m.commitments.dueSource[c.dueSource] })}
        </Text>
        {lands ? (
          <Text variant="footnote" tone="muted" tabular testID="commitment-lands">
            {lands}
          </Text>
        ) : null}
        {c.kept
          ? null
          : c.reasons
              // Held up is the panel's first line; its owner is never told that work waiting for others is late.
              .filter((r) => r !== 'held_up' && !(owns && c.heldUp && r === 'overdue'))
              .map((r) => (
                <Text key={r} variant="footnote" tone={r === 'overdue' || r === 'will_miss' ? 'danger' : 'muted'}>
                  {t.m.riskReasons[r]}
                </Text>
              ))}
        {landing && c.expectedOn ? (
          <View style={{ alignItems: 'flex-start', marginTop: space[1] }}>
            <Button label={interpolate(t.m.commitments.useExpected, { date: day(t.locale, c.expectedOn, 'short') })} size="small" onPress={() => void useLanding()} />
          </View>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        {c.owners.map((o) => {
          const person = people.get(o.personId);
          const self = o.personId === me;
          // Delivered, it waits for its party: nothing is asked of its owner until it is sent back.
          const may = !c.kept && !c.delivered && (self || (data.canRecordFor && person !== undefined && !person.hasAccount));
          return (
            <View key={o.personId} style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                <Avatar name={nameOf(o.personId)} size={28} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                    {nameOf(o.personId)}
                  </Text>
                  <Text variant="caption" tone="muted" autoDirection>
                    {/* A check-in the manager recorded says so, so nobody mistakes it for the owner's own words (UX-26). */}
                    {o.checkedOn
                      ? o.recordedBy
                        ? interpolate(t.m.commitments.toldTo, { date: day(t.locale, o.checkedOn, 'short'), name: o.recordedBy })
                        : interpolate(t.m.commitments.checkedOn, { date: day(t.locale, o.checkedOn, 'short') })
                      : person && !person.hasAccount
                        ? // Nobody waits for an answer they cannot give: the form below records what they said.
                          may
                          ? t.m.commitments.noAccountRecord
                          : t.m.commitments.noAccountCheckin
                        : t.m.commitments.noCheckin}
                  </Text>
                </View>
                {o.expectedOn ? (
                  <Status tone="red" label={interpolate(t.m.commitments.expected, { date: day(t.locale, o.expectedOn, 'short') })} />
                ) : o.confidence ? (
                  <Status
                    tone={o.stale ? 'grey' : CONFIDENCE_TONE[o.confidence]}
                    label={o.stale ? `${t.m.confidence[o.confidence]} · ${t.m.commitments.outOfDate}` : t.m.confidence[o.confidence]}
                  />
                ) : null}
              </View>
              {o.note && !self ? (
                <Text variant="footnote" autoDirection>
                  {interpolate(t.m.commitments.ownerNote, { name: nameOf(o.personId), note: o.note })}
                </Text>
              ) : null}
              {may ? (
                <CheckIn
                  target={{
                    taskId: c.taskId,
                    name: c.name,
                    due: c.due,
                    otherDue: c.otherDue,
                    percentComplete: c.percentComplete,
                    milestone: c.milestone,
                    personId: o.personId,
                    personName: nameOf(o.personId),
                    confidence: o.confidence,
                    self,
                    checkedOn: o.checkedOn,
                    overdue: c.overdue,
                    waitsFor: c.heldUp && c.overdue ? reasonText(t.locale, c, nameOf, me) : null,
                    expectedOn: o.expectedOn,
                    today: data.today,
                    note: o.note,
                  }}
                  draft={self ? draft : undefined}
                  managerName={managerName}
                  showName={false}
                  percentControl={false}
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

      {root && root.taskId !== c.taskId && c.waitsToStart && !c.heldUp ? (
        <Press
          role="button"
          onPress={() => sheet.open(root.taskId)}
          ring="inner"
          style={({ hovered }) => ({ alignSelf: 'flex-start', paddingVertical: space[1], borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
        >
          <Text variant="footnote" weight="600" tone="danger" autoDirection>
            {waitsForText(t.locale, [root.name])}
          </Text>
        </Press>
      ) : null}
      <ChainSides taskId={c.taskId} data={data} />
    </View>
  );
}
