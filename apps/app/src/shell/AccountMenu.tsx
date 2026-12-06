import { useRef, useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme, type AppearancePref } from '../theme/ThemeProvider';
import { useOnline } from '../lib/query';
import { Avatar, Divider, Icon, MenuItem, MenuSection, Popover, Press, Segmented, Text, domProps, type PressRef } from '../ui';
import { CaretUpDownIcon, InfoIcon, SignOutIcon, UserCircleIcon } from '../ui/icons';
import { useShell } from './ShellContext';

/** The person's avatar, with a small dot that is green while the app is online. */
function Presence({ name }: { name: string }) {
  const t = useTheme();
  const online = useOnline();
  return (
    <View>
      <Avatar name={name} size={34} />
      <View
        aria-hidden
        style={{
          position: 'absolute',
          end: -1,
          bottom: -1,
          width: 12,
          height: 12,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: t.c.card,
          backgroundColor: online ? t.c.green : t.c.controlLine,
        }}
      />
    </View>
  );
}

/**
 * Language, appearance, About and sign-out, from the person's name. `card` shows the name and
 * address (sidebar), `rail` the avatar alone, `compact` an icon (phone top bar).
 */
export function AccountMenu({ variant = 'card' }: { variant?: 'card' | 'rail' | 'compact' }) {
  const t = useTheme();
  const session = useSession();
  const shell = useShell();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const user = session.me.user;
  const named = variant === 'card';
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        // With the name shown, the button is named by it (WCAG 2.5.3) and its purpose is described.
        aria-label={named ? undefined : variant === 'rail' ? `${user.name}, ${t.m.account.menu}` : t.m.account.menu}
        {...domProps({
          'aria-description': named ? t.m.account.menu : undefined,
        })}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        ring="inner"
        style={({ hovered, pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          minHeight: 44,
          minWidth: 44,
          justifyContent: 'center',
          paddingHorizontal: named ? space[2] : 0,
          paddingVertical: named ? space[1] : 0,
          borderRadius: radius.m - 2,
          backgroundColor: named && (hovered || pressed) ? t.c.glassHover : 'transparent',
        })}
      >
        {variant === 'compact' ? <Icon icon={UserCircleIcon} size={28} /> : <Presence name={user.name} />}
        {named ? (
          <>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                {user.name}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1} lang="en" autoDirection>
                {user.email}
              </Text>
            </View>
            <Icon icon={CaretUpDownIcon} size={16} color={t.c.inkMuted} />
          </>
        ) : null}
      </Press>
      {/* A labelled panel, not a menu: it holds the language and appearance controls as well as actions. */}
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.account.menu} width={300}>
        <View style={{ gap: space[2] }}>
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
              role="button"
              icon={InfoIcon}
              label={t.m.account.about}
              onPress={() => {
                setOpen(false);
                shell.openAbout();
              }}
            />
            <MenuItem
              role="button"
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
