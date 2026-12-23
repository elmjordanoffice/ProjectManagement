import { View } from 'react-native';
import { corner, motion, radius } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconComponent } from './Icon';
import { Press } from './Press';
import { Text } from './Text';
import { web } from './web';

/**
 * An on/off switch with its label. The whole row is the control. As a `row` of an inset grouped
 * list it reads at the list's body size, from the row's edges. A `disabled` switch is greyed and
 * cannot be changed, with the reason given in words beside it by the caller.
 */
export function Switch({
  label,
  value,
  onChange,
  compact,
  icon,
  row,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  compact?: boolean;
  icon?: IconComponent;
  row?: boolean;
  disabled?: boolean;
}) {
  const t = useTheme();
  const w = 40;
  const h = 24;
  const knob = h - 4;
  return (
    <Press
      role="switch"
      aria-checked={value}
      aria-label={compact ? label : undefined}
      disabled={disabled}
      onPress={() => onChange(!value)}
      ring="inner"
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        // A finger needs 44 points; a pointer is fine with less.
        minHeight: t.touch ? 44 : 36,
        paddingHorizontal: compact ? 0 : row ? 16 : 12,
        justifyContent: compact ? 'center' : 'flex-start',
        borderRadius: radius.s,
        backgroundColor: hovered && !compact ? t.c.glassHover : 'transparent',
      })}
    >
      {compact ? null : (
        <>
          {icon ? <Icon icon={icon} size={20} color={t.c.inkMuted} /> : null}
          <Text variant={row ? 'body' : 'footnote'} weight={row ? undefined : '500'} style={{ flex: 1 }}>
            {label}
          </Text>
        </>
      )}
      <View
        style={[
          {
            width: w,
            height: h,
            borderRadius: h / 2,
            ...corner,
            padding: 2,
            backgroundColor: value ? t.c.selectionFill : t.c.fill,
            borderWidth: value ? 0 : 1,
            borderColor: t.c.controlLine,
            justifyContent: 'center',
          },
          web({
            transitionProperty: 'background-color',
            transitionDuration: `${t.prefs.reduceMotion ? 0 : motion.quick.duration}ms`,
          }),
        ]}
      >
        <View
          style={[
            {
              width: knob - (value ? 0 : 2),
              height: knob - (value ? 0 : 2),
              borderRadius: knob / 2,
              backgroundColor: '#FFFFFF',
              boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
              transform: [{ translateX: (value ? w - knob - 4 : 0) * (t.isRTL ? -1 : 1) }],
            },
            web({
              transitionProperty: 'transform',
              transitionDuration: `${t.prefs.reduceMotion ? 0 : motion.standard.duration}ms`,
              transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)',
            }),
          ]}
        />
      </View>
    </Press>
  );
}
