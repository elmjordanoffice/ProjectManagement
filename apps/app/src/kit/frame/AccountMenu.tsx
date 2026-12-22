import { View } from 'react-native';
import { frameWords } from '@almodeer/i18n';
import { BAR_GROWS } from '@almodeer/tokens';
import { SignOutIcon } from '../../ui/icons';
import { useLook } from '../look';
import { Words } from '../Words';
import type { AccountMenuProps } from './contract';
import { closing, Menu, MenuGroup, MenuRow, MenuRule } from './Menu';

const WIDTH = 264;

/** What is the person's own: how the app looks to them and in which language, their settings, and signing out. */
export function AccountMenu({ me, address, invitation, appearance, onAppearance, language, onLanguage, settings, organisation, onSignOut, onClose }: AccountMenuProps) {
  const { m, locale, scale } = useLook();
  const looks = [
    ['device', frameWords(locale).menu.device],
    ['light', m.account.light],
    ['dark', m.account.dark],
  ] as const;
  const languages = [
    ['en', 'English'],
    ['ar', 'العربية'],
  ] as const;
  return (
    <Menu of="account" label={m.account.menu} width={WIDTH * Math.min(scale, BAR_GROWS)} onClose={onClose}>
      <View style={{ paddingTop: 8, paddingHorizontal: 12, paddingBottom: 10 }}>
        <Words record tight weight="600">
          {me.name}
        </Words>
        <Words record as="small" weight="400" tone="mute">
          {address}
        </Words>
      </View>
      <MenuRule />
      {invitation ? (
        <>
          <MenuRow words={invitation.words} said={invitation.said} icon={invitation.icon} to={closing(invitation, onClose)} />
          <MenuRule />
        </>
      ) : null}
      <MenuGroup words={m.account.appearance}>
        {looks.map(([id, words]) => (
          <MenuRow key={id} words={words} chosen={appearance === id} to={{ onPress: () => onAppearance(id) }} />
        ))}
      </MenuGroup>
      <MenuRule />
      <MenuGroup words={m.account.language}>
        {languages.map(([id, words]) => (
          <MenuRow key={id} words={words} language={id} chosen={language === id} to={{ onPress: () => onLanguage(id) }} />
        ))}
      </MenuGroup>
      <MenuRule />
      <MenuRow words={settings.words} icon={settings.icon} to={closing(settings, onClose)} />
      {organisation ? <MenuRow words={organisation.words} icon={organisation.icon} to={closing(organisation, onClose)} /> : null}
      <MenuRow words={m.account.signOut} icon={SignOutIcon} directional to={{ onPress: onSignOut }} />
    </Menu>
  );
}
