import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, estimateTextWidth, latesForm, layLates, type LatesItem } from '@almodeer/charts';
import { partsWords, slipLateness } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Facts } from '../../kit/parts/Rows';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { web } from '../../ui/web';
import { Drawing } from '../Drawing';
import { Face } from '../marks';
import { Shapes } from '../Shapes';
import type { LatesProps, PastDue } from './contract';
import { placed, useAxisWords, useChainWords, useWorkRoom } from './shared';

const isLate = (row: LatesProps['rows'][number]): row is PastDue => 'due' in row;

/** Everything past its date against one line for today: a tick a day, and at the end of each what would move it. */
export function Lates({ today, label, rows, onList }: LatesProps) {
  const { locale, scale, keyboard } = useLook();
  const say = useChainWords(today);
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const [held, setHeld] = useState<string | null>(null);
  const byId = new Map(rows.filter(isLate).map((r) => [r.id, r]));
  const heads = new Map(rows.flatMap((r) => (isLate(r) ? [] : [[r.head, r.words] as const])));
  const late = (r: PastDue) => slipLateness(locale, dayNumber(today) - dayNumber(r.due));
  const items = rows.map((r): LatesItem => (isLate(r) ? { id: r.id, due: dayNumber(r.due) } : { head: r.head }));
  const lateWidth = Math.max(0, ...[...byId.values()].map((r) => estimateTextWidth(late(r), 14.6 * scale)));
  const whole = (r: PastDue) => [r.name, ...r.facts, late(r), r.moves?.words].filter(Boolean).join(say.comma);

  return (
    <Drawing
      said={`${label}: ${[...byId.values()].map((r) => `${r.name}${say.comma}${late(r)}`).join('. ')}`}
      draw={(room) => {
        const phone = latesForm(room) === 0;
        const laid = layLates(roomOf(room), { today: dayNumber(today), items, lateWidth });
        const words = (key: string): ReactNode => {
          const at = key.indexOf(':');
          const [kind, id] = [at < 0 ? key : key.slice(0, at), key.slice(at + 1)];
          const row = byId.get(id);
          switch (kind) {
            case 'face':
              return row && <Face {...(row.who ? { initials: row.who.initials, side: row.who.side, photo: row.who.photo } : {})} size={phone ? 'phone' : 'medium'} />;
            case 'who':
              return (
                row && (
                  <View>
                    <Words record tight weight="600" style={held === id ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : undefined}>
                      {row.name}
                    </Words>
                    <Facts
                      of={[
                        ...row.facts,
                        phone && row.moves ? (
                          <Words key="moves" as="note" weight={row.moves.mine ? '500' : undefined} tone={row.moves.mine ? 'ink' : 'mute'}>
                            {row.moves.words}
                          </Words>
                        ) : null,
                      ]}
                    />
                  </View>
                )
              );
            case 'late':
              return (
                row && (
                  <Words as="note" weight="600" tone="lateInk" piece>
                    {late(row)}
                  </Words>
                )
              );
            case 'end':
              return (
                row?.moves && (
                  <Words as="note" weight={row.moves.mine ? '600' : undefined} tone={row.moves.mine ? 'ink' : 'mute'}>
                    {row.moves.words}
                  </Words>
                )
              );
            case 'head':
              return (
                <Words as={phone ? 'name' : 'note'} tone={phone ? 'ink' : 'mute'} heading={2}>
                  {heads.get(id)}
                </Words>
              );
            case 'more':
              return (
                <Act small onPress={onList}>
                  {partsWords(locale).more(laid.left)}
                </Act>
              );
            default:
              return axis(key);
          }
        };
        // What a row's own words say, its press says to a screen reader, once and whole.
        const inRow = (key: string) => /^(face|who|late|end):/.test(key);
        return {
          height: laid.height,
          over: <Shapes of={laid.shapes} />,
          labels: placed(laid.places, words, inRow),
          press: laid.rows.map(({ id, y, h }) => {
            const leave = () => setHeld((was) => (was === id ? null : was));
            const row = byId.get(id)!;
            return (
              <Target
                key={id}
                to={row.open}
                aria-label={whole(row)}
                onHoverIn={() => setHeld(id)}
                onHoverOut={leave}
                onFocus={() => keyboard && setHeld(id)}
                onBlur={leave}
                style={{ position: 'absolute', start: -8, top: y, width: room.width + 8, height: h, borderRadius: 12 }}
              />
            );
          }),
        };
      }}
    />
  );
}
