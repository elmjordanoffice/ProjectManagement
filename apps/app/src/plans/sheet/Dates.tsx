/** What a charter hands over and when: its deliverables and milestones as one table by day, then what has no day. */
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import type { TableSection } from '@almodeer/domain';
import { interpolate, isolateName, joinList, lateByText, planPageWords, pluralise, slipDue, slipSoBy } from '@almodeer/i18n';
import { Noted, useLook, Words } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { useMargin } from '../../kit/sheet';
import { handedOver, type HandedRow } from '../handed';
import { CitesAfter, CitesBeside, CitesList, useAfter } from './Cites';
import { Unwritten } from './Lines';
import { useOnSheet, useSectionNotes } from './onSheet';

/** The widest of a column's words, so that the next column starts under itself. */
export function useWidest() {
  const [width, setWidth] = useState(0);
  const measure = useCallback((e: { nativeEvent: { layout: { width: number } } }) => {
    const own = Math.ceil(e.nativeEvent.layout.width);
    setWidth((was) => Math.max(was, own));
  }, []);
  return { width, measure };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** From this size of text a day stands over its words. */
const OVER = 1.4;

export function DatesPart({ deliverables, milestones }: { deliverables: TableSection; milestones: TableSection }) {
  const { c, layout, letters, locale, scale } = useLook();
  const { desk, asOf, spot } = useOnSheet();
  const { words: room } = useSheet();
  const margin = useMargin();
  const after = useAfter();
  const w = planPageWords(locale).sheet;
  const days = useWidest();
  const draft = desk.version.status === 'draft';
  const { dated, counted, undated } = handedOver(deliverables.rows, milestones.rows, draft ? desk.page.marks : []);
  const { of, rest } = useSectionNotes(['deliverables', 'milestones'], [...dated, ...counted].flatMap((r) => r.ids));
  const at = { locale, today: asOf };
  const big = scale > OVER;
  // On a tablet the clause has the end of the line, as on a desktop; a phone hasn't the room.
  const apart = layout !== 'phone' && !big && room > 420;
  const line = letters('body').lineHeight;
  if (!dated.length && !counted.length && !undated.length) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  const first = (rows: readonly HandedRow[], i: number) => i === 0 && rows === dated;
  return (
    <Noted notes={rest}>
      {dated.map((row, i) => {
        const late = draft && row.late !== null ? row.late : null;
        return (
          <Noted key={row.ids[0]} ref={spot(`entry:${row.ids[0]}`)} notes={of(...row.ids).map((n) => ({ at: 9 + line / 2, ...n }))}>
            <View style={{ flexDirection: big ? 'column' : 'row', columnGap: 24, paddingTop: first(dated, i) ? 0 : 9, paddingBottom: 9, borderTopWidth: first(dated, i) ? 0 : 1, borderColor: c.hair }}>
              <View style={big ? null : { minWidth: days.width || undefined }}>
                <View onLayout={days.measure} style={{ alignSelf: 'flex-start' }}>
                  <Words weight="600" figures tone={late === null ? 'ink' : 'lateInk'}>
                    {slipDue(at, { on: row.on, or: row.or })}
                  </Words>
                </View>
              </View>
              <View style={big ? null : { flex: 1, minWidth: 0 }}>
                {apart ? (
                  <Words record="whole" balance={false}>
                    {row.what}
                  </Words>
                ) : (
                  <Words balance={false}>
                    {isolateName(locale, row.what)}
                    <CitesAfter refs={row.refs} />
                  </Words>
                )}
                {row.off && draft ? (
                  <Words as="note" tone="mute">
                    {capital(slipSoBy(at, row.off))}
                  </Words>
                ) : null}
                {late === null ? null : (
                  <Words as="note" tone="lateInk">
                    {lateByText(locale, late)}
                  </Words>
                )}
              </View>
              {apart ? (
                <View style={{ paddingTop: (line - letters('small').lineHeight) / 2 - 1 }}>
                  <CitesList refs={row.refs} />
                </View>
              ) : null}
            </View>
          </Noted>
        );
      })}
      {counted.map((row, i) => (
        <Noted key={row.ids[0]} ref={spot(`entry:${row.ids[0]}`)} notes={of(...row.ids).map((n) => ({ at: line / 2, ...n }))} style={{ marginTop: i ? 6 : dated.length ? 10 : 0 }}>
          <Words>
            {interpolate(w.counted, { what: isolateName(locale, row.what), when: isolateName(locale, row.when) })}
            {after(row.refs)}
          </Words>
          <CitesBeside refs={row.refs} line={line} />
        </Noted>
      ))}
      {undated.length ? (
        <Noted style={{ marginTop: counted.length ? 6 : dated.length ? 10 : 0 }}>
          <Words tone="mute">
            {pluralise(locale, w.undated, undated.length, { names: joinList(locale, undated.map((r) => isolateName(locale, r.what))) })}
            {margin ? null : <CitesAfter refs={undated.flatMap((r) => r.refs)} />}
          </Words>
          <CitesBeside refs={undated.flatMap((r) => r.refs)} line={line} />
        </Noted>
      ) : null}
    </Noted>
  );
}
