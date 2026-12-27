import type { ComponentProps } from 'react';
import { TextInput } from 'react-native';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { domProps, web } from '../ui/web';

/** Between the field's edge and what is written in it. */
export const INSIDE = 9;

/** A field as high as the row it stands in, which the keyboard is in from the start. */
export function CellInput({ end = false, ltr = false, ...rest }: Omit<ComponentProps<typeof TextInput>, 'style'> & { end?: boolean; ltr?: boolean }) {
  const { c, dir, letters, scale, focusRing } = useLook();
  return (
    <TextInput
      autoFocus
      placeholderTextColor={c.mute}
      {...rest}
      {...domProps({ dir: ltr ? 'ltr' : undefined })}
      style={[{ ...letters('note'), height: 34 * scale, width: '100%', paddingHorizontal: INSIDE, borderRadius: corners.field / 1.5, backgroundColor: c.raised, color: c.ink, textAlign: end === (dir === 'rtl') ? 'left' : 'right', ...edge(c.focus, focusRing) }, web({ outlineStyle: 'none' })]}
    />
  );
}
