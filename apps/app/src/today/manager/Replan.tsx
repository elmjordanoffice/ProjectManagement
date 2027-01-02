import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import type { Matter } from '@almodeer/domain';
import { useMovingWorkList } from '../../drawings';
import { Awaited, Done, Go, LeadFoot, LeadLine, ListPanel, MoveBars, NotSaved, Row, Second, Third, Tile, TileActs, useLook, Words } from '../../kit';
import { together, useLooked } from '../../lib/looked';
import { moveGroups } from '../../plan/moveGroups';
import { PAGE_HREF } from '../../shell/navOrder';
import { sprintLabel } from '../../sprints/words';
import { useDayPage, useSays, type DayPage } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';
import type { MovePreview, Moves } from './moves';

export type ReplanMatter = Extract<Matter, { kind: 'replan' }>;

/** As many tasks as the drawing has lines for. The sentence over it says what all of them do. */
const DRAWN = 8;

/**
 * Where the work would go isn't here: on its way, or not to be had. An answer with nothing to move was read before or after what
 * needs the reader, which asks for the move: both are read once more, and then the tile has its work or is gone.
 */
function NoMoves({ matter }: { matter: ReplanMatter }) {
  const { day } = useDayPage();
  const reading = together(day.moves, day.work, day.read);
  const looked = useLooked(matter.key, day.moves.data && day.work.data ? day.moves.data.updates.length > 0 : null, reading);
  // While the tile stands there it is asked for, whatever that answer held: there is a way to ask again, and no waiting for nothing.
  return <Awaited looked={looked === 'gone' ? 'unread' : looked} reading={reading} blocks={[{ kind: 'drawing', height: 120 }, { kind: 'button' }]} />;
}

/** What moving it does to go-live, and what has to come first. While no work leads to go-live, moving does nothing to it: that is a matter of its own. */
function Takes({ matter, moves }: { matter: ReplanMatter; moves: NonNullable<DayPage['moves']> }) {
  const { say } = useDayPage();
  const { drawn } = moves.drawn;
  const [before, after] = drawn.goLive ? say.movingTakes(matter.replan.plannedBeforeToday, drawn.goLive.from) : [say.tiles.movingStays, ''];
  return (
    <>
      {moves.of.unlinked ? null : (
        <Words tone="mute">
          {before}
          {drawn.goLive ? (
            <Words tone="ink" weight="600" piece>
              {say.date(drawn.goLive.to)}
            </Words>
          ) : null}
          {after}
        </Words>
      )}
      <First closing={moves.of.closeFirst} />
    </>
  );
}

/** Each piece where it stood and where it would go. One alone also has its name, whose it is and its days, since a single bar says next to nothing. */
function Bars({ of: { drawn, list } }: { of: Moves }) {
  const { say } = useDayPage();
  const { groups } = useMovingWorkList(list);
  const rows = drawn.rows.slice(0, DRAWN);
  const bars = <MoveBars today={drawn.today} rows={rows.map((r) => ({ id: r.id, was: r.planned, now: r.moves }))} said={say.movingSaid(rows.length)} />;
  const only = rows.length === 1 ? groups[0]!.items[0]! : null;
  return only ? (
    <>
      <Row name={only.name} note={only.note} end={only.end} open={only.open} />
      <View style={{ height: 30, marginTop: 4 }}>{bars}</View>
    </>
  ) : (
    bars
  );
}

/** Unfinished work planned before today: where it stood, where it would go, and what that does to go-live. */
export function ReplanTile({ matter, size }: { matter: ReplanMatter; size?: TileSize }) {
  const { moves, open, say } = useDayPage();
  const name = spoken(useSays()(matter));
  if (!moves) {
    return (
      <Tile name={name} size={size}>
        <NoMoves matter={matter} />
      </Tile>
    );
  }
  return (
    <Tile name={name} size={size} open={{ words: say.seeAll(moves.drawn.count), onPress: () => open('moves') }}>
      <Takes matter={matter} moves={moves} />
      <View style={{ flexGrow: 1, marginTop: 18 }}>
        <Bars of={moves.drawn} />
      </View>
      <ReplanActs matter={matter} moves={moves} />
    </Tile>
  );
}

/** As many people as are named beside it before the rest are counted. */
const NAMED = 2;

