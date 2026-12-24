/**
 * The sheets a line of All my projects opens in place, over the page, for the line's project (docs/one-today.md
 * section 4.3): the check-in on one of the person's own commitments, their stand-up, and a client's answer
 * to a delivery. Each reads its project and the role held there (InProject); the project open, which Plan,
 * Run and Report show, does not change. What they save is that project's, as its own Today saves it.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import type { TodayDelivery } from '@almodeer/domain';
import { CheckIn } from '../commitments/CheckIn';
import { useCommitments, useDrafts, usePartyCommitments } from '../commitments/data';
import { reasonText } from '../commitments/estimateWords';
import { heldUp, oweRows, waitingSentence } from '../commitments/party';
import { DeliveryAnswerSheet } from '../living/WaitingForAnswer';
import { StandupCard } from '../rituals/Standup';
import { PAGE_HREF } from '../shell/navOrder';
import { InProject, useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, PageSkeleton, Sheet, Text } from '../ui';

/** Not the person's own to check in on: their side's list on Run → Commitments says who owns it. */
function NotYours({ name }: { name: string }) {
  const t = useTheme();
  const router = useRouter();
  const { project, setProject } = useSession();
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="body" autoDirection>
        {name}
      </Text>
      <View style={{ alignItems: 'flex-start' }}>
        <Button
          label={t.m.nav.commitments}
          onPress={() => {
            if (project) setProject(project.id, { stay: true });
            router.push(PAGE_HREF.commitments as Href);
          }}
        />
      </View>
    </View>
  );
}

/** Once the check-in is saved today, the line is handled: its project's lines are asked again. */
function useHandled(checkedToday: boolean, onSaved: () => void) {
  useEffect(() => {
    if (checkedToday) onSaved();
  }, [checkedToday, onSaved]);
}

/** The person's check-in on one of their own commitments, as What matters now offers it on their project. */
function OurCheckIn({ taskId, onSaved }: { taskId: string; onSaved: () => void }) {
  const t = useTheme();
  const { project } = useSession();
  const list = useCommitments();
  const drafts = useDrafts(true);
  const data = list.data;
  const c = data?.commitments.find((x) => x.taskId === taskId);
  const me = data?.myPersonId ?? null;
  const owner = c?.owners.find((o) => o.personId === me);
  useHandled(!!data && owner?.checkedOn === data.today, onSaved);
  if (!data) return <PageSkeleton rows={2} />;
  if (!c || !owner || !me) return <NotYours name={c?.name ?? ''} />;
  const nameOf = (id: string) => data.people.find((p) => p.id === id)?.name ?? '';
  return (
    <CheckIn
      projectId={project?.id}
      target={{
        taskId: c.taskId,
        name: c.name,
        due: c.due,
        otherDue: c.otherDue,
        percentComplete: c.percentComplete,
        milestone: c.milestone,
        personId: me,
        personName: nameOf(me),
        confidence: owner.confidence,
        self: true,
        checkedOn: owner.checkedOn,
        overdue: c.overdue,
        waitsFor: c.heldUp && c.overdue ? reasonText(t.locale, c, nameOf, me) : null,
        expectedOn: owner.expectedOn,
        today: data.today,
        note: owner.note,
      }}
      draft={drafts.data?.find((d) => d.taskId === taskId)}
      managerName={data.managerPersonId && data.managerPersonId !== me ? nameOf(data.managerPersonId) : null}
      showName={false}
    />
  );
}

/** A client's or vendor's check-in on what their side owes, as their guest home offers it. */
function GuestCheckIn({ taskId, onSaved }: { taskId: string; onSaved: () => void }) {
  const t = useTheme();
  const { project } = useSession();
  const party = usePartyCommitments(true);
  const data = party.data;
  const c = data && oweRows(data.commitments).find((x) => x.taskId === taskId);
  const me = data?.myPersonId ?? null;
  const owner = c?.owners.find((o) => o.personId === me);
  useHandled(!!data && owner?.checkedOn === data.today, onSaved);
  if (!data) return <PageSkeleton rows={2} />;
  if (!c || !owner || !me) return <NotYours name={c?.name ?? ''} />;
  return (
    <CheckIn
      projectId={project?.id}
      target={{
        taskId: c.taskId,
        name: c.name,
        due: c.due,
        otherDue: c.otherDue,
        percentComplete: c.percentComplete,
        milestone: false,
        personId: me,
        personName: owner.name,
        confidence: owner.confidence,
        checkedOn: owner.checkedOn,
        overdue: c.overdue,
        waitsFor: heldUp(c, data.today) ? waitingSentence(t.m, t.locale, c) : null,
        expectedOn: owner.expectedOn,
        today: data.today,
        self: true,
        note: owner.note,
      }}
      managerName={data.managerName}
      showName={false}
      askWhatHelps
    />
  );
}

function CheckInBody({ taskId, onSaved }: { taskId: string; onSaved: () => void }) {
  const { projectRole } = useSession();
  return projectRole === 'client_rep' || projectRole === 'vendor_rep' ? <GuestCheckIn taskId={taskId} onSaved={onSaved} /> : <OurCheckIn taskId={taskId} onSaved={onSaved} />;
}

/** The check-in sheet: one commitment's check-in, over All my projects, for its project. */
export function CheckInSheet({ projectId, taskId, title, onClose, onSaved }: { projectId: string; taskId: string; title: string; onClose: () => void; onSaved: () => void }) {
  return (
    <InProject projectId={projectId}>
      <Sheet open onClose={onClose} title={title} width={520}>
        <CheckInBody taskId={taskId} onSaved={onSaved} />
      </Sheet>
    </InProject>
  );
}

/** The person's stand-up for today, answered over All my projects, as its project's Today answers it. */
export function StandupSheet({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const t = useTheme();
  return (
    <InProject projectId={projectId}>
      <Sheet open onClose={onClose} title={t.m.agile.standup.card} width={560}>
        <StandupCard />
      </Sheet>
    </InProject>
  );
}

/** A delivery waiting for the client's answer: accept it, or list what must be fixed, as the project's Today asks. */
export function DeliverySheet({ projectId, delivery, onClose }: { projectId: string; delivery: TodayDelivery; onClose: () => void }) {
  const t = useTheme();
  const c = t.m.acceptance.client;
  const [accept, setAccept] = useState<boolean | null>(null);
  return (
    <InProject projectId={projectId}>
      {accept === null ? (
        <Sheet open onClose={onClose} title={delivery.taskName} description={c.intro} width={520}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button label={c.accept} aria-label={interpolate(t.m.common.rowAction, { action: c.accept, label: delivery.taskName })} variant="primary" onPress={() => setAccept(true)} />
            <Button label={c.listDefects} aria-label={interpolate(t.m.common.rowAction, { action: c.listDefects, label: delivery.taskName })} onPress={() => setAccept(false)} />
          </View>
        </Sheet>
      ) : (
        <DeliveryAnswerSheet delivery={delivery} accept={accept} onClose={onClose} onAnswered={onClose} />
      )}
    </InProject>
  );
}
