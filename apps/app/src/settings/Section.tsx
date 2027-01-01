import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLook, usePage, Words } from '../kit';

/** The least width in which a section's name and its things stand beside each other, and the widest its things are drawn. */
const BESIDE = 640;
const WIDEST = 640;
/** What a row keeps over its first line. */
const ROW_AIR = 10;

/** The parts of a settled page under each other, a line between two of them: the person's settings, a project's, an organisation's pages. */
export function Sections({ children }: { children: ReactNode }) {
  const { c } = useLook();
  const { pad } = usePage();
  return (
    <View>
      {Children.toArray(children).map((part, i) => (
        // The tile they stand in has room of its own over the first of them.
        <View key={i} style={{ paddingTop: i ? pad / 2 : 4, paddingBottom: pad / 2, ...(i ? { borderTopWidth: 1, borderColor: c.hair } : null) }}>
          {part}
        </View>
      ))}
    </View>
  );
}

/** One of them: its name at the start side with a line on what it is for, and its things beside it, or under it where there is no room. */
export function Section({ name, note, list = false, children }: { name: string; note?: ReactNode; /** Its things are rows, whose own air would set the first of them under the name's line. */ list?: boolean; children: ReactNode }) {
  const { scale } = useLook();
  const { width } = usePage();
  const beside = width / scale >= BESIDE;
  return (
    <View role="region" aria-label={name} style={beside ? { flexDirection: 'row', gap: 32 } : { gap: 16 }}>
      <View style={beside ? { width: '26%', paddingTop: 2 } : null}>
        <Words as="name" heading={2} balance>
          {name}
        </Words>
        {note ? (
          <Words as="note" tone="mute" balance style={{ marginTop: 4 }}>
            {note}
          </Words>
        ) : null}
      </View>
      <View style={[beside ? { flex: 1, minWidth: 0, maxWidth: WIDEST * Math.max(1, scale) } : null, list ? { marginTop: -ROW_AIR } : null]}>{children}</View>
    </View>
  );
}

/** One thing that is said, with the way to change it at the end of its line: a date with its clause, a way of working. */
export function Held({ name, value, note, before, end }: { /** Over the value, quieter. */ name?: string; value: ReactNode; /** Under it. */ note?: ReactNode; /** A small drawing before it. */ before?: ReactNode; end?: ReactNode }) {
  const { scale } = useLook();
  const loose = scale >= 1.6;
  return (
    // The way to change it goes under what is said where a date has no room beside it.
    <View style={{ flexDirection: loose ? 'column' : 'row', flexWrap: loose ? 'nowrap' : 'wrap', alignItems: loose ? 'flex-start' : 'center', alignContent: 'center', columnGap: 16, rowGap: 6, minHeight: 52, paddingVertical: 8 }}>
      {before}
      <View style={loose ? { maxWidth: '100%' } : { flexGrow: 1, flexShrink: 1, flexBasis: 150 * scale, minWidth: 0 }}>
        {name ? (
          <Words as="note" tone="mute">
            {name}
          </Words>
        ) : null}
        {typeof value === 'string' ? <Words weight="500">{value}</Words> : value}
        {typeof note === 'string' ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : (
          note
        )}
      </View>
      {end}
    </View>
  );
}
