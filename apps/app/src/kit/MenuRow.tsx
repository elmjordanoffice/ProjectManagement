import { createContext, useContext } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon, type IconComponent } from '../ui/Icon';
import { CheckIcon } from '../ui/icons';
import { domProps, isWeb } from '../ui/web';
import type { Press } from './hand';
import { useLook } from './look';
import { Target } from './Target';
import { Words } from './Words';

/** Whether any number of a menu's rows can be on together, and not one of them alone. */
export const ManyOn = createContext(false);

/** A line between the parts of a menu. */
export function MenuRule() {
  const { c } = useLook();
  return <View role="separator" style={{ height: 1, marginVertical: 6, marginHorizontal: 12, backgroundColor: c.hair }} />;
}

/** A row of a menu. `chosen` makes it one of several, with a tick on the one that holds. */
export function MenuRow({ to, words, note, icon, directional, end, chosen, record, said, language, quiet = false, off = false }: {
  to: Press;
  words: string;
  /** A second line, quieter: what it holds now. */
  note?: string;
  icon?: IconComponent;
  /** The icon points along the line, so it turns over in Arabic. */
  directional?: boolean;
  /** At its end: how many there are. */
  end?: string;
  chosen?: boolean;
  /** Its words are a name somebody typed. */
  record?: boolean;
  said?: string;
  /** The words are in this language, whatever the reader's. */
  language?: 'en' | 'ar';
  /** It stands back from the others. */
  quiet?: boolean;
  /** Nothing it could do now. It is still reached, so that it can be learnt of. */
  off?: boolean;
}) {
  const { c } = useLook();
  const many = useContext(ManyOn);
  return (
    <Target
      to={to}
      off={off}
      ring="inside"
      aria-label={said}
      // The apps have no word for one of several in a menu; their `aria-checked` says it.
      role={(chosen === undefined || !isWeb ? 'menuitem' : many ? 'menuitemcheckbox' : 'menuitemradio') as 'menuitem'}
      aria-checked={chosen}
      tabIndex={-1}
      {...domProps({ lang: language })}
      style={({ hovered, focused }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered || focused ? c.hover : undefined })}
    >
      {icon ? <Icon icon={icon} directional={directional} color={off ? c.planned : quiet ? c.mute : c.ink} /> : null}
      <View style={{ flex: 1 }}>
        <Words record={record || !!language} tight weight={chosen ? '600' : '500'} tone={quiet || off ? 'mute' : 'ink'}>
          {words}
        </Words>
        {note ? (
          <Words as="small" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      {end ? (
        <Words as="small" weight="400" tone="mute">
          {end}
        </Words>
      ) : null}
      {chosen ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
    </Target>
  );
}

/** A way that first closes the menu or the panel it stands in. */
export function closing(way: Press, onClose: () => void): Press {
  const { href } = way;
  const first = href === undefined ? way.onPress : way.before;
  const press = () => {
    onClose();
    first?.();
  };
  return href === undefined ? { onPress: press } : { href, before: press };
}
