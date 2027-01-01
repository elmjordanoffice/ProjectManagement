import { View } from 'react-native';
import { useLook } from '../look';
import { useHeadRoom } from '../tiles/TilePage';
import { Filter } from './Choosing';
import type { ViewsProps } from './contract';

/** The ways to look at a page, in one dress wherever a page has them: underlined words under what it says. A page with one view has no row. */
export function Views<Id extends string>({ label, of, shown, onShow, at = 'brief', end }: ViewsProps<Id>) {
  const { m } = useLook();
  const { sides, under } = useHeadRoom();
  const row = of.length > 1 ? <Filter label={label ?? m.nav.views} kinds={of} chosen={shown} onChoose={onShow} /> : null;
  if (at === 'line' || !(row || end)) return row;
  // The words begin inside their own targets, 8 under the line over them.
  const placed = at === 'tiles' ? { marginTop: 8 - under, paddingHorizontal: sides, paddingBottom: under - 4 } : { marginTop: 8, marginBottom: -4 };
  if (!end) return <View style={placed}>{row}</View>;
  return (
    <View style={[placed, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 12 }]}>
      <View style={{ flexShrink: 1 }}>{row}</View>
      {end}
    </View>
  );
}
