import { usePathname } from 'expo-router';
import { View } from 'react-native';
import { layout, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Kbd, Press, PressLink, Text } from '../ui';
import { MagnifyingGlassIcon } from '../ui/icons';
import { AccountMenu } from './AccountMenu';
import { NAV, sectionFor } from './nav';
import { useShell } from './ShellContext';
import { OrgSwitcher, ProjectSwitcher } from './Switchers';

export const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '') ? '⌘' : 'Ctrl';

/** The desktop sidebar: where you are (organisation, project) and the project's sections. */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTheme();
  const shell = useShell();
  const section = sectionFor(usePathname());
  return (
    <View style={{ width: layout.sidebarWidth, flex: 1, paddingHorizontal: space[3], paddingTop: space[4], paddingBottom: space[3], gap: space[4] }}>
      <View style={{ gap: space[1] }}>
        <OrgSwitcher />
        <ProjectSwitcher />
      </View>
      <Press
        role="button"
        aria-label={t.m.palette.placeholder}
        aria-keyshortcuts="Meta+K Control+K"
        onPress={shell.openPalette}
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          height: 36,
          paddingHorizontal: space[3],
          borderRadius: radius.s,
          borderWidth: 1,
          borderColor: t.c.line,
          backgroundColor: hovered ? t.c.raised : t.c.bg,
        })}
      >
        <Icon icon={MagnifyingGlassIcon} size={16} color={t.c.inkMuted} />
        <Text variant="footnote" tone="muted" style={{ flex: 1 }} numberOfLines={1}>
          {t.m.nav.search}
        </Text>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          <Kbd>{MOD_KEY}</Kbd>
          <Kbd>K</Kbd>
        </View>
      </Press>
      <View role="navigation" aria-label={t.m.nav.mainNavigation} style={{ gap: 2, flex: 1 }}>
        <Text variant="caption" tone="muted" weight="600" style={{ paddingHorizontal: space[3], paddingBottom: space[1] }}>
          {t.m.nav.projectSections}
        </Text>
        {NAV.map((item) => {
          const selected = item.key === section;
          return (
            <PressLink
              key={item.key}
              href={item.href}
              onPress={onNavigate}
              aria-current={selected ? 'page' : undefined}
              ring="inner"
              style={({ hovered, pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                height: 36,
                paddingHorizontal: space[3],
                borderRadius: radius.s,
                backgroundColor: selected || pressed ? t.c.fill : hovered ? t.c.raised : 'transparent',
              })}
            >
              <Icon icon={item.icon} size={20} weight={selected ? 'fill' : 'regular'} />
              <Text variant="body" weight={selected ? '600' : '400'}>
                {item.label(t.m)}
              </Text>
            </PressLink>
          );
        })}
      </View>
      <AccountMenu />
    </View>
  );
}
