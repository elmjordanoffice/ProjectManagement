import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { Press, Way } from '../hand';
import type { MenuProps } from './contract';
import { Floating, type KeyPress } from './Floating';
import { moveTo, startingWith } from './keys';

const ITEMS = '[role^="menuitem"]';

/**
 * Small ways out of a button, in groups with a line between them. The arrows, Home, End and a first letter move in it;
 * Escape, Tab and a press elsewhere close it and give the keyboard back to its button.
 */
export function Menu({ button, label, groups }: MenuProps) {
  const { c, rtl } = useLook();
  const [open, setOpen] = useState(false);
  const from = useRef<TargetNode>(null);
  const close = useCallback(() => setOpen(false), []);
  const press = (to: Press) => ({ ...to, onPress: () => { close(); to.onPress?.(); } });
  const keys = (e: KeyPress, within: HTMLElement) => {
    const items = Array.from(within.querySelectorAll<HTMLElement>(ITEMS));
    const at = items.indexOf(document.activeElement as HTMLElement);
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    const next = moveTo(e.key, at, items.length, rtl) ?? (plain ? startingWith(e.key, items.map((item) => item.textContent ?? ''), at) : null);
    if (next === null) return;
    e.preventDefault();
    items[next]?.focus();
  };
  const row = ({ words, icon, said, on, quiet, ...to }: Way & { on?: boolean; quiet?: boolean }) => (
    <Target
      key={words}
      to={press(to as Press)}
      ring="inside"
      // The apps have no word for one of several in a menu; their `aria-checked` says it.
      role={(on === undefined || !isWeb ? 'menuitem' : 'menuitemradio') as 'menuitem'}
      aria-checked={on}
      aria-label={said}
      tabIndex={-1}
      style={({ hovered, focused }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered || focused ? c.hover : undefined })}
    >
      {icon ? <Icon icon={icon} size={20} color={quiet ? c.mute : c.ink} /> : null}
      <Words weight="500" tight tone={quiet ? 'mute' : 'ink'} style={{ flex: 1 }}>
        {words}
      </Words>
      {on ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
    </Target>
  );
  return (
    <>
      <View ref={from} style={{ alignSelf: 'flex-start' }}>
        {button({ open, onPress: () => setOpen(!open) })}
      </View>
      {open ? (
        <Floating
          anchor={from}
          onClose={close}
          role="menu"
          label={label}
          width={{ min: 248, max: 360 }}
          pad={{ padding: 8 }}
          onOpen={(within) => (within.querySelector<HTMLElement>('[aria-checked="true"]') ?? within.querySelector<HTMLElement>(ITEMS) ?? within).focus({ preventScroll: true })}
          onKeyDown={keys}
        >
          {groups
            .filter((group) => group.length)
            .map((group, i) => (
              <View key={group[0]!.words}>
                {i ? <View role="separator" style={{ height: 1, backgroundColor: c.hair, marginVertical: 6, marginHorizontal: 12 }} /> : null}
                {group.map(row)}
              </View>
            ))}
        </Floating>
      ) : null}
    </>
  );
}
