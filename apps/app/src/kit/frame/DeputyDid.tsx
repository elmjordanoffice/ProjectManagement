import { View } from 'react-native';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon } from '../../ui/icons';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { Act } from './Act';
import type { Deed, DeputyDidProps } from './contract';

/** What Deputy did, a day at a time, newest first: each thing with what was kept of it, and a way to it where it has a place. */
export function DeputyDid({ days, status, more }: DeputyDidProps) {
  return (
    <View style={{ gap: 14 }}>
      {status ? (
        <View role="status">
          <Words as="note" tone="mute">
            {status.words}
          </Words>
          {status.ways?.map((way) => <Act key={way.words} to={way} words={way.words} said={way.said} />)}
        </View>
      ) : null}
      {days.map(({ day, did }) => (
        <View key={day}>
          <Words as="small" weight="500" tone="mute" heading={3}>
            {day}
          </Words>
          <View role="list" aria-label={day}>
            {did.map((deed, i) => (
              <Row key={deed.id} deed={deed} first={i === 0} />
            ))}
          </View>
        </View>
      ))}
      {more ? <Act to={more} words={more.words} /> : null}
    </View>
  );
}

function Row({ deed, first }: { deed: Deed; first: boolean }) {
  const { c } = useLook();
  const words = (
    <>
      <View style={{ flex: 1 }}>
        <Words as="note">{deed.words}</Words>
        {deed.note ? (
          <Words as="small" weight="400" tone="mute">
            {deed.note}
          </Words>
        ) : null}
      </View>
      {deed.end ? (
        <Words as="note" tone="mute" piece>
          {deed.end}
        </Words>
      ) : null}
      {deed.open ? <Icon icon={CaretRightIcon} directional weight="bold" size={14} color={c.mute} /> : null}
    </>
  );
  const look = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 8 } as const;
  return (
    <View role="listitem" style={first ? null : { borderTopWidth: 1, borderColor: c.hair }}>
      {deed.open ? (
        <Target to={deed.open} style={look}>
          {words}
        </Target>
      ) : (
        <View style={look}>{words}</View>
      )}
    </View>
  );
}
