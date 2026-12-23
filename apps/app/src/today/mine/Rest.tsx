import { useState } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { deliveryWords, waitsForText } from '@almodeer/i18n';
import type { Commitment } from '../../commitments/data';
import { Act, DatedRow, Done, Facts, Heading, Lines, Rows, useLook, Words } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { AskPanel, askerOf, useMineWords } from './Ask';
import { lastWord, ownOpen, shownNext, waitedFor, type Work } from './mine';

/** The reader's next dates: whom each is owed to, whom it is done with, and what it waits for where that has put its day in doubt. */
export function NextForYou({ but }: { /** What the page already asks about. */ but: readonly Commitment[] }) {
  const { locale } = useLook();
  const { day, go, openTask, today, visit } = useDayPage();
  const [asked, setAsked] = useState<Commitment | null>(null);
  const say = useMineWords();
  const phone = useLook().layout === 'phone';
  const work = day.work.data!;
  const rows = shownNext(work, but);
  if (!rows.length) return null;
  const people = new Map(work.people.map((p) => [p.id, p.name]));
  const parties = new Map(work.parties.map((p) => [p.id, p]));
  const names = new Map(work.commitments.map((c) => [c.taskId, c.name]));
  const two = rows.some((c) => c.otherDue);
  const all = ownOpen(work).length;
  return (
    <View role="region" aria-label={say.parts.next}>
      <Heading
        end={
          all > rows.length ? (
            <Act small={phone} {...go({ href: `${PAGE_HREF.tasks}?view=mine` })}>
              {say.allOf(all)}
            </Act>
          ) : undefined
        }
      >
        {say.parts.next}
      </Heading>
      <Rows>
        {rows.map((c) => {
          // Work that can't start yet is told as waiting, whatever its date (docs/decisions.md, E164).
          const late = c.overdue && !c.heldUp;
          const delivered = c.delivered ? deliveryWords(locale, today, c.delivered, c.owedToPartyId ? parties.get(c.owedToPartyId)?.name : null).line : null;
          const slips = !c.overdue && !delivered && c.finish > (c.otherDue ?? c.due);
          const owed = c.owedToPartyId ? parties.get(c.owedToPartyId) : undefined;
          const others = c.owners.flatMap((o) => (o.personId !== work.myPersonId ? (people.get(o.personId) ?? []) : []));
          const waits = c.heldUp || c.overdue ? waitsForText(locale, c.waitsOn.flatMap((id) => names.get(id) ?? [])) : null;
          const key = `own:${c.taskId}`;
          const { did } = visit.of(key);
          return (
            <DatedRow
              key={c.taskId}
              acts={
                did ? (
                  <Done {...did} landing={key} />
                ) : (late || slips) && lastWord(work, c)?.checkedOn !== today ? (
                  <Act small onPress={() => setAsked(c)} landing={key}>
                    {late ? say.row.sayWhen : say.row.asIs}
                  </Act>
                ) : undefined
              }
              when={{ on: c.due, ...(c.otherDue ? { or: c.otherDue } : {}) }}
              today={today}
              two={two}
              name={c.name}
              note={
                <Lines
                  of={[
                    late ? (
                      <Words key="late" as="note" weight="600" tone="lateInk">
                        {say.late(calendarDaysBetween(c.due, today), c.milestone)}
                      </Words>
                    ) : slips ? (
                      say.ends(c.finish)
                    ) : (
                      delivered
                    ),
                    owed && !delivered ? say.owedTo(owed.name, owed.kind === 'client') : null,
                    others.length ? say.with(others) : null,
                    waits,
                    c.otherDue ? say.row.both : null,
                  ]}
                />
              }
              open={openTask(c.taskId)}
            />
          );
        })}
      </Rows>
      <AskPanel c={asked} by={askerOf(work)} onClose={() => setAsked(null)} />
    </View>
  );
}

/** How many of the pieces the reader's work waits for stand on the page. */
const WAITS_SHOWN = 3;

/** What someone else has to finish before the reader's work can start, and which of theirs waits for it. */
export function WaitsFor({ work }: { work: Work }) {
  const { go, openTask, today } = useDayPage();
  const { layout, locale } = useLook();
  const say = useMineWords();
  const parties = new Map(work.parties.map((p) => [p.id, p.name]));
  const all = waitedFor(work);
  if (!all.length) return null;
  return (
    <View role="region" aria-label={say.parts.waits}>
      <Heading>{say.parts.waits}</Heading>
      <Rows>
        {all.slice(0, WAITS_SHOWN).map(({ piece, owners, mine, daysLate }) => (
          <DatedRow
            key={piece.taskId}
            when={{ on: piece.due, ...(piece.otherDue ? { or: piece.otherDue } : {}) }}
            today={today}
            name={piece.name}
            note={
              <Lines
                of={[
                  // Delivered, it waits for whoever accepts it and not for the one who made it.
                  piece.delivered ? (
                    deliveryWords(locale, today, piece.delivered, piece.owedToPartyId ? parties.get(piece.owedToPartyId) : null).line
                  ) : (
                    <Facts
                      key="who"
                      of={[
                        daysLate > 0 ? (
                          <Words key="late" as="note" weight="600" tone="lateInk">
                            {say.late(daysLate, piece.milestone)}
                          </Words>
                        ) : null,
                        ...owners.map((name) => (
                          <Words key={name} as="note" tone="mute" record>
                            {name}
                          </Words>
                        )),
                      ]}
                    />
                  ),
                  say.forYours(mine.name),
                ]}
              />
            }
            open={openTask(piece.taskId)}
          />
        ))}
      </Rows>
      {all.length > WAITS_SHOWN ? (
        <View style={{ marginTop: layout === 'phone' ? 4 : 8, alignItems: 'flex-start' }}>
          <Act small {...go({ href: `${PAGE_HREF.commitments}?view=list` })}>
            {say.allWaits}
          </Act>
        </View>
      ) : null}
    </View>
  );
}
