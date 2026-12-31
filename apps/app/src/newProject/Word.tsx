import { View } from 'react-native';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, XIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import { Menu, Target, Tool, useLook, Words } from '../kit';
import type { MenuProps } from '../kit/parts/contract';

/** What a finger gets over and under the word. The name above it is pressed too, so what a word has over it is what it stands apart from the name, and the rest is under it. */
const ROOM = { top: 6, bottom: 10 };
/** How far a note that starts with such a word stands from its row's name. */
export const APART = ROOM.top;

/** A word of a row's note that can be changed there: a person's role, what a file is. */
export function Word({ children, said, groups }: { children: string; /** What a screen reader hears before what is chosen. */ said: string; groups: MenuProps['groups'] }) {
  const { c, scale } = useLook();
  return (
    <Menu
      label={said}
      groups={groups}
      button={({ opens, onPress }) => (
        <Target to={{ onPress }} aria-label={`${said}: ${children}`} aria-expanded={opens.open} {...domProps({ 'aria-haspopup': 'menu' })} hitSlop={ROOM} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24, zIndex: 2 }}>
          {({ hovered }) => (
            <>
              {/* A browser takes no `hitSlop`, so the room round the words is laid out. */}
              <View style={{ position: 'absolute', top: -ROOM.top, bottom: -ROOM.bottom, start: -4, end: -8 }} />
              <Words as="note" tone={hovered || opens.open ? 'ink' : 'mute'} style={[{ flexShrink: 1 }, web({ textAlign: 'start' })]}>
                {children}
              </Words>
              <Icon icon={CaretDownIcon} weight="bold" size={11 * Math.min(scale, 1.6)} color={c.mute} />
            </>
          )}
        </Target>
      )}
    />
  );
}

/** Takes its row off the list. Its cross ends where the row does, and the room round it takes none of the row's. */
export function Out({ label, onPress }: { label: string; onPress: () => void }) {
  const { touch } = useLook();
  return (
    <View style={{ zIndex: 2, marginEnd: touch ? -13 : -11, marginTop: touch ? -14 : -12 }}>
      <Tool icon={XIcon} label={label} onPress={onPress} />
    </View>
  );
}
