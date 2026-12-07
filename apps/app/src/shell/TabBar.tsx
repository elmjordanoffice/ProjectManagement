import { useState } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pluralise } from '@almodeer/i18n';
import { CHROME_MAX_FONT_SCALE, corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, DeputyStone, Description, GlowFrame, Icon, ListRow, Material, Press, PressLink, Sheet, Text, domProps, type IconComponent } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { useNavBadges, type NavBadge } from './badges';
import { sectionFor, tabsBeforeDeputy, useNav, type NavItem } from './nav';
import { useShell } from './ShellContext';
import { useDeputyWork } from './useDeputyWork';

export const TAB_BAR_HEIGHT = 64;

function TabFace({ icon, label, selected, badge, dot }: { icon: IconComponent; label: string; selected: boolean; badge?: NavBadge; dot?: boolean }) {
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
        ...corner,
        backgroundColor: selected ? t.c.accent : 'transparent',
      }}
    >
      <View>
        <Icon icon={icon} size={22} weight={selected ? 'fill' : 'regular'} color={selected ? t.c.onAccent : t.c.ink} />
        {badge ? (
          // A ring in the card colour keeps the count apart from the current tab's orange pill beneath it.
          <View aria-hidden style={{ position: 'absolute', top: -8, end: -16, borderRadius: radius.pill, borderWidth: 2, borderColor: t.c.card }}>
            <Badge count={badge.count} strong={badge.strong} />
          </View>
        ) : dot ? (
          <View
            aria-hidden
            style={{ position: 'absolute', top: -2, end: -4, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: t.c.card, backgroundColor: t.c.inkMuted }}
          />
        ) : null}
      </View>
      <Text
        variant="caption"
        weight={selected ? '600' : '500'}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        style={{ color: selected ? t.c.onAccent : t.c.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * The phone tab bar, from the person's own list of pages (shell/navOrder.ts): their landing page
 * and the next page they use, Deputy in the centre, a third page and More with the rest in the
 * sidebar's order. For a project manager that is Project plan and Overview, Deputy, Commitments
 * and More. A tab shows a badge only when something there needs the person's action.
 */
export function TabBar() {
  const t = useTheme();
  const shell = useShell();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const section = sectionFor(usePathname());
  const [moreOpen, setMoreOpen] = useState(false);
  const { tabs, more } = useNav();
  const badges = useNavBadges();
  const deputy = useDeputyWork();
  // Each tab is named by its page's name; a badge's meaning is read after it.
  const tab = (item: NavItem) => {
    const selected = item.key === section;
    const badge = badges[item.key];
    return (
      <PressLink
        key={item.key}
        href={item.href}
        aria-current={selected ? 'page' : undefined}
        {...domProps({ 'aria-describedby': badge ? `tab-badge-${item.key}` : undefined })}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <TabFace icon={item.icon} label={item.label(t.m)} selected={selected} badge={badge} />
        {badge ? <Description id={`tab-badge-${item.key}`}>{badge.label}</Description> : null}
      </PressLink>
    );
  };
  const before = tabsBeforeDeputy(tabs.length);
  const inMore = more.some((n) => n.key === section);
  const waitingInMore = more.some((n) => badges[n.key]);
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
          {tabs.slice(0, before).map(tab)}
          {/* Named by its visible label, as on the desktop, so the count drawn on it never makes the name differ from what is seen. */}
          <Press
            role="button"
            aria-expanded={shell.deputyOpen}
            {...domProps({ 'aria-describedby': deputy.waiting > 0 ? 'tab-badge-deputy' : undefined })}
            onPress={shell.toggleDeputy}
            pressScale
            style={{
              width: 72,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Laid out as the other tabs are, an icon's height above the label, so "Deputy" sits on the
                same line as their labels in either language; the raised button rises out of that slot (UX-72). */}
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR_HEIGHT - 12 }}>
              <View style={{ width: 49, height: 22, alignItems: 'center' }}>
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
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
                  {deputy.waiting > 0 ? (
                    <View aria-hidden style={{ position: 'absolute', top: -6, end: -12, borderRadius: radius.pill, borderWidth: 2, borderColor: t.c.card }}>
                      <Badge count={deputy.waiting} strong />
                    </View>
                  ) : null}
                </View>
              </View>
              <Text variant="caption" weight="500" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1}>
                {t.m.nav.deputy}
              </Text>
            </View>
            {deputy.waiting > 0 ? <Description id="tab-badge-deputy">{pluralise(t.locale, t.m.deputy.badge, deputy.waiting)}</Description> : null}
          </Press>
          {tabs.slice(before).map(tab)}
          {more.length > 0 ? (
            <Press
              role="button"
              aria-haspopup="dialog"
              {...domProps({ 'aria-describedby': waitingInMore ? 'tab-badge-more' : undefined })}
              onPress={() => setMoreOpen(true)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <TabFace icon={DotsThreeIcon} label={t.m.nav.more} selected={inMore} dot={waitingInMore} />
              {waitingInMore ? <Description id="tab-badge-more">{t.m.nav.badges.inMore}</Description> : null}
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
              description={badges[item.key]?.label}
              trailing={
                badges[item.key] ? (
                  <View aria-hidden>
                    <Badge count={badges[item.key]!.count} strong={badges[item.key]!.strong} />
                  </View>
                ) : undefined
              }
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
