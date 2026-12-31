import type { TileSize } from '@almodeer/tokens';
import { addCalendarDays } from '@almodeer/domain';
import { Face } from '../../drawings';
import { Act, CountList, CountRow, DatedRow, DayCards, Done, Facts, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Tile, useLook, Words, type DayCardsProps } from '../../kit';
import type { Commitment } from '../../commitments/data';
import { usePeoplePrompts } from '../../commitments/peoplePrompts';
import { usePrivateReviews } from '../../foresight/data';
import { faceOf, sideOf } from '../faces';
import { kindsShown } from './layout';
import type { Opening } from './leading';
import { useDayPage } from '../day';
import { FootWays, useSinceWay, useStandupWay } from '../Parts';
import { useMarks, useTalkRows } from '../Talk';
import { useToCheck } from '../toCheck';
import { canStart, underWay } from './ready';
import { cardOf, comingRow, laterThing, withPutAway, type SpareRow } from './rows';

/** How far ahead a task is still "now": the week begins with it. */
const SOON = 7;
/** As many days as a tile shows; the rest are behind its arrow. */
const DAYS = 3;

/** What falls in the next two weeks, dated, each opening what it is. */
export function useComing() {
  const { locale, m } = useLook();
  const { day, me, say, today } = useDayPage();
  const inPlan = new Map(day.work.data?.commitments.map((c) => [c.taskId, c]));
  return (day.list!.comingUp ?? []).map((row) => comingRow(row, { locale, m, say, me, today, planned: 'taskId' in row ? inPlan.get(row.taskId) : undefined }));
}

export function ComingTile({ size, of, every }: { size: TileSize; of: Readonly<ReturnType<typeof useComing>>; /** How many the panel holds: with the date that has a tile of its own. */ every: number }) {
  const { go, open, say } = useDayPage();
  const cards: DayCardsProps['cards'] = of.slice(0, DAYS).map((row) => ({ ...cardOf(row, say), open: go(row.opens) }));
  return (
    <Tile size={size} name={say.parts.coming} open={of.length > DAYS ? { words: say.seeAll(every), onPress: () => open('coming') } : undefined}>
      <DayCards cards={cards} none={say.tiles.comingNone} />
    </Tile>
  );
}

export function ComingPanel() {
  const { go, say, shut, today } = useDayPage();
  const rows = useComing();
  const two = rows.some((row) => row.when.or);
  return (
    <Panel open onClose={shut} title={say.parts.coming}>
      <Rows>
        {rows.map((row) => (
          <DatedRow key={row.id} when={row.when} today={today} two={two} name={row.record ?? <Words weight="500">{row.words}</Words>} who={row.who} note={row.note} open={go(row.opens)} />
        ))}
      </Rows>
    </Panel>
  );
}

/** What can wait: from the conversation and from Knowledge first, since somebody asks there, then the undated work of the plan. */
export function useSpare(): SpareRow[] {
  const { m } = useLook();
  const { day, say, visit } = useDayPage();
  const said = useTalkRows(useMarks());
  const toCheck = useToCheck();
  return [...said, ...(toCheck ? [toCheck] : []), ...withPutAway(day.list!.later ?? [], visit.stands(OFFER)).map((row) => laterThing(row, { m, say }))];
}

/** The rehearsal's offer, by the name its press is kept under. */
const OFFER = 'offer:rehearsal';

/** What puts an offer away at the end of its row, what that did, and why it wasn't kept. */
function useOffer() {
  const { acts, say, visit } = useDayPage();
  const { did, error } = visit.of(OFFER);
  return {
    end: (
      <Act small landing={OFFER} onPress={() => void visit.act(OFFER, async () => ({ words: say.offer.done, undo: await acts.dismissRehearsal() }))}>
        {say.offer.act}
      </Act>
    ),
    did: did ? <Done {...did} landing={OFFER} /> : null,
    failed: error ? <NotSaved error={error} /> : null,
  };
}

/** What of it the tile holds, beside a tile about a milestone that was just met: that one says itself what waits for it. */
export function useSpareBeside(opening: Opening | null) {
  return useSpare().filter((row) => !(opening?.kind === 'met' && 'task' in row && row.task === opening.met.taskId));
}

