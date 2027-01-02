import { useState } from 'react';
import { View } from 'react-native';
import { slipWords } from '@almodeer/i18n';
import { formOf } from '@almodeer/tokens';
import { heardAs } from '../../kit/Heard';
import { useLook } from '../../kit/look';
import { Icon } from '../../ui/Icon';
import { Measured } from '../../ui/Measured';
import { CaretRightIcon } from '../../ui/icons';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { DATES, Day, Seen, Stays, useOptions } from './Changes';
import type { OffersProps } from './contract';
import { Bits } from './said';

const GAP = 14;

/**
 * Changes that nobody has tried yet, one under the other: the question, and at the end of its line what the change would do to
 * go-live, or under it where the line is short. They are told apart by what they do before any of them is opened.
 */
export function Offers({ onOpen, ...of }: OffersProps) {
  const { c, locale, scale } = useLook();
  const words = slipWords(locale);
  const { options, bases } = useOptions(of);
  const [width, setWidth] = useState(0);
  const ends = formOf('compare', width, scale) >= 1;
  const dates = DATES * scale;
  const both = dates * bases.length + GAP * (bases.length - 1);
  return (
    <Measured onSize={(size) => setWidth(Math.floor(size.width))}>
      {width > 0 && ends ? (
        <View aria-hidden style={{ flexDirection: 'row', gap: GAP, paddingBottom: 6, paddingEnd: GAP + 16, justifyContent: 'flex-end' }}>
          {bases.map((basis) => (
            <View key={basis} style={{ width: dates }}>
              <Words as="note" tone="mute">
                {words.changes[basis]}
              </Words>
            </View>
          ))}
        </View>
      ) : null}
      {width > 0 ? (
        <View role="list">
          {options.map((option) => {
            const { change } = option;
            const row = { flexDirection: 'row', alignItems: 'flex-start', gap: GAP, minHeight: 52, paddingVertical: 14 } as const;
            const inside = (hovered: boolean) => (
              <>
                <View style={{ flex: 1, minWidth: 0, paddingEnd: ends ? 20 : 0, gap: 2 }}>
                  <Words weight={change ? '600' : '400'} tone={change ? 'ink' : 'mute'} tight balance record={change ? 'whole' : undefined} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                    {option.name}
                  </Words>
                  {ends ? null : option.stays ? (
                    <>
                      {option.moves ? <Bits as="note" strong="500" of={option.moves} /> : null}
                      <Words as="note" tone="mute">
                        {option.fixed}
                      </Words>
                    </>
                  ) : (
                    option.days.map((bits, line) => <Bits key={line} as="note" strong="500" of={bits} balance />)
                  )}
                </View>
                {!ends ? null : option.stays ? (
                  <View style={{ width: both }}>
                    <Stays moves={change?.moves} fixed={option.fixed} />
                  </View>
                ) : (
                  bases.map((basis) => {
                    const says = option.cell(basis);
                    return (
                      <View key={basis} style={{ width: dates }}>
                        {says ? <Day says={says} /> : null}
                      </View>
                    );
                  })
                )}
                <View aria-hidden style={{ width: 16, paddingTop: 4 }}>
                  {change ? <Icon icon={CaretRightIcon} directional size={16} color={c.mute} /> : null}
                </View>
              </>
            );
            return (
              <View key={option.id ?? ''} role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair }}>
                {change ? (
                  <Target to={{ onPress: () => onOpen(change.id) }} aria-label={heardAs(option.said).label}>
                    {({ hovered }) => (
                      <Seen of={option} style={row}>
                        {inside(hovered)}
                      </Seen>
                    )}
                  </Target>
                ) : (
                  <View style={row}>{inside(false)}</View>
                )}
              </View>
            );
          })}
        </View>
      ) : null}
    </Measured>
  );
}
