import { useMemo } from 'react';
import { View } from 'react-native';
import { commitmentPageWords } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { dateLetter } from '../../commitments/page/dateLetter';
import { piecesOf } from '../../commitments/page/view';
import { useChainList } from '../../drawings';
import { Go, LateRows, LeadFoot, LeadLine, ListPanel, Loading, NotLoaded, NotSaved, Panel, Second, Third, Tile, useLook, type Person, type SecondProps } from '../../kit';
import { Letters } from '../../run/Letters';
import { PAGE_HREF } from '../../shell/navOrder';
import { faceOf } from '../faces';
import { pathOfWork, type PathOfWork } from '../chain';
import { useDayPage } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { useAsk, type LateMatter } from './ask';

/** As many late tasks as the dark tile shows; the rest are in the list behind it. */
const SHOWN = 2;

/** Who waits behind the late tasks, once the plan is here to say. */
function usePath(matter: LateMatter): PathOfWork | null {
  const { from } = useDayPage();
  return matter.kind === 'chain' && from ? pathOfWork(matter, from) : null;
}

/** Late work: how much waits on it, who has it, and the one question that would move it. */
export function LateTile({ matter, lead, size = 'half' }: { matter: LateMatter; lead: boolean; size?: TileSize }) {
  const { layout } = useLook();
  const page = useDayPage();
  const { say, me, openTask, open, go } = page;
  const { tasks } = matter;
  const path = usePath(matter);
  const { ask, write, error, isAsked, noteOf, said, yours } = useAsk({ ...page, matter, onWrite: (letter) => open({ letter }) });
  const phone = layout === 'phone';
  const line = matter.kind === 'chain' ? say.waitsOn(matter.holds, tasks.length) : say.lateTasks(tasks.length);
  const all = tasks.length === 1 ? openTask(tasks[0]!.taskId) : go({ href: `${PAGE_HREF.commitments}?view=list&filter=risk` });
  // Whoever the app reaches is asked first, and then the reader's own late work is spoken for. The letter stands beside either, and leads where it is all there is.
  const own: SecondProps | null = yours.length ? { children: say.ask.yours, ...openTask(yours[0]!.taskId) } : null;
  const first = ask ?? own ?? write;
  // Both only open something, so on a wide page they keep together where the row is too narrow for all.
  const more = (
    <>
      <Second {...all} wide={phone}>
        {say.openTasks(tasks.length)}
      </Second>
      {matter.kind === 'chain' ? <Third onPress={() => open('chain')}>{say.tiles.seeBehind}</Third> : null}
    </>
  );
  const says = (
    <>
      <LeadLine {...line} />
      <LateRows rows={tasks.slice(0, SHOWN).map((t) => ({ id: t.taskId, who: faceOf(t.owners[0], me), name: t.name, days: t.daysLate, late: say.late(t.daysLate, t.milestone), since: noteOf(t), asked: isAsked(t), open: openTask(t.taskId) }))} />
    </>
  );
  return (
    <Tile tone={lead ? 'lead' : 'late'} size={lead ? 'lead' : size}>
      {lead ? <HandSays>{says}</HandSays> : says}
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot done={said && { ...said, landing: matter.key }} behind={path && matter.kind === 'chain' ? behindOf(path, matter.holds, (named, more) => say.behind(tasks.length, named, more)) : undefined}>
        {/* Each is a button of its own, so that one that was pressed is seen to go, whatever stands in its place. */}
        {first ? <Main key={first.landing ?? 'own'} lead={lead} {...first} wide={phone} /> : null}
        {write && write !== first ? <Second {...write} wide={phone} /> : null}
        {phone ? more : <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{more}</View>}
      </LeadFoot>
      {lead ? <HandEnds /> : null}
    </Tile>
  );
}

/** The letters to whoever the app can't reach about their late work, one read at a time. A letter stays as it was changed until the work is asked about. */
export function LateLetters({ matter }: { matter: LateMatter }) {
  const { locale } = useLook();
  const page = useDayPage();
  const { day, open, over, say, shut, today } = page;
  const { away, onAsked } = useAsk({ ...page, matter });
  const [work, plan] = [day.work.data, day.plan.data];
  const pieces = useMemo(() => (work && plan ? piecesOf(work, plan.tasks, { manages: true, dated: false }) : null), [work, plan]);
  const reading = typeof over === 'object' && over !== null && 'letter' in over ? over.letter : null;
  if (!work || !pieces) {
    const to = away.find((t) => t.taskId === reading);
    const failed = [day.work, day.plan].find((q) => q.isError && !q.data);
    return to ? (
      <Panel open onClose={shut} title={say.writeTo([to.owners[0]!.name])}>
        {failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={[{ kind: 'words', count: 6 }]} />}
      </Panel>
    ) : null;
  }
  return (
    <Letters
      cw={commitmentPageWords(locale, today)}
      onAsked={onAsked}
      away={away.flatMap((t) => pieces.byId.get(t.taskId) ?? [])}
      letterTo={(piece) => dateLetter(piece, { locale, language: work.letterLanguage, today })}
      reading={reading}
      onReading={(letter) => (letter ? open({ letter }) : shut())}
    />
  );
}

/** The page has one orange action, on its first tile. */
const Main = ({ lead, ...props }: SecondProps & { lead: boolean }) => (lead ? <Go arrow {...props} /> : <Second {...props} />);

/** The first steps that wait, by who has them, and how many more there are. */
export function behindOf(path: PathOfWork, held: number, words: (named: readonly string[], more: number) => string | string[]): { people: Person[]; more: number; words: string | string[] } | undefined {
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
