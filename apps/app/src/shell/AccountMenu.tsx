import { useId, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { pluralise } from '@almodeer/i18n';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useOnline } from '../lib/query';
import { Avatar, Description, Divider, Icon, Kbd, MenuItem, MenuSection, Popover, Press, Text, domProps, isWeb, type PressRef } from '../ui';
import { BuildingsIcon, CaretUpDownIcon, EnvelopeSimpleIcon, GearSixIcon, InfoIcon, KeyboardIcon, SignOutIcon, UserCircleIcon } from '../ui/icons';
import { OrganisationSettingsSheet } from '../settings/OrganisationSettings';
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

/** A small dot on the account button while an invitation to the person's account waits. */
function WaitingDot() {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{
        position: 'absolute',
        top: -2,
        end: -2,
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: t.c.card,
        backgroundColor: t.c.button,
      }}
    />
  );
}

/**
 * Invitations waiting on the person's account, their Settings (profile, language and appearance,
 * keyboard shortcuts: UX-59), About and sign-out, from the person's name. `card` shows the name and
 * address (sidebar), `rail` the avatar alone, `compact` an icon (phone top bar). Account invitations
 * live here rather than as a badge on a project page, because they are about the person, not about
 * the project they have open.
 */
export function AccountMenu({ variant = 'card' }: { variant?: 'card' | 'rail' | 'compact' }) {
  const t = useTheme();
  const session = useSession();
  const shell = useShell();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  // Organisation settings are for the organisation's owners and admins, with or without a project role.
  const [orgOpen, setOrgOpen] = useState(false);
  const runsOrg = session.orgRole === 'owner' || session.orgRole === 'admin';
  const describedBy = useId();
  const router = useRouter();
  const user = session.me.user;
  const named = variant === 'card';
  const pending = session.me.pending;
  const waiting = pending.length > 0 ? pluralise(t.locale, t.m.overview.pendingInvitations, pending.length) : null;
  const comma = t.locale === 'ar' ? '، ' : ', ';
  const menuName = waiting ? `${t.m.account.menu}${comma}${waiting}` : t.m.account.menu;
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        // With the name or the avatar shown, the button is named by what is on screen (WCAG 2.5.3) and
        // its purpose is described; the phone's icon alone carries the purpose as its name.
        aria-label={variant === 'compact' ? menuName : undefined}
        {...domProps({
          'aria-describedby': variant === 'compact' ? undefined : describedBy,
        })}
        aria-haspopup="menu"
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
        {/* In the rail the avatar is the person's picture: it names the button with the person's name, not their initials. */}
        <View role={variant === 'rail' ? 'img' : undefined} aria-label={variant === 'rail' ? user.name : undefined}>
          {variant === 'compact' ? <Icon icon={UserCircleIcon} size={28} /> : <Presence name={user.name} />}
          {waiting ? <WaitingDot /> : null}
        </View>
        {variant === 'rail' ? <Description id={describedBy}>{menuName}</Description> : null}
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
            <Description id={describedBy}>{menuName}</Description>
          </>
        ) : null}
      </Press>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.account.menu} width={280}>
        {/* The rail and the phone show no name on the button, so the menu says whose account it is. */}
        {named ? null : (
          <View style={{ paddingHorizontal: space[2], paddingTop: space[1], paddingBottom: space[2] }}>
            <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
              {user.name}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1} lang="en" autoDirection>
              {user.email}
            </Text>
          </View>
        )}
        <View role="menu" aria-label={t.m.account.menu} style={{ gap: space[1] }}>
          {waiting ? (
            <>
              <MenuSection>
                <MenuItem
                  icon={EnvelopeSimpleIcon}
                  label={waiting}
                  onPress={() => {
                    setOpen(false);
                    router.push(`/invite/${pending[0]!.id}`);
                  }}
                />
              </MenuSection>
              <Divider />
            </>
          ) : null}
          <MenuSection>
            <MenuItem
              icon={GearSixIcon}
              label={t.m.settings.title}
              onPress={() => {
                setOpen(false);
                router.push('/settings');
              }}
            />
            {runsOrg ? (
              <MenuItem
                icon={BuildingsIcon}
                label={t.m.reportDelivery.organisation.menu}
                onPress={() => {
                  setOpen(false);
                  setOrgOpen(true);
                }}
              />
            ) : null}
            {/* Shortcuts are for a keyboard: a phone has none to list. */}
            {isWeb && t.layout !== 'phone' ? (
              <MenuItem
                icon={KeyboardIcon}
                label={t.m.find.shortcuts.title}
                trailing={<Kbd>?</Kbd>}
                onPress={() => {
                  setOpen(false);
                  shell.openShortcuts();
                }}
              />
            ) : null}
            <MenuItem
              icon={InfoIcon}
              label={t.m.account.about}
              onPress={() => {
                setOpen(false);
                shell.openAbout();
              }}
            />
          </MenuSection>
          <Divider />
          <MenuSection>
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
      {runsOrg ? <OrganisationSettingsSheet open={orgOpen} onClose={() => setOrgOpen(false)} /> : null}
    </>
  );
}
