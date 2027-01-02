import { View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { corner, corners, toneGround } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon, CheckIcon } from '../../ui/icons';
import { OFF_PAPER, web } from '../../ui/web';
import { edge } from '../edge';
import type { Press } from '../hand';
import { AtEnd } from '../parts/Buttons';
import { useStacked } from '../parts/Rows';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { ChosenChipProps, CountedRow, CountListProps, FootLinksProps } from './contract';
import { useTiled } from './look';
import { None } from './Tile';

const ROUND = 36;

/** One kind of it. What puts it away stands at its end in the arrow's place, or under it where the letters are large. */
function Counted({ count, words, open, end }: Omit<CountedRow, 'id' | 'did'>) {
  const { c, locale } = useLook();
  const { soft, softHover, line } = useTiled();
  const stacked = useStacked() && !!end;
  return (
    <View style={stacked ? { alignItems: 'flex-start' } : { flexDirection: 'row', alignItems: 'center' }}>
      <Target to={open} ring="inside" style={{ ...(stacked ? { width: '100%' } : { flex: 1 }), flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 11 }}>
        {({ hovered }) => (
          <>
            <View style={[{ minWidth: ROUND, minHeight: ROUND, paddingHorizontal: 8, borderRadius: ROUND / 2, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? softHover : soft }, line ? edge(line) : null]}>
              <Words as="note" weight="600" figures piece>
                {formatNumber(locale, count)}
              </Words>
            </View>
            <Words style={{ flex: 1 }}>{words}</Words>
            {end ? null : <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} />}
          </>
        )}
      </Target>
      {end && !stacked ? <AtEnd>{end}</AtEnd> : end}
    </View>
  );
}

/** Work with no date: how many of each kind, what they are, and the way in. */
export function CountList({ rows, none }: CountListProps) {
  const { c } = useLook();
  if (!rows.length) return <None>{none}</None>;
  return (
    <View role="list" style={{ marginTop: 2 }}>
      {rows.map(({ id, did, ...row }, i) => (
        <View key={id} role="listitem" style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
          {did ? <View style={{ minHeight: 58, paddingVertical: 7, justifyContent: 'center' }}>{did}</View> : <Counted {...row} />}
        </View>
      ))}
    </View>
  );
}

/** What was chosen, or accepted, in green with a tick. */
/** Its ground on the dark tile: its own green, as faint as this. */
const CHOSEN = '29';

export function ChosenChip({ children }: ChosenChipProps) {
  const { appearance, scale } = useLook();
  const { agreedInk, line, tone } = useTiled();
  return (
    <View style={[{ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20, ...corner, backgroundColor: tone === 'lead' ? `${agreedInk}${CHOSEN}` : toneGround(appearance, 'agreed', 'card') }, line ? edge(line) : null]}>
      <Icon icon={CheckIcon} weight="bold" size={15 * Math.min(scale, 1.6)} color={agreedInk} />
      <Words as="note" weight="600" record style={{ flexShrink: 1, color: agreedInk }}>
        {children}
      </Words>
    </View>
  );
}

/** The quiet ways on at a page's foot, in one line: two kinds of them stand at its two ends. */
export function FootLinks({ name, ways, end = [], note }: FootLinksProps) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={{ width: '100%', flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 26, paddingTop: 6, paddingHorizontal: 6 }}>
      {ways.length ? <Ways name={name} ways={ways} /> : null}
      {end.length ? <Ways ways={end} /> : null}
      {note ? (
        <Words as="note" tone="mute" style={{ width: '100%', paddingTop: 6 }}>
          {note}
        </Words>
      ) : null}
    </View>
  );
}

function Ways({ name, ways }: Pick<FootLinksProps, 'name' | 'ways'>) {
  const { c, layout, rtl } = useLook();
  const phone = layout === 'phone';
  return (
    <View {...(name ? { role: 'group' as const, 'aria-label': name } : null)} style={{ maxWidth: '100%', flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', columnGap: 22 }}>
      {name ? (
        <View style={{ minHeight: phone ? undefined : 44, justifyContent: 'center' }}>
          <Words as="note" weight="600" hidden>
            {name}
          </Words>
        </View>
      ) : null}
      {ways.map(({ words, said, icon: _, ...to }) => (
        <Target {...OFF_PAPER} key={words} to={to as Press} aria-label={said} style={{ minHeight: 44, maxWidth: '100%', justifyContent: 'center', alignSelf: 'flex-start', borderRadius: corners.full }}>
          {({ hovered }) => (
            // Under them the line that every link has: what is said below in the same colour can't be pressed.
            <Words as="note" weight="500" tone={hovered ? 'ink' : 'mute'} style={[{ textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: rtl ? '7px' : '5px' })]}>
              {words}
            </Words>
          )}
        </Target>
      ))}
    </View>
  );
}
