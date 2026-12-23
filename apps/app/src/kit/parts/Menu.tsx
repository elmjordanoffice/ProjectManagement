import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Press } from '../hand';
import { closing, MenuRow, MenuRule } from '../MenuRow';
import type { TargetNode } from '../Target';
import type { MenuProps } from './contract';
import { Floating } from './Floating';
import { firstStop, menuKey } from './keys';

/**
 * Small ways out of a button, in groups with a line between them. The arrows, Home, End and a first letter move in it;
 * Escape, Tab and a press elsewhere close it and give the keyboard back to its button.
 */
export function Menu({ button, label, groups }: MenuProps) {
  const [open, setOpen] = useState(false);
  const from = useRef<TargetNode>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <View ref={from} style={{ alignSelf: 'flex-start' }}>
        {button({ opens: { menu: true, open }, onPress: () => setOpen(!open) })}
      </View>
      {open ? (
        <Floating
          anchor={from}
          onClose={close}
          role="menu"
          label={label}
          width={{ min: 248, max: 360 }}
          pad={{ padding: 8 }}
          onOpen={(within) => (firstStop(within) ?? within).focus({ preventScroll: true })}
          onKeyDown={menuKey}
        >
          {groups
            .filter((group) => group.length)
            .map((group, i) => (
              <View key={group[0]!.words}>
                {i ? <MenuRule /> : null}
                {group.map(({ words, note, end, icon, directional, said, on, quiet, off, ...to }) => (
                  <MenuRow key={words} words={words} note={note} end={end} icon={icon} directional={directional} said={said} chosen={on} quiet={quiet} off={off} to={closing(to as Press, close)} />
                ))}
              </View>
            ))}
        </Floating>
      ) : null}
    </>
  );
}
