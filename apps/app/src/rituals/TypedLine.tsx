/**
 * One line that opens as a field when it is pressed, for what is said in the room: Enter adds it, and the next can be typed
 * while it is on its way. One that is refused stays over the field until it goes through or is left out.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Act, Field, useGrows, useLanding, usePlace, useTell } from '../kit/parts';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { useRefreshSprints } from '../sprints/data';
import { RefusedLines } from '../sprints/RefusedLines';
import { useTypedLines } from '../sprints/useTypedLines';
import { useSprintWords } from '../sprints/useWork';
import { Icon } from '../ui/Icon';
import { PlusIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { ritualsErrorText } from './data';

type Pressed = { key: string; shiftKey: boolean; target: EventTarget; nativeEvent: { isComposing: boolean }; preventDefault: () => void; stopPropagation: () => void };

export function TypedLine({ label, says, most, add, end }: { /** What a screen reader hears: which list it goes to. */ label: string; /** What the closed line says. */ says: string; /** The longest a line may be. */ most: number; add: (line: string) => Promise<unknown>; /** What goes with each line. */ end?: ReactNode }) {
  const { m, touch, layout } = useLook();
  const w = useSprintWords('');
  const { records } = w;
  const refresh = useRefreshSprints();
  const grows = useGrows();
  const land = useLanding();
  const tell = useTell();
  const place = `typed:${label}`;
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState('');
  /** A new field after each line that a button added, so the next is typed at once. */
  const [turnOf, setTurnOf] = useState(0);
  const lines = useTypedLines((error) => ritualsErrorText(m, error));
  const put = () => {
    const next = line.trim();
    if (!next) return;
    setLine('');
    lines.put(next, () => add(next).then(() => (tell(records.added), refresh())));
  };
  const close = () =>
    grows(() => {
      setOpen(false);
      land(place);
    });
  // Shift and Enter still break a line. A touch keyboard has no other way to break one, so there the button adds it.
  const keys = (e: Pressed) => {
    if (e.nativeEvent.isComposing || (e.target as HTMLElement).tagName !== 'TEXTAREA') return;
    const adds = e.key === 'Enter' && !e.shiftKey && !touch;
    if (!adds && !(e.key === 'Escape' && !line.trim())) return;
    e.preventDefault();
    e.stopPropagation();
    if (adds) put();
    else close();
  };
  const typed = line.trim() !== '';
  return (
    <View {...(isWeb ? ({ onKeyDownCapture: keys } as object) : null)} style={{ gap: 8 }}>
      {lines.sending.map((one) => (
        <Words key={one.id} tone="mute" record="whole" balance={false}>
          {one.line}
        </Words>
      ))}
      <RefusedLines lines={lines} w={w} />
      {open ? (
        <>
          <Field key={turnOf} label={label} unlabelled kind="lines" low focused value={line} onChange={(v) => setLine(v.slice(0, most))} help={typed && !touch ? records.enter : undefined} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
            <Act
              small={layout !== 'phone'}
              said={`${typed ? records.put : m.common.done}: ${label}`}
              onPress={() => {
                if (!typed) return close();
                put();
                setTurnOf(turnOf + 1);
              }}
            >
              {typed ? records.put : m.common.done}
            </Act>
            {end}
          </View>
        </>
      ) : (
        <Closed label={label} says={says} place={place} onPress={() => grows(() => setOpen(true))} />
      )}
    </View>
  );
}

/** The line at rest. The keyboard comes back to it when the field closes, so it is a place of its own, made each time it is there. */
function Closed({ label, says, place, onPress }: { label: string; says: string; place: string; onPress: () => void }) {
  const { c } = useLook();
  const node = usePlace<TargetNode>(place);
  return (
    <Target ref={node} to={{ onPress }} aria-label={label} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 }}>
      {({ hovered }) => (
        <>
          <Icon icon={PlusIcon} weight="bold" size={14} color={c.mute} />
          <Words as="note" weight="600" tone="mute" style={hovered ? { color: c.ink } : null}>
            {says}
          </Words>
        </>
      )}
    </Target>
  );
}
