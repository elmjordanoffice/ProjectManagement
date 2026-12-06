import { useState } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHROME_MAX_FONT_SCALE, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { useSession } from '../state/session';
import { DeputyStone, GlowFrame, Icon, ListRow, Material, Press, PressLink, Sheet, Text, type IconComponent } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { phoneTabs, sectionFor, type NavItem } from './nav';
import { useShell } from './ShellContext';

export const TAB_BAR_HEIGHT = 64;

function TabFace({ icon, label, selected }: { icon: IconComponent; label: string; selected: boolean }) {
  const t = useTheme();
  return (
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
      <Icon icon={icon} size={22} weight={selected ? 'fill' : 'regular'} color={selected ? t.c.onButton : t.c.ink} />
      <Text
        variant="caption"
        weight={selected ? '600' : '500'}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        style={{ color: selected ? t.c.onButton : t.c.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * The phone tab bar: the two pages people open most, Deputy in the centre, a third page and More.
 * For a project manager that is Plan and Tasks, Deputy, Documents and More.
 */
export function TabBar() {
  const t = useTheme();
  const shell = useShell();
  const session = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const section = sectionFor(usePathname());
  const [moreOpen, setMoreOpen] = useState(false);
  const { tabs, more } = phoneTabs(session.projectRole);
  const tab = (item: NavItem) => {
    const selected = item.key === section;
    return (
      <PressLink
        key={item.key}
        href={item.href}
        aria-current={selected ? 'page' : undefined}
        aria-label={item.label(t.m)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <TabFace icon={item.icon} label={item.label(t.m)} selected={selected} />
      </PressLink>
    );
  };
  const inMore = more.some((n) => n.key === section);
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        start: space[3],
        end: space[3],
        bottom: insets.bottom + space[2],
      }}
    >
      <Material variant="floating" level={3} borderRadius={radius.pill} style={{ height: TAB_BAR_HEIGHT }}>
        <View
          role="navigation"
          aria-label={t.m.nav.mainNavigation}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            height: '100%',
            paddingHorizontal: 6,
          }}
        >
          {tabs.slice(0, 2).map(tab)}
          <Press
            role="button"
            aria-label={t.m.nav.openDeputy}
            aria-expanded={shell.deputyOpen}
            onPress={shell.toggleDeputy}
            pressScale
            style={{
              width: 72,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                marginTop: -18,
                borderRadius: 26,
                boxShadow: '0 6px 18px rgba(255,95,26,0.32)',
              }}
            >
              <GlowFrame
                radius={26}
                fill={t.c.card}
                style={{
                  width: 49,
                  height: 49,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <DeputyStone size={26} />
              </GlowFrame>
            </View>
            <Text variant="caption" weight="500" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={{ marginTop: 2 }}>
              {t.m.nav.deputy}
            </Text>
          </Press>
          {tabs.slice(2).map(tab)}
          {more.length > 0 ? (
            <Press
              role="button"
              aria-label={t.m.nav.more}
              aria-haspopup="dialog"
              onPress={() => setMoreOpen(true)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <TabFace icon={DotsThreeIcon} label={t.m.nav.more} selected={inMore} />
            </Press>
          ) : null}
        </View>
      </Material>
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t.m.nav.more}>
        <View role="navigation" aria-label={t.m.nav.more} style={{ paddingHorizontal: space[2], paddingBottom: space[4] }}>
          {more.map((item) => (
            <ListRow
              key={item.key}
              leading={<Icon icon={item.icon} size={22} color={t.c.ink} />}
              title={item.label(t.m)}
              onPress={() => {
                setMoreOpen(false);
                router.navigate(item.href);
              }}
            />
          ))}
        </View>
      </Sheet>
    </View>
  );
}
