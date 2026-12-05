import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { local } from '../lib/local';
import { useOnline } from '../lib/query';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, IconButton, Kbd, Material, OfflineBanner, Press, Text, domProps, isWeb } from '../ui';
import { MagnifyingGlassIcon, SidebarSimpleIcon } from '../ui/icons';
import { AboutSheet } from './About';
import { AccountMenu } from './AccountMenu';
import { CommandPalette } from './CommandPalette';
import { DeputyPanel, DeputySheet } from './Deputy';
import { ShellContext, useShell, type ShellControls } from './ShellContext';
import { MOD_KEY, Sidebar } from './Sidebar';
import { TAB_BAR_HEIGHT, TabBar } from './TabBar';

/** Moves keyboard focus past the navigation to the page itself. First stop for keyboard users. */
function SkipLink() {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  if (!isWeb) return null;
  return (
    <Press
      role="link"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => document.getElementById('main')?.focus()}
      style={{
        position: 'absolute',
        top: space[2],
        start: space[2],
        zIndex: 10,
        paddingHorizontal: space[4],
        paddingVertical: space[2],
        borderRadius: radius.pill,
        backgroundColor: t.c.button,
        opacity: focused ? 1 : 0,
        transform: [{ translateY: focused ? 0 : -80 }],
      }}
    >
      <Text variant="body" weight="600" tone="onButton">
        {t.m.nav.skipToContent}
      </Text>
    </Press>
  );
}

function DeputyToggle() {
  const t = useTheme();
  const shell = useShell();
  return (
    <Press
      role="button"
      aria-expanded={shell.deputyOpen}
      aria-keyshortcuts="Meta+J Control+J"
      onPress={shell.toggleDeputy}
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        height: 32,
        paddingHorizontal: space[3],
        borderRadius: radius.pill,
        backgroundColor: shell.deputyOpen || pressed ? t.c.fill : hovered ? t.c.surface : 'transparent',
      })}
    >
      <DeputyStone size={16} />
      <Text variant="footnote" weight="600">
        {t.m.nav.deputy}
      </Text>
      {t.layout === 'desktop' ? (
        <View style={{ flexDirection: 'row', gap: 2 }}>
          <Kbd>{MOD_KEY}</Kbd>
          <Kbd>J</Kbd>
        </View>
      ) : null}
    </Press>
  );
}

/**
 * The frame around every signed-in screen. Desktop: sidebar, content and the Deputy panel. Tablet:
 * a sidebar that slides over the content, and Deputy as a sheet. Phone: a top bar and the tab bar.
 */
export function Shell({ children }: { children: ReactNode }) {
  const t = useTheme();
  const session = useSession();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [deputyOpen, setDeputyOpen] = useState(() => local.get('deputyPanel') === 'open');
  const [sidebarOpen, setSidebarOpen] = useState(() => local.get('sidebar') !== 'hidden');
  const [tabletSidebar, setTabletSidebar] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const toggleDeputy = useCallback(() => {
    setDeputyOpen((open) => {
      if (t.layout === 'desktop') local.set('deputyPanel', open ? null : 'open');
      return !open;
    });
  }, [t.layout]);

  const toggleSidebar = useCallback(() => {
    if (t.layout === 'tablet') setTabletSidebar((v) => !v);
    else
      setSidebarOpen((v) => {
        local.set('sidebar', v ? 'hidden' : null);
        return !v;
      });
  }, [t.layout]);

  const controls = useMemo<ShellControls>(
    () => ({ openPalette: () => setPaletteOpen(true), deputyOpen, toggleDeputy, openAbout: () => setAboutOpen(true) }),
    [deputyOpen, toggleDeputy],
  );

  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (key === 'j') {
        e.preventDefault();
        toggleDeputy();
      } else if (key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    // Capture phase, so shortcuts work while the cursor is in a text field.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [toggleDeputy, toggleSidebar]);

  // A new page starts at its top, and the tablet sidebar closes once you have chosen.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setTabletSidebar(false);
  }, [pathname]);

  const margin = t.layout === 'phone' ? space[4] : t.layout === 'tablet' ? space[6] : space[8];
  const main = (
    <View role="main" nativeID="main" {...domProps({ id: 'main', tabIndex: -1 })} style={{ flex: 1, minWidth: 0 }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{
          paddingHorizontal: margin,
          paddingTop: t.layout === 'phone' ? space[4] : space[2],
          paddingBottom: t.layout === 'phone' ? TAB_BAR_HEIGHT + insets.bottom + space[8] : space[12],
        }}
      >
        <View style={{ width: '100%', maxWidth: 960, alignSelf: 'center' }}>{children}</View>
      </ScrollView>
    </View>
  );

  return (
    <ShellContext.Provider value={controls}>
      <View style={{ flex: 1, backgroundColor: t.c.bg, paddingTop: insets.top }}>
        <SkipLink />
        {online ? null : <OfflineBanner />}
        {t.layout === 'desktop' ? (
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {sidebarOpen ? (
              <View style={{ backgroundColor: t.c.surface, borderEndWidth: 1, borderEndColor: t.c.line }}>
                <Sidebar />
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[4] }}>
                <IconButton
                  icon={SidebarSimpleIcon}
                  directional
                  label={sidebarOpen ? t.m.shell.hideSidebar : t.m.shell.showSidebar}
                  aria-keyshortcuts="Meta+Backslash Control+Backslash"
                  onPress={toggleSidebar}
                />
                {deputyOpen ? null : <DeputyToggle />}
              </View>
              {main}
            </View>
            {deputyOpen ? <DeputyPanel onClose={toggleDeputy} /> : null}
          </View>
        ) : t.layout === 'tablet' ? (
          <View style={{ flex: 1 }}>
            <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4] }}>
              <IconButton icon={SidebarSimpleIcon} directional label={t.m.shell.showSidebar} aria-expanded={tabletSidebar} onPress={toggleSidebar} />
              <Text variant="headline" numberOfLines={1} style={{ flex: 1 }} autoDirection>
                {session.project?.name ?? ''}
              </Text>
              <IconButton icon={MagnifyingGlassIcon} label={t.m.nav.search} onPress={controls.openPalette} />
              <DeputyToggle />
            </View>
            {main}
            {tabletSidebar ? (
              <>
                <Press aria-hidden tabIndex={-1} onPress={() => setTabletSidebar(false)} style={{ position: 'absolute', inset: 0, backgroundColor: t.c.scrim }} />
                <View style={{ position: 'absolute', top: insets.top + space[2], bottom: space[2], start: space[2] }}>
                  <Material level={3} borderRadius={radius.l} style={{ flex: 1 }}>
                    <Sidebar onNavigate={() => setTabletSidebar(false)} />
                  </Material>
                </View>
              </>
            ) : null}
            <DeputySheet open={deputyOpen} onClose={toggleDeputy} />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4] }}>
              <Text variant="headline" numberOfLines={1} style={{ flex: 1 }} autoDirection>
                {session.project?.name ?? ''}
              </Text>
              <IconButton icon={MagnifyingGlassIcon} label={t.m.nav.search} onPress={controls.openPalette} />
              <AccountMenu compact />
            </View>
            {main}
            <TabBar />
            <DeputySheet open={deputyOpen} onClose={toggleDeputy} />
          </View>
        )}
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />
      </View>
    </ShellContext.Provider>
  );
}