/** The same as the thing in hand, with whose work gets new days. */
export function ReplanLead({ matter }: { matter: ReplanMatter }) {
  const { layout } = useLook();
  const { hand, moves, open, say } = useDayPage();
  const { busy, error, leave, move } = useMove(matter);
  const phone = layout === 'phone';
  const line = <LeadLine {...hand.planned(matter.replan.plannedBeforeToday)} />;
  if (!moves) {
    return (
      <Tile tone="lead" size="lead">
        <HandSays>
          {line}
          <NoMoves matter={matter} />
        </HandSays>
        <LeadFoot>{leave ? <Third onPress={leave.does}>{leave.words}</Third> : null}</LeadFoot>
        <HandEnds />
      </Tile>
    );
  }
  const { count, list } = moves.drawn;
  const who = [...new Map([...list.rows, ...list.following].flatMap((r) => r.who).map((one) => [one.name, one])).values()].filter((one) => one.name);
  const named = who.length > NAMED + 1 ? who.slice(0, NAMED) : who;
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        {line}
        <View style={{ marginTop: phone ? 5 : 16 }}>
          <Takes matter={matter} moves={moves} />
        </View>
        <View style={{ marginTop: phone ? 6 : 22, maxWidth: 560 }}>
          <Bars of={moves.drawn} />
        </View>
      </HandSays>
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot behind={who.length ? { people: named, more: who.length - named.length, words: hand.newDays(who.map((one) => one.name)) } : undefined}>
        <Go arrow wide={phone} waiting={busy} onPress={() => void move(moves)}>
          {say.moveTasks(count)}
        </Go>
        <Second wide={phone} onPress={() => open('moves')}>
          {hand.replan.see}
        </Second>
        {leave ? <Third onPress={leave.does}>{leave.words}</Third> : null}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** Moving it, or leaving it for this week. */
function useMove(matter: ReplanMatter) {
  const { acts, keepMoves, visit, say } = useDayPage();
  const { busy, ...handled } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
  return {
    ...handled,
    busy,
    move: (moves: NonNullable<DayPage['moves']>) =>
      visit.act(matter.key, async () => {
        keepMoves(moves.of);
        const done = await acts.move(moves.of);
        // Null where the plan has changed since, which a toast has said.
        return done && { words: say.tasksMoved(done.moved), step: done.saved.undo };
      }),
    leave: leave && { words: leave.words, does: () => (busy ? undefined : void visit.act(matter.key, leave.does)) },
  };
}

function ReplanActs({ matter, moves }: { matter: ReplanMatter; moves: NonNullable<DayPage['moves']> }) {
  const { say } = useDayPage();
  const { did, busy, error, leave, move } = useMove(matter);
  if (did) {
    return (
      <TileActs>
        <Done {...did} landing={matter.key} />
      </TileActs>
    );
  }
  return (
    <>
      {error ? <NotSaved error={error} /> : null}
      <TileActs>
        <Second onPress={() => void move(moves)} waiting={busy} landing={matter.key}>
          {say.moveTasks(moves.drawn.count)}
        </Second>
        {leave ? (
          <Third onPress={leave.does} landing={matter.key}>
            {leave.words}
          </Third>
        ) : null}
      </TileActs>
    </>
  );
}

/** A running sprint past its last day is closed first: the move leaves its items in it. */
function First({ closing }: { closing: MovePreview['closeFirst'] }) {
  const { locale, m } = useLook();
  return closing.map((sprint) => (
    <Words key={sprint.number} as="note" style={{ marginTop: 6 }}>
      {interpolate(m.agilePlan.schedule.closeFirst, { sprint: sprintLabel(locale, sprint) })}
    </Words>
  ));
}

/** Every task that moves, the other contract dates it would miss, the work whose own dates hold it, and the way to what would bring the contract's date back. */
export function MovesPanel() {
  const { moves } = useDayPage();
  return moves ? <MovesList moves={moves.drawn} preview={moves.of} /> : null;
}

function MovesList({ moves, preview }: { moves: Moves; preview: MovePreview }) {
  const { m } = useLook();
  const { go, over, openTask, shut, say } = useDayPage();
  const { keyDate } = preview;
  const { groups, ...list } = useMovingWorkList(moves.list);
  const more = moveGroups(m, preview, openTask, say.date);
  const back = keyDate && keyDate.after > keyDate.deadline ? <Second {...go({ href: PAGE_HREF.whatIf })}>{say.bringsBack(keyDate.deadline, false)}</Second> : undefined;
  return <ListPanel {...list} groups={[...groups, ...more]} open={over === 'moves'} onClose={shut} foot={back} />;
}