/** Work with no date: how many of each kind, and the way in. */
export function SpareTile({ size, name, of: rows }: { size: TileSize; name: string; of: ReturnType<typeof useSpare> }) {
  const { go, open, say } = useDayPage();
  const { end, did, failed } = useOffer();
  const shown = kindsShown(rows);
  return (
    <Tile size={size} name={name} open={rows.length > shown.length ? { words: say.seeAll(rows.length), onPress: () => open('spare') } : undefined}>
      <CountList none={say.tiles.spareNone} rows={shown.map((row) => ({ id: row.id, count: row.count, words: row.words, open: go(row), ...(row.offered ? { end, did } : {}) }))} />
      {failed}
    </Tile>
  );
}

export function SparePanel() {
  const { go, say, shut } = useDayPage();
  const { end, did, failed } = useOffer();
  return (
    <Panel open onClose={shut} title={say.parts.spare}>
      <Rows>
        {useSpare().map((row) => (
          <CountRow key={row.id} count={row.count} words={row.words} open={go(row)} {...(row.offered ? { end, did } : {})} />
        ))}
      </Rows>
      {failed}
    </Panel>
  );
}

/** What a day with nothing late goes on with: what can begin where a date has just been met, and what is under way otherwise. */
const goesOn = (commitments: readonly Commitment[], opening: Opening | null, today: string): Commitment[] => {
  const until = addCalendarDays(today, SOON);
  return opening?.kind === 'met' ? canStart(commitments, today, (on) => on <= until) : underWay(commitments);
};

/** Whether anything stands in that tile; it does while it isn't known. */
export function useGoesOn(opening: Opening | null): boolean {
  const { day, today } = useDayPage();
  return !day.work.data || goesOn(day.work.data.commitments, opening, today).length > 0;
}

export function GoesOnTile({ opening, size }: { opening: Opening | null; size: TileSize }) {
  const { me, day, say, today, openTask } = useDayPage();
  const { work } = day;
  const starts = opening?.kind === 'met';
  const name = starts ? say.parts.start : say.parts.underWay;
  if (!work.data) {
    return (
      <Tile size={size} name={name}>
        {work.isError ? <NotLoaded error={work.error} onRetry={() => void work.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 3 }]} />}
      </Tile>
    );
  }
  const byId = new Map(work.data.people.map((p) => [p.id, p]));
  return (
    <Tile size={size} name={name}>
      <Rows>
        {goesOn(work.data.commitments, opening, today).map((c) => {
          const owner = c.owners.map((o) => byId.get(o.personId)).find((p) => p !== undefined);
          const who = faceOf(owner && { name: owner.name, side: sideOf(owner.partyKind) }, me);
          const whose = who.name ? (
            <Words key="who" as="note" tone="mute" record>
              {who.name}
            </Words>
          ) : null;
          return <Row key={c.taskId} face={<Face {...who} size="small" />} name={c.name} plain note={<Facts of={[...(whose ? [whose] : []), ...(starts ? [say.plannedFromDay(c.start)] : [])]} />} open={openTask(c.taskId)} />;
        })}
      </Rows>
    </Tile>
  );
}

/** What is for the project manager alone, or for whoever still holds a review, opens apart, for a screen that is shared; what changed and the next meeting stand beside it. */
export function Foot() {
  const { open, pm, say } = useDayPage();
  const holds = !!usePrivateReviews().data?.length;
  return <FootWays ways={[pm || holds ? { words: say.tiles.private, onPress: () => open('private') } : null, useSinceWay(), { words: say.foot.meeting, onPress: () => open('meeting') }, useStandupWay()]} />;
}

/** The prompts about people, and the private reviews with how many of them the reader hasn't opened yet. */
export function PrivatePanel() {
  const { go, open, pm, say, shut } = useDayPage();
  const prompts = usePeoplePrompts();
  const unread = usePrivateReviews().data?.filter((one) => !one.read).length ?? 0;
  return (
    <Panel open onClose={shut} title={say.tiles.private}>
      <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
        {say.tiles.privateNote}
      </Words>
      <Rows>
        {pm ? <Row name={<Words weight="500">{say.foot.people}</Words>} note={prompts.loading || prompts.failed || prompts.list.length ? undefined : say.foot.nobody} open={{ onPress: () => open('people') }} caret /> : null}
        <Row name={<Words weight="500">{say.foot.reviews}</Words>} note={unread ? say.unread(unread) : undefined} open={go({ href: '/today/review' })} caret />
      </Rows>
    </Panel>
  );
}
