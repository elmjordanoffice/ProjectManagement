import { useCallback, useContext, useRef, useState } from 'react';
import { View } from 'react-native';
import { web } from '../../ui/web';
import type { Press } from '../hand';
import { closing, ManyOn, MenuRow, MenuRule } from '../MenuRow';
import type { TargetNode } from '../Target';
import { Beside, LEVEL } from './Buttons';
import type { MenuProps } from './contract';
import { Floating } from './Floating';
import { firstStop, menuKey } from './keys';

const stay = () => undefined;

/**
 * Small ways out of a button, in groups with a line between them. The arrows, Home, End and a first letter move in it;
 * Escape, Tab and a press elsewhere close it and give the keyboard back to its button. So does a press on one of them,
 * unless `many` can be on together: then it stays after one that is on or off, for the next.
 */
export function Menu({ button, label, groups, many = false, inWords = false }: MenuProps) {
  const [open, setOpen] = useState(false);
  const from = useRef<TargetNode>(null);
  const beside = useContext(Beside);
  const shut = useCallback(() => setOpen(false), []);
  return (
    <ManyOn.Provider value={many}>
      {/* It holds nothing up by itself, so that a menu in a row's words stands over the row that is pressed as a whole. */}
      <View ref={from} style={inWords ? web({ display: 'inline' }) : [LEVEL, { alignSelf: beside ? 'auto' : 'flex-start', maxWidth: '100%' }]}>
        {button({ opens: { menu: true, open }, onPress: () => setOpen(!open) })}
      </View>
      {open ? (
        <Floating
          anchor={from}
          onClose={shut}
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
                {group.map(({ words, note, end, icon, directional, said, record, on, quiet, off, ...to }) => (
                  <MenuRow key={words} words={words} note={note} end={end} icon={icon} directional={directional} said={said} record={record} chosen={on} quiet={quiet} off={off} to={closing(to as Press, many && on !== undefined ? stay : shut)} />
                ))}
              </View>
            ))}
        </Floating>
      ) : null}
    </ManyOn.Provider>
  );
}
