import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Stone } from '../../drawings/marks';
import { web } from '../../ui/web';
import type { Press } from '../hand';
import { Heard } from '../Heard';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words, type WordsProps } from '../Words';

export interface FiledProps {
  /** Its first page, or the place of one that isn't here. `on`: a pointer is over the file. */
  cover: (on: boolean) => ReactNode;
  name: string;
  /** Somebody typed the name, so it keeps its own language's direction. */
  record?: WordsProps['record'];
  /** What happened to it and when, each on a line of its own. */
  notes: readonly string[];
  /** What its page shows large enough to read, for who only hears it. */
  heard?: string | null | undefined;
  /** What it waits for, in ink beside an open stone. */
  waits?: string | null | undefined;
  /** Where it opens. A file that holds nothing for this reader opens nothing. */
  to: Press | null;
}

/** What a file waits for. The stone stands on its first line. */
function Waits({ children }: { children: string }) {
  const { letters } = useLook();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <View style={{ height: letters('note').lineHeight, justifyContent: 'center' }}>
        <Stone state="open" size={0.8} />
      </View>
      <Words as="note" weight="600" balance={false} style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </View>
  );
}

const UNDERLINED = web({ textDecorationThickness: '1.5px', textUnderlineOffset: '4px' });

/** A page gives a little under a pointer. */
function Lifted({ on, children }: { on: boolean; children: ReactNode }) {
  const { still } = useLook();
  return <View style={[on && !still ? { transform: [{ translateY: -2 }] } : null, web({ transitionProperty: 'transform', transitionDuration: '150ms' })]}>{children}</View>;
}

/** A file on its shelf: its page, its name under it, and what happened to it. The whole of it is pressed. */
export function Filed({ cover, name, record = false, notes, heard, waits, to, width, tall }: FiledProps & { width: number; /** The highest page on its line: they all stand on one foot. */ tall?: number }) {
  const { scale } = useLook();
  // In large letters a date is wider than its page, so it may turn a line between its words.
  const turns = (note: string) => (scale >= 1.5 ? note.replaceAll('\u00a0', ' ') : note);
  const inside = (on: boolean) => (
    <>
      <View style={tall ? { minHeight: tall, justifyContent: 'flex-end', alignItems: 'flex-start' } : null}>
        <Lifted on={on}>{cover(on)}</Lifted>
      </View>
      <View style={{ marginTop: 12, minHeight: 44, paddingEnd: 4 }}>
        <Words as="note" weight="600" record={record ? 'longer' : false} balance={false} style={on ? [{ textDecorationLine: 'underline' }, UNDERLINED] : null}>
          {name}
        </Words>
        {heard ? <Heard>{heard}</Heard> : null}
        {notes.map((note) => (
          <Words key={note} as="note" tone="mute">
            {turns(note)}
          </Words>
        ))}
        {waits ? <Waits>{waits}</Waits> : null}
      </View>
    </>
  );
  return to ? (
    <Target to={to} style={{ width, minWidth: 0 }}>
      {({ hovered }) => inside(hovered)}
    </Target>
  ) : (
    <View style={{ width, minWidth: 0 }}>{inside(false)}</View>
  );
}

/** The same as a row, where a line has no room for pages beside each other: the page small, and its words beside it. */
export function FiledRow({ cover, name, record = false, notes, waits, to, high = 88, children }: FiledProps & { high?: number; /** More words, in the place of its notes. */ children?: ReactNode }) {
  const inside = (on: boolean) => (
    <>
      {cover(on)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words weight="600" tight record={record} balance={false} style={on ? [{ textDecorationLine: 'underline' }, UNDERLINED] : null}>
          {name}
        </Words>
        {notes.map((note) => (
          <Words key={note} as="note" tone="mute">
            {note}
          </Words>
        ))}
        {waits ? <Waits>{waits}</Waits> : null}
        {children}
      </View>
    </>
  );
  const box = { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: high, paddingVertical: 10 } as const;
  return to ? (
    <Target to={to} style={box}>
      {({ hovered }) => inside(hovered)}
    </Target>
  ) : (
    <View style={box}>{inside(false)}</View>
  );
}
