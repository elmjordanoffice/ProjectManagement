import { useCallback, useId, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { closing, MenuRow, MenuRule } from '../MenuRow';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { PickFieldProps } from './contract';
import { FactLine } from './Fact';
import { Floating } from './Floating';
import { firstStop, menuKey } from './keys';
import { Warning } from './Warning';

/** How far a row that belongs to the one over it starts in. */
const UNDER = 18;

/** One of many: a field that opens the list of them, the keyboard on the one that holds. */
export function PickField<Id extends string>({ label, groups, chosen, onChoose, none, help, error, fact = false }: PickFieldProps<Id>) {
  const { c, scale } = useLook();
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const from = useRef<TargetNode>(null);
  const under = useId();
  const close = useCallback(() => setOpen(false), []);
  const now = groups.flat().find(({ id }) => id === chosen);
  const words = now?.words ?? none ?? '';
  const to = { onPress: () => setOpen(!open) };
  const told = { 'aria-label': `${label}: ${words}`, 'aria-expanded': open, ...domProps({ 'aria-haspopup': 'menu', 'aria-describedby': help || error ? under : undefined }) };
  const measured = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  return (
    <View style={{ alignSelf: 'stretch' }}>
      {fact ? (
        <FactLine node={from} label={label} words={words} record={now?.record} quiet={!now} icon={CaretDownIcon} to={to} {...told} />
      ) : (
        <>
          <View aria-hidden style={{ marginBottom: 6 }}>
            <Words as="note" weight="600">
              {label}
            </Words>
          </View>
          <Target
            ref={from}
            to={to}
            onLayout={measured}
            {...told}
            style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 8, paddingHorizontal: 14, borderRadius: corners.field, backgroundColor: c.field }, error ? edge(c.late, 2) : edge(c.control)]}
          >
            <View aria-hidden style={{ flex: 1 }}>
              <Words record={now?.record} tight tone={now ? 'ink' : 'mute'}>
                {words}
              </Words>
            </View>
            <Icon icon={CaretDownIcon} weight="bold" size={12 * Math.min(scale, 1.6)} color={c.ink} />
          </Target>
        </>
      )}
      {error || help ? (
        <View id={under} role={error ? 'alert' : undefined} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 }}>
          {error ? <Warning beside="small" size={16} /> : null}
          <Words as="small" tone={error ? 'lateInk' : 'mute'} style={{ flexShrink: 1 }}>
            {error || help}
          </Words>
        </View>
      ) : null}
      {open ? (
        <Floating
          anchor={from}
          onClose={close}
          role="menu"
          label={label}
          width={{ min: Math.max(248, width), max: Math.max(360, width) }}
          pad={{ padding: 8 }}
          onOpen={(within) => {
            const on = firstStop(within) ?? within;
            on.focus({ preventScroll: true });
            on.scrollIntoView({ block: 'nearest' });
          }}
          onKeyDown={menuKey}
        >
          {groups
            .filter((group) => group.length)
            .map((group, i) => (
              <View key={group[0]!.id}>
                {i ? <MenuRule /> : null}
                {group.map(({ id, words: own, record, under: inside }) => (
                  <View key={id} style={inside ? { paddingStart: UNDER } : null}>
                    <MenuRow words={own} record={record} chosen={id === chosen} to={closing({ onPress: () => onChoose(id) }, close)} />
                  </View>
                ))}
              </View>
            ))}
        </Floating>
      ) : null}
    </View>
  );
}
