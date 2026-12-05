import { useRef, useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme, type AppearancePref } from '../theme/ThemeProvider';
import { Avatar, Divider, Icon, MenuItem, MenuSection, Popover, Press, Segmented, Text, domProps, type PressRef } from '../ui';
import { InfoIcon, SignOutIcon, UserCircleIcon } from '../ui/icons';
import { useShell } from './ShellContext';

/** Language, appearance, About and sign-out, from the person's name. */
export function AccountMenu({ compact }: { compact?: boolean }) {
  const t = useTheme();
  const session = useSession();
  const shell = useShell();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const user = session.me.user;
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        // On wide screens the button is named by the person's name it shows (WCAG 2.5.3); its purpose is described.
        aria-label={compact ? t.m.account.menu : undefined}
        {...domProps({ 'aria-description': compact ? undefined : t.m.account.menu })}
        aria-haspopup="menu"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={({ hovered, pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          minHeight: 44,
          minWidth: 44,
          justifyContent: 'center',
          paddingHorizontal: compact ? 0 : space[2],
          borderRadius: radius.s,
          backgroundColor: !compact && (hovered || pressed) ? t.c.fill : 'transparent',
        })}
      >
        {compact ? <Icon icon={UserCircleIcon} size={28} /> : <Avatar name={user.name} size={28} />}
        {compact ? null : (
          <View style={{ flex: 1 }}>
            <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
              {user.name}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1} lang="en">
              {user.email}
            </Text>
          </View>
        )}
      </Press>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.account.menu} width={300}>
        <View role="menu" aria-label={t.m.account.menu} style={{ gap: space[2] }}>
          <View style={{ gap: space[2], padding: space[2] }}>
            <Text variant="caption" weight="600">
              {t.m.account.language}
            </Text>
            <Segmented
              label={t.m.account.language}
              value={t.locale}
              onChange={t.setLocale}
              segments={[
                { value: 'en', label: 'English', lang: 'en' },
                { value: 'ar', label: 'العربية', lang: 'ar' },
              ]}
            />
            <Text variant="caption" weight="600" style={{ marginTop: space[2] }}>
              {t.m.account.appearance}
            </Text>
            <Segmented<AppearancePref>
              label={t.m.account.appearance}
              value={t.appearancePref}
              onChange={t.setAppearancePref}
              segments={[
                { value: 'system', label: t.m.account.system },
                { value: 'light', label: t.m.account.light },
                { value: 'dark', label: t.m.account.dark },
              ]}
            />
          </View>
          <Divider />
          <MenuSection>
            <MenuItem
              icon={InfoIcon}
              label={t.m.account.about}
              onPress={() => {
                setOpen(false);
                shell.openAbout();
              }}
            />
            <MenuItem
              icon={SignOutIcon}
              label={t.m.account.signOut}
              onPress={() => {
                setOpen(false);
                void session.signOut();
              }}
            />
          </MenuSection>
        </View>
      </Popover>
    </>
  );
}
