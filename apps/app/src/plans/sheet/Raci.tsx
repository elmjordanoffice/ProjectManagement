/** Who answers for what: each activity with the names under what they do for it, so nobody has to follow a letter across a grid. */
import { View } from 'react-native';
import { RACI, type MatrixRow, type MatrixSection, type RaciLetter } from '@almodeer/domain';
import { joinList, personName, planPageWords } from '@almodeer/i18n';
import { Noted, useLook, Words } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { useMargin } from '../../kit/sheet';
import { CitesAfter, CitesBeside } from './Cites';
import { Unwritten } from './Lines';
import { useOnSheet, useSectionNotes } from './onSheet';

/** Under this width the four roles stand under each activity. */
const ACROSS = 560;

export function RaciPart({ section, value }: { section: string; value: MatrixSection }) {
  const { c, letters, locale, m, scale } = useLook();
  const { spot } = useOnSheet();
  const { words: room } = useSheet();
  const margin = useMargin();
  const { of, rest } = useSectionNotes([section], value.rows.map((r) => r.id));
  const line = letters('body').lineHeight;
  const small = letters('note').lineHeight;
  const noOne = planPageWords(locale).sheet.noOne;
  if (!value.rows.length) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  const who = (row: MatrixRow, letter: RaciLetter) => value.columns.filter((x) => row.cells[x.id] === letter).map((x) => x.name);
  const across = room >= ACROSS * scale;
  if (!across) {
    return (
      <Noted role="list" notes={rest}>
        {value.rows.map((row, i) => (
          <Noted key={row.id} ref={spot(`entry:${row.id}`)} role="listitem" notes={of(row.id)} style={{ paddingTop: i ? 14 : 0, paddingBottom: 14, borderTopWidth: i ? 1 : 0, borderColor: c.hair, rowGap: 4 }}>
            <Words weight="600" balance={false}>
              {row.activity}
              <CitesAfter refs={row.refs} />
            </Words>
            {RACI.map((letter) => {
              const names = who(row, letter);
              if (!names.length && letter !== 'A') return null;
              return (
                <Words key={letter} as="note" tone="mute">
                  {`${m.plans.raci[letter].name} `}
                  <Words weight={letter === 'A' ? '600' : '400'} tone={names.length ? 'ink' : 'mute'}>
                    {names.length ? joinList(locale, names.map((n) => personName(locale, n))) : noOne}
                  </Words>
                </Words>
              );
            })}
          </Noted>
        ))}
      </Noted>
    );
  }
  const size = (i: number) => ({ flexGrow: i ? 1 : 1.3, flexShrink: 1, flexBasis: 0, minWidth: 0 });
  return (
    <Noted role="table" notes={rest}>
      <View role="row" style={{ flexDirection: 'row', columnGap: 12, paddingBottom: 6 }}>
        <View role="columnheader" style={size(0)}>
          <Words as="note" tone="mute">
            {m.plans.activity}
          </Words>
        </View>
        {RACI.map((letter) => (
          <View key={letter} role="columnheader" style={size(1)}>
            <Words as="note" tone="mute">
              {m.plans.raci[letter].name}
            </Words>
          </View>
        ))}
      </View>
      {value.rows.map((row) => (
        <Noted key={row.id} ref={spot(`entry:${row.id}`)} role="row" notes={of(row.id).map((n) => ({ at: 10 + line / 2, ...n }))} style={{ flexDirection: 'row', columnGap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair }}>
          <View role="rowheader" style={size(0)}>
            <Words weight="600" balance={false}>
              {row.activity}
            </Words>
          </View>
          {RACI.map((letter) => {
            const names = who(row, letter);
            return (
              <View key={letter} role="cell" style={[size(1), { paddingTop: (line - small) / 2, rowGap: 2 }]}>
                {names.map((n) => (
                  <Words key={n} as="note" weight={letter === 'A' ? '600' : '400'} record="whole" balance={false}>
                    {n}
                  </Words>
                ))}
                {!names.length && letter === 'A' ? (
                  <Words as="note" tone="mute">
                    {noOne}
                  </Words>
                ) : null}
              </View>
            );
          })}
          {margin ? (
            <View style={{ position: 'absolute', top: 10, start: 0, end: 0 }}>
              <CitesBeside refs={row.refs} line={line} />
            </View>
          ) : null}
        </Noted>
      ))}
    </Noted>
  );
}
