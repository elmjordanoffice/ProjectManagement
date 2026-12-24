import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { domProps } from '../../ui/web';
import { Speaks, useLook } from '../look';
import { LEVEL } from '../parts/Buttons';
import { Under, useStacked } from '../parts/Rows';
import { Words } from '../Words';

/** Keys as they are printed, on the key itself: "Ctrl+K" as `ui/keys` gives it. */
function Key({ children }: { children: string }) {
  const { c } = useLook();
  return (
    <View style={{ minWidth: 36, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: corners.field / 2, backgroundColor: c.fill }}>
      <Words as="small" tone="mute" piece>
        {children.replaceAll('+', ' ')}
      </Words>
    </View>
  );
}

/** Several keys for one thing, or one. They read from left to right in both languages, as they are printed: "Shift [" is never "] Shift". */
export function KeysOf({ keys }: { keys: readonly string[] }) {
  return (
    <Speaks language="en">
      <View aria-hidden {...domProps({ dir: 'ltr' })} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, direction: 'ltr' }}>
        {keys.map((key) => (
          <Key key={key}>{key}</Key>
        ))}
      </View>
    </Speaks>
  );
}

export interface KeyRow {
  words: string;
  /** Any one of these does it. */
  keys: readonly string[];
  note?: string;
}

/** Shortcuts under each other: what each does, and its keys at the end of the line, or under it where the letters are large. */
export function KeyRows({ label, rows }: { label: string; rows: readonly KeyRow[] }) {
  const { c, m } = useLook();
  const stacked = useStacked();
  return (
    <View role="list" aria-label={label}>
      {rows.map(({ words, keys, note }, i) => (
        <View
          key={words}
          role="listitem"
          aria-label={`${words}${keys.length ? `: ${keys.join(` ${m.find.shortcuts.or} `)}` : ''}${note ? `. ${note}` : ''}`}
          style={[LEVEL, { minHeight: 48, flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'center', justifyContent: stacked ? 'center' : undefined, columnGap: 12, rowGap: 6, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: c.hair }]}
        >
          <View style={[LEVEL, stacked ? null : { flex: 1, minWidth: 0 }]}>
            <Words weight="500">{words}</Words>
            <Under note={note} />
          </View>
          {keys.length ? <KeysOf keys={keys} /> : null}
        </View>
      ))}
    </View>
  );
}
