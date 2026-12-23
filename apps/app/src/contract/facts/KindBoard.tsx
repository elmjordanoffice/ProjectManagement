/** How far the checking is: what was read, kind by kind, a stone for each fact. Solid once a person confirmed it, an outline while it waits. */
import { View } from 'react-native';
import { factsPageWords, kindState } from '@almodeer/i18n';
import { corners, marks } from '@almodeer/tokens';
import { Target, useLook, usePage, Words } from '../../kit';
import { Stones } from '../../drawings/marks';
import type { Kind, OfKind } from './byKind';

const WIDE = 720;
/** The names' column, and the room that a state's words take at the end. */
const NAME = 190;
const STATE = 130;
/** More than so many things are said and not drawn. */
const MOST = 20;

export function KindBoard({ kinds, onOpen }: { kinds: readonly OfKind[]; onOpen: (kind: Kind) => void }) {
  const { c, layout, locale, scale } = useLook();
  const w = factsPageWords(locale);
  const stacked = layout === 'phone' || scale >= 1.5;
  // Every stone of the board is as large as its longest row allows.
  const room = Math.min(WIDE, usePage().width) - (stacked ? 0 : (NAME + STATE) * scale);
  const most = Math.max(...kinds.map((k) => k.all.length).filter((n) => n <= MOST), 1);
  const size = Math.min(layout === 'desktop' ? 1.3 : 1.1, room / (most * (marks.stone.flat[0] + marks.stone.gap)));
  return (
    <View role="list" style={{ maxWidth: WIDE + 20, marginHorizontal: -10 }}>
      {kinds.map(({ kind, open, kept }, i) => {
        const at = { open: open.length, kept: kept.length };
        // Its words say what waits. What is confirmed beside that stands in the stones alone, so they say it.
        const stones = at.open + at.kept > MOST ? null : <Stones fixed size={size} said={at.open && at.kept ? kindState(locale, { open: 0, kept: at.kept }) : undefined} of={[...kept.map(() => 'done' as const), ...open.map(() => 'open' as const)]} />;
        return (
          <View key={kind} role="listitem">
            {i ? <View style={{ height: 1, marginHorizontal: 10, backgroundColor: c.hair }} /> : null}
            <Target to={{ onPress: () => onOpen(kind) }} ring="inside" style={({ hovered }) => ({ minHeight: 48, flexDirection: 'row', flexWrap: stacked ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 16, rowGap: 8, paddingHorizontal: 10, paddingVertical: 10, borderRadius: corners.field, backgroundColor: hovered ? c.hover : 'transparent' })}>
              <View style={stacked ? { flexGrow: 1 } : { width: NAME * scale }}>
                <Words weight="600">{w.kinds[kind]}</Words>
              </View>
              {stacked ? null : <View style={{ flex: 1 }}>{stones}</View>}
              <Words as="note" weight={at.open ? '600' : '500'} tone={at.open ? 'ink' : 'mute'} figures>
                {kindState(locale, at)}
              </Words>
              {stacked && stones ? <View style={{ width: '100%' }}>{stones}</View> : null}
            </Target>
          </View>
        );
      })}
    </View>
  );
}
