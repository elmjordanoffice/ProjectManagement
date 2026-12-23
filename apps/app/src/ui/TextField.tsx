import { forwardRef, useId, useState, type ComponentRef } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { WarningIcon } from './icons';
import { Text } from './Text';
import { domProps, web } from './web';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Hide the label visually but keep it for screen readers (search fields with an icon). */
  labelHidden?: boolean;
  /** Words under the field: a line, or a line with words of their own set apart in it, such as a contract's quote. */
  help?: React.ReactNode;
  error?: string | null;
  leading?: React.ReactNode;
  /** A control at the end of the field, such as the calendar beside a typed date. */
  trailing?: React.ReactNode;
}

/** Label above, help below; an error replaces the help with an icon and words. */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  { label, labelHidden, help, error, leading, trailing, editable = true, onFocus, onBlur, ...rest },
  ref,
) {
  const t = useTheme();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const body = t.text('body');
  const describedBy = error || help ? `${id}-desc` : undefined;
  return (
    <View style={{ gap: 6, alignSelf: 'stretch' }}>
      <Text
        variant="footnote"
        weight="600"
        nativeID={`${id}-label`}
        {...domProps({ htmlFor: id })}
        style={labelHidden ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 } : undefined}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          minHeight: t.touch ? 44 : 36,
          paddingHorizontal: space[3],
          borderRadius: radius.s,
          borderWidth: 1,
          borderColor: error ? t.c.redInk : focused ? t.c.link : t.c.controlLine,
          backgroundColor: editable ? t.c.raised : t.c.surface,
          ...(focused && t.keyboard ? { outlineStyle: 'solid', outlineWidth: 2, outlineColor: t.c.link, outlineOffset: 1 } : {}),
        }}
      >
        {leading}
        <TextInput
          ref={ref}
          id={id}
          editable={editable}
          aria-labelledby={`${id}-label`}
          aria-invalid={error ? true : undefined}
          // Empty, the field takes the interface's direction, so a placeholder reads the right way round (UX-70);
          // once typed in, the text's own direction decides.
          {...domProps({ dir: rest.value ? 'auto' : t.dir, 'aria-describedby': describedBy })}
          placeholderTextColor={t.c.inkMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
          style={[
            {
              flex: 1,
              // A web input is about twenty characters wide unless allowed to shrink, and would spill out of a narrow field.
              minWidth: 0,
              fontSize: body.fontSize,
              lineHeight: body.lineHeight,
              fontFamily: familyFor(t.locale, '400'),
              color: t.c.ink,
              paddingVertical: space[2],
              textAlign: t.isRTL ? 'right' : 'left',
            },
            web({ outlineStyle: 'none' }),
          ]}
        />
        {trailing}
      </View>
      {error ? (
        <View nativeID={describedBy} style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
          <Icon icon={WarningIcon} size={16} color={t.c.redInk} />
          <Text variant="footnote" tone="danger" {...domProps({ id: describedBy })} role="alert">
            {error}
          </Text>
        </View>
      ) : help ? (
        <Text variant="footnote" tone="muted" {...domProps({ id: describedBy })}>
          {help}
        </Text>
      ) : null}
    </View>
  );
});
