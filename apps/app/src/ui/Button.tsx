import { forwardRef } from 'react';
import { View } from 'react-native';
import { brand, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconComponent } from './Icon';
import { Press, type PressProps, type PressRef } from './Press';
import { Spinner } from './Spinner';
import { Text } from './Text';
import { web } from './web';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive' | 'deputy';

export interface ButtonProps extends Omit<PressProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: 'regular' | 'small';
  icon?: IconComponent;
  /** Mirrors the icon in Arabic (arrows). */
  iconDirectional?: boolean;
  loading?: boolean;
  /** Stretch to the container's width (phone sheets). */
  block?: boolean;
}

/**
 * Buttons are pills. One primary (ink) button per screen; the Deputy button carries the brand glow
 * on its edge and is used only for actions Deputy performs.
 */
export const Button = forwardRef<PressRef, ButtonProps>(function Button(
  { label, variant = 'secondary', size = 'regular', icon, iconDirectional, loading, block, disabled, ...rest },
  ref,
) {
  const t = useTheme();
  const height = size === 'small' ? 32 : t.layout === 'phone' ? 44 : 36;
  const colours = {
    primary: { bg: t.c.button, bgHover: t.appearance === 'dark' ? '#FFFFFF' : '#000000', fg: t.c.onButton },
    secondary: { bg: t.c.fill, bgHover: t.appearance === 'dark' ? '#3A3A3C' : '#DCDCE1', fg: t.c.ink },
    quiet: { bg: 'transparent', bgHover: t.c.surface, fg: t.c.link },
    destructive: { bg: brand.red, bgHover: '#B8232F', fg: brand.white },
    deputy: { bg: t.c.raised, bgHover: t.c.surface, fg: t.c.ink },
  }[variant];
  const deputyEdge =
    variant === 'deputy'
      ? web({ backgroundImage: `linear-gradient(${t.c.raised}, ${t.c.raised}), linear-gradient(120deg, ${brand.glow.join(', ')})`, backgroundOrigin: 'border-box', backgroundClip: 'padding-box, border-box', borderColor: 'transparent' })
      : null;
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      pressScale
      {...rest}
      style={({ hovered, pressed }) => [
        {
          height,
          minWidth: height,
          paddingHorizontal: size === 'small' ? space[3] : space[4],
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          alignSelf: block ? 'stretch' : 'flex-start',
          backgroundColor: hovered || pressed ? colours.bgHover : colours.bg,
          borderWidth: variant === 'deputy' ? 1.5 : 0,
          borderColor: variant === 'deputy' ? brand.orange : 'transparent',
        },
        deputyEdge,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], opacity: loading ? 0 : 1 }}>
        {icon ? <Icon icon={icon} size={size === 'small' ? 16 : 18} color={colours.fg} directional={iconDirectional} /> : null}
        <Text variant={size === 'small' ? 'footnote' : 'body'} weight="600" style={{ color: colours.fg }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {loading ? (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Spinner color={colours.fg} />
        </View>
      ) : null}
    </Press>
  );
});

export const IconButton = forwardRef<
  PressRef,
  Omit<PressProps, 'children' | 'style'> & { icon: IconComponent; label: string; directional?: boolean; filled?: boolean; selected?: boolean; size?: number }
>(function IconButton({ icon, label, directional, filled, selected, size, ...rest }, ref) {
  const t = useTheme();
  const box = size ?? (t.layout === 'phone' ? 44 : 32);
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={label}
      {...rest}
      style={({ hovered, pressed }) => ({
        width: box,
        height: box,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected || pressed ? t.c.fill : hovered ? t.c.surface : filled ? t.c.fill : 'transparent',
      })}
    >
      <Icon icon={icon} size={20} directional={directional} />
    </Press>
  );
});
