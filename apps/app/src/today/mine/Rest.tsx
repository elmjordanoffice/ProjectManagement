import { useState } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween } from '@almodeer/domain';
import { deliveryWords, ownDay, waitsForText } from '@almodeer/i18n';
import type { Commitment } from '../../commitments/data';
import { Face } from '../../drawings';
import { DatedRow, DayCards, Done, Facts, Row, Rows, Second, Tile, TileActs, useLook, Words, type DayCardsProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { dueDay } from '../due';
import { faceOf, sideOf } from '../faces';
import { useComing } from '../manager/Rest';
import { AskPanel, askerOf, useMineWords } from './Ask';
import { lastWord, ownOpen, shownNext, waitedFor, waitsOfEach } from './mine';

/**
 * The reader's next dates: whom each is owed to, whom it is done with, and what it waits for where that has put its day in
 * doubt. Under them, the days of the sprint and the releases, which are the whole team's.
 */
export function NextForYou({ but, size }: { /** What the page already asks about. */ but: readonly Commitment[]; size: TileSize }) {
  const { locale } = useLook();
  const { day, go, openTask, say: words, today, visit } = useDayPage();
  const [asked, setAsked] = useState<Commitment | null>(null);
  const say = useMineWords();
  const work = day.work.data!;
  const rows = shownNext(work, but);
  const coming = useComing();
  const people = new Map(work.people.map((p) => [p.id, p.name]));
  const parties = new Map(work.parties.map((p) => [p.id, p]));
  const names = new Map(work.commitments.map((c) => [c.taskId, c.name]));
  const all = ownOpen(work).length;
  // Work that can't start yet is told as waiting, whatever its date (docs/decisions.md, E164).
  const isLate = (c: Commitment) => c.overdue && !c.heldUp;
  const slips = (c: Commitment) => !c.overdue && !c.delivered && c.finish > (c.otherDue ?? c.due);
  const card = (c: Commitment): DayCardsProps['cards'][number] => {
    const owed = c.owedToPartyId ? parties.get(c.owedToPartyId) : undefined;
    const delivered = c.delivered ? deliveryWords(locale, today, c.delivered, owed?.name ?? null).line : null;
    const others = c.owners.flatMap((o) => (o.personId !== work.myPersonId ? (people.get(o.personId) ?? []) : []));
    const waits = c.heldUp || c.overdue ? waitsForText(locale, c.waitsOn.flatMap((id) => names.get(id) ?? [])) : null;
    const notes = [
      // The second day the contract holds, or the working day before its day off, reads on from the day above.
      c.otherDue ? words.orOn(c.otherDue) : c.off ? words.soBy(c.off) : null,
      isLate(c) ? say.late(calendarDaysBetween(c.due, today), c.milestone) : slips(c) ? say.ends(c.finish) : delivered,
      owed && !delivered ? say.owedTo(owed.name, owed.kind === 'client') : null,
      others.length ? say.with(others) : null,
      waits,
    ].filter((note) => note !== null);
    return { id: c.taskId, on: ownDay(dueDay(c)), tone: isLate(c) ? 'late' : delivered ? 'agreed' : slips(c) ? 'risk' : 'time', name: c.name, note: notes.join('. '), open: openTask(c.taskId) };
  };
  const doubtful = rows.filter((c) => isLate(c) || slips(c));
  const told = doubtful.filter((c) => visit.of(`own:${c.taskId}`).did);
  const ask = doubtful.find((c) => !told.includes(c) && lastWord(work, c)?.checkedOn !== today);
  const asks = ask && (isLate(ask) ? say.row.sayWhen : say.row.asIs);
  return (
    <Tile size={size} name={rows.length ? say.parts.next : words.parts.coming} open={all > rows.length ? { words: say.allOf(all), ...go({ href: `${PAGE_HREF.tasks}?view=mine` }) } : undefined}>
      {rows.length ? <DayCards cards={rows.map(card)} none="" /> : null}
      {told.length || ask ? (
        <TileActs>
          {told.map((c) => (
            <Done key={c.taskId} {...visit.of(`own:${c.taskId}`).did!} landing={`own:${c.taskId}`} />
          ))}
          {ask && asks ? (
            <Second onPress={() => setAsked(ask)} said={say.about(asks, ask.name)} landing={`own:${ask.taskId}`}>
              {asks}
            </Second>
          ) : null}
        </TileActs>
      ) : null}
      {coming.length ? (
        <View style={{ marginTop: rows.length ? 10 : 8 }}>
          <Rows>
            {coming.map((row) => (
              <DatedRow key={row.id} when={row.when} today={today} name={row.record ?? row.words ?? ''} note={row.note} open={go(row.opens)} />
            ))}
          </Rows>
        </View>
      ) : null}
      <AskPanel c={asked} by={askerOf(work)} onClose={() => setAsked(null)} />
    </Tile>
  );
}

/** How many of the pieces the reader's work waits for stand on the page. */
const WAITS_SHOWN = 3;

/** What someone else has to finish before the reader's work can start, and which of theirs waits for it. */
export function WaitsFor({ size }: { size: TileSize }) {
  const { day, go, me, openTask, today } = useDayPage();
  const { locale } = useLook();
  const say = useMineWords();
  const work = day.work.data!;
  const parties = new Map(work.parties.map((p) => [p.id, p.name]));
  const people = new Map(work.people.map((p) => [p.id, p]));
  const all = waitedFor(work);
  return (
    <Tile size={size} name={say.parts.waits} open={all.length > WAITS_SHOWN ? { words: say.allWaits, ...go({ href: `${PAGE_HREF.commitments}?view=list` }) } : undefined}>
      {waitsOfEach(all.slice(0, WAITS_SHOWN)).map(({ mine, waits }, i) => (
        <View key={mine.taskId} style={{ marginTop: i ? 14 : 8 }}>
          <Words as="note" tone="mute" heading={3}>
            {say.yoursWaits(mine.name)}
          </Words>
          <Rows>
            {waits.map(({ piece, owners, daysLate }) => {
              const first = piece.owners.map((o) => people.get(o.personId)).find((p) => p !== undefined);
              return (
                <Row
                  key={piece.taskId}
                  face={<Face {...faceOf(first && { name: first.name, side: sideOf(first.partyKind) }, me)} size="small" />}
                  name={piece.name}
                  plain
                  note={
                    // Delivered, it waits for whoever accepts it and not for the one who made it.
                    piece.delivered ? (
                      deliveryWords(locale, today, piece.delivered, piece.owedToPartyId ? parties.get(piece.owedToPartyId) : null).line
                    ) : (
                      <Facts
                        of={[
                          daysLate > 0 ? (
                            <Words key="late" as="note" weight="600" tone="lateInk">
                              {say.late(daysLate, piece.milestone)}
                            </Words>
                          ) : (
                            say.dueOn(dueDay(piece))
                          ),
                          ...owners.map((name) => (
                            <Words key={name} as="note" tone="mute" record>
                              {name}
                            </Words>
                          )),
                        ]}
                      />
                    )
                  }
                  open={openTask(piece.taskId)}
                />
              );
            })}
          </Rows>
        </View>
      ))}
    </Tile>
  );
}
