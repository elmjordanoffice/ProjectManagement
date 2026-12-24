import { Fragment } from 'react';
import { View } from 'react-native';
import { clauseLabel, isolate, signSentence, type RehearsalPageWords } from '@almodeer/i18n';
import { Clause } from '../../contract/clauses';
import { Act, Acts, Rows, Row, useLook, Words } from '../../kit';
import type { Sign } from '../data';
import { shownWords } from '../words';
import { clauseNamed, type Item } from './items';
import type { RoomPage } from './usePage';

/** What Deputy said of how it could happen, and the signs in the records that it rests on, each in code's own words with where it is recorded. */
export function Why({ item, page, w }: { item: Item; page: RoomPage; w: RehearsalPageWords }) {
  const { locale } = useLook();
  const says = (sign: Sign) => shownWords(locale, signSentence(locale, sign, { forReader: true }));
  if (!item.way)
    return (
      <View style={{ maxWidth: 640 }}>
        <Words>{says(item.signs[0]!)}</Words>
        <Recorded sign={item.signs[0]!} page={page} w={w} entries={false} />
      </View>
    );
  return (
    <View style={{ maxWidth: 640 }}>
      <Words record="whole">{shownWords(locale, item.way.how)}</Words>
      <Words as="note" weight="600" style={{ marginTop: 14 }}>
        {w.restsOn}
      </Words>
      <Rows label={w.restsOn}>
        {item.signs.map((sign) => (
          <Row key={sign.id} name={<Words weight="400">{says(sign)}</Words>} plain note={<Recorded sign={sign} page={page} w={w} />} />
        ))}
      </Rows>
    </View>
  );
}

/** Where a sign is recorded: its clause, its entry, the lesson. Its sentence names the rest. */
function Recorded({ sign, page, w, entries = true }: { sign: Sign; page: RoomPage; w: RehearsalPageWords; /** Where what could change it opens the entry already, its own way there is left out. */ entries?: boolean }) {
  const { locale } = useLook();
  const clauses = sign.sources.filter((s) => (s.kind === 'fact' || s.kind === 'passage') && s.label);
  const ways = sign.sources.flatMap((s) => (entries && s.kind === 'entry' && s.id ? [{ id: s.id, href: `/plan/risks?entry=${s.id}`, words: w.openEntry(s.label) }] : s.kind === 'lesson' && s.id ? [{ id: s.id, href: `/knowledge/lessons/${s.id}`, words: w.open.lesson }] : []));
  if (!clauses.length && !ways.length) return null;
  return (
    <>
      {clauses.length ? (
        <Words as="note" tone="mute">
          {clauses.map((s, i) => {
            const at = clauseNamed(s.label, page.quotes);
            return (
              <Fragment key={`${s.label}:${i}`}>
                {i ? ' · ' : null}
                {at ? <Clause at={at} first /> : isolate(clauseLabel(locale, s.label))}
              </Fragment>
            );
          })}
        </Words>
      ) : null}
      {ways.length ? (
        <Acts>
          {ways.map((x) => (
            <Act key={x.id} small href={x.href}>
              {x.words}
            </Act>
          ))}
        </Acts>
      ) : null}
    </>
  );
}
