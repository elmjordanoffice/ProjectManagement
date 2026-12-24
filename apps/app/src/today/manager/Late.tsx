import { View } from 'react-native';
import type { MatterTask } from '@almodeer/domain';
import { partsWords, slipLateness } from '@almodeer/i18n';
import { Chain, Face, Tick, useChainList } from '../../drawings';
import { Act, Acts, Done, Facts, Go, ListPanel, Loading, NotLoaded, NotSaved, Row, Rows, useLook, WholeWay, Words } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { faceOf } from '../faces';
import { pathOfWork, type PathOfWork } from '../chain';
import { useDayPage } from '../day';
import { useAsk, type LateMatter } from './ask';

/** Late work, who has it and what stands behind it; or, where nothing waits on it, the late tasks themselves. */
export function LateWork({ matter }: { matter: LateMatter }) {
  const { from, day, today } = useDayPage();
  if (matter.kind === 'late') return <LateRows tasks={matter.tasks} />;
  if (from) return <Path path={pathOfWork(matter, from)} today={today} />;
  return day.work.isError ? <NotLoaded error={day.work.error} onRetry={() => void day.work.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 240 }]} />;
}

function Path({ path, today }: { path: PathOfWork; today: string }) {
  const { over, open, shut } = useDayPage();
  const list = useChainList({ today, late: path.late, then: path.then, waits: path.waits });
  return (
    <>
      <Chain today={today} late={path.late} then={path.then} waiting={path.waiting} onList={() => open('chain')} />
      <ListPanel {...list} open={over === 'chain'} onClose={shut} />
    </>
  );
}

function LateRows({ tasks }: { tasks: readonly MatterTask[] }) {
  const { locale } = useLook();
  const { me, openTask } = useDayPage();
  return (
    <Rows>
      {tasks.map((t) => {
        const who = faceOf(t.owners[0], me);
        return (
          <Row
            key={t.taskId}
            face={<Face {...who} size="small" />}
            name={t.name}
            open={openTask(t.taskId)}
            note={
              <Facts
                of={[
                  ...(who.name ? [<Words key="who" as="note" tone="mute" record>{who.name}</Words>] : []),
                  <Words key="late" as="note" weight="600" tone="lateInk">
                    {slipLateness(locale, t.daysLate)}
                  </Words>,
                ]}
              />
            }
            end={<Tick days={t.daysLate} tone="late" />}
          />
        );
      })}
    </Rows>
  );
}

/** The one question they get: when will it be done? What was sent takes the button's place; who couldn't be reached is asked in person. */
export function AskForDate({ matter }: { matter: LateMatter }) {
  const { layout, locale } = useLook();
  const { acts, visit, say, today, me, openTask, open, go } = useDayPage();
  const phone = layout === 'phone';
  const { tasks } = matter;
  const { ask, busy, error, inPerson, toAsk, names, said, unreached, yours } = useAsk({ matter, acts, visit, say, today, me });
  const all = tasks.length === 1 ? openTask(tasks[0]!.taskId) : go({ href: `${PAGE_HREF.commitments}?view=list&filter=risk` });
  const list =
    matter.kind === 'chain' ? (
      <Act onPress={() => open('chain')} small={phone}>
        {partsWords(locale).asList}
      </Act>
    ) : null;
  const more = (
    <>
      <Act {...all} small={phone}>
        {say.openTasks(tasks.length)}
      </Act>
      {phone ? <WholeWay otherwise={list} /> : list}
    </>
  );
  const main = said ? (
    <Done words={said} landing={matter.key} />
  ) : toAsk.length ? (
    <Go onPress={() => void ask()} waiting={busy} wide={phone} landing={matter.key}>
      {say.askFor(names)}
    </Go>
  ) : yours.length ? (
    <Go {...openTask(yours[0]!.taskId)} wide={phone}>
      {say.ask.yours}
    </Go>
  ) : null;
  const word = (
    <>
      {unreached ? (
        <Acts>
          <Words as="note">{say.noAccount(unreached)}</Words>
          <Act small onPress={() => void inPerson()} waiting={busy && said !== null}>
            {say.ask.inPerson}
          </Act>
        </Acts>
      ) : null}
      <Given tasks={tasks} />
      {error ? <NotSaved error={error} /> : null}
    </>
  );
  // On a phone's card what comes of a press is said over the button, which stays where the thumb is.
  if (phone) {
    return (
      <View style={{ gap: 8 }}>
        {word}
        {main}
        <Acts centred>{more}</Acts>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Acts>
        {main}
        {more}
        {!said && toAsk.length ? (
          <Words as="note" tone="mute">
            {say.askNote(names.length)}
          </Words>
        ) : null}
      </Acts>
      {word}
    </View>
  );
}

/** A day someone gave, or was asked for before today, for the late pieces that have one. */
function Given({ tasks }: { tasks: readonly MatterTask[] }) {
  const { say, today } = useDayPage();
  const lines = tasks.flatMap((t) => {
    const [who] = t.owners;
    if (!who) return [];
    if (t.expectedOn) return [say.gives(who.name, t.expectedOn)];
    return t.askedOn && t.askedOn < today ? [say.stands([who.name], t.askedOn)] : [];
  });
  return lines.length ? (
    <Words as="note" tone="mute">
      {lines.map((line) => `${line}.`).join(' ')}
    </Words>
  ) : null;
}
