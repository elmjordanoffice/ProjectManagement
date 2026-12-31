import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { domProps } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { Floating } from './Floating';

/** The room round the mark that answers too, so that a finger finds it. */
const ROOM = { finger: 12, pointer: 4 } as const;

/**
 * On words that a person wrote by hand for the demo, where Deputy's would stand: one quiet mark, which says so when it is
 * pressed. It stands beside the words it is about, in a line of small words or in a row that is pressed as a whole.
 */
export function Demo() {
  const { c, locale, touch } = useLook();
  const w = partsWords(locale).demo;
  const [open, setOpen] = useState(false);
  const node = useRef<TargetNode>(null);
  const shut = useCallback(() => setOpen(false), []);
  const room = -ROOM[touch ? 'finger' : 'pointer'];
  return (
    <>
      <Target
        ref={node}
        to={{ onPress: () => setOpen(!open) }}
        aria-label={w.heard}
        aria-expanded={open}
        hitSlop={-room}
        ring="inside"
        {...domProps({ 'aria-haspopup': 'dialog' })}
        // Above the row it may stand in, which is pressed as a whole.
        style={({ hovered }) => [{ alignSelf: 'center', paddingHorizontal: 8, borderRadius: corners.full, zIndex: 2, backgroundColor: hovered ? c.hover : undefined }, edge(c.hair, 1)]}
      >
        <View style={{ position: 'absolute', top: room, bottom: room, start: room, end: room }} />
        <Words as="small" weight="500" tone="mute" piece>
          {w.mark}
        </Words>
      </Target>
      {open ? (
        <Floating anchor={node} onClose={shut} role="dialog" label={w.mark} width={{ max: 300 }} pad={{ paddingVertical: 14, paddingHorizontal: 18 }} onOpen={(within) => within.focus({ preventScroll: true })}>
          <Words as="note">{w.said}</Words>
        </Floating>
      ) : null}
    </>
  );
}
