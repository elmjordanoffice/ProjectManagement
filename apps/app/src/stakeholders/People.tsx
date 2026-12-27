import { useState } from 'react';
import { View } from 'react-native';
import { LEVELS } from '@almodeer/domain';
import { firstName, type StakeholderPageWords } from '@almodeer/i18n';
import { Face, Standing } from '../drawings';
import { Act, Acts, Col, Cols, Facts, Heading, Row, Rows, Target, useLook, usePage, Words, type Person } from '../kit';
import type { StakeholderRow } from '../registers/data';
import { sideOf } from '../registers/log/who';
import { initialsOf } from '../ui';
import { own } from '../knowledge/words';
import type { StakesRead } from './useStakes';
import { isReader, lessEngaged, placedOf, unplacedOf } from './view';
import { nameOf } from './words';

interface Of {
  read: StakesRead;
  w: StakeholderPageWords;
  open: (id: string) => void;
}

/** Someone the register names, on the side they stand on. */
export function personOf(read: Pick<StakesRead, 'parties'>, row: StakeholderRow): Person {
  const party = read.parties.find((p) => p.id === row.partyId);
  const name = nameOf(row);
  return { name, initials: initialsOf(name), side: party ? sideOf(party.kind) : row.ourSide ? 'us' : 'client' };
}

/** Their part in the project: as the register has it, else the title the project knows them by. */
export const partOf = (read: Pick<StakesRead, 'parties'>, row: StakeholderRow): string | null =>
  row.role ?? read.parties.flatMap((p) => p.people).find((p) => p.id === row.person?.id)?.roleTitle ?? null;

/** What is said of someone under their name: their part, or whom they are with, and, to the managers, that they are less involved than the project needs. */
export const noteOf = (read: StakesRead, w: StakeholderPageWords, row: StakeholderRow, locale: 'en' | 'ar') => (
  <Facts of={[own(locale, partOf(read, row) ?? row.partyName), read.manages && lessEngaged(row) ? w.person.less : null]} />
);

/** How to deal with each person who has a place, and who has none yet. */
export function People({ read, w, open, onPlace, onAdd, onExport }: Of & { onPlace: (row: StakeholderRow) => void; onAdd: () => void; onExport: () => void }) {
  const { wide } = usePage();
  const placed = placedOf(read.people);
  const waiting = unplacedOf(read.people, read);
  // The reader stands last, whether they have a place or not: that isn't theirs to know.
  const reader = read.people.filter((r) => isReader(read, r));
  const ways = (
    <Acts>
      {read.edits ? (
        <Act small onPress={onAdd}>
          {w.add}
        </Act>
      ) : null}
      {read.people.length ? (
        <>
          <Act small href="/plan/stakeholders/table">
            {w.table}
          </Act>
          <Act small onPress={onExport}>
            {w.export}
          </Act>
        </>
      ) : null}
    </Acts>
  );
  // One column for whoever only reads it, and once everybody has a place.
  if (!read.edits || !waiting.length)
    return (
      <View style={{ gap: 20, maxWidth: 820 }}>
        {read.people.length ? <Dealt read={read} w={w} open={open} rows={[...placed, ...waiting, ...reader]} title={read.edits ? w.deal : w.people} /> : <NoPlaces w={w} />}
        {ways}
      </View>
    );
  return (
    <Cols>
      <Col of={7}>
        {placed.length || reader.length ? (
          <Dealt read={read} w={w} open={open} rows={[...placed, ...reader]} title={w.deal} {...(placed.length ? null : { under: w.dealNone })} />
        ) : (
          <NoPlaces w={w} />
        )}
      </Col>
      <Col of={5}>
        <View style={{ paddingStart: wide ? 48 : 0, gap: 14 }}>
          {waiting.length ? <Waiting read={read} rows={waiting} w={w} onPlace={onPlace} /> : null}
          {ways}
        </View>
      </Col>
    </Cols>
  );
}

/** Nobody has a place yet: what will stand here once somebody has. */
const NoPlaces = ({ w }: { w: StakeholderPageWords }) => (
  <View style={{ gap: 8 }}>
    <Heading>{w.deal}</Heading>
    <Words tone="mute">{w.dealNone}</Words>
  </View>
);

function Dealt({ read, w, open, rows, title, under }: Of & { rows: readonly StakeholderRow[]; title: string; /** Said while nobody has a place. */ under?: string }) {
  const { locale } = useLook();
  const [map, setMap] = useState(false);
  const placed = rows.filter((r) => r.influence && r.interest);
  const wayOf = (row: StakeholderRow) => (row.quarter ? w.ways[row.quarter] : null);
  return (
    <View>
      <Heading
        end={
          placed.length ? (
            <Act small onPress={() => setMap(!map)}>
              {map ? w.map.list : w.map.show}
            </Act>
          ) : undefined
        }
      >
        {title}
      </Heading>
      {under ? (
        <Words tone="mute" style={{ marginTop: 8 }}>
          {under}
        </Words>
      ) : null}
      {map ? (
        <View style={{ marginTop: 16, maxWidth: 520 }}>
          <Standing
            said={placed.map((r) => `${nameOf(r)}: ${wayOf(r)}`).join('. ')}
            words={{ ...w.ways, influence: w.map.influence, interest: w.map.interest }}
            people={placed.map((r) => ({ id: r.id, who: personOf(read, r), influence: grade(r.influence!), interest: grade(r.interest!), open: { onPress: () => open(r.id) } }))}
          />
        </View>
      ) : (
        <View style={{ marginTop: 4 }}>
          <Rows label={title}>
            {rows.map((r) => {
              const who = personOf(read, r);
              return (
                <Row
                  key={r.id}
                  face={<Face size="medium" initials={who.initials} side={who.side} />}
                  name={who.name}
                  note={noteOf(read, w, r, locale)}
                  end={
                    wayOf(r) ? (
                      <Words as="note" weight="600" align="end">
                        {wayOf(r)}
                      </Words>
                    ) : isReader(read, r) ? (
                      <Words as="note" tone="mute" align="end">
                        {w.you}
                      </Words>
                    ) : null
                  }
                  open={{ onPress: () => open(r.id) }}
                  landing={`person:${r.id}`}
                />
              );
            })}
          </Rows>
        </View>
      )}
    </View>
  );
}

const grade = (level: (typeof LEVELS)[number]) => ({ low: 1, medium: 2, high: 3 } as const)[level];

/** Whoever has no place yet: a face to press, and their place is said. */
function Waiting({ read, rows, w, onPlace }: { read: StakesRead; rows: readonly StakeholderRow[]; w: StakeholderPageWords; onPlace: (row: StakeholderRow) => void }) {
  const { scale } = useLook();
  const across = scale > 1.3 ? 2 : 4;
  return (
    <View>
      <Heading>{w.placeCount(rows.length)}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 6 }}>
        {w.placeHow}
      </Words>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 10 }}>
        {rows.map((r) => {
          const who = personOf(read, r);
          return (
            <View key={r.id} role="listitem" style={{ width: `${100 / across}%` }}>
              <Target to={{ onPress: () => onPlace(r) }} aria-label={w.placeName(who.name)} style={{ alignItems: 'center', gap: 6, paddingVertical: 4 }}>
                {({ hovered }) => (
                  <>
                    <Face size="medium" initials={who.initials} side={who.side} />
                    <Words as="small" weight="500" align="center" record style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                      {r.person ? firstName(who.name) : who.name}
                    </Words>
                  </>
                )}
              </Target>
            </View>
          );
        })}
      </View>
    </View>
  );
}
