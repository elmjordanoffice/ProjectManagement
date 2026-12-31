import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import type { Commitment } from '../../commitments/data';
import { Countdown, Face, useChainList } from '../../drawings';
import { LateRows, LeadFoot, LeadLine, ListPanel, Second, Third, Tile, useLook, Words, type LateRow } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { faceOf } from '../faces';
import type { PathOfWork } from '../chain';
import { useDayPage } from '../day';
import { dueDay } from '../due';
import { behindOf } from '../manager/Late';
import { AskAct, askerOf, useMineWords } from './Ask';
import { dateOf, heldBy, lastWord, ownMatter, ownOpen, pathOfMine, startsAfter } from './mine';

/** As many late tasks as the dark tile shows; the rest are among their tasks. */
const SHOWN = 2;

/** How far a piece of the reader's own is and what was last said of it; `brief` keeps it to one of the two, today's word before how far it is. */
function useSaid(brief = false): (c: Commitment) => string {
  const { day, today } = useDayPage();
  const say = useMineWords();
  return (c) => {
    const word = lastWord(day.work.data!, c);
    const said = say.lastSaid({ percent: c.kept ? 100 : c.percentComplete, level: word?.confidence ?? null, on: word?.checkedOn ?? null, day: word?.expectedOn ?? null });
    return brief ? said.at(word?.checkedOn === today ? -1 : 0)! : said.join(' · ');
  };
}

/** Everything that waits on their late work, once the plan is here to say. */
function usePath(late: readonly Commitment[]): PathOfWork | null {
  const { day, from } = useDayPage();
  return from && late.length ? pathOfMine(day.work.data!, late, from) : null;
}

/** Their own late work: how much waits on it, what they last said of it, and on a phone the way to say when it will be done. */
export function PastTile({ late, asks }: { late: readonly Commitment[]; asks: readonly Commitment[] }) {
  const { layout } = useLook();
  const { day, go, me, open, openTask, say: words, today, visit } = useDayPage();
  const say = useMineWords();
  // Two of them leave the smallest phone one line each, or the way to answer would stand under its tab bar.
  const said = useSaid(layout === 'phone' && late.length > 1);
  const work = day.work.data!;
  const path = usePath(late);
  const held = heldBy(late, path);
  const [one] = late;
  const order = path?.late.map((piece) => piece.id) ?? [];
  const rows = [...late].sort((a, b) => order.indexOf(a.taskId) - order.indexOf(b.taskId)).slice(0, SHOWN);
  const matter = late.map((c) => ownMatter(visit.shown, c.taskId)).find((m) => m?.askedBy && m.askedOn);
  const seeing = (
    <Second {...(late.length === 1 ? openTask(one!.taskId) : go({ href: `${PAGE_HREF.tasks}?view=mine` }))} wide={layout === 'phone'}>
      {late.length === 1 ? words.matter.openTask : say.allOf(ownOpen(work).length)}
    </Second>
  );
  // Once it is all done nothing waits on it any more, and what can start is said instead.
  const done = late.every((c) => c.kept);
  const seeBehind = path && held && !done ? <Third onPress={() => open('chain')}>{words.tiles.seeBehind}</Third> : null;
  const after = done && one ? startsAfter(work, one.taskId) : null;
  const behind = !done && path?.then.length ? behindOf(path, held, (named, more) => words.behind(late.length, named, more)) : undefined;
  // On a wide page the line that says who waits is itself the way to all of them.
  const leads = layout !== 'phone' && behind && held ? { ...behind, open: { words: words.tiles.seeBehind, onPress: () => open('chain') } } : null;
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...(done ? { words: say.allDone(late.length) } : held ? say.waitsOnYours(held, late.length) : say.pastDate(late.length))} />
      <LateRows
        rows={rows.map((c): LateRow => {
          const days = calendarDaysBetween(c.due, today);
          return { id: c.taskId, who: faceOf({ name: me, side: 'internal' }, me), name: c.name, days, note: said(c), open: openTask(c.taskId), ...(c.kept ? {} : { late: say.late(days, c.milestone) }) };
        })}
      />
      {matter ? <AskedBy name={matter.askedBy!} on={matter.askedOn!} /> : null}
      {after ? (
        <Words tone="mute" style={{ marginTop: 8 }}>
          {say.nextStarts(after.name, after.others)}
        </Words>
      ) : null}
      <LeadFoot behind={leads ?? behind}>
        {layout === 'phone' ? (
          <AskAct of={asks} by={askerOf(work)} more={seeBehind}>
            {seeing}
          </AskAct>
        ) : (
          <>
            {seeing}
            {leads ? null : seeBehind}
          </>
        )}
      </LeadFoot>
      {path ? <Listed path={path} /> : null}
    </Tile>
  );
}

function Listed({ path }: { path: PathOfWork }) {
  const { over, shut, today } = useDayPage();
  return <ListPanel {...useChainList({ today, late: path.late, then: path.then, waits: path.waits })} open={over === 'chain'} onClose={shut} />;
}

/** A piece that isn't late: they were asked about it, or its day may not hold. The days that are left are drawn. */
export function WordTile({ about, asked, asks }: { about: Commitment; asked: boolean; asks: readonly Commitment[] }) {
  const { layout } = useLook();
  const { day, me, openTask, say: words, today, visit } = useDayPage();
  const say = useMineWords();
  const said = useSaid();
  const work = day.work.data!;
  const on = dateOf(work, about);
  const matter = ownMatter(visit.shown, about.taskId);
  const seeing = (
    <Second {...openTask(about.taskId)} wide={layout === 'phone'}>
      {words.matter.openTask}
    </Second>
  );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...say.left(Math.max(0, calendarDaysBetween(today, on)), asked)} />
      <LateRows rows={[{ id: about.taskId, who: faceOf({ name: me, side: 'internal' }, me), name: about.name, days: 0, note: said(about), open: openTask(about.taskId) }]} />
      {matter?.askedBy && matter.askedOn ? <AskedBy name={matter.askedBy} on={matter.askedOn} /> : null}
      {day.calendar && on > today && layout !== 'phone' ? (
        <View style={{ marginTop: 28 }}>
          <Countdown today={today} until={on} calendar={day.calendar} notes={[{ on, words: say.dueOn(dueDay(about)) }]} />
        </View>
      ) : null}
      <LeadFoot>
        {layout === 'phone' ? (
          <AskAct of={asks} by={askerOf(work)}>
            {seeing}
          </AskAct>
        ) : (
          seeing
        )}
      </LeadFoot>
    </Tile>
  );
}

/** Who asked about it, and when. */
function AskedBy({ name, on }: { name: string; on: string }) {
  const { me } = useDayPage();
  const say = useMineWords();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
      <Face {...faceOf({ name, side: 'internal' }, me)} size="small" />
      <Words as="note" weight="600" style={{ flex: 1 }}>
        {say.askedBy(name, on)}
      </Words>
    </View>
  );
}
