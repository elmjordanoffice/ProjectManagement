import type { ReactNode } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { Icon } from '../ui/Icon';
import { CheckIcon } from '../ui/icons';

/** Something a panel asks: what it is, over the ways to answer it, and what the answer does under them. */
export function Asked({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600">
        {name}
      </Words>
      {children}
      {note ? (
        <Words as="small" tone="mute">
          {note}
        </Words>
      ) : null}
    </View>
  );
}

/** Several of a few, each on or off by itself. */
export function Toggles<Id extends string | number>({ label, all, on, onToggle }: { label: string; all: readonly { id: Id; words: string }[]; on: ReadonlySet<Id>; onToggle: (id: Id) => void }) {
  const { c } = useLook();
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {all.map(({ id, words }) => {
        const is = on.has(id);
        return (
          <Target
            key={id}
            to={{ onPress: () => onToggle(id) }}
            role="checkbox"
            aria-checked={is}
            style={({ hovered }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, borderRadius: corners.field, backgroundColor: is ? c.ink : hovered ? c.hover : undefined }, is ? null : edge(c.control)]}
          >
            {is ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.paper} /> : null}
            <Words as="note" weight="600" tone={is ? 'paper' : 'ink'} piece>
              {words}
            </Words>
          </Target>
        );
      })}
    </View>
  );
}

/** One thing that is on or off, in words. */
export function Tick({ words, on, onChange }: { words: string; on: boolean; onChange: (on: boolean) => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress: () => onChange(!on) }} role="checkbox" aria-checked={on} style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
      <View style={[{ width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : undefined }, on ? null : edge(c.control)]}>{on ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.paper} /> : null}</View>
      <Words style={{ flex: 1 }}>{words}</Words>
    </Target>
  );
}
