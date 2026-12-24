import { forwardRef } from 'react';
import { View } from 'react-native';
import { brand, crimson, litAction, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconComponent } from './Icon';
import { Press, type PressProps, type PressRef } from './Press';
import { Spinner } from './Spinner';
import { Text } from './Text';
import { Tooltip } from './Tooltip';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive' | 'inverse' | 'chosen';

export interface ButtonProps extends Omit<PressProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: 'regular' | 'small' | 'large';
  icon?: IconComponent;
  /** Put the icon after the label (forward arrows). */
  iconEnd?: boolean;
  /** Mirrors the icon in Arabic (arrows). */
  iconDirectional?: boolean;
  loading?: boolean;
  /** Stretch to the container's width (phone sheets). */
  block?: boolean;
}

/**
 * Buttons are pills. `primary` is the one main action, the brand's orange with a lit edge (decision D13): one per
 * screen, or one per area where a screen has several. `inverse` is the button on the ink spotlight.
 * `chosen` is the one chosen of a row of choices, in ink beside the others' grey, on a card, a sheet or
 * the page in either appearance; its row says which is chosen to a screen reader too (aria-pressed).
 */
export const Button = forwardRef<PressRef, ButtonProps>(function Button(
  { label, variant = 'secondary', size = 'regular', icon, iconEnd, iconDirectional, loading, block, disabled, ...rest },
  ref,
) {
  const t = useTheme();
  // On a touch screen every size is at least a fingertip tall (UX-35); small keeps its smaller text and padding.
  const height = size === 'large' ? 48 : t.touch ? 44 : size === 'small' ? 32 : 36;
  const colours = {
    primary: { bg: t.c.accent, bgHover: t.c.accentHover, fg: t.c.onAccent },
    // In dark appearance a sheet is the fill's own grey, so the button is a see-through grey that
    // shows on a sheet as well as on the page and on cards.
    secondary: {
      bg: t.appearance === 'dark' ? 'rgba(118,118,128,0.24)' : t.c.fill,
      bgHover: t.appearance === 'dark' ? 'rgba(118,118,128,0.34)' : '#DCDCE1',
      fg: t.c.ink,
    },
    quiet: { bg: 'transparent', bgHover: t.c.surface, fg: t.c.link },
    destructive: { bg: t.c.red, bgHover: crimson.light.words, fg: brand.white },
    chosen: { bg: t.c.button, bgHover: t.c.button, fg: t.c.onButton },
    inverse: {
      bg: t.c.onButton,
      bgHover: t.appearance === 'dark' ? '#000000' : '#E8E8ED',
      fg: t.c.button,
    },
  }[variant];
  // Faded to 40% (Press), orange or red over a dark page turns a brown that reads as a live button. So in
  // dark appearance a disabled primary or destructive button takes the secondary's see-through grey,
  // and only its fading says it waits; in light appearance the faded orange already reads as waiting.
  const off = disabled && !loading && t.appearance === 'dark' && (variant === 'primary' || variant === 'destructive');
  const fill = off ? { bg: 'rgba(118,118,128,0.24)', bgHover: 'rgba(118,118,128,0.24)', fg: t.c.ink } : colours;
  // A button that waits for something isn't lit.
  const lit = variant === 'primary' && !(disabled && !loading);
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
          paddingHorizontal: size === 'small' ? space[3] : size === 'large' ? space[6] : space[4],
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          alignSelf: block ? 'stretch' : 'flex-start',
          backgroundColor: hovered || pressed ? fill.bgHover : fill.bg,
          ...(lit ? { backgroundImage: hovered || pressed ? litAction[t.appearance].held : litAction[t.appearance].ground, boxShadow: litAction[t.appearance].edges } : null),
        },
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          opacity: loading ? 0 : 1,
        }}
      >
        {icon && !iconEnd ? <Icon icon={icon} size={size === 'small' ? 16 : 18} color={fill.fg} directional={iconDirectional} /> : null}
        <Text
          variant={size === 'small' ? 'footnote' : size === 'large' ? 'headline' : 'body'}
          weight="600"
          style={{ color: fill.fg }}
          numberOfLines={1}
        >
          {label}
        </Text>
        {icon && iconEnd ? <Icon icon={icon} size={18} color={fill.fg} directional={iconDirectional} /> : null}
      </View>
      {loading ? (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Spinner color={fill.fg} />
        </View>
      ) : null}
    </Press>
  );
});

export const IconButton = forwardRef<
  PressRef,
  Omit<PressProps, 'children' | 'style'> & {
    icon: IconComponent;
    label: string;
    directional?: boolean;
    filled?: boolean;
    selected?: boolean;
    size?: number;
    /** Its keyboard shortcut, as aria-keyshortcuts writes it ("Meta+K Control+K"). */
    shortcut?: string;
  }
>(function IconButton({ icon, label, directional, filled, selected, size, shortcut, ...rest }, ref) {
  const t = useTheme();
  const box = size ?? (t.touch ? 44 : 32);
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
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
      {({ hovered, focusVisible }) => (
        <>
          <Icon icon={icon} size={20} directional={directional} />
          {/* Its name, and shortcut, for whoever cannot tell what the icon means (UX-34). */}
          <Tooltip label={label} shortcut={shortcut} show={hovered || focusVisible} />
        </>
      )}
    </Press>
  );
});
