import { usePathname } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHROME_MAX_FONT_SCALE, brand, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, Icon, Material, Press, PressLink, Text, web } from '../ui';
import { NAV, sectionFor } from './nav';
import { useShell } from './ShellContext';

export const TAB_BAR_HEIGHT = 64;

/** The phone tab bar: Today and Path, then Deputy in the centre, then Promises and People. */
export function TabBar() {
  const t = useTheme();
  const shell = useShell();
  const insets = useSafeAreaInsets();
  const section = sectionFor(usePathname());
  const tabs = NAV.filter((n) => n.key !== 'sources');
  const tab = (item: (typeof tabs)[number]) => {
    const selected = item.key === section;
    return (
      <PressLink
        key={item.key}
        href={item.href}
        aria-current={selected ? 'page' : undefined}
        aria-label={item.label(t.m)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            minWidth: 64,
            height: TAB_BAR_HEIGHT - 12,
            paddingHorizontal: space[2],
            borderRadius: radius.pill,
            backgroundColor: selected ? t.c.button : 'transparent',
          }}
        >
          <Icon icon={item.icon} size={22} weight={selected ? 'fill' : 'regular'} color={selected ? t.c.onButton : t.c.ink} />
          <Text variant="caption" weight={selected ? '600' : '500'} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={{ color: selected ? t.c.onButton : t.c.ink }} numberOfLines={1}>
            {item.label(t.m)}
          </Text>
        </View>
      </PressLink>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', start: space[3], end: space[3], bottom: insets.bottom + space[2] }}>
      <Material level={2} borderRadius={radius.pill} style={{ height: TAB_BAR_HEIGHT }}>
        <View role="navigation" aria-label={t.m.nav.mainNavigation} style={{ flexDirection: 'row', alignItems: 'center', height: '100%', paddingHorizontal: 6 }}>
          {tabs.slice(0, 2).map(tab)}
          <Press
            role="button"
            aria-label={t.m.nav.openDeputy}
            aria-expanded={shell.deputyOpen}
            onPress={shell.toggleDeputy}
            pressScale
            style={{ width: 72, alignItems: 'center', justifyContent: 'center' }}
          >
            <View
              style={[
                {
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  marginTop: -18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: t.c.raised,
                  borderWidth: 1.5,
                  borderColor: brand.orange,
                  boxShadow: '0 4px 14px rgba(255,95,26,0.28)',
                },
                web({
                  backgroundImage: `linear-gradient(${t.c.raised}, ${t.c.raised}), linear-gradient(120deg, ${brand.glow.join(', ')})`,
                  backgroundOrigin: 'border-box',
                  backgroundClip: 'padding-box, border-box',
                  borderColor: 'transparent',
                }),
              ]}
            >
              <DeputyStone size={26} />
            </View>
            <Text variant="caption" weight="500" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={{ marginTop: 2 }}>
              {t.m.nav.deputy}
            </Text>
          </Press>
          {tabs.slice(2).map(tab)}
        </View>
      </Material>
    </View>
  );
}
