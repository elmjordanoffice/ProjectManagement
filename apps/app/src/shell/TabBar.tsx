import { useId } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pluralise } from '@almodeer/i18n';
import { CHROME_MAX_FONT_SCALE, brand, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, Description, Icon, Material, Press, PressLink, Text, domProps } from '../ui';
import { useNavBadges, type NavBadge } from './badges';
import { currentness } from './navOrder';
import { spaceSignal, useCurrentPlace, useInKnowledge, useInOrganisation, useNav, type SpaceItem } from './nav';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { ORGANISATION_HOME } from '../organisation/pages';
import { BookOpenTextIcon, BuildingsIcon } from '../ui/icons';
import { useShell } from './ShellContext';
import { useDeputyWork } from './useDeputyWork';

export const TAB_BAR_HEIGHT = 62;

/** A red count on an icon's corner, as iOS badges a tab: only for what needs the person's action. */
function CountBadge({ count, top = -6, end = -12 }: { count: number; top?: number; end?: number }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{
        position: 'absolute',
        top,
        end,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 5,
        borderRadius: 9,
        backgroundColor: t.c.red,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="caption" weight="600" tabular lang="en" maxFontSizeMultiplier={1.2} style={{ color: brand.white, fontSize: 11, lineHeight: 14 }}>
        {String(count)}
      </Text>
    </View>
  );
}

/**
 * A tab's label is chrome at the phone's own tab-label size, not content (docs/redesign.md section 4):
 * 11 in Latin, as iOS sets its tab labels, and in Arabic the caption's 12 with its taller line, so
 * the script's marks are not cut. The 13-point floor is for content.
 */
const LATIN_TAB_LABEL = { fontSize: 11, lineHeight: 14 } as const;

/** A small red dot on an icon's corner: something in the space needs the person's action. */
function ActionDot() {
  const t = useTheme();
  return <View aria-hidden style={{ position: 'absolute', top: -1, end: -3, width: 9, height: 9, borderRadius: 4.5, backgroundColor: t.c.red }} />;
}

/**
 * A space's tab, as iOS draws one: its icon above its name, tinted orange where it is the current
 * space, with the icon filled, and muted elsewhere. It is a link named by the space alone, with what
 * waits there read after the name. Tapping the current space's tab returns to its first screen, at the top.
 */
function SpaceTab({ item, badges }: { item: SpaceItem; badges: Partial<Record<string, NavBadge>> }) {
  const t = useTheme();
  const shell = useShell();
  const place = useCurrentPlace();
  const describedBy = useId();
  const current = place.space === item.key;
  const signal = spaceSignal(item, badges);
  const waits = !!signal.badge || signal.dot;
  const tint = current ? t.c.accentInk : t.c.inkMuted;
  return (
    <PressLink
      href={item.href}
      aria-current={currentness(place.pathname, item.href, current)}
      {...domProps({ 'aria-describedby': waits ? describedBy : undefined })}
      ring="inner"
      onPress={() => {
        if (place.pathname === item.href) shell.scrollPage(0);
      }}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR_HEIGHT, borderRadius: radius.pill }}
    >
      <View>
        <Icon icon={item.icon} size={24} weight={current ? 'fill' : 'regular'} color={tint} />
        {signal.badge ? <CountBadge count={signal.badge.count} /> : signal.dot ? <ActionDot /> : null}
      </View>
      <Text variant="caption" weight={current ? '600' : '500'} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1} style={[{ color: tint }, t.locale === 'ar' ? null : LATIN_TAB_LABEL]}>
        {item.label(t.m)}
      </Text>
      {waits ? <Description id={describedBy}>{signal.badge ? signal.badge.label : t.m.nav.badges.inSpace}</Description> : null}
    </PressLink>
  );
}

/**
 * The Organisation area's one tab, while it is open (docs/delivery-and-agile.md section 4.7): the area
 * is outside any project, so it is the current place and no project's space is offered beside it.
 */
function OrganisationTab() {
  const t = useTheme();
  const place = useCurrentPlace();
  return (
    <PressLink
      href={ORGANISATION_HOME}
      aria-current={currentness(place.pathname, ORGANISATION_HOME, true)}
      ring="inner"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR_HEIGHT, borderRadius: radius.pill }}
    >
      <Icon icon={BuildingsIcon} size={24} weight="fill" color={t.c.accentInk} />
      <Text variant="caption" weight="600" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1} style={[{ color: t.c.accentInk }, t.locale === 'ar' ? null : LATIN_TAB_LABEL]}>
        {t.m.projects.organisation.title}
      </Text>
    </PressLink>
  );
}

/** Knowledge as the phone's one tab while it is open: the organisation's, outside any project (docs/knowledge-and-archive.md section 3.4). */
function KnowledgeTab() {
  const t = useTheme();
  return (
    <PressLink
      href={KNOWLEDGE_HOME}
      aria-current="page"
      ring="inner"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR_HEIGHT, borderRadius: radius.pill }}
    >
      <Icon icon={BookOpenTextIcon} size={24} weight="fill" color={t.c.accentInk} />
      <Text variant="caption" weight="600" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1} style={[{ color: t.c.accentInk }, t.locale === 'ar' ? null : LATIN_TAB_LABEL]}>
        {t.m.knowledge.nav.knowledge}
      </Text>
    </PressLink>
  );
}

/**
 * The phone's tab bar, as iOS 26 draws it: the person's spaces in a glass capsule floating above the
 * foot of the screen (docs/design-system.md section 8.3), and Deputy as a separate round glass button
 * of the same height beside it, at the end side, where iOS places its separate search button, so at
 * the right in English and the left in Arabic. A space's pages are listed on its home, so every page
 * is its tab and one tap.
 */
export function TabBar() {
  const t = useTheme();
  const shell = useShell();
  const insets = useSafeAreaInsets();
  const { spaces } = useNav();
  const badges = useNavBadges();
  const deputy = useDeputyWork();
  const deputyWaits = useId();
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const outside = inOrganisation || inKnowledge;
  return (
    <View
      role="navigation"
      aria-label={t.m.nav.mainNavigation}
      style={{
        position: 'absolute',
        start: space[4],
        end: space[4],
        bottom: insets.bottom + space[2],
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
      }}
    >
      <Material level={3} borderRadius={radius.pill} style={{ flex: 1, height: TAB_BAR_HEIGHT }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: '100%', paddingHorizontal: space[1] }}>
          {inOrganisation ? <OrganisationTab /> : inKnowledge ? <KnowledgeTab /> : spaces.map((item) => <SpaceTab key={item.key} item={item} badges={badges} />)}
        </View>
      </Material>
      {/* Deputy works within a project, so the Organisation area and Knowledge, outside any, leave it out. */}
      <View style={outside ? { display: 'none' } : undefined}>
        <Material level={3} borderRadius={radius.pill} style={{ width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT }}>
          <Press
            role="button"
            aria-label={t.m.nav.deputy}
            aria-expanded={shell.deputyOpen}
            {...domProps({ 'aria-describedby': deputy.waiting > 0 ? deputyWaits : undefined })}
            onPress={shell.toggleDeputy}
            pressScale
            ring="inner"
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill }}
          >
            <DeputyStone size={28} />
            {deputy.waiting > 0 ? <Description id={deputyWaits}>{pluralise(t.locale, t.m.deputy.badge, deputy.waiting)}</Description> : null}
          </Press>
        </Material>
        {/* Beside the button rather than inside it, so the count drawn on it is never read as part of its name. */}
        {deputy.waiting > 0 ? <CountBadge count={deputy.waiting} top={2} end={0} /> : null}
      </View>
    </View>
  );
}
