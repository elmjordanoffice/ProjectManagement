/** Lines written one after another, as they are said in the room: Enter adds one, and the next can be typed while it is on its way. One that is refused comes back to the field. */
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Act, Field, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useRefreshSprints } from '../sprints/data';
import { useSprintWords } from '../sprints/useWork';
import { isWeb } from '../ui/web';
import { ritualsErrorText } from './data';

export function TypedLine({ label, most, add, end }: { label: string; /** The longest a line may be. */ most: number; add: (line: string) => Promise<unknown>; /** What goes with each line. */ end?: ReactNode }) {
  const { m, touch, layout } = useLook();
  const { records } = useSprintWords('');
  const refresh = useRefreshSprints();
  const [line, setLine] = useState('');
  const [sending, setSending] = useState<readonly string[]>([]);
  const [why, setWhy] = useState<string | null>(null);
  const turn = useRef(Promise.resolve());
  const put = () => {
    const next = line.trim();
    if (!next) return;
    setLine('');
    setWhy(null);
    setSending((now) => [...now, next]);
    turn.current = turn.current.then(async () => {
      try {
        await add(next);
        await refresh();
      } catch (error) {
        setWhy(ritualsErrorText(m, error));
        setLine((now) => now || next);
      }
      setSending((now) => now.slice(1));
    });
  };
  // Shift and Enter still break a line. A touch keyboard has no other way to break one, so there the button adds it.
  const keys = (e: { key: string; shiftKey: boolean; target: EventTarget; nativeEvent: { isComposing: boolean }; preventDefault: () => void; stopPropagation: () => void }) => {
    if (e.key !== 'Enter' || e.shiftKey || touch || e.nativeEvent.isComposing || (e.target as HTMLElement).tagName !== 'TEXTAREA') return;
    e.preventDefault();
    e.stopPropagation();
    put();
  };
  return (
    <View {...(isWeb ? ({ onKeyDownCapture: keys } as object) : null)} style={{ gap: 8 }}>
      {sending.map((words, i) => (
        <Words key={i} tone="mute" record="whole" balance={false}>
          {words}
        </Words>
      ))}
      <Field label={label} kind="lines" value={line} onChange={(v) => setLine(v.slice(0, most))} help={line && !touch ? records.enter : undefined} />
      {why ? <NotSaved why={why} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
        <Act small={layout !== 'phone'} said={`${records.put}: ${label}`} onPress={put}>
          {records.put}
        </Act>
        {end}
      </View>
    </View>
  );
}
