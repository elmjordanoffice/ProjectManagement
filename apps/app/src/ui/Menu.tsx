import type { ReactNode } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconComponent } from './Icon';
import { CheckIcon } from './icons';
import { Press } from './Press';
import { Text } from './Text';
import { domProps } from './web';

/**
 * One choice in a menu. Text on glass is always primary ink. In a panel that is not a menu (the
 * account panel, which also holds the language and appearance controls) the same row is a plain
 * button, since screen readers expect a menu to hold menu items only.
 */
export function MenuItem({
  label,
  icon,
  checked,
  onPress,
  trailing,
  lang,
  destructive,
  role = 'menuitem',
}: {
  label: string;
  icon?: IconComponent;
  checked?: boolean;
  onPress: () => void;
  trailing?: ReactNode;
  lang?: 'en' | 'ar';
  destructive?: boolean;
  role?: 'menuitem' | 'button';
}) {
  const t = useTheme();
  return (
    <Press
      role={role}
      {...domProps(checked === undefined || role !== 'menuitem' ? {} : { role: 'menuitemradio', 'aria-checked': checked })}
      aria-label={label}
      onPress={onPress}
      ring="inner"
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        minHeight: t.layout === 'phone' ? 44 : 32,
        paddingHorizontal: space[2],
        borderRadius: radius.s - 4,
        backgroundColor: pressed || hovered ? t.c.fill : 'transparent',
      })}
    >
      {icon ? <Icon icon={icon} size={18} color={destructive ? t.c.redInk : t.c.ink} /> : null}
      <Text variant="body" lang={lang} style={{ flex: 1, color: destructive ? t.c.redInk : t.c.ink }} numberOfLines={1} autoDirection={!lang}>
        {label}
      </Text>
      {checked ? <Icon icon={CheckIcon} size={16} /> : null}
      {trailing}
    </Press>
  );
}

export function MenuSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={title} style={{ gap: 2, paddingVertical: 2 }}>
      {title ? (
        <Text variant="caption" weight="600" style={{ paddingHorizontal: space[2], paddingTop: space[1], paddingBottom: 2 }}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
