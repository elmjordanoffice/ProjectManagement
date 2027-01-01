import { View } from 'react-native';
import { dayOf, type MeetingWords } from '@almodeer/i18n';
import { corner } from '@almodeer/tokens';
import { useLook, Words } from '../kit';
import { useTileRoom } from '../kit/tiles/Tile';
import { useTiled } from '../kit/tiles/look';

/** The times on offer, small: a day and an hour each, beside each other. They are answered on the proposal's own page. */
export function Slots({ w, offers }: { w: MeetingWords; offers: readonly { id: string; startsAt: string }[] }) {
  const { c, scale } = useLook();
  const { space } = useTiled();
  const row = useTileRoom().width / scale >= 110 * offers.length;
  return (
    <View role="list" style={{ flexDirection: row ? 'row' : 'column', gap: 10, marginTop: 18 }}>
      {offers.map((o) => {
        const on = dayOf(o.startsAt, w.zoneId);
        return (
          <View key={o.id} role="listitem" style={[{ borderRadius: space.card, ...corner, backgroundColor: c.fill, paddingVertical: 14, paddingHorizontal: 16 }, row ? { flex: 1, minWidth: 0, maxWidth: 190 * scale } : { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }]}>
            <Words as="title" weight="500" figures>
              {w.clock(o.startsAt)}
            </Words>
            <Words as="small" weight="400" tone="mute">
              {w.fullDay(on)}
            </Words>
          </View>
        );
      })}
    </View>
  );
}
