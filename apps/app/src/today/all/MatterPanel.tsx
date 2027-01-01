import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Matter } from '@almodeer/domain';
import { taskPanelWords } from '@almodeer/i18n';
import { useCommitments } from '../../commitments/data';
import { Act, Awaited, Loading, NotLoaded, Panel, useGone, useLook } from '../../kit';
import { useLooked } from '../../lib/looked';
import { InProject } from '../../state/session';
import { useSponsorHome } from '../../status/data';
import { DayProvider, useDayPage } from '../day';
import { useDay } from '../dayData';
import { Forms } from '../Panels';
import { isLate } from '../manager/ask';
import { LateLetters } from '../manager/Late';
import { Decided, TurnedOut } from '../manager/LookBack';
import { askerOf, Question } from '../mine/Ask';
import { AskFirst, DecideHere } from '../sponsor/Decide';
import type { Visit } from '../visit';
import type { OverList } from './List';

/** What a row opens over the list, read in its own project and the role held there. The project the bars name doesn't change. */
export function OverTheList({ over, visitOf, onOpen, onClose }: { over: OverList | null; visitOf: (projectId: string) => Visit; onOpen: (over: OverList) => void; onClose: () => void }) {
  // Its words stay while the panel leaves.
  const [last, setLast] = useState(over);
  if (over && over !== last) setLast(over);
  if (!last) return null;
  return (
    <InProject projectId={last.projectId}>
      {'form' in last ? <Forms over={over && last.form} onClose={onClose} /> : 'letter' in last ? <OneLetter key={`${last.projectId} ${last.matter}`} {...last} open={over !== null} visit={visitOf(last.projectId)} onOpen={onOpen} onClose={onClose} /> : <OneMatter key={`${last.projectId} ${last.matter}`} projectId={last.projectId} matter={last.matter} name={last.name} leaves={last.leaves} open={over !== null} visit={visitOf(last.projectId)} onClose={onClose} />}
    </InProject>
  );
}

interface OneOf {
  matter: string;
  name: string;
  leaves: boolean;
  open: boolean;
  onClose: () => void;
}

/** A matter that is answered where it stands: a day for one's own work, a decision, or how one turned out. */
function OneMatter({ projectId, visit, ...one }: OneOf & { projectId: string; visit: Visit }) {
  const matter = visit.shown.find((m) => m.key === one.matter);
  const day = useDay(projectId, { plan: matter?.kind === 'own' || matter?.kind === 'asked' });
  if (!matter || !day.list) return null;
  return (
    <DayProvider day={day} asked={null} elsewhere={visit}>
      <Answered {...one} of={matter} />
    </DayProvider>
  );
}

/** The letter to somebody the app can't reach about their late work, with the others of that project behind it. */
function OneLetter({ projectId, matter, letter, open, visit, onOpen, onClose }: { projectId: string; matter: string; letter: string; open: boolean; visit: Visit; onOpen: (over: OverList) => void; onClose: () => void }) {
  const of = visit.shown.find((m) => m.key === matter);
  const day = useDay(projectId);
  if (!of || !isLate(of) || !day.list) return null;
  return (
    <DayProvider day={day} asked={null} elsewhere={visit}>
      <LateLetters matter={of} reading={open ? letter : null} onReading={(next) => (next ? onOpen({ projectId, matter, letter: next }) : onClose())} />
    </DayProvider>
  );
}

function Answered({ of, name, leaves, open, onClose }: OneOf & { of: Matter }) {
  const { over, visit } = useDayPage();
  const kept = visit.of(of.key).did !== null;
  // What it did is said in the row, in the place of its button.
  useEffect(() => {
    if (kept) onClose();
  }, [kept, onClose]);
  if (of.kind === 'decide') {
    return (
      <>
        <Panel open={open && over === null} onClose={onClose} title={name} fills>
          <Decide of={of} />
        </Panel>
        <AskFirst asks={[of.ask]} />
      </>
    );
  }
  return (
    <Panel open={open} onClose={onClose} title={name} fills>
      <View style={{ paddingTop: 8 }}>{of.kind === 'look_back' ? <LookBack of={of} /> : of.kind === 'own' || of.kind === 'asked' ? <OwnWork taskId={of.kind === 'own' ? of.commitment.taskId : of.taskId} leaves={leaves} onClose={onClose} /> : null}</View>
    </Panel>
  );
}

const COMING = [{ kind: 'title' }, { kind: 'drawing', height: 160 }, { kind: 'button' }] as const;

function OwnWork({ taskId, leaves, onClose }: { taskId: string; leaves: boolean; onClose: () => void }) {
  const { locale } = useLook();
  const { day } = useDayPage();
  const { plan } = day;
  const work = useCommitments();
  const c = work.data?.commitments.find((one) => one.taskId === taskId);
  const looked = useLooked(taskId, work.data ? !!c : null, work);
  useGone(looked === 'gone', taskPanelWords(locale, '').gone, onClose);
  const failed = [work, plan].find((read) => read.isError && !read.data);
  if (failed) return <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!work.data || !c) return <Awaited looked={looked} reading={work} blocks={COMING} />;
  if (!day.calendar) return <Loading blocks={COMING} />;
  return <Question c={c} by={askerOf(work.data)} leaves={leaves} onSent={onClose} />;
}

function Decide({ of }: { of: Extract<Matter, { kind: 'decide' }> }) {
  const { projectId } = useDayPage();
  return <DecideHere matter={of} managerName={useSponsorHome(projectId).data?.managerName ?? null} />;
}

/** The decision itself, how it turned out, and leaving it for this week. */
function LookBack({ of }: { of: Extract<Matter, { kind: 'look_back' }> }) {
  const { layout } = useLook();
  const { acts, say, visit } = useDayPage();
  return (
    <>
      <Decided matter={of} />
      <View style={{ marginTop: layout === 'phone' ? 20 : 8 }}>
        <TurnedOut matter={of} />
      </View>
      <View style={{ marginTop: 16, alignItems: 'flex-start' }}>
        <Act small onPress={() => void visit.act(of.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(of.parts) }))}>
          {say.notNow.act}
        </Act>
      </View>
    </>
  );
}
