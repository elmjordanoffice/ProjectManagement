import { useId, useState } from 'react';
import { View } from 'react-native';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretRightIcon, CaretUpIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { useLook } from '../look';
import { WayOut } from '../parts/Buttons';
import { Demo } from '../parts/Demo';
import { Unfolds } from '../parts/Unfolds';
import { Target } from '../Target';
import { Words } from '../Words';
import type { Deed, DeputyDidProps } from './contract';

/** What Deputy did, a day at a time, newest first: each thing with what became of it, and a way to it where it has a place. */
export function DeputyDid({ days, demo = false, status, more }: DeputyDidProps) {
  return (
    <View style={{ gap: 14 }}>
      {status ? (
        <View role="status">
          <Words as="note" tone="mute">
            {status.words}
          </Words>
          {status.ways?.map((way) => <WayOut key={way.words} way={way} small />)}
        </View>
      ) : null}
      {demo ? <Marked /> : null}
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
      {more ? <WayOut way={more} small /> : null}
    </View>
  );
}

const Marked = () => (
  <View style={{ flexDirection: 'row' }}>
    <Demo />
  </View>
);

const LOOK = { flexGrow: 1, flexShrink: 1, flexBasis: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 8 } as const;

function Row({ deed, first }: { deed: Deed; first: boolean }) {
  const { c } = useLook();
  const [open, setOpen] = useState(false);
  const id = useId();
  const icon = deed.did ? (open ? CaretUpIcon : CaretDownIcon) : deed.open ? CaretRightIcon : null;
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
      {icon ? <Icon icon={icon} directional={!deed.did} weight="bold" size={14} color={c.mute} /> : null}
    </>
  );
  return (
    <View role="listitem" style={first ? null : { borderTopWidth: 1, borderColor: c.hair }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {deed.did ? (
          <Target to={{ onPress: () => setOpen(!open) }} aria-expanded={open} {...domProps({ 'aria-controls': open ? id : undefined })} style={LOOK}>
            {words}
          </Target>
        ) : deed.open ? (
          <Target to={deed.open} style={LOOK}>
            {words}
          </Target>
        ) : (
          <View style={LOOK}>{words}</View>
        )}
        {deed.demo ? <Demo /> : null}
      </View>
      {deed.did ? (
        <Unfolds open={open} id={id}>
          <View role="list" aria-label={deed.words} style={{ paddingStart: 16, paddingBottom: 6 }}>
            {deed.did.map((one, i) => (
              <Row key={one.id} deed={one} first={i === 0} />
            ))}
          </View>
        </Unfolds>
      ) : null}
    </View>
  );
}
