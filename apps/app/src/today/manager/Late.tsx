import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import type { MatterTask } from '@almodeer/domain';
import { slipLateness } from '@almodeer/i18n';
import { useChainList } from '../../drawings';
import { Act, Acts, Done, Go, LateRows, LeadFoot, LeadLine, ListPanel, Loading, NotLoaded, NotSaved, Panel, Second, Third, Tile, useLook, Words, type Person, type SecondProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { faceOf } from '../faces';
import { pathOfWork, type PathOfWork } from '../chain';
import { useDayPage } from '../day';
import { useAsk, type LateMatter } from './ask';

/** As many late tasks as the dark tile shows; the rest are in the list behind it. */
const SHOWN = 2;

/** The late tasks in the order of what each holds up, once the plan is here to say, and who waits behind them. */
function usePath(matter: LateMatter): PathOfWork | null {
  const { from } = useDayPage();
  return matter.kind === 'chain' && from ? pathOfWork(matter, from) : null;
}

/** Late work: how much waits on it, who has it, and the one question that would move it. */
export function LateTile({ matter, lead, size = 'half' }: { matter: LateMatter; lead: boolean; size?: TileSize }) {
  const { layout, locale } = useLook();
  const { acts, visit, say, today, me, openTask, open, go } = useDayPage();
  const { tasks } = matter;
  const path = usePath(matter);
  const { ask, busy, error, inPerson, toAsk, names, said, unreached, yours } = useAsk({ matter, acts, visit, say, today, me });
  const phone = layout === 'phone';
  const line = matter.kind === 'chain' ? say.waitsOn(matter.holds, tasks.length) : say.lateTasks(tasks.length);
  const order = path?.late.map((t) => t.id) ?? [];
  const rows = [...tasks].sort((a, b) => order.indexOf(a.taskId) - order.indexOf(b.taskId)).slice(0, SHOWN);
  const all = tasks.length === 1 ? openTask(tasks[0]!.taskId) : go({ href: `${PAGE_HREF.commitments}?view=list&filter=risk` });
  const main = said ? (
    <Done words={said} landing={matter.key} />
  ) : toAsk.length ? (
    <Main lead={lead} onPress={() => void ask()} waiting={busy} wide={phone} landing={matter.key}>
      {say.askFor(names)}
    </Main>
  ) : yours.length ? (
    <Main lead={lead} {...openTask(yours[0]!.taskId)} wide={phone}>
      {say.ask.yours}
    </Main>
  ) : null;
  return (
    <Tile tone={lead ? 'lead' : 'late'} size={lead ? 'lead' : size}>
      <LeadLine {...line} />
      <LateRows rows={rows.map((t) => ({ id: t.taskId, who: faceOf(t.owners[0], me), name: t.name, days: t.daysLate, late: slipLateness(locale, t.daysLate), open: openTask(t.taskId) }))} />
      <Given tasks={tasks} />
      {unreached ? (
        <Acts>
          <Words as="note">{say.noAccount(unreached)}</Words>
          <Act small onPress={() => void inPerson()} waiting={busy && said !== null}>
            {say.ask.inPerson}
          </Act>
        </Acts>
      ) : null}
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot behind={path && matter.kind === 'chain' ? behindOf(path, matter.holds, (named, more) => say.behind(tasks.length, named, more)) : undefined}>
        {main}
        <Second {...all} wide={phone}>
          {say.openTasks(tasks.length)}
        </Second>
        {matter.kind === 'chain' ? <Third onPress={() => open('chain')}>{say.tiles.seeBehind}</Third> : null}
      </LeadFoot>
    </Tile>
  );
}

/** The page has one orange action, on its first tile. */
const Main = ({ lead, ...props }: SecondProps & { lead: boolean }) => (lead ? <Go arrow {...props} /> : <Second {...props} />);

/** The first steps that wait, by who has them, and how many more there are. */
export function behindOf(path: PathOfWork, held: number, words: (named: readonly string[], more: number) => string): { people: Person[]; more: number; words: string } | undefined {
  const waiting = path.then.filter((step) => !step.delivered);
  const more = Math.max(0, held - waiting.length);
  if (!waiting.length && !more) return undefined;
  return { people: waiting.flatMap((step) => (step.who ? [step.who] : [])), more, words: words(waiting.map((step) => step.name), more) };
}

/** Everything that waits on the late work, by name, once the plan is here to say. */
export function ChainPanel({ matter }: { matter: Extract<LateMatter, { kind: 'chain' }> }) {
  const { day, say, shut, today } = useDayPage();
  const path = usePath(matter);
  if (path) return <Listed path={path} today={today} />;
  return (
    <Panel open onClose={shut} title={say.tiles.seeBehind}>
      {day.work.isError ? <NotLoaded error={day.work.error} onRetry={() => void day.work.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 5 }]} />}
    </Panel>
  );
}

function Listed({ path, today }: { path: PathOfWork; today: string }) {
  const { shut } = useDayPage();
  return <ListPanel {...useChainList({ today, late: path.late, then: path.then, waits: path.waits })} open onClose={shut} />;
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
    <View style={{ marginTop: 6 }}>
      <Words as="note" tone="mute">
        {lines.map((line) => `${line}.`).join(' ')}
      </Words>
    </View>
  ) : null;
}
