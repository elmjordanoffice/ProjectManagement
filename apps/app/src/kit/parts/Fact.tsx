import type { ReactNode, Ref } from 'react';
import { View } from 'react-native';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CaretRightIcon } from '../../ui/icons';
import type { Press } from '../hand';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Target, type TargetNode, type TargetProps } from '../Target';
import { Words } from '../Words';
import type { FactProps } from './contract';

/** Letters this large take what it holds under what it is. */
const LARGE = 1.6;

/** What it is, what it holds, and what a press on it does. */
export function FactLine({ label, words, record, quiet = false, icon, to, node, ...told }: FactProps & { quiet?: boolean; icon?: IconComponent; to?: Press; node?: Ref<TargetNode> } & Omit<TargetProps, 'to' | 'children' | 'style'>) {
  const { c, scale } = useLook();
  const large = scale >= LARGE;
  const heard = heardAs(told['aria-label'] ?? null);
  const look = { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 8, borderTopWidth: 1, borderColor: c.hair } as const;
  const said = (hovered: boolean): ReactNode => (
    <>
      {heard.words}
      <View aria-hidden={heard.hidden} style={large ? { flex: 1 } : { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 16 }}>
        <Words as="note" tone="mute" style={{ flexShrink: 0 }}>
          {label}
        </Words>
        <Words weight="500" tight record={record} tone={quiet ? 'mute' : 'ink'} align={large ? undefined : 'end'} style={[large ? null : { flex: 1, minWidth: 0 }, hovered ? { textDecorationLine: 'underline' } : null]}>
          {words}
        </Words>
      </View>
      {icon ? <Icon icon={icon} directional={icon === CaretRightIcon} weight="bold" size={12 * Math.min(scale, 1.6)} color={c.mute} /> : null}
    </>
  );
  return to ? (
    <Target ref={node} to={to} {...told} aria-label={heard.label} style={look}>
      {({ hovered }) => said(hovered)}
    </Target>
  ) : (
    <View style={look}>{said(false)}</View>
  );
}

/** One thing that is known of what a panel shows. */
export function Fact({ open, ...fact }: FactProps) {
  return <FactLine {...fact} to={open} icon={open ? CaretRightIcon : undefined} />;
}
