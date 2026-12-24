import { View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { corner, corners, toneGround } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon, CheckIcon } from '../../ui/icons';
import { edge } from '../edge';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { ChosenChipProps, CountListProps, FootLinksProps } from './contract';
import { useTiled } from './look';
import { None } from './Tile';

const ROUND = 36;

/** Work with no date: how many of each kind, what they are, and the way in. */
export function CountList({ rows, none }: CountListProps) {
  const { c, locale } = useLook();
  const { soft, softHover, line } = useTiled();
  if (!rows.length) return <None>{none}</None>;
  return (
    <View role="list" style={{ marginTop: 2 }}>
      {rows.map(({ id, count, words, open }, i) => (
        <View key={id} role="listitem" style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
          <Target to={open} ring="inside" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 11 }}>
            {({ hovered }) => (
              <>
                <View style={[{ minWidth: ROUND, minHeight: ROUND, paddingHorizontal: 8, borderRadius: ROUND / 2, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? softHover : soft }, line ? edge(line) : null]}>
                  <Words as="note" weight="600" figures piece>
                    {formatNumber(locale, count)}
                  </Words>
                </View>
                <Words style={{ flex: 1 }}>{words}</Words>
                <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} />
              </>
            )}
          </Target>
        </View>
      ))}
    </View>
  );
}

/** What was chosen, or accepted, in green with a tick. */
export function ChosenChip({ children }: ChosenChipProps) {
  const { appearance, scale } = useLook();
  const { agreedInk, line } = useTiled();
  return (
    <View style={[{ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20, ...corner, backgroundColor: toneGround(appearance, 'agreed', 'card') }, line ? edge(line) : null]}>
      <Icon icon={CheckIcon} weight="bold" size={15 * Math.min(scale, 1.6)} color={agreedInk} />
      <Words as="note" weight="600" record style={{ flexShrink: 1, color: agreedInk }}>
        {children}
      </Words>
    </View>
  );
}

/** The quiet ways on at a page's foot. */
export function FootLinks({ ways, note }: FootLinksProps) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={{ width: '100%', flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', columnGap: 26, paddingTop: 6, paddingHorizontal: 6 }}>
      {ways.map(({ words, said, icon: _, ...to }) => (
        <Target key={words} to={to as Press} aria-label={said} style={{ minHeight: 44, maxWidth: '100%', justifyContent: 'center', alignSelf: 'flex-start', borderRadius: corners.full }}>
          {({ hovered }) => (
            <Words weight="500" tone={hovered ? 'ink' : 'mute'}>
              {words}
            </Words>
          )}
        </Target>
      ))}
      {note ? (
        <Words as="note" tone="mute" style={{ width: '100%', paddingTop: 6 }}>
          {note}
        </Words>
      ) : null}
    </View>
  );
}
