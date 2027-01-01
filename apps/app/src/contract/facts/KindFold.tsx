/** A kind of fact in one line: its name and how much of it waits. Its facts open under it. Once some are confirmed they stand as stones too, the confirmed ones solid. */
import { useId, type ReactNode } from 'react';
import { View } from 'react-native';
import { factsPageWords, kindState } from '@almodeer/i18n';
import { corners, marks } from '@almodeer/tokens';
import { Target, Unfolds, useLook, usePage, Words, type TargetNode } from '../../kit';
import { usePlace } from '../../kit/parts/landing';
import { Stones } from '../../drawings/marks';
import { Icon } from '../../ui';
import { CaretDownIcon, CaretUpIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import type { OfKind } from './byKind';

/** The names' column, and the room that a state's words and the caret take at the end. */
const NAME = 190;
const STATE = 160;
/** The stones are as large as the longest row of them allows, and no larger than this. */
const LARGEST = 1.2;
/** More than so many things are said and not drawn. */
const MOST = 20;

export function KindFold({ of, longest, open, onPress, children }: { of: OfKind; /** How many the largest kind has. */ longest: number; open: boolean; onPress: () => void; children: ReactNode }) {
  const { c, layout, locale, scale } = useLook();
  const w = factsPageWords(locale);
  const id = useId();
  const header = usePlace<TargetNode>(`kind:${of.kind}`);
  const stacked = layout === 'phone' || scale >= 1.5;
  const room = usePage().width - (stacked ? 0 : (NAME + STATE) * scale);
  const at = { open: of.open.length, kept: of.kept.length };
  const size = Math.min(LARGEST, room / (Math.min(longest, MOST) * (marks.stone.flat[0] + marks.stone.gap)));
  // Its words say what waits. What is confirmed beside that stands in the stones alone, so they say it.
  const stones = !at.kept || at.open + at.kept > MOST ? null : <Stones fixed level={!stacked} size={size} said={at.open && at.kept ? kindState(locale, { open: 0, kept: at.kept }) : undefined} of={[...of.kept.map(() => 'done' as const), ...of.open.map(() => 'open' as const)]} />;
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.hair }}>
      <View role="heading" aria-level={3}>
        <Target
          ref={header}
          to={{ onPress }}
          ring="inside"
          aria-expanded={open}
          {...domProps({ 'aria-controls': open ? id : undefined })}
          style={({ hovered }) => ({ minHeight: 56, flexDirection: 'row', flexWrap: stacked ? 'wrap' : 'nowrap', alignItems: 'center', alignContent: 'center', columnGap: 16, rowGap: 8, marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: corners.field, backgroundColor: hovered ? c.hover : 'transparent' })}
        >
          <View style={stacked ? { flexGrow: 1 } : { width: NAME * scale }}>
            <Words weight="600">{w.kinds[of.kind]}</Words>
          </View>
          {stacked ? null : <View style={{ flex: 1 }}>{stones}</View>}
          <Words as="note" weight={at.open ? '600' : '500'} tone={at.open ? 'ink' : 'mute'} figures>
            {kindState(locale, at)}
          </Words>
          <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={14} color={c.mute} />
          {stacked && stones ? <View style={{ width: '100%' }}>{stones}</View> : null}
        </Target>
      </View>
      <Unfolds bring open={open} id={id} style={{ paddingBottom: 24 }}>
        {children}
      </Unfolds>
    </View>
  );
}
